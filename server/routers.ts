import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { generateHighlightVideo } from "./video-processor";
import { storagePut } from "./storage";

// Schema for media items
const mediaItemSchema = z.object({
  uri: z.string(),
  localUri: z.string().optional(),
  type: z.enum(["image", "video"]),
  duration: z.number().optional(),
});

// Schema for video generation request
const generateVideoSchema = z.object({
  title: z.string().min(1).max(100),
  mediaItems: z.array(mediaItemSchema).min(1).max(50),
  logoUrl: z.string().url(),
  musicUrl: z.string().url().optional(),
  maxDuration: z.number().min(10).max(120).optional().default(60),
});

// Schema for file upload
const uploadFileSchema = z.object({
  fileName: z.string(),
  fileData: z.string(), // Base64 encoded
  mimeType: z.string(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // Video processing routes
  video: router({
    // Generate highlight video
    generate: publicProcedure
      .input(generateVideoSchema)
      .mutation(async ({ input }) => {
        console.log("Starting video generation:", input.title);
        
        const result = await generateHighlightVideo({
          title: input.title,
          mediaItems: input.mediaItems,
          logoUrl: input.logoUrl,
          musicUrl: input.musicUrl,
          maxDuration: input.maxDuration,
        });

        if (!result.success) {
          throw new Error(result.error || "Video generation failed");
        }

        return {
          success: true,
          videoUrl: result.videoUrl,
          duration: result.duration,
        };
      }),

    // Upload media file (images/videos) to storage
    uploadMedia: publicProcedure
      .input(uploadFileSchema)
      .mutation(async ({ input }) => {
        const { fileName, fileData, mimeType } = input;
        
        // Decode base64
        const buffer = Buffer.from(fileData, "base64");
        
        // Generate unique key
        const ext = fileName.split(".").pop() || "bin";
        const key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        
        // Upload to storage
        const { url } = await storagePut(key, buffer, mimeType);
        
        return {
          success: true,
          url,
          key,
        };
      }),

    // Health check for video processing
    health: publicProcedure.query(() => {
      return {
        status: "ok",
        ffmpeg: true,
        timestamp: new Date().toISOString(),
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;
