import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase/client";
import {
  cardInputSchema,
  cardScheduleSchema,
  cardUpdateSchema,
  documentIdSchema,
  reviewGradeSchema,
  storedCardSchema,
  storedReviewSchema,
} from "@/lib/firestore/schemas";
import type {
  Flashcard,
  Review,
  ReviewGrade,
  StudyRating,
  VocabularyCardInput,
} from "@/types/models";
import { nextFsrsReview, toFsrsCardState } from "@/lib/srs/fsrs";

const batchSize = 450;

function cardCollection(uid: string, deckId: string) {
  return collection(getFirestoreDb(), "users", uid, "decks", deckId, "cards");
}

function decodeCard(id: string, value: unknown): Flashcard {
  const parsed = storedCardSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("資料庫中的卡片資料格式不正確。");
  }

  const { fsrs: storedFsrs, ...storedCard } = parsed.data;
  return {
    id,
    ...storedCard,
    meaningZh: parsed.data.meaningZh ?? parsed.data.back,
    fsrs: storedFsrs
      ? {
          due: storedFsrs.due.toDate(),
          stability: storedFsrs.stability,
          difficulty: storedFsrs.difficulty,
          elapsedDays: storedFsrs.elapsedDays,
          scheduledDays: storedFsrs.scheduledDays,
          learningSteps: storedFsrs.learningSteps,
          repetitions: storedFsrs.repetitions,
          lapses: storedFsrs.lapses,
          state: storedFsrs.state,
          ...(storedFsrs.lastReview
            ? { lastReview: storedFsrs.lastReview.toDate() }
            : {}),
        }
      : undefined,
    dueAt: parsed.data.dueAt.toDate(),
    createdAt: parsed.data.createdAt.toDate(),
    updatedAt: parsed.data.updatedAt.toDate(),
  };
}

export async function listCards(uid: string, deckId: string) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  if (!parsedUid.success || !parsedDeckId.success) throw new Error("牌組識別資料無效。");

  const cardsQuery = query(
    cardCollection(uid, deckId),
    orderBy("createdAt", "asc"),
  );
  const snapshot = await getDocs(cardsQuery);
  return snapshot.docs.map((item) => decodeCard(item.id, item.data()));
}

export async function listDueCards(uid: string, deckId: string, now = new Date()) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  if (!parsedUid.success || !parsedDeckId.success) throw new Error("牌組識別資料無效。");

  const dueCardsQuery = query(
    cardCollection(uid, deckId),
    where("deleting", "==", false),
    where("dueAt", "<=", now),
    orderBy("dueAt", "asc"),
  );
  const snapshot = await getDocs(dueCardsQuery);
  return snapshot.docs.map((item) => decodeCard(item.id, item.data()));
}

export async function createCard(
  uid: string,
  deckId: string,
  input: VocabularyCardInput,
) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedInput = cardInputSchema.safeParse(input);
  if (!parsedUid.success || !parsedDeckId.success) throw new Error("牌組識別資料無效。");
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? "卡片資料無效。");
  }
  const existingCards = await getDocs(cardCollection(uid, deckId));
  if (existingCards.docs.some((item) =>
    typeof item.data().front === "string"
      && item.data().front.trim().toLocaleLowerCase("en-US")
        === parsedInput.data.front.trim().toLocaleLowerCase("en-US"),
  )) {
    throw new Error("這個字卡集已有相同單字。");
  }

  const reference = await addDoc(cardCollection(uid, deckId), {
    ...parsedInput.data,
    meaningZh: parsedInput.data.meaningZh ?? parsedInput.data.back,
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
  });
  return reference.id;
}

