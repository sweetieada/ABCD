import {
  type CollectionReference,
  type DocumentData,
  type WriteBatch,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase/client";
import { curatedVocabularyDecks } from "@/lib/firestore/vocabulary-decks";
import type { VocabularyCardInput } from "@/types/models";

const seedVersion = 1;

export async function ensureCuratedVocabularyDecks(uid: string) {
  const database = getFirestoreDb();
  await Promise.all(curatedVocabularyDecks.map(async (seed) => {
    const deckRef = doc(database, "users", uid, "decks", seed.id);
    const existingDeck = await getDoc(deckRef);
    if (existingDeck.exists() && existingDeck.data().seedVersion === seedVersion) return;

    if (!existingDeck.exists()) {
      await setDoc(deckRef, {
        name: seed.name,
        description: seed.description,
        category: seed.category,
        seedVersion: 0,
        deleting: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const cardsRef = collection(deckRef, "cards");
    const existingCards = await getDocs(cardsRef);
    const savedWords = new Set(
      existingCards.docs.map((card) =>
        String(card.data().front ?? "").toLocaleLowerCase("en-US"),
      ),
    );
    const missingCards = seed.cards.filter((card) =>
      !savedWords.has(card.front.toLocaleLowerCase("en-US")),
    );
    if (missingCards.length > 0) {
      const batch = writeBatch(database);
      for (const card of missingCards) {
        addSeedCard(batch, cardsRef, seed.id, card, seed.category, seed.difficulty);
      }
      await batch.commit();
    }
    await updateDoc(deckRef, { seedVersion, updatedAt: serverTimestamp() });
  }));
}

function addSeedCard(
  batch: WriteBatch,
  cardsRef: CollectionReference<DocumentData>,
  deckId: string,
  card: VocabularyCardInput,
  category: "general" | "business" | "exam",
  difficulty: NonNullable<VocabularyCardInput["difficulty"]>,
) {
  const cardRef = doc(cardsRef, card.front.toLowerCase());
  const now = Timestamp.now();
  batch.set(cardRef, {
    deckId,
    front: card.front,
    back: card.back,
    meaningZh: card.meaningZh ?? card.back,
    partOfSpeech: card.partOfSpeech,
    ...(card.exampleEn ? { exampleEn: card.exampleEn } : {}),
    ...(card.exampleZh ? { exampleZh: card.exampleZh } : {}),
    ...(card.synonyms ? { synonyms: [...card.synonyms] } : {}),
    difficulty: card.difficulty ?? difficulty,
    category: card.category ?? category,
    favorite: false,
    fsrs: {
      due: now,
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      learningSteps: 0,
      repetitions: 0,
      lapses: 0,
      state: 0,
    },
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueAt: serverTimestamp(),
    deleting: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
