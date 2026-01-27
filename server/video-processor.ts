import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { storagePut } from "./storage";

const execAsync = promisify(exec);

// Available xfade transitions in FFmpeg
const XFADE_TRANSITIONS = [
  "fade",
  "fadeblack",
  "fadewhite",
  "slideleft",
  "slideright",
  "slideup",
  "slidedown",
  "circlecrop",
  "rectcrop",
  "circleopen",
  "circleclose",
  "dissolve",
  "pixelize",
  "wipeleft",
  "wiperight",
  "wipeup",
  "wipedown",
  "radial",
  "smoothleft",
  "smoothright",
  "smoothup",
  "smoothdown",
  "hlslice",
  "hrslice",
  "vuslice",
  "vdslice",
  "hblur",
  "zoomin",
];

// Map app transition names to FFmpeg xfade transitions
const TRANSITION_MAP: Record<string, string> = {
  "random": "random",
  "fade": "fade",
  "slideLeft": "slideleft",
  "slideRight": "slideright",
  "slideUp": "slideup",
  "slideDown": "slidedown",
  "zoomIn": "zoomin",
  "zoomOut": "circleclose",
  "wipeLeft": "wipeleft",
  "wipeRight": "wiperight",
  "dissolve": "dissolve",
};

// Get a random transition
function getRandomTransition(): string {
  return XFADE_TRANSITIONS[Math.floor(Math.random() * XFADE_TRANSITIONS.length)];
}

// Get transition for a media item (custom or random)
function getTransitionForItem(transition?: string): string {
  if (!transition || transition === "random") {
    return getRandomTransition();
  }
  return TRANSITION_MAP[transition] || getRandomTransition();
}

interface MediaItem {
  uri: string;
  localUri?: string;
  type: "image" | "video";
  duration?: number;
  transition?: string; // Custom transition for this item
}

interface VideoConfig {
  title: string;
  mediaItems: MediaItem[];
  logoUrl: string;
  musicUrl?: string;
  maxDuration?: number; // Default 75 seconds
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
    -c:v libx264 -t 5 -pix_fmt yuv420p -r 30 "${introPath}"`;
  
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
    -c:v libx264 -t 5 -pix_fmt yuv420p -r 30 "${outroPath}"`;
  
  await execAsync(cmd);
  return outroPath;
}

// Process a single image into a video clip (vertical 9:16)
// Duration includes transition time (0.5s at end)
async function processImage(
  imagePath: string,
  outputPath: string,
  duration: number = 2.5 // 2 seconds visible + 0.5 for transition overlap
): Promise<void> {
  // Scale and crop to 1080x1920 (9:16 vertical), then create video
  const cmd = `ffmpeg -y -loop 1 -i "${imagePath}" \
    -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
    -c:v libx264 -t ${duration} -pix_fmt yuv420p -r 30 "${outputPath}"`;
  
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
    -an -c:v libx264 -pix_fmt yuv420p -r 30 "${outputPath}"`;
  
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

// Get video duration using ffprobe
async function getClipDuration(clipPath: string): Promise<number> {
  const { stdout } = await execAsync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${clipPath}"`
  );
  return parseFloat(stdout.trim()) || 0;
}

// Concatenate two clips with a specified xfade transition
async function xfadeTransition(
  clip1Path: string,
  clip2Path: string,
  outputPath: string,
  transitionDuration: number = 0.5,
  transitionType?: string
): Promise<void> {
  const clip1Duration = await getClipDuration(clip1Path);
  const offset = Math.max(0, clip1Duration - transitionDuration);
  const transition = getTransitionForItem(transitionType);
  
  console.log(`Applying transition: ${transition} at offset ${offset}s`);
  
  const cmd = `ffmpeg -y -i "${clip1Path}" -i "${clip2Path}" \
    -filter_complex "[0:v][1:v]xfade=transition=${transition}:duration=${transitionDuration}:offset=${offset}[v]" \
    -map "[v]" -c:v libx264 -pix_fmt yuv420p "${outputPath}"`;
  
  await execAsync(cmd);
}

