import { z } from "zod";

/**
 * Strips ASCII control characters and trims surrounding whitespace.
 */
export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export const SessionCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/, "Invalid class room code format");

export const DeviceIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{8,64}$/, "Invalid device identifier");

export const TopicInputSchema = z.object({
  title: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(2, "Topic name must be at least 2 characters").max(80, "Topic name max 80 characters")),
  hint: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(160, "Topic hint max 160 characters"))
    .optional(),
});

export const CreateSessionSchema = z.object({
  subject: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(2, "Subject name must be at least 2 characters").max(80, "Subject max 80 characters")),
  teachingMode: z.enum(["board", "projector"]),
  smallRoomScaling: z.boolean().optional().default(false),
  topics: z
    .array(TopicInputSchema)
    .min(1, "Provide at least 1 topic")
    .max(10, "Maximum 10 topics allowed"),
});

export const UpdateModeSchema = z.object({
  teachingMode: z.enum(["board", "projector"]).optional(),
  smallRoomScaling: z.boolean().optional(),
});

export const JoinSessionSchema = z.object({
  deviceId: DeviceIdSchema,
});

export const SubmitSignalSchema = z.object({
  deviceId: DeviceIdSchema,
  signal: z.enum(["lost", "fast", "example"]),
  topicIndex: z.number().int().min(0).max(9),
});

export const CheckInSchema = z.object({
  action: z.enum(["auto", "pause_example", "advance_and_flag"]).default("auto"),
});

export const ExitCheckVoteSchema = z.object({
  deviceId: DeviceIdSchema,
  choice: z.union([z.literal("clear"), z.number().int().min(0).max(9)]),
});

export const StudyGuideRequestSchema = z.object({
  subject: z.string().transform(sanitizeText).pipe(z.string().min(2).max(80)),
  topic: z.string().transform(sanitizeText).pipe(z.string().min(2).max(80)),
  topicHint: z.string().transform(sanitizeText).pipe(z.string().max(160)).optional(),
  signalKind: z.enum(["lost", "fast", "example"]).optional(),
});

export const RecapPlanRequestSchema = z.object({
  code: SessionCodeSchema,
});

export const DemoAuthSchema = z.object({
  password: z.string().min(1, "Password is required").max(128, "Password too long"),
});

export const DemoActionSchema = z.object({
  code: SessionCodeSchema,
  action: z.enum([
    "join_25",
    "confused_1",
    "confused_5",
    "fast_5",
    "example_5",
    "simulate_exit_check",
    "reset_current_topic",
  ]),
});