export async function updateCard(
  uid: string,
  deckId: string,
  cardId: string,
  input: Partial<VocabularyCardInput>,
) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedCardId = documentIdSchema.safeParse(cardId);
  const parsedInput = cardUpdateSchema.safeParse(input);
  if (!parsedUid.success || !parsedDeckId.success || !parsedCardId.success) {
    throw new Error("卡片識別資料無效。");
  }
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? "卡片資料無效。");
  }
  if (parsedInput.data.front) {
    const cards = await getDocs(cardCollection(uid, deckId));
    if (cards.docs.some((item) =>
      item.id !== cardId
      && typeof item.data().front === "string"
      && item.data().front.trim().toLocaleLowerCase("en-US")
        === parsedInput.data.front?.trim().toLocaleLowerCase("en-US"),
    )) {
      throw new Error("這個字卡集已有相同單字。");
    }
  }

  await updateDoc(doc(cardCollection(uid, deckId), cardId), {
    ...parsedInput.data,
    ...(parsedInput.data.back ? {
      meaningZh: parsedInput.data.meaningZh ?? parsedInput.data.back,
    } : {}),
    updatedAt: serverTimestamp(),
  });
}

export async function setCardFavorite(
  uid: string,
  deckId: string,
  cardId: string,
  favorite: boolean,
) {
  const parsedIds = [uid, deckId, cardId].every((id) => documentIdSchema.safeParse(id).success);
  if (!parsedIds) throw new Error("卡片識別資料無效。");
  await updateDoc(doc(cardCollection(uid, deckId), cardId), {
    favorite,
    updatedAt: serverTimestamp(),
  });
}

export async function recordStudyReview(
  uid: string,
  deckId: string,
  cardId: string,
  rating: StudyRating,
  reviewId: string,
  now = new Date(),
) {
  const parsedIds = [uid, deckId, cardId, reviewId]
    .every((id) => documentIdSchema.safeParse(id).success);
  if (!parsedIds) throw new Error("複習資料識別碼無效。");

  const database = getFirestoreDb();
  const cardRef = doc(cardCollection(uid, deckId), cardId);
  const reviewRef = doc(collection(cardRef, "reviews"), reviewId);
  return runTransaction(database, async (transaction) => {
    const existingReview = await transaction.get(reviewRef);
    if (existingReview.exists()) return reviewId;
    const snapshot = await transaction.get(cardRef);
    if (!snapshot.exists()) throw new Error("找不到要複習的單字卡。");
    const parsedCard = storedCardSchema.safeParse(snapshot.data());
    if (!parsedCard.success) throw new Error("資料庫中的字卡資料格式不正確。");
    if (parsedCard.data.deleting) throw new Error("這張單字卡正在刪除，無法複習。");

    const storedFsrs = parsedCard.data.fsrs;
    const storedSchedule = storedFsrs
      ? {
          due: storedFsrs.due.toDate(),
          stability: storedFsrs.stability,
          difficulty: storedFsrs.difficulty,
          elapsedDays: storedFsrs.elapsedDays,
          scheduledDays: storedFsrs.scheduledDays,
          learningSteps: storedFsrs.learningSteps,
          repetitions: storedFsrs.repetitions,
          lapses: storedFsrs.lapses,
          state: storedFsrs.state,
          ...(storedFsrs.lastReview
            ? { lastReview: storedFsrs.lastReview.toDate() }
            : {}),
        }
      : undefined;
    const { card: nextCard, log } = nextFsrsReview(storedSchedule, rating, now);
    const nextSchedule = toFsrsCardState(nextCard);
    transaction.update(cardRef, {
      fsrs: {
        ...nextSchedule,
        due: Timestamp.fromDate(nextSchedule.due),
        ...(nextSchedule.lastReview
          ? { lastReview: Timestamp.fromDate(nextSchedule.lastReview) }
          : {}),
      },
      dueAt: Timestamp.fromDate(nextCard.due),
      easeFactor: Math.max(1.3, Math.min(5, 2.5 - nextCard.difficulty * 0.1)),
      intervalDays: nextCard.scheduled_days,
      repetitions: nextCard.reps,
      updatedAt: serverTimestamp(),
    });
    transaction.set(reviewRef, {
      grade: log.rating,
      reviewedAt: serverTimestamp(),
      rating,
      scheduledAt: Timestamp.fromDate(nextCard.due),
    });
    return reviewId;
  });
}

