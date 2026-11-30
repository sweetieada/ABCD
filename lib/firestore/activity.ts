import { listCards, listReviewsBetween } from "@/lib/firestore/cards";
import { listDecks } from "@/lib/firestore/decks";
import type { ReviewActivity } from "@/lib/reviews/stats";
import type { Deck, Flashcard, ReviewGrade } from "@/types/models";

const REVIEW_FETCH_BATCH_SIZE = 10;

export type DetailedReviewRecord = {
  date: Date;
  cardId: string;
  grade: ReviewGrade;
};

export async function loadUserDecksAndCards(uid: string): Promise<{
  decks: Deck[];
  cards: Flashcard[];
}> {
  const decks = (await listDecks(uid)).filter((deck) => !deck.deleting);
  const cardsByDeck = await Promise.all(
    decks.map((deck) => listCards(uid, deck.id)),
  );
  const cards = cardsByDeck.flat().filter((card) => !card.deleting);
  return { decks, cards };
}

export async function loadDetailedReviewRecordsBetween(
  uid: string,
  cards: Flashcard[],
  start: Date,
  end: Date,
): Promise<DetailedReviewRecord[]> {
  if (cards.length === 0) return [];
  const records: DetailedReviewRecord[] = [];
  for (let offset = 0; offset < cards.length; offset += REVIEW_FETCH_BATCH_SIZE) {
    const batch = cards.slice(offset, offset + REVIEW_FETCH_BATCH_SIZE);
    const results = await Promise.all(
      batch.map((card) => listReviewsBetween(uid, card.deckId, card.id, start, end)),
    );
    batch.forEach((card, index) => {
      records.push(
        ...results[index].map((review) => ({
          date: review.reviewedAt,
          cardId: `${card.deckId}/${card.id}`,
          grade: review.grade,
        })),
      );
    });
  }
  return records;
}

export async function loadReviewActivitiesBetween(
  uid: string,
  cards: Flashcard[],
  start: Date,
  end: Date,
): Promise<ReviewActivity[]> {
  const records = await loadDetailedReviewRecordsBetween(uid, cards, start, end);
  return records.map(({ cardId, date }) => ({ cardId, reviewedAt: date }));
}
