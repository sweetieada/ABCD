"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpenCheck, Brain, Flame, Layers3, MailOpen, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  getFirebaseAuthErrorMessage,
} from "@/lib/firebase/auth";
import { useAuth } from "@/lib/firebase/auth-context";
import {
  createDeck,
  deleteDeck,
  listDecks,
  subscribeToDecks,
  updateDeck,
} from "@/lib/firestore/decks";
import { listCards, listReviewsBetween } from "@/lib/firestore/cards";
import { ensureToeicStarterDeck } from "@/lib/firestore/seed";
import { ensureCuratedVocabularyDecks } from "@/lib/firestore/curated-decks";
import { curatedVocabularyDecks } from "@/lib/firestore/vocabulary-decks";
import { defaultUserSettings, getUserSettings } from "@/lib/firestore/settings";
import {
  countReviewedCards,
  countReviewedCardsInPeriod,
  getReviewPeriods,
  type ReviewActivity,
} from "@/lib/reviews/stats";
import type { Deck, Flashcard } from "@/types/models";

const randomWordCards = Array.from(new Map(
  curatedVocabularyDecks
    .flatMap(({ cards: deckCards }) => deckCards)
    .map((card) => [card.front.toLocaleLowerCase("en-US"), card] as const),
).values());

export default function DashboardPage() {
  const { user, loading, error: authError } = useAuth();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardsLoading, setCardsLoading] = useState(true);
  const [reviewActivities, setReviewActivities] = useState<ReviewActivity[]>([]);
  const [deckSearch, setDeckSearch] = useState("");
  const [deckCategory, setDeckCategory] = useState("all");
  const [dailyGoal, setDailyGoal] = useState(defaultUserSettings.dailyGoal);
  const [formCategory, setFormCategory] = useState<"general" | "business" | "exam">("general");
  const [randomWordIndex, setRandomWordIndex] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshDecks = useCallback(async () => {
    if (!user) return;
    setDecks(await listDecks(user.uid));
  }, [user]);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    return subscribeToDecks(
      user.uid,
      setDecks,
      (error) => setMessage(getFirebaseAuthErrorMessage(error)),
    );
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void ensureToeicStarterDeck(user.uid).catch((error: unknown) =>
      setMessage(getFirebaseAuthErrorMessage(error)),
    );
    void ensureCuratedVocabularyDecks(user.uid).catch((error: unknown) =>
      setMessage(getFirebaseAuthErrorMessage(error)),
    );
    void getUserSettings(user.uid).then((settings) => setDailyGoal(settings.dailyGoal)).catch((error: unknown) =>
      setMessage(getFirebaseAuthErrorMessage(error)),
    );
  }, [user]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setRandomWordIndex(Math.floor(Math.random() * randomWordCards.length));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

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
        if (active) setMessage(getFirebaseAuthErrorMessage(error));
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
      const activities: ReviewActivity[] = [];
      for (let offset = 0; offset < cards.length; offset += 10) {
        const batch = cards.slice(offset, offset + 10);
        const cardReviews = await Promise.all(batch.map(async (card) => ({
          card,
          reviews: await listReviewsBetween(
            user.uid,
            card.deckId,
            card.id,
            periods.thisYear.start,
            periods.thisYear.end,
          ),
        })));
        activities.push(...cardReviews.flatMap(({ card, reviews }) => reviews.map((review) => ({
          cardId: `${card.deckId}/${card.id}`,
          reviewedAt: review.reviewedAt,
        }))));
      }
      if (active) setReviewActivities(activities);
    }
    void loadReviewDates().catch((error: unknown) =>
      setMessage(getFirebaseAuthErrorMessage(error)),
    );
    return () => { active = false; };
  }, [cards, user]);

  async function handleSaveDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setMessage(null);
    try {
      const input = { name, description, category: formCategory };
      if (editingId) {
        await updateDeck(user.uid, editingId, input);
      } else {
        await createDeck(user.uid, input);
      }
      setName("");
      setDescription("");
      setFormCategory("general");
      setEditingId(null);
      await refreshDecks();
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDeck(deck: Deck) {
    if (!user || !window.confirm(`確定刪除「${deck.name}」及其中的卡片與複習紀錄嗎？`)) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteDeck(user.uid, deck.id);
      await refreshDecks();
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function startEditing(deck: Deck) {
    setEditingId(deck.id);
    setName(deck.name);
    setDescription(deck.description);
    setFormCategory(deck.category ?? "general");
  }

  if (loading || !user) {
    return <main className="page-shell" aria-live="polite">正在載入帳號…</main>;
  }

  const randomWord = randomWordCards[randomWordIndex];
  const now = new Date();
  const dueCards = cards.filter((card) => card.dueAt <= now);
  const masteredCards = cards.filter((card) =>
    (card.fsrs?.stability ?? card.intervalDays) >= 21,
  );
  const reviewPeriods = getReviewPeriods(now);
  const todayReviews = countReviewedCards(reviewActivities, reviewPeriods).today;
  const reviewDays = new Set(reviewActivities.map(({ reviewedAt }) => localDayKey(reviewedAt)));
  let streak = 0;
  const streakCursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!reviewDays.has(localDayKey(streakCursor))) streakCursor.setDate(streakCursor.getDate() - 1);
  while (reviewDays.has(localDayKey(streakCursor))) {
    streak += 1;
    streakCursor.setDate(streakCursor.getDate() - 1);
  }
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

        <section className="dashboard-stats" aria-label="學習概況">
          <article className="dashboard-stat stat-blue">
            <span className="stat-icon"><Layers3 size={18} /></span>
            <span className="stat-label">字卡總數</span>
            <strong>{cardsLoading ? "—" : cards.length}</strong>
            <small>收錄在 {decks.filter((deck) => !deck.deleting).length} 個字卡集</small>
          </article>
          <article className="dashboard-stat stat-orange">
            <span className="stat-icon"><BookOpenCheck size={18} /></span>
            <span className="stat-label">今日待複習</span>
            <strong>{cardsLoading ? "—" : dueCards.length}</strong>
            <small>{dueCards.length ? "今天複習一點點就好" : "目前沒有到期字卡"}</small>
          </article>
          <article className="dashboard-stat stat-green">
            <span className="stat-icon"><Sparkles size={18} /></span>
            <span className="stat-label">已掌握單字</span>
            <strong>{cardsLoading ? "—" : masteredCards.length}</strong>
            <small>FSRS 穩定度達 21 天以上</small>
          </article>
          <article className="dashboard-stat stat-violet">
            <span className="stat-icon"><Flame size={18} /></span>
            <span className="stat-label">連續學習</span>
            <strong>{streak}<small> 天</small></strong>
            <small>今天已複習 {todayReviews} 張</small>
          </article>
        </section>

        <div className="dashboard-main-grid">
          <section className="dashboard-card chart-card">
            <div className="section-title-row">
              <div><p className="eyebrow">LAST 7 DAYS</p><h2>最近學習量</h2></div>
              <span className="chart-total">{chartTotal} 個單字</span>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 4, left: -26, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="4 4" vertical={false} />
                  <XAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dataKey="day" />
                  <Tooltip cursor={{ fill: "var(--surface-soft)" }} />
                  <Bar dataKey="reviews" name="複習單字數" fill="var(--brand)" radius={[7, 7, 2, 2]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="dashboard-card goal-card">
            <div><p className="eyebrow">DAILY GOAL</p><h2>今日學習目標</h2></div>
            <p className="goal-number"><strong>{todayReviews}</strong><span> / {dailyGoal} 張</span></p>
            <div className="goal-progress"><span style={{ width: `${Math.min(100, todayReviews / dailyGoal * 100)}%` }} /></div>
            <p className="muted-copy">{todayReviews >= dailyGoal ? "太棒了，今天的目標已達成！" : `再複習 ${Math.max(0, dailyGoal - todayReviews)} 張，就完成今天的目標。`}</p>
            <Link href="/settings" className="text-link">調整每日目標 <ArrowRight size={15} /></Link>
          </section>
        </div>

        <section className="dashboard-card recommendation-card">
          <span className="recommendation-icon"><Sparkles size={21} /></span>
          <div>
            <p className="eyebrow">TODAY’S FOCUS</p>
            <h2>{dueCards.length ? `有 ${dueCards.length} 張單字卡適合今天複習` : "今天的字卡都複習完成了"}</h2>
            <p>{dueCards.length ? `優先複習「${dueCards[0]?.front}」等已到期單字，讓記憶保持穩定。` : "可以趁現在學習幾個新單字，或稍後再回來看看。"}</p>
          </div>
          <Link className="button button-secondary" href="/study">查看推薦 <ArrowRight size={16} /></Link>
        </section>

        <section className="dashboard-card">
          <div className="section-title-row">
            <div><p className="eyebrow">RECENT COLLECTIONS</p><h2>最近使用的字卡集</h2></div>
            <Link className="text-link" href="/cards">管理字卡庫 <ArrowRight size={15} /></Link>
          </div>
          <div className="recent-deck-grid">
            {decks.filter((deck) => !deck.deleting).slice(0, 3).map((deck) => {
              const deckCards = cards.filter((card) => card.deckId === deck.id);
              const learned = deckCards.filter((card) => card.repetitions > 0).length;
              const percentage = deckCards.length ? Math.round(learned / deckCards.length * 100) : 0;
              return (
                <article className="recent-deck-card" key={deck.id}>
                  <div className="recent-deck-icon"><BookOpenCheck size={19} /></div>
                  <span className="deck-category">{deck.category === "business" ? "商業英文" : deck.category === "exam" ? "考試英文" : "一般英文"}</span>
                  <h3>{deck.name}</h3>
                  <p>{deckCards.length} 張字卡 · 已學習 {percentage}%</p>
                  <div className="mini-progress"><span style={{ width: `${percentage}%` }} /></div>
                  <Link href={`/study?deckId=${encodeURIComponent(deck.id)}`} className="deck-card-link">繼續學習 <ArrowRight size={15} /></Link>
                </article>
              );
            })}
            {decks.filter((deck) => !deck.deleting).length === 0 && (
              <p className="muted-copy">字卡集載入中，或建立一個新的字卡集開始學習。</p>
            )}
          </div>
        </section>

        <form className="stack" onSubmit={handleSaveDeck}>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{editingId ? "編輯字卡集" : "建立字卡集"}</h2>
          <label className="field">
            牌組名稱
            <input
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
          <label className="field">
            描述（選填）
            <textarea
              maxLength={1000}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              value={description}
            />
          </label>
          <label className="field">分類
            <select onChange={(event) => setFormCategory(event.target.value as typeof formCategory)} value={formCategory}>
              <option value="general">一般英文</option><option value="business">商業英文</option><option value="exam">考試英文</option>
            </select>
          </label>
          <div className="deck-actions">
            <button className="button" disabled={busy} type="submit">
              {busy ? "儲存中…" : editingId ? "儲存變更" : "建立字卡集"}
            </button>
            {editingId && (
              <button
                className="button button-secondary"
                onClick={() => {
                  setEditingId(null);
                  setName("");
                  setDescription("");
                  setFormCategory("general");
                }}
                type="button"
              >
                取消編輯
              </button>
            )}
          </div>
        </form>

        <section aria-labelledby="deck-list-title">
          <div className="section-title-row">
            <div><p className="eyebrow">YOUR COLLECTIONS</p><h2>我的字卡集</h2></div>
            <div className="deck-filter-controls">
              <input aria-label="搜尋字卡集" onChange={(event) => setDeckSearch(event.target.value)} placeholder="搜尋字卡集" value={deckSearch} />
              <select aria-label="字卡集分類" onChange={(event) => setDeckCategory(event.target.value)} value={deckCategory}>
                <option value="all">所有分類</option><option value="general">一般英文</option><option value="business">商業英文</option><option value="exam">考試英文</option>
              </select>
            </div>
          </div>
          {visibleDecks.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>{decks.length ? "沒有符合的字卡集。" : "正在準備你的字卡集…"}</p>
          ) : (
            visibleDecks.map((deck) => (
              <article className="deck-row" key={deck.id}>
                <div>
                  <h3 style={{ margin: "0 0 6px" }}>{deck.name}</h3>
                  <p style={{ margin: 0, color: "var(--muted)" }}>
                    {deck.deleting
                      ? "刪除尚未完成，請繼續刪除。"
                      : deck.description || "尚未新增描述"}
                  </p>
                </div>
                <div className="deck-actions">
                  <button
                    className="button button-secondary"
                    disabled={busy || deck.deleting}
                    onClick={() => startEditing(deck)}
                    type="button"
                  >
                    編輯
                  </button>
                  <button
                    className="button button-danger"
                    disabled={busy}
                    onClick={() => void handleDeleteDeck(deck)}
                    type="button"
                  >
                    {deck.deleting ? "繼續刪除" : "刪除"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </section>
    </main>
  );
}

function localDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
