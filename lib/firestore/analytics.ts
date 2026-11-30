import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { Timestamp } from "firebase/firestore";
import { z } from "zod";
import { getFirestoreDb } from "@/lib/firebase/client";
import { documentIdSchema } from "@/lib/firestore/schemas";

const quizResultSchema = z.object({
  mode: z.enum(["multiple-choice", "spelling", "sentence", "listening"]),
  total: z.number().int().min(1),
  correct: z.number().int().min(0),
  completedAt: z.instanceof(Timestamp),
});

const quizAnswerResultSchema = z.object({
  cardId: documentIdSchema,
  correct: z.boolean(),
  answer: z.string(),
  responseTimeMs: z.number(),
});

export async function listQuizResults(uid: string) {
  if (!documentIdSchema.safeParse(uid).success) throw new Error("使用者識別資料無效。");
  const sessions = await getDocs(query(
    collection(getFirestoreDb(), "users", uid, "quizSessions"),
    orderBy("completedAt", "desc"),
  ));
  const answersBySession = await Promise.all(sessions.docs.map(async (session) => {
    const answers = await getDocs(collection(session.ref, "answers"));
    return answers.docs.map((answer) => {
      const parsed = quizAnswerResultSchema.safeParse(answer.data());
      if (!parsed.success) throw new Error("測驗作答資料格式不正確。");
      return { sessionId: session.id, ...parsed.data };
    });
  }));
  return {
    sessions: sessions.docs.map((session) => {
      const parsed = quizResultSchema.safeParse(session.data());
      if (!parsed.success) throw new Error("測驗紀錄資料格式不正確。");
      return {
        id: session.id,
        mode: parsed.data.mode,
        total: parsed.data.total,
        correct: parsed.data.correct,
        completedAt: parsed.data.completedAt.toDate(),
      };
    }),
    answers: answersBySession.flat(),
  };
}
