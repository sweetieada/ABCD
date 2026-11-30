import { collection, doc, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { z } from "zod";
import { getFirestoreDb } from "@/lib/firebase/client";
import { documentIdSchema } from "@/lib/firestore/schemas";

const quizAnswerSchema = z.object({
  cardId: documentIdSchema,
  correct: z.boolean(),
  answer: z.string().max(500),
  responseTimeMs: z.number().int().min(0).max(3_600_000),
});

export type QuizAnswerInput = z.infer<typeof quizAnswerSchema>;
export type QuizMode = "multiple-choice" | "spelling" | "sentence" | "listening";

const quizSessionSchema = z.object({
  mode: z.enum(["multiple-choice", "spelling", "sentence", "listening"]),
  deckId: documentIdSchema.optional(),
  total: z.number().int().min(1).max(50),
  correct: z.number().int().min(0).max(50),
  startedAt: z.date(),
  answers: z.array(quizAnswerSchema).min(1).max(50),
});

export async function saveQuizSession(
  uid: string,
  input: {
    mode: QuizMode;
    deckId?: string;
    total: number;
    correct: number;
    startedAt: Date;
    answers: QuizAnswerInput[];
  },
) {
  if (!documentIdSchema.safeParse(uid).success) throw new Error("使用者識別資料無效。");
  const parsed = quizSessionSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "測驗紀錄資料無效。");
  const database = getFirestoreDb();
  const sessionRef = doc(collection(database, "users", uid, "quizSessions"));
  const batch = writeBatch(database);
  batch.set(sessionRef, {
    mode: parsed.data.mode,
    ...(parsed.data.deckId ? { deckId: parsed.data.deckId } : {}),
    total: parsed.data.total,
    correct: parsed.data.correct,
    startedAt: Timestamp.fromDate(parsed.data.startedAt),
    completedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  for (const answer of parsed.data.answers) {
    const answerRef = doc(collection(sessionRef, "answers"));
    batch.set(answerRef, {
      ...answer,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return sessionRef.id;
}
