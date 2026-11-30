import {
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from "firebase/firestore";
import { z } from "zod";
import { cardInputSchema, documentIdSchema } from "@/lib/firestore/schemas";

export const FIRESTORE_BATCH_SIZE = 450;

export type ValidatedCardInput = z.infer<typeof cardInputSchema>;

export function assertDocumentIds(ids: string[], errorMessage: string) {
  if (!ids.every((id) => documentIdSchema.safeParse(id).success)) {
    throw new Error(errorMessage);
  }
}

export function normalizeWordKey(word: string) {
  return word.trim().toLocaleLowerCase("en-US");
}

export function buildInitialCardDocument(deckId: string, card: ValidatedCardInput) {
  return {
    ...card,
    meaningZh: card.meaningZh ?? card.back,
    fsrs: {
      due: Timestamp.fromDate(new Date()),
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      learningSteps: 0,
      repetitions: 0,
      lapses: 0,
      state: 0,
    },
    deckId,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueAt: serverTimestamp(),
    deleting: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function commitBatchDeletes(
  database: Firestore,
  references: DocumentReference[],
) {
  for (let offset = 0; offset < references.length; offset += FIRESTORE_BATCH_SIZE) {
    const batch = writeBatch(database);
    for (const reference of references.slice(offset, offset + FIRESTORE_BATCH_SIZE)) {
      batch.delete(reference);
    }
    await batch.commit();
  }
}
