import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { z } from "zod";
import bundledTopics from "@/lib/firestore/topic-vocabulary.json";
import { getFirestoreDb } from "@/lib/firebase/client";
import { cardInputSchema, documentIdSchema } from "@/lib/firestore/schemas";
import type { VocabularyCardInput } from "@/types/models";

const catalogCardSchema = z.object({
  front: z.string().trim().min(1).max(100),
  back: z.string().trim().min(1).max(300),
  partOfSpeech: z.string().trim().min(1).max(40),
  difficulty: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  category: z.enum(["general", "business", "exam"]),
});

const topicSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  description: z.string().max(500),
  difficulty: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  category: z.enum(["general", "business", "exam"]),
  cards: z.array(catalogCardSchema).length(50),
  version: z.literal(1),
});

const topicListSchema = z.array(topicSchema).length(100);

export type VocabularyTopic = z.infer<typeof topicSchema>;

function catalogCollection(uid: string) {
  return collection(getFirestoreDb(), "users", uid, "vocabularyCatalog");
}

export async function listVocabularyTopics(uid: string): Promise<VocabularyTopic[]> {
  const parsedUid = documentIdSchema.safeParse(uid);
  if (!parsedUid.success) throw new Error("使用者識別資料無效。");

  const database = getFirestoreDb();
  const reference = catalogCollection(uid);
  const existing = await getDocs(reference);
  const existingIds = new Set(existing.docs.map((item) => item.id));
  const batch = writeBatch(database);
  let pendingWrites = 0;

  for (const rawTopic of bundledTopics) {
    const topic = topicSchema.safeParse({ ...rawTopic, version: 1 });
    if (!topic.success) throw new Error("內建主題字彙資料格式不正確。");
    if (existingIds.has(topic.data.id)) continue;

    batch.set(doc(reference, topic.data.id), {
      ...topic.data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    pendingWrites += 1;
  }

  if (pendingWrites > 0) await batch.commit();

  const snapshot = await getDocs(reference);
  const topics = snapshot.docs.map((item) => {
    const parsed = topicSchema.safeParse(item.data());
    if (!parsed.success || parsed.data.id !== item.id) {
      throw new Error(`資料庫中的主題字彙資料格式不正確（${item.id}）。`);
    }
    return parsed.data;
  });
  const result = topicListSchema.safeParse(topics);
  if (!result.success) throw new Error("資料庫中的主題字彙數量不正確。");
  return result.data.sort((left, right) => left.name.localeCompare(right.name, "zh-TW"));
}

export async function importVocabularyCards(
  uid: string,
  deckId: string,
  cards: VocabularyCardInput[],
) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  if (!parsedUid.success || !parsedDeckId.success) {
    throw new Error("牌組識別資料無效。");
  }
  if (cards.length < 1 || cards.length > 50) {
    throw new Error("一次請選擇 1 到 50 張字卡。");
  }

  const validatedCards = cards.map((card) => {
    const parsed = cardInputSchema.safeParse(card);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "字卡資料無效。");
    }
    return parsed.data;
  });

  const database = getFirestoreDb();
  const cardCollection = collection(database, "users", uid, "decks", deckId, "cards");
  const existingCards = await getDocs(cardCollection);
  const existingWords = new Set(existingCards.docs.flatMap((item) => {
    const front = item.data().front;
    return typeof front === "string" ? [front.trim().toLocaleLowerCase("en-US")] : [];
  }));
  const batch = writeBatch(database);
  let savedCount = 0;
  let duplicateCount = 0;

  for (const card of validatedCards) {
    const normalized = card.front.trim().toLocaleLowerCase("en-US");
    if (existingWords.has(normalized)) {
      duplicateCount += 1;
      continue;
    }
    existingWords.add(normalized);
    batch.set(doc(cardCollection), {
      ...card,
      meaningZh: card.meaningZh ?? card.back,
      fsrs: {
        due: new Date(),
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
    });
    savedCount += 1;
  }

  if (savedCount > 0) await batch.commit();
  return { savedCount, duplicateCount };
}
