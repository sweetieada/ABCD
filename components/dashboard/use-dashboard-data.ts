"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseErrorMessage } from "@/lib/firebase/errors";
import { loadReviewActivitiesBetween } from "@/lib/firestore/activity";
import { listCards } from "@/lib/firestore/cards";
import { ensureCuratedVocabularyDecks } from "@/lib/firestore/curated-decks";
import {
  createDeck,
  deleteDeck,
  subscribeToDecks,
  updateDeck,
} from "@/lib/firestore/decks";
import { ensureToeicStarterDeck } from "@/lib/firestore/seed";
import { defaultUserSettings, getUserSettings } from "@/lib/firestore/settings";
import { getReviewPeriods, type ReviewActivity } from "@/lib/reviews/stats";
import type { Deck, Flashcard } from "@/types/models";

export type DeckCategory = "general" | "business" | "exam";

export function useDashboardData() {
  const { user, loading, error: authError } = useAuth();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardsLoading, setCardsLoading] = useState(true);
  const [reviewActivities, setReviewActivities] = useState<ReviewActivity[]>([]);
  const [dailyGoal, setDailyGoal] = useState(defaultUserSettings.dailyGoal);
  const [message, setMessage] = useState<string | null>(null);
  const [savingDeck, setSavingDeck] = useState(false);
  const [deletingDeckId, setDeletingDeckId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    return subscribeToDecks(
      user.uid,
      setDecks,
      (error) => setMessage(getFirebaseErrorMessage(error)),
    );
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void ensureToeicStarterDeck(user.uid).catch((error: unknown) =>
      setMessage(getFirebaseErrorMessage(error)),
    );
    void ensureCuratedVocabularyDecks(user.uid).catch((error: unknown) =>
      setMessage(getFirebaseErrorMessage(error)),
    );
    void getUserSettings(user.uid)
      .then((settings) => setDailyGoal(settings.dailyGoal))
      .catch((error: unknown) => setMessage(getFirebaseErrorMessage(error)));
  }, [user]);

  useEffect(() => {
    let active = true;
    const activeDecks = decks.filter((deck) => !deck.deleting);

    async function loadCards() {
      if (!user) return;
      setCardsLoading(true);
      try {
        const cardsByDeck = await Promise.all(
          activeDecks.map((deck) => listCards(user.uid, deck.id)),
        );
        if (active) {
          setCards(cardsByDeck.flat().filter((card) => !card.deleting));
        }
      } catch (error) {
        if (active) setMessage(getFirebaseErrorMessage(error));
      } finally {
        if (active) setCardsLoading(false);
      }
    }

    void loadCards();
    return () => {
      active = false;
    };
  }, [decks, user]);

  useEffect(() => {
    let active = true;
    async function loadReviewDates() {
      if (!user || cards.length === 0) {
        setReviewActivities([]);
        return;
      }
      const periods = getReviewPeriods(new Date());
      const activities = await loadReviewActivitiesBetween(
        user.uid,
        cards,
        periods.thisYear.start,
        periods.thisYear.end,
      );
      if (active) setReviewActivities(activities);
    }
    void loadReviewDates().catch((error: unknown) =>
      setMessage(getFirebaseErrorMessage(error)),
    );
    return () => {
      active = false;
    };
  }, [cards, user]);

  async function saveDeck(
    editingId: string | null,
    input: { name: string; description: string; category: DeckCategory },
  ) {
    if (!user) return false;
    setSavingDeck(true);
    setMessage(null);
    try {
      if (editingId) {
        await updateDeck(user.uid, editingId, input);
      } else {
        await createDeck(user.uid, input);
      }
      return true;
    } catch (error) {
      setMessage(getFirebaseErrorMessage(error));
      return false;
    } finally {
      setSavingDeck(false);
    }
  }

  async function removeDeck(deck: Deck) {
    if (!user || !window.confirm(`確定刪除「${deck.name}」及其中的卡片與複習紀錄嗎？`)) {
      return;
    }
    setDeletingDeckId(deck.id);
    setMessage(null);
    try {
      await deleteDeck(user.uid, deck.id);
    } catch (error) {
      setMessage(getFirebaseErrorMessage(error));
    } finally {
      setDeletingDeckId(null);
    }
  }

  return {
    user,
    loading,
    authError,
    decks,
    cards,
    cardsLoading,
    reviewActivities,
    dailyGoal,
    message,
    savingDeck,
    deletingDeckId,
    saveDeck,
    removeDeck,
  };
}
