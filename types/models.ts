export type UserProfile = {
  id: string;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
};

export type Deck = {
  id: string;
  name: string;
  description: string;
  category?: "general" | "business" | "exam";
  seedVersion?: number;
  deleting: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Flashcard = {
  id: string;
  deckId: string;
  front: string;
  back: string;
  partOfSpeech?: string;
  phonetic?: string;
  meaningZh?: string;
  exampleEn?: string;
  exampleZh?: string;
  synonyms?: string[];
  difficulty?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  category?: "general" | "business" | "exam";
  favorite?: boolean;
  fsrs?: FsrsCardState;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: Date;
  deleting: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type FsrsCardState = {
  due: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  repetitions: number;
  lapses: number;
  state: number;
  lastReview?: Date;
};

export type VocabularyCardInput = {
  front: string;
  back: string;
  partOfSpeech: string;
  meaningZh?: string;
  exampleEn?: string;
  exampleZh?: string;
  synonyms?: string[];
  difficulty?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  category?: "general" | "business" | "exam";
  favorite?: boolean;
};

export type ReviewGrade = 0 | 1 | 2 | 3 | 4 | 5;
export type StudyRating = "again" | "hard" | "good";

export type Review = {
  id: string;
  grade: ReviewGrade;
  reviewedAt: Date;
};
