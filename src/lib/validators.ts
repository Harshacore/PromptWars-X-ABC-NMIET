import { z } from "zod";
import type { LectureButtonPreset, LectureType } from "./types";

/**
 * Strips ASCII control characters and trims surrounding whitespace.
 */
export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

/**
 * Sanitizes untrusted subject/topic/hint strings before placing them into LLM prompts
 * to prevent prompt injection and control-token smuggling.
 */
export function sanitizePromptField(value: string, maxLength = 80): string {
  const cleaned = sanitizeText(value)
    .replace(/[`<>{}[\]]/g, "")
    .replace(/\b(ignore\s+(all\s+)?previous(\s+instructions?)?|(system|assistant|developer)\s*:)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, maxLength);
}

export const LECTURE_PRESETS: Record<LectureType, LectureButtonPreset[]> = {
  normal: [
    {
      kind: "lost",
      label: "I'm Lost",
      subtitle: "Wait — I need this step re-explained simply",
      tone: "rose",
    },
    {
      kind: "fast",
      label: "Too Fast",
      subtitle: "Slow down the pace slightly before moving on",
      tone: "amber",
    },
    {
      kind: "example",
      label: "Need Example",
      subtitle: "Show one concrete numerical or code walkthrough",
      tone: "indigo",
    },
  ],
  coding: [
    {
      kind: "lost",
      label: "Text Too Small",
      subtitle: "Zoom in editor font or terminal output",
      tone: "rose",
    },
    {
      kind: "fast",
      label: "Scroll Back Up",
      subtitle: "Hold on — let us see the lines above",
      tone: "amber",
    },
    {
      kind: "example",
      label: "Explain That Line",
      subtitle: "Walk through what this line/function does",
      tone: "indigo",
    },
  ],
  revision: [
    {
      kind: "example",
      label: "Need Another Example",
      subtitle: "Walk through one more exam-style variation",
      tone: "indigo",
    },
    {
      kind: "lost",
      label: "Explain Formula",
      subtitle: "Break down the variables & when to apply it",
      tone: "amber",
    },
    {
      kind: "got_it",
      label: "Got It",
      subtitle: "Clear on this concept — ready for the next one",
      tone: "emerald",
    },
  ],
};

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

export const AutoRulesSchema = z
  .object({
    autoPauseNudge: z.boolean().default(true),
    autoPushStudyCard: z.boolean().default(true),
  })
  .default({ autoPauseNudge: true, autoPushStudyCard: true });

export const CreateSessionSchema = z.object({
  subject: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(2, "Subject name must be at least 2 characters").max(80, "Subject max 80 characters")),
  teachingMode: z.enum(["board", "projector"]),
  lectureType: z.enum(["normal", "coding", "revision"]).optional().default("normal"),
  autoRules: AutoRulesSchema.optional(),
  smallRoomScaling: z.boolean().optional().default(false),
  topics: z
    .array(TopicInputSchema)
    .min(1, "Provide at least 1 topic")
    .max(10, "Maximum 10 topics allowed"),
});

export const UpdateModeSchema = z.object({
  teachingMode: z.enum(["board", "projector"]).optional(),
  lectureType: z.enum(["normal", "coding", "revision"]).optional(),
  smallRoomScaling: z.boolean().optional(),
  autoRules: z
    .object({
      autoPauseNudge: z.boolean().optional(),
      autoPushStudyCard: z.boolean().optional(),
    })
    .optional(),
});

export const JoinSessionSchema = z.object({
  deviceId: DeviceIdSchema,
});

export const SubmitSignalSchema = z.object({
  deviceId: DeviceIdSchema,
  signal: z.enum(["lost", "fast", "example", "got_it"]),
  topicIndex: z.number().int().min(0).max(9),
});

export const CheckInSchema = z.object({
  action: z.enum(["auto", "pause_example", "advance_and_flag"]).default("auto"),
});

export const QuickCheckVoteSchema = z.object({
  deviceId: DeviceIdSchema,
  topicIndex: z.number().int().min(0).max(9),
  selectedIndex: z.number().int().min(0).max(3),
});

export const ExitCheckVoteSchema = z.object({
  deviceId: DeviceIdSchema,
  choice: z.union([z.literal("clear"), z.number().int().min(0).max(9)]),
});

export const StudyGuideRequestSchema = z.object({
  subject: z.string().transform(sanitizeText).pipe(z.string().min(2).max(80)),
  topic: z.string().transform(sanitizeText).pipe(z.string().min(2).max(80)),
  topicHint: z.string().transform(sanitizeText).pipe(z.string().max(160)).optional(),
  signalKind: z.enum(["lost", "fast", "example", "got_it"]).optional(),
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