export async function recordReview(
  uid: string,
  deckId: string,
  cardId: string,
  grade: ReviewGrade,
  nextSchedule: {
    easeFactor: number;
    intervalDays: number;
    repetitions: number;
    dueAt: Date;
  },
) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedCardId = documentIdSchema.safeParse(cardId);
  const parsedGrade = reviewGradeSchema.safeParse(grade);
  const parsedSchedule = cardScheduleSchema.safeParse(nextSchedule);
  if (!parsedUid.success || !parsedDeckId.success || !parsedCardId.success) {
    throw new Error("卡片識別資料無效。");
  }
  if (!parsedGrade.success) throw new Error("複習評分必須介於 0 到 5。");
  if (!parsedSchedule.success) {
    throw new Error("新的複習排程資料無效。");
  }

  const database = getFirestoreDb();
  const cardRef = doc(cardCollection(uid, deckId), cardId);
  const reviewRef = doc(collection(cardRef, "reviews"));

  await runTransaction(database, async (transaction) => {
    const card = await transaction.get(cardRef);
    if (!card.exists()) throw new Error("找不到要複習的卡片。");
    const storedCard = storedCardSchema.safeParse(card.data());
    if (!storedCard.success) throw new Error("資料庫中的卡片資料格式不正確。");
    if (storedCard.data.deleting) throw new Error("這張卡片正在刪除，無法新增複習紀錄。");

    transaction.update(cardRef, {
      ...parsedSchedule.data,
      updatedAt: serverTimestamp(),
    });
    transaction.set(reviewRef, {
      grade: parsedGrade.data,
      reviewedAt: serverTimestamp(),
    });
  });
  return reviewRef.id;
}

export async function deleteCard(uid: string, deckId: string, cardId: string) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedCardId = documentIdSchema.safeParse(cardId);
  if (!parsedUid.success || !parsedDeckId.success || !parsedCardId.success) {
    throw new Error("卡片識別資料無效。");
  }

  const database = getFirestoreDb();
  const cardRef = doc(cardCollection(uid, deckId), cardId);
  await updateDoc(cardRef, { deleting: true, updatedAt: serverTimestamp() });

  const reviews = await getDocs(collection(cardRef, "reviews"));
  for (let offset = 0; offset < reviews.docs.length; offset += batchSize) {
    const batch = writeBatch(database);
    for (const review of reviews.docs.slice(offset, offset + batchSize)) {
      batch.delete(review.ref);
    }
    await batch.commit();
  }
  await deleteDoc(cardRef);
}

export async function listReviews(uid: string, deckId: string, cardId: string) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedCardId = documentIdSchema.safeParse(cardId);
  if (!parsedUid.success || !parsedDeckId.success || !parsedCardId.success) {
    throw new Error("卡片識別資料無效。");
  }

  const reviewsQuery = query(
    collection(doc(cardCollection(uid, deckId), cardId), "reviews"),
    orderBy("reviewedAt", "desc"),
  );
  const snapshot = await getDocs(reviewsQuery);
  return snapshot.docs.map((item): Review => {
    const parsed = storedReviewSchema.safeParse(item.data());
    if (!parsed.success) {
      throw new Error("資料庫中的複習紀錄格式不正確。");
    }
    return {
      id: item.id,
      grade: parsed.data.grade,
      reviewedAt: parsed.data.reviewedAt.toDate(),
    };
  });
}

export async function listReviewsBetween(
  uid: string,
  deckId: string,
  cardId: string,
  start: Date,
  end: Date,
) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedDeckId = documentIdSchema.safeParse(deckId);
  const parsedCardId = documentIdSchema.safeParse(cardId);
  if (!parsedUid.success || !parsedDeckId.success || !parsedCardId.success) {
    throw new Error("卡片識別資料無效。");
  }
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    throw new Error("複習紀錄查詢期間無效。");
  }

  const reviewsQuery = query(
    collection(doc(cardCollection(uid, deckId), cardId), "reviews"),
    where("reviewedAt", ">=", start),
    where("reviewedAt", "<", end),
  );
  const snapshot = await getDocs(reviewsQuery);
  return snapshot.docs.map((item): Review => {
    const parsed = storedReviewSchema.safeParse(item.data());
    if (!parsed.success) {
      throw new Error("資料庫中的複習紀錄格式不正確。");
    }
    return {
      id: item.id,
      grade: parsed.data.grade,
      reviewedAt: parsed.data.reviewedAt.toDate(),
    };
  });
}
