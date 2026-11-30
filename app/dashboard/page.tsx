"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Brain, MailOpen } from "lucide-react";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { DeckForm } from "@/components/dashboard/DeckForm";
import { DeckList } from "@/components/dashboard/DeckList";
import { useDashboardData, type DeckCategory } from "@/components/dashboard/use-dashboard-data";
import { curatedVocabularyDecks } from "@/lib/firestore/vocabulary-decks";
import {
  calculateStreak,
  countReviewedCards,
  countReviewedCardsInPeriod,
  getReviewPeriods,
} from "@/lib/reviews/stats";
import type { Deck } from "@/types/models";

const randomWordCards = Array.from(new Map(
  curatedVocabularyDecks
    .flatMap(({ cards: deckCards }) => deckCards)
    .map((card) => [card.front.toLocaleLowerCase("en-US"), card] as const),
).values());

export default function DashboardPage() {
  const {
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
  } = useDashboardData();

  const [deckSearch, setDeckSearch] = useState("");
  const [deckCategory, setDeckCategory] = useState("all");
  const [formCategory, setFormCategory] = useState<DeckCategory>("general");
  const [randomWordIndex, setRandomWordIndex] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setRandomWordIndex(Math.floor(Math.random() * randomWordCards.length));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  async function handleSaveDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await saveDeck(editingId, { name, description, category: formCategory });
    if (saved) {
      setName("");
      setDescription("");
      setFormCategory("general");
      setEditingId(null);
    }
  }

  function startEditing(deck: Deck) {
    setEditingId(deck.id);
    setName(deck.name);
    setDescription(deck.description);
    setFormCategory(deck.category ?? "general");
  }

  function cancelEditing() {
    setEditingId(null);
    setName("");
    setDescription("");
    setFormCategory("general");
  }

  if (loading || !user) {
    return <main className="page-shell" aria-live="polite">正在載入帳號…</main>;
  }

  const randomWord = randomWordCards[randomWordIndex];
  const now = new Date();
  const dueCards = cards.filter((card) => card.dueAt <= now);
  const masteredCount = cards.filter((card) =>
    (card.fsrs?.stability ?? card.intervalDays) >= 21,
  ).length;
  const reviewPeriods = getReviewPeriods(now);
  const todayReviews = countReviewedCards(reviewActivities, reviewPeriods).today;
  const streak = calculateStreak(reviewActivities.map(({ reviewedAt }) => reviewedAt), now);
  const chartStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const chartEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const chartTotal = countReviewedCardsInPeriod(reviewActivities, {
    start: chartStart,
    end: chartEnd,
  });
  const chartData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(chartStart.getFullYear(), chartStart.getMonth(), chartStart.getDate() + index);
    return {
      day: new Intl.DateTimeFormat("zh-TW", { weekday: "short" }).format(date),
      reviews: countReviewedCardsInPeriod(reviewActivities, {
        start: date,
        end: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1),
      }),
    };
  });
  const visibleDecks = decks.filter((deck) =>
    !deck.deleting
      && (deckCategory === "all" || deck.category === deckCategory)
      && deck.name.toLocaleLowerCase("zh-TW").includes(deckSearch.trim().toLocaleLowerCase("zh-TW")),
  );
  const greetingName = user.displayName?.trim().split(/\s+/)[0] || "學習者";
  const showNextRandomWord = () => {
    setRandomWordIndex((current) => {
      if (randomWordCards.length < 2) return current;
      const next = Math.floor(Math.random() * (randomWordCards.length - 1));
      return next >= current ? next + 1 : next;
    });
  };

  return (
    <main className="page-shell">
      <section className="panel panel-wide stack">
        <header className="dashboard-welcome">
          <div>
            <p className="eyebrow">YOUR WORDS, YOUR PACE</p>
            <h1>早安，{greetingName} <span aria-hidden="true">✦</span></h1>
            <p className="muted-copy">每天一點點，讓英文單字留在你的記憶裡。</p>
          </div>
          <Link className="button" href="/study"><Brain size={18} /> 開始今日學習 <ArrowRight size={17} /></Link>
        </header>

        <section className="random-word-feature" aria-labelledby="random-word-title">
          <header className="random-word-heading">
            <div>
              <p className="eyebrow">A LITTLE WORD FOR TODAY</p>
              <h2 id="random-word-title">每日隨機單字</h2>
            </div>
            <span>從精選詞彙中探索新字</span>
          </header>
          <button
            className="random-word-stage"
            onClick={showNextRandomWord}
            type="button"
            aria-label={`前往下一個隨機單字：${randomWord.front}`}
          >
            <Image
              alt=""
              aria-hidden="true"
              className="random-word-art"
              fill
              priority
              sizes="(max-width: 400px) 100vw, 400px"
              src="/random-word-envelope.png"
            />
            <span className="random-word-note" aria-live="polite">
              <span className="random-word-pos">{randomWord.partOfSpeech}</span>
              <strong className="random-word-word">{randomWord.front}</strong>
              <span className="random-word-meaning">{randomWord.meaningZh ?? randomWord.back}</span>
            </span>
            <span className="random-word-envelope-action" aria-hidden="true">
              <MailOpen size={22} />
            </span>
          </button>
          <p className="random-word-caption">點擊信封，看看下一個單字</p>
        </section>

        {authError && <p className="notice" role="alert">{authError}</p>}
        {message && <p className="notice" role="alert">{message}</p>}

        <DashboardOverview
          cards={cards}
          cardsLoading={cardsLoading}
          chartData={chartData}
          chartTotal={chartTotal}
          dailyGoal={dailyGoal}
          decks={decks}
          dueCards={dueCards}
          masteredCount={masteredCount}
          streak={streak}
          todayReviews={todayReviews}
        />

        <DeckForm
          category={formCategory}
          description={description}
          editingId={editingId}
          name={name}
          onCancelEdit={cancelEditing}
          onCategoryChange={setFormCategory}
          onDescriptionChange={setDescription}
          onNameChange={setName}
          onSubmit={(event) => void handleSaveDeck(event)}
          saving={savingDeck}
        />

        <DeckList
          deckCategory={deckCategory}
          decks={decks}
          deckSearch={deckSearch}
          deletingDeckId={deletingDeckId}
          onCategoryChange={setDeckCategory}
          onDelete={(deck) => void removeDeck(deck)}
          onEdit={startEditing}
          onSearchChange={setDeckSearch}
          visibleDecks={visibleDecks}
        />
      </section>
    </main>
  );
}
