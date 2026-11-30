import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import type { FsrsCardState, StudyRating } from "@/types/models";

const scheduler = fsrs({ enable_fuzz: false });

const ratingMap = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
} as const;

export function newFsrsCard(now = new Date()): Card {
  return createEmptyCard(now);
}

export function nextFsrsReview(
  current: FsrsCardState | undefined,
  rating: StudyRating,
  now = new Date(),
) {
  const card: Card = current
    ? {
        due: current.due,
        stability: current.stability,
        difficulty: current.difficulty,
        elapsed_days: current.elapsedDays,
        scheduled_days: current.scheduledDays,
        learning_steps: current.learningSteps,
        reps: current.repetitions,
        lapses: current.lapses,
        state: current.state as Card["state"],
        ...(current.lastReview ? { last_review: current.lastReview } : {}),
      }
    : newFsrsCard(now);
  const result = scheduler.next(card, now, ratingMap[rating]);

  return {
    card: result.card,
    log: result.log,
  };
}

export function toFsrsCardState(card: Card): FsrsCardState {
  return {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    repetitions: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(card.last_review ? { lastReview: card.last_review } : {}),
  };
}
