import { z } from "zod";

const isoUrl = z.string().url().startsWith("https://", {
  message: "Media URLs must be HTTPS",
});

const threadsTextPayload = z.object({
  media_type: z.literal("TEXT"),
  text: z.string().min(1).max(500),
});

const threadsImagePayload = z.object({
  media_type: z.literal("IMAGE"),
  image_url: isoUrl,
  text: z.string().max(500).optional(),
});

const threadsVideoPayload = z.object({
  media_type: z.literal("VIDEO"),
  video_url: isoUrl,
  text: z.string().max(500).optional(),
});

const threadsCarouselItem = z.discriminatedUnion("media_type", [
  z.object({ media_type: z.literal("IMAGE"), image_url: isoUrl }),
  z.object({ media_type: z.literal("VIDEO"), video_url: isoUrl }),
]);

const threadsCarouselPayload = z.object({
  media_type: z.literal("CAROUSEL"),
  text: z.string().max(500).optional(),
  children: z.array(threadsCarouselItem).min(2).max(20),
});

export const threadsPayloadSchema = z.discriminatedUnion("media_type", [
  threadsTextPayload,
  threadsImagePayload,
  threadsVideoPayload,
  threadsCarouselPayload,
]);

const igFeedImagePayload = z.object({
  media_type: z.literal("IMAGE"),
  image_url: isoUrl,
  caption: z.string().max(2200).optional(),
});

const igReelsPayload = z.object({
  media_type: z.literal("REELS"),
  video_url: isoUrl,
  caption: z.string().max(2200).optional(),
  share_to_feed: z.boolean().default(true),
  cover_url: isoUrl.optional(),
});

const igStoriesPayload = z.object({
  media_type: z.literal("STORIES"),
  image_url: isoUrl.optional(),
  video_url: isoUrl.optional(),
}).refine((p) => Boolean(p.image_url) !== Boolean(p.video_url), {
  message: "Stories requires exactly one of image_url or video_url",
});

const igCarouselItem = z.discriminatedUnion("media_type", [
  z.object({ media_type: z.literal("IMAGE"), image_url: isoUrl }),
  z.object({ media_type: z.literal("VIDEO"), video_url: isoUrl }),
]);

const igCarouselPayload = z.object({
  media_type: z.literal("CAROUSEL"),
  caption: z.string().max(2200).optional(),
  children: z.array(igCarouselItem).min(2).max(10),
});

export const instagramPayloadSchema = z.union([
  igFeedImagePayload,
  igReelsPayload,
  igStoriesPayload,
  igCarouselPayload,
]);

export const publishTargetSchema = z.discriminatedUnion("platform", [
  z.object({
    platform: z.literal("threads"),
    account_id: z.string().min(1).optional(),
    payload: threadsPayloadSchema,
  }),
  z.object({
    platform: z.literal("instagram"),
    account_id: z.string().min(1).optional(),
    payload: instagramPayloadSchema,
  }),
]);

export const publishJobSchema = z.object({
  job_id: z.string().min(1),
  scheduled_at: z.string().datetime({ offset: true }).optional(),
  approval: z
    .object({
      required: z.boolean().default(true),
      approved_by: z.string().nullable().default(null),
      approved_at: z.string().datetime({ offset: true }).nullable().default(null),
    })
    .default({ required: true, approved_by: null, approved_at: null }),
  targets: z.array(publishTargetSchema).min(1),
});

export type ThreadsPayload = z.infer<typeof threadsPayloadSchema>;
export type InstagramPayload = z.infer<typeof instagramPayloadSchema>;
export type PublishTarget = z.infer<typeof publishTargetSchema>;
export type PublishJob = z.infer<typeof publishJobSchema>;

export type PublishResult =
  | { platform: "threads" | "instagram"; status: "published"; media_id: string }
  | { platform: "threads" | "instagram"; status: "dry_run"; planned_calls: unknown[] }
  | { platform: "threads" | "instagram"; status: "failed"; error: string; details?: unknown };
