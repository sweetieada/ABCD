import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase/client";
import { assertDocumentIds, commitBatchDeletes } from "@/lib/firestore/helpers";
import { deckInputSchema, storedDeckSchema } from "@/lib/firestore/schemas";
import type { Deck } from "@/types/models";

function decodeDeck(id: string, value: unknown): Deck {
  const parsed = storedDeckSchema.safeParse(value);
  if (!parsed.success) {
    const invalidFields = [...new Set(
      parsed.error.issues.map((issue) => issue.path.join(".") || "document"),
    )];
    throw new Error(`牌組資料格式不正確（文件 ${id}；欄位：${invalidFields.join(", ")}）。`);
  }

  return {
    id,
    ...parsed.data,
    createdAt: parsed.data.createdAt.toDate(),
    updatedAt: parsed.data.updatedAt.toDate(),
  };
}

function decksQuery(uid: string) {
  return query(
    collection(getFirestoreDb(), "users", uid, "decks"),
    orderBy("updatedAt", "desc"),
  );
}

export async function listDecks(uid: string) {
  const snapshot = await getDocs(decksQuery(uid));
  return snapshot.docs.map((item) =>
    decodeDeck(item.id, item.data({ serverTimestamps: "estimate" })),
  );
}

export function subscribeToDecks(
  uid: string,
  onChange: (decks: Deck[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    decksQuery(uid),
    (snapshot) => {
      try {
        onChange(
          snapshot.docs.map((item) =>
            decodeDeck(item.id, item.data({ serverTimestamps: "estimate" })),
          ),
        );
      } catch (error) {
        onError(error instanceof Error ? error : new Error("無法讀取牌組資料。"));
      }
    },
    onError,
  );
}

export async function createDeck(
  uid: string,
  input: { name: string; description: string; category?: "general" | "business" | "exam" },
) {
  assertDocumentIds([uid], "使用者識別資料無效。");
  const parsedInput = deckInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? "牌組資料無效。");
  }

  const reference = await addDoc(collection(getFirestoreDb(), "users", uid, "decks"), {
    ...parsedInput.data,
    deleting: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return reference.id;
}

export async function updateDeck(
  uid: string,
  deckId: string,
  input: { name: string; description: string; category?: "general" | "business" | "exam" },
) {
  assertDocumentIds([uid, deckId], "牌組識別資料無效。");
  const parsedInput = deckInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? "牌組資料無效。");
  }

  await updateDoc(doc(getFirestoreDb(), "users", uid, "decks", deckId), {
    ...parsedInput.data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDeck(uid: string, deckId: string) {
  assertDocumentIds([uid, deckId], "牌組識別資料無效。");

  const database = getFirestoreDb();
  const deckRef = doc(database, "users", uid, "decks", deckId);
  await updateDoc(deckRef, { deleting: true, updatedAt: serverTimestamp() });

  const cards = await getDocs(collection(deckRef, "cards"));
  const references = [];
  for (const card of cards.docs) {
    const reviews = await getDocs(collection(card.ref, "reviews"));
    references.push(...reviews.docs.map((review) => review.ref), card.ref);
  }

  await commitBatchDeletes(database, references);
  await deleteDoc(deckRef);
}
