"use client";

import Link from "next/link";
import { ArrowRight, BookOpenCheck, Flame, Layers3, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { Deck, Flashcard } from "@/types/models";

type ChartDatum = {
  day: string;
  reviews: number;
};

type DashboardOverviewProps = {
  decks: Deck[];
  cards: Flashcard[];
  cardsLoading: boolean;
  dueCards: Flashcard[];
  masteredCount: number;
  streak: number;
  todayReviews: number;
  dailyGoal: number;
  chartTotal: number;
  chartData: ChartDatum[];
};

export function DashboardOverview({
  decks,
  cards,
  cardsLoading,
  dueCards,
  masteredCount,
  streak,
  todayReviews,
  dailyGoal,
  chartTotal,
  chartData,
}: Readonly<DashboardOverviewProps>) {
  const activeDecks = decks.filter((deck) => !deck.deleting);

  return (
    <>
      <section className="dashboard-stats" aria-label="學習概況">
        <article className="dashboard-stat stat-blue">
          <span className="stat-icon"><Layers3 size={18} /></span>
          <span className="stat-label">字卡總數</span>
          <strong>{cardsLoading ? "—" : cards.length}</strong>
          <small>收錄在 {activeDecks.length} 個字卡集</small>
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
          <strong>{cardsLoading ? "—" : masteredCount}</strong>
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
          {activeDecks.slice(0, 3).map((deck) => {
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
          {activeDecks.length === 0 && (
            <p className="muted-copy">字卡集載入中，或建立一個新的字卡集開始學習。</p>
          )}
        </div>
      </section>
    </>
  );
}
