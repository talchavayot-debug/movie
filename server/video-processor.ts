import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { storagePut } from "./storage";

const execAsync = promisify(exec);

interface MediaItem {
  uri: string;
  localUri?: string;
  type: "image" | "video";
  duration?: number;
}

interface VideoConfig {
  title: string;
  mediaItems: MediaItem[];
  logoUrl: string;
  musicUrl?: string;
  maxDuration?: number; // Default 60 seconds
}

interface VideoResult {
  success: boolean;
  videoUrl?: string;
  error?: string;
  duration?: number;
}

// Create a temporary directory for processing
async function createTempDir(): Promise<string> {
  const tempDir = path.join(os.tmpdir(), `video-${Date.now()}`);
  await fs.mkdir(tempDir, { recursive: true });
  return tempDir;
}

// Download a file from URL to local path
async function downloadFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download: ${url}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(destPath, buffer);
}

// Generate intro clip with logo and title (5 seconds)
async function generateIntro(
  tempDir: string,
  logoPath: string,
  title: string
): Promise<string> {
  const introPath = path.join(tempDir, "intro.mp4");
  
  // Create a 5-second intro with logo centered and title below
  // Using white background, logo centered, title in Hebrew
  const cmd = `ffmpeg -y -f lavfi -i color=c=white:s=1080x1920:d=5 -i "${logoPath}" \
    -filter_complex "[1:v]scale=400:-1[logo];[0:v][logo]overlay=(W-w)/2:(H-h)/2-100[v];[v]drawtext=text='${title}':fontsize=60:fontcolor=black:x=(w-text_w)/2:y=(h/2)+150:fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf" \
    -c:v libx264 -t 5 -pix_fmt yuv420p "${introPath}"`;
  
  await execAsync(cmd);
  return introPath;
}

// Generate outro clip with logo on white background (5 seconds)
async function generateOutro(
  tempDir: string,
  logoPath: string
): Promise<string> {
  const outroPath = path.join(tempDir, "outro.mp4");
  
  // Create a 5-second outro with logo centered on white background
  const cmd = `ffmpeg -y -f lavfi -i color=c=white:s=1080x1920:d=5 -i "${logoPath}" \
    -filter_complex "[1:v]scale=500:-1[logo];[0:v][logo]overlay=(W-w)/2:(H-h)/2" \
    -c:v libx264 -t 5 -pix_fmt yuv420p "${outroPath}"`;
  
  await execAsync(cmd);
  return outroPath;
}

// Process a single image into a 2-second video clip (vertical 9:16)
async function processImage(
  imagePath: string,
  outputPath: string,
  duration: number = 2
): Promise<void> {
  // Scale and crop to 1080x1920 (9:16 vertical), then create video
  const cmd = `ffmpeg -y -loop 1 -i "${imagePath}" \
    -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
    -c:v libx264 -t ${duration} -pix_fmt yuv420p "${outputPath}"`;
  
  await execAsync(cmd);
}

// Process a video clip (speed up 10x, convert to vertical)
async function processVideo(
  videoPath: string,
  outputPath: string,
  speedFactor: number = 10
): Promise<void> {
  // Speed up video 10x and convert to vertical format
  const cmd = `ffmpeg -y -i "${videoPath}" \
    -vf "setpts=PTS/${speedFactor},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
    -an -c:v libx264 -pix_fmt yuv420p "${outputPath}"`;
  
  await execAsync(cmd);
}

// Add watermark to a video
async function addWatermark(
  videoPath: string,
  logoPath: string,
  outputPath: string
): Promise<void> {
  // Add logo as watermark in bottom-right corner with transparency
  const cmd = `ffmpeg -y -i "${videoPath}" -i "${logoPath}" \
    -filter_complex "[1:v]scale=100:-1,format=rgba,colorchannelmixer=aa=0.5[logo];[0:v][logo]overlay=W-w-20:H-h-20" \
    -c:v libx264 -pix_fmt yuv420p "${outputPath}"`;
  
  await execAsync(cmd);
}