// Concatenate video clips with custom transitions per item
async function concatenateWithTransitions(
  tempDir: string,
  clipPaths: string[],
  transitions: (string | undefined)[],
  outputPath: string
): Promise<void> {
  if (clipPaths.length === 0) {
    throw new Error("No clips to concatenate");
  }

  if (clipPaths.length === 1) {
    await fs.copyFile(clipPaths[0], outputPath);
    return;
  }

  // Apply xfade transitions sequentially
  let currentPath = clipPaths[0];
  
  for (let i = 1; i < clipPaths.length; i++) {
    const nextClip = clipPaths[i];
    const tempOutput = path.join(tempDir, `merged_${i}.mp4`);
    // Use the transition from the previous clip (the one transitioning OUT)
    const transitionType = transitions[i - 1];
    
    try {
      await xfadeTransition(currentPath, nextClip, tempOutput, 0.5, transitionType);
      currentPath = tempOutput;
    } catch (err) {
      console.error(`Transition failed for clip ${i}, using simple concat:`, err);
      // Fallback to simple concat if xfade fails
      const listPath = path.join(tempDir, `fallback_${i}.txt`);
      await fs.writeFile(listPath, `file '${currentPath}'\nfile '${nextClip}'`);
      await execAsync(`ffmpeg -y -f concat -safe 0 -i "${listPath}" -c:v libx264 -pix_fmt yuv420p "${tempOutput}"`);
      currentPath = tempOutput;
    }
  }
  
  // Copy final result to output path
  await fs.copyFile(currentPath, outputPath);
}

// Simple concatenation fallback (no transitions)
async function concatenateSimple(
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
  const videoDuration = await getClipDuration(videoPath);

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
    const maxDuration = config.maxDuration || 75;
    const clipPaths: string[] = [];
    
    // Download logo
    const logoPath = path.join(tempDir, "logo.png");
    await downloadFile(config.logoUrl, logoPath);
    
    // Generate intro (5 seconds)
    console.log("Generating intro...");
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
      console.log(`Processing media item ${clipIndex + 1}: ${item.type}`);
      
      if (sourceUrl.startsWith("http")) {
        await downloadFile(sourceUrl, itemPath);
      } else {
        // Local file - copy it
        await fs.copyFile(sourceUrl, itemPath);
      }
      
      if (item.type === "image") {
        // 2.5 seconds to allow for 0.5s transition overlap
        await processImage(itemPath, clipPath, 2.5);
        totalDuration += 2; // Effective duration after transition
      } else {
        // Video - speed up 10x
        await processVideo(itemPath, clipPath, 10);
        // Get the resulting duration
        const clipDuration = await getClipDuration(clipPath);
        totalDuration += clipDuration;
      }
      
      clipPaths.push(clipPath);
      clipIndex++;
    }
    
    // Generate outro (5 seconds)
    console.log("Generating outro...");
    const outroPath = await generateOutro(tempDir, logoPath);
    clipPaths.push(outroPath);
    totalDuration += 5;
    
    // Collect transitions for each clip
    const transitions: (string | undefined)[] = [undefined]; // Intro has no custom transition
    for (const item of config.mediaItems) {
      transitions.push(item.transition);
    }
    // Outro transition (random)
    transitions.push(undefined);
    
    // Concatenate all clips with custom transitions
    console.log("Applying transitions...");
    const concatenatedPath = path.join(tempDir, "concatenated.mp4");
    
    try {
      await concatenateWithTransitions(tempDir, clipPaths, transitions, concatenatedPath);
    } catch (err) {
      console.error("Transitions failed, using simple concat:", err);
      await concatenateSimple(tempDir, clipPaths, concatenatedPath);
    }
    
    // Add watermark
    console.log("Adding watermark...");
    const watermarkedPath = path.join(tempDir, "watermarked.mp4");
    await addWatermark(concatenatedPath, logoPath, watermarkedPath);
    
    // Add music if provided
    let finalPath = watermarkedPath;
    if (config.musicUrl) {
      console.log("Adding music...");
      const musicPath = path.join(tempDir, "music.mp3");
      await downloadFile(config.musicUrl, musicPath);
      finalPath = path.join(tempDir, "final.mp4");
      await addMusic(watermarkedPath, musicPath, finalPath);
    }
    
    // Upload to storage
    console.log("Uploading final video...");
    const videoBuffer = await fs.readFile(finalPath);
    const videoKey = `videos/${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`;
    const { url: videoUrl } = await storagePut(videoKey, videoBuffer, "video/mp4");
    
    // Cleanup temp directory
    await fs.rm(tempDir, { recursive: true, force: true });
    
    console.log("Video generation complete!");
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

// Get video duration (exported for external use)
export async function getVideoDuration(videoPath: string): Promise<number> {
  return getClipDuration(videoPath);
}

// Export available transitions for reference
export const availableTransitions = XFADE_TRANSITIONS;
