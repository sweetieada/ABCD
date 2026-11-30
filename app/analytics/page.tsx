"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { listCards, listReviewsBetween } from "@/lib/firestore/cards";
import { listQuizResults } from "@/lib/firestore/analytics";
import { listDecks } from "@/lib/firestore/decks";
import { getReviewPeriods } from "@/lib/reviews/stats";
import type { Deck, Flashcard } from "@/types/models";

type ReviewData = { date: Date; cardId: string; grade: number };
const chartColors = ["#654832", "#9b704d", "#c39a70", "#ddc2a2"];

export default function AnalyticsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [quizAccuracy, setQuizAccuracy] = useState<number | null>(null);
  const [wrongWords, setWrongWords] = useState<{ word: string; errors: number }[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) return;
      setBusy(true);
      setError(null);
      try {
        const foundDecks = (await listDecks(user.uid)).filter((deck) => !deck.deleting);
        const cardGroups = await Promise.all(foundDecks.map((deck) => listCards(user.uid, deck.id)));
        const allCards = cardGroups.flat().filter((card) => !card.deleting);
        const from = new Date();
        from.setDate(from.getDate() - 365);
        const allReviews: ReviewData[] = [];
        for (let offset = 0; offset < allCards.length; offset += 10) {
          const batch = allCards.slice(offset, offset + 10);
          const results = await Promise.all(batch.map((card) =>
            listReviewsBetween(user.uid, card.deckId, card.id, from, new Date()),
          ));
          batch.forEach((card, index) => {
            allReviews.push(...results[index].map((review) => ({
              date: review.reviewedAt,
              cardId: `${card.deckId}/${card.id}`,
              grade: review.grade,
            })));
          });
        }
        const quizData = await listQuizResults(user.uid);
        const totalAnswers = quizData.sessions.reduce((sum, session) => sum + session.total, 0);
        const totalCorrect = quizData.sessions.reduce((sum, session) => sum + session.correct, 0);
        const errorCounts = new Map<string, number>();
        quizData.answers.filter((answer) => !answer.correct).forEach((answer) => {
          const failedCard = allCards.find((card) => card.id === answer.cardId);
          if (failedCard) errorCounts.set(failedCard.front, (errorCounts.get(failedCard.front) ?? 0) + 1);
        });
        if (active) {
          setDecks(foundDecks);
          setCards(allCards);
          setReviews(allReviews);
          setQuizAccuracy(totalAnswers ? Math.round(totalCorrect / totalAnswers * 100) : null);
          setWrongWords([...errorCounts].map(([word, errors]) => ({ word, errors }))
            .sort((a, b) => b.errors - a.errors).slice(0, 5));
        }
      } catch (loadError) {
        if (active) setError(getFirebaseAuthErrorMessage(loadError));
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [user]);

  if (loading || !user) return <main className="workspace-page">正在整理學習數據…</main>;

  const today = new Date();
  const periods = getReviewPeriods(today);
  const uniqueReviewed = new Set(reviews.filter((review) => review.date >= periods.thisYear.start).map((review) => review.cardId)).size;
  const mastered = cards.filter((card) => (card.fsrs?.stability ?? card.intervalDays) >= 21).length;
  const due = cards.filter((card) => card.dueAt <= today).length;
  const dailyData = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 13 + index);
    const reviewCount = reviews.filter((review) =>
      review.date.getFullYear() === date.getFullYear()
        && review.date.getMonth() === date.getMonth()
        && review.date.getDate() === date.getDate(),
    ).length;
    return { day: `${date.getMonth() + 1}/${date.getDate()}`, count: reviewCount };
  });
  const stabilityDistribution = [
    { name: "新單字", value: cards.filter((card) => card.repetitions === 0).length },
    { name: "學習中", value: cards.filter((card) => card.repetitions > 0 && (card.fsrs?.stability ?? card.intervalDays) < 7).length },
    { name: "熟悉", value: cards.filter((card) => {
      const stability = card.fsrs?.stability ?? card.intervalDays;
      return stability >= 7 && stability < 21;
    }).length },
    { name: "已掌握", value: mastered },
  ].filter((item) => item.value > 0);
  const streakDays = new Set(reviews.map((review) => localDateKey(review.date)));
  const checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!streakDays.has(localDateKey(checkDate))) checkDate.setDate(checkDate.getDate() - 1);
  let streak = 0;
  while (streakDays.has(localDateKey(checkDate))) {
    streak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return (
    <main className="workspace-page">
      <header className="page-heading"><div><p className="eyebrow">YOUR LEARNING, IN FOCUS</p><h1>學習數據分析</h1><p className="muted-copy">每一個數字都來自你的字卡與複習紀錄。</p></div></header>
      {error && <p className="notice" role="alert">{error}</p>}
      <section className="dashboard-stats analytics-stats">
        <article className="dashboard-stat"><span className="stat-label">累計學習單字</span><strong>{busy ? "—" : uniqueReviewed}</strong><small>今年至少複習過一次</small></article>
        <article className="dashboard-stat"><span className="stat-label">已掌握單字</span><strong>{busy ? "—" : mastered}</strong><small>穩定度至少 21 天</small></article>
        <article className="dashboard-stat"><span className="stat-label">待複習字卡</span><strong>{busy ? "—" : due}</strong><small>依 FSRS 到期時間計算</small></article>
        <article className="dashboard-stat"><span className="stat-label">測驗平均正確率</span><strong>{busy || quizAccuracy === null ? "—" : `${quizAccuracy}%`}</strong><small>{quizAccuracy === null ? "完成測驗後顯示" : "依所有已完成題目計算"}</small></article>
      </section>
      <section className="analytics-grid">
        <article className="dashboard-card analytics-chart-card"><div className="section-title-row"><div><p className="eyebrow">LAST 14 DAYS</p><h2>每日複習量</h2></div></div><div className="chart-container analytics-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={dailyData}><CartesianGrid stroke="var(--line)" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} /><Tooltip /><Bar dataKey="count" name="複習次數" fill="var(--brand)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></article>
        <article className="dashboard-card analytics-chart-card"><div className="section-title-row"><div><p className="eyebrow">CARD FAMILIARITY</p><h2>字卡熟悉度</h2></div></div>{stabilityDistribution.length ? <div className="chart-container"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={stabilityDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={4}>{stabilityDistribution.map((item, index) => <Cell fill={chartColors[index % chartColors.length]} key={item.name} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div> : <p className="muted-copy">加入字卡後會顯示熟悉度分布。</p>}<div className="distribution-legend">{stabilityDistribution.map((item, index) => <span key={item.name}><i style={{ backgroundColor: chartColors[index % chartColors.length] }} />{item.name} {item.value}</span>)}</div></article>
      </section>
      <section className="analytics-lower-grid">
        <article className="dashboard-card"><div className="section-title-row"><div><p className="eyebrow">DECK PROGRESS</p><h2>字卡集學習進度</h2></div></div>{decks.length ? decks.map((deck) => { const deckCards = cards.filter((card) => card.deckId === deck.id); const masteredCount = deckCards.filter((card) => (card.fsrs?.stability ?? card.intervalDays) >= 21).length; const percent = deckCards.length ? Math.round(masteredCount / deckCards.length * 100) : 0; return <div className="analytics-deck-row" key={deck.id}><div><strong>{deck.name}</strong><span>{masteredCount} / {deckCards.length} 張已掌握</span></div><div className="mini-progress"><span style={{ width: `${percent}%` }} /></div></div>; }) : <p className="muted-copy">還沒有字卡集。</p>}</article>
        <article className="dashboard-card"><div className="section-title-row"><div><p className="eyebrow">WORDS TO REVISIT</p><h2>常錯單字</h2></div></div>{wrongWords.length ? wrongWords.map((item) => <div className="wrong-word-row" key={item.word}><strong>{item.word}</strong><span>答錯 {item.errors} 次</span></div>) : <p className="muted-copy">完成測驗後，這裡會整理需要加強的單字。</p>}</article>
      </section>
      <p className="analytics-method-note">計算方式：已掌握＝FSRS stability ≥ 21 天；已學習＝今年至少一筆複習紀錄；正確率＝所有已完成測驗正確題數 ÷ 作答總題數。連續天數：{streak} 天。</p>
    </main>
  );
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