// Concatenate video clips with transitions
async function concatenateWithTransitions(
  tempDir: string,
  clipPaths: string[],
  outputPath: string
): Promise<void> {
  if (clipPaths.length === 0) {
    throw new Error("No clips to concatenate");
  }

  if (clipPaths.length === 1) {
    await fs.copyFile(clipPaths[0], outputPath);
    return;
  }

  // Create a file list for concat
  const listPath = path.join(tempDir, "clips.txt");
  const listContent = clipPaths.map((p) => `file '${p}'`).join("\n");
  await fs.writeFile(listPath, listContent);

  // Simple concatenation (xfade transitions are complex, using simple concat for reliability)
  const cmd = `ffmpeg -y -f concat -safe 0 -i "${listPath}" -c:v libx264 -pix_fmt yuv420p "${outputPath}"`;
  await execAsync(cmd);
}

// Add background music to video
async function addMusic(
  videoPath: string,
  musicPath: string,
  outputPath: string
): Promise<void> {
  // Get video duration
  const { stdout } = await execAsync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`
  );
  const videoDuration = parseFloat(stdout.trim());

  // Add music, loop if needed, and fade out at the end
  const cmd = `ffmpeg -y -i "${videoPath}" -stream_loop -1 -i "${musicPath}" \
    -filter_complex "[1:a]afade=t=out:st=${videoDuration - 2}:d=2[a]" \
    -map 0:v -map "[a]" -c:v copy -c:a aac -shortest "${outputPath}"`;
  
  await execAsync(cmd);
}

// Main video generation function
export async function generateHighlightVideo(
  config: VideoConfig
): Promise<VideoResult> {
  const tempDir = await createTempDir();
  
  try {
    const maxDuration = config.maxDuration || 60;
    const clipPaths: string[] = [];
    
    // Download logo
    const logoPath = path.join(tempDir, "logo.png");
    await downloadFile(config.logoUrl, logoPath);
    
    // Generate intro (5 seconds)
    const introPath = await generateIntro(tempDir, logoPath, config.title);
    clipPaths.push(introPath);
    let totalDuration = 5;
    
    // Process media items
    let clipIndex = 0;
    for (const item of config.mediaItems) {
      if (totalDuration >= maxDuration - 5) break; // Reserve 5 seconds for outro
      
      const itemPath = path.join(tempDir, `item_${clipIndex}.${item.type === "video" ? "mp4" : "jpg"}`);
      const clipPath = path.join(tempDir, `clip_${clipIndex}.mp4`);
      
      // Download the media file
      const sourceUrl = item.localUri || item.uri;
      if (sourceUrl.startsWith("http")) {
        await downloadFile(sourceUrl, itemPath);
      } else {
        // Local file - copy it
        await fs.copyFile(sourceUrl, itemPath);
      }
      
      if (item.type === "image") {
        await processImage(itemPath, clipPath, 2);
        totalDuration += 2;
      } else {
        // Video - speed up 10x
        await processVideo(itemPath, clipPath, 10);
        // Get the resulting duration
        const { stdout } = await execAsync(
          `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${clipPath}"`
        );
        totalDuration += parseFloat(stdout.trim()) || 0;
      }
      
      clipPaths.push(clipPath);
      clipIndex++;
    }
    
    // Generate outro (5 seconds)
    const outroPath = await generateOutro(tempDir, logoPath);
    clipPaths.push(outroPath);
    totalDuration += 5;
    
    // Concatenate all clips
    const concatenatedPath = path.join(tempDir, "concatenated.mp4");
    await concatenateWithTransitions(tempDir, clipPaths, concatenatedPath);
    
    // Add watermark
    const watermarkedPath = path.join(tempDir, "watermarked.mp4");
    await addWatermark(concatenatedPath, logoPath, watermarkedPath);
    
    // Add music if provided
    let finalPath = watermarkedPath;
    if (config.musicUrl) {
      const musicPath = path.join(tempDir, "music.mp3");
      await downloadFile(config.musicUrl, musicPath);
      finalPath = path.join(tempDir, "final.mp4");
      await addMusic(watermarkedPath, musicPath, finalPath);
    }
    
    // Upload to storage
    const videoBuffer = await fs.readFile(finalPath);
    const videoKey = `videos/${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`;
    const { url: videoUrl } = await storagePut(videoKey, videoBuffer, "video/mp4");
    
    // Cleanup temp directory
    await fs.rm(tempDir, { recursive: true, force: true });
    
    return {
      success: true,
      videoUrl,
      duration: totalDuration,
    };
  } catch (error) {
    // Cleanup on error
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {}
    
    console.error("Video generation error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Get video duration
export async function getVideoDuration(videoPath: string): Promise<number> {
  const { stdout } = await execAsync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`
  );
  return parseFloat(stdout.trim()) || 0;
}
