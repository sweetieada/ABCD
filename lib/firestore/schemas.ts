import { Timestamp } from "firebase/firestore";
import { z } from "zod";

export const documentIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

export const profileInputSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "顯示名稱不可空白。")
    .max(80, "顯示名稱不可超過 80 個字元。"),
});

export const deckInputSchema = z.object({
  name: z.string().trim().min(1, "牌組名稱不可空白。").max(120, "牌組名稱不可超過 120 個字元。"),
  description: z.string().trim().max(1000, "牌組描述不可超過 1000 個字元。"),
  category: z.enum(["general", "business", "exam"]).optional().default("general"),
});

export const cardInputSchema = z.object({
  front: z.string().trim().min(1, "卡片正面不可空白。").max(5000, "卡片正面不可超過 5000 個字元。"),
  back: z.string().trim().min(1, "卡片背面不可空白。").max(5000, "卡片背面不可超過 5000 個字元。"),
  partOfSpeech: z.string().trim().min(1, "詞性不可空白。").max(40),
  meaningZh: z.string().trim().max(1000).optional(),
  exampleEn: z.string().trim().max(1000).optional().default(""),
  exampleZh: z.string().trim().max(1000).optional().default(""),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(12).optional().default([]),
  difficulty: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional().default("B1"),
  category: z.enum(["general", "business", "exam"]).optional().default("general"),
  favorite: z.boolean().optional().default(false),
});

export const cardUpdateSchema = z.object({
  front: z.string().trim().min(1).max(5000).optional(),
  back: z.string().trim().min(1).max(5000).optional(),
  partOfSpeech: z.string().trim().min(1, "詞性不可空白。").max(40).optional(),
  meaningZh: z.string().trim().max(1000).optional(),
  exampleEn: z.string().trim().max(1000).optional(),
  exampleZh: z.string().trim().max(1000).optional(),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
  difficulty: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  category: z.enum(["general", "business", "exam"]).optional(),
  favorite: z.boolean().optional(),
}).refine(
  (value) => Object.keys(value).length > 0,
  "至少需要提供一個要更新的卡片欄位。",
);

export const reviewGradeSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const cardScheduleSchema = z.object({
  easeFactor: z.number().min(1.3).max(5),
  intervalDays: z.number().int().min(0).max(36500),
  repetitions: z.number().int().min(0).max(10000),
  dueAt: z.date(),
});

export const storedDeckSchema = z
  .object({
    name: z.string().min(1).max(120),
    description: z.string().max(1000),
    category: z.enum(["general", "business", "exam"]).optional(),
    seedVersion: z.number().int().nonnegative().optional(),
    deleting: z.boolean(),
    createdAt: z.instanceof(Timestamp),
    updatedAt: z.instanceof(Timestamp),
  })
  .strict();

export const storedCardSchema = z
  .object({
    deckId: documentIdSchema,
    front: z.string().min(1).max(5000),
    back: z.string().min(1).max(5000),
    partOfSpeech: z.string().max(40).optional(),
    phonetic: z.string().max(80).optional(),
    meaningZh: z.string().max(1000).optional(),
    exampleEn: z.string().max(1000).optional(),
    exampleZh: z.string().max(1000).optional(),
    synonyms: z.array(z.string().min(1).max(80)).max(12).optional(),
    difficulty: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
    category: z.enum(["general", "business", "exam"]).optional(),
    favorite: z.boolean().optional(),
    fsrs: z.object({
      due: z.instanceof(Timestamp),
      stability: z.number().min(0),
      difficulty: z.number().min(0).max(10),
      elapsedDays: z.number().min(0),
      scheduledDays: z.number().min(0),
      learningSteps: z.number().int().min(0),
      repetitions: z.number().int().min(0),
      lapses: z.number().int().min(0),
      state: z.number().int().min(0).max(3),
      lastReview: z.instanceof(Timestamp).optional(),
    }).optional(),
    easeFactor: z.number().min(1.3).max(5),
    intervalDays: z.number().int().min(0).max(36500),
    repetitions: z.number().int().min(0).max(10000),
    dueAt: z.instanceof(Timestamp),
    deleting: z.boolean(),
    createdAt: z.instanceof(Timestamp),
    updatedAt: z.instanceof(Timestamp),
  })
  .strict();

export const storedReviewSchema = z
  .object({
    grade: reviewGradeSchema,
    reviewedAt: z.instanceof(Timestamp),
    rating: z.enum(["again", "hard", "good"]).optional(),
    scheduledAt: z.instanceof(Timestamp).optional(),
    quizSessionId: documentIdSchema.optional(),
  })
  .strict();
