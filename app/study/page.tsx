"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Heart, RotateCcw, Volume2 } from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { listCards, recordStudyReview, setCardFavorite } from "@/lib/firestore/cards";
import { listDecks } from "@/lib/firestore/decks";
import type { Deck, Flashcard, StudyRating } from "@/types/models";

const ratingButtons: { rating: StudyRating; label: string; hint: string }[] = [
  { rating: "again", label: "不認識", hint: "很快再複習" },
  { rating: "hard", label: "有點印象", hint: "縮短間隔" },
  { rating: "good", label: "完全記得", hint: "延長間隔" },
];

export default function StudyPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [deckId, setDeckId] = useState("");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadCards = useCallback(async (selectedDeckId: string, knownDecks?: Deck[]) => {
    if (!user) return;
    const allDecks = knownDecks ?? decks;
    const selectedDecks = allDecks.filter((deck) =>
      !deck.deleting && (!selectedDeckId || deck.id === selectedDeckId),
    );
    const results = await Promise.all(
      selectedDecks.map((deck) => listCards(user.uid, deck.id)),
    );
    const now = new Date();
    const available = results.flat()
      .filter((card) => !card.deleting && card.dueAt <= now)
      .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
    setCards(available);
    setIndex(0);
    setFlipped(false);
  }, [decks, user]);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      if (!user) return;
      try {
        const foundDecks = (await listDecks(user.uid)).filter((deck) => !deck.deleting);
        const requestedDeck = new URLSearchParams(window.location.search).get("deckId") ?? "";
        const validDeck = foundDecks.some((deck) => deck.id === requestedDeck) ? requestedDeck : "";
        const batches = await Promise.all(
          foundDecks.filter((deck) => !validDeck || deck.id === validDeck)
            .map((deck) => listCards(user.uid, deck.id)),
        );
        if (active) {
          setDecks(foundDecks);
          setDeckId(validDeck);
          setCards(batches.flat().filter((card) => !card.deleting && card.dueAt <= new Date())
            .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime()));
        }
      } catch (error) {
        if (active) setMessage(getFirebaseAuthErrorMessage(error));
      }
    }
    void initialize();
    return () => { active = false; };
  }, [user]);

  const card = cards[index];
  const progress = cards.length ? Math.round(((index + (card ? 1 : 0)) / cards.length) * 100) : 0;
  const deckName = useMemo(() => decks.find((deck) => deck.id === deckId)?.name, [deckId, decks]);

  const move = useCallback((direction: -1 | 1) => {
    if (!cards.length) return;
    setIndex((current) => (current + direction + cards.length) % cards.length);
    setFlipped(false);
  }, [cards.length]);

  const submitRating = useCallback(async (rating: StudyRating) => {
    if (!user || !card || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await recordStudyReview(user.uid, card.deckId, card.id, rating, crypto.randomUUID());
      setReviewed((count) => count + 1);
      if (index + 1 < cards.length) {
        setIndex((current) => current + 1);
        setFlipped(false);
      } else {
        setCards([]);
        setIndex(0);
      }
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [busy, card, cards.length, index, user]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowLeft") {
        move(-1);
      } else if (event.key === "ArrowRight") {
        move(1);
      } else if (event.key === "1") {
        void submitRating("again");
      } else if (event.key === "2") {
        void submitRating("hard");
      } else if (event.key === "3") {
        void submitRating("good");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [move, submitRating]);

  async function toggleFavorite() {
    if (!user || !card) return;
    try {
      await setCardFavorite(user.uid, card.deckId, card.id, !card.favorite);
      setCards((items) => items.map((item) =>
        item.id === card.id ? { ...item, favorite: !item.favorite } : item,
      ));
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    }
  }

  function speakWord() {
    if (!card || !("speechSynthesis" in window)) {
      setMessage("此瀏覽器不支援語音播放。");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(card.front);
    utterance.lang = "en-US";
    utterance.rate = Number(localStorage.getItem("lexiai:speechRate") ?? "1");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function changeDeck(nextDeckId: string) {
    setDeckId(nextDeckId);
    setMessage(null);
    setReviewed(0);
    try {
      await loadCards(nextDeckId);
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    }
  }

  if (loading || !user) return <main className="workspace-page">正在準備學習內容…</main>;

  return (
    <main className="workspace-page study-page">
      <header className="page-heading study-heading">
        <div>
          <p className="eyebrow">FOCUS MODE</p>
          <h1>智慧字卡學習</h1>
          <p className="muted-copy">{deckName ?? "依到期時間優先安排字卡"} · 快捷鍵：空白翻面、← → 換卡、1–3 評分</p>
        </div>
        <label className="deck-picker">選擇字卡集
          <select onChange={(event) => void changeDeck(event.target.value)} value={deckId}>
            <option value="">所有字卡集</option>
            {decks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </header>
      {message && <p className="notice" role="alert">{message}</p>}

      {card ? (
        <section className="study-session">
          <div className="study-progress-row">
            <span>今日待複習</span>
            <strong>{index + 1}<span> / {cards.length}</span></strong>
          </div>
          <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
          <div className={`study-card-stage${flipped ? " is-flipped" : ""}`}>
            <button aria-label={flipped ? "翻回單字正面" : "翻開查看單字解釋"} className="study-card" onClick={() => setFlipped((value) => !value)} type="button">
              <span className="study-card-face study-card-front">
                <span className="word-pos">{card.partOfSpeech || "單字"}</span>
                <strong>{card.front}</strong>
                <span className="study-card-tip">點擊卡片或按空白鍵翻面</span>
              </span>
              <span className="study-card-face study-card-back">
                <span className="study-card-meaning">{card.meaningZh ?? card.back}</span>
                {card.exampleEn && <span className="study-example">{card.exampleEn}</span>}
                {card.exampleZh && <span className="study-example-translation">{card.exampleZh}</span>}
                {card.synonyms?.length ? <span className="study-synonyms">同義詞：{card.synonyms.join("、")}</span> : null}
                <span className="study-card-tip">點擊卡片返回單字</span>
              </span>
            </button>
          </div>
          <div className="study-controls">
            <button aria-label="上一張" className="icon-button" disabled={cards.length < 2} onClick={() => move(-1)} type="button"><ArrowLeft size={20} /></button>
            <button className="button button-secondary" onClick={speakWord} type="button"><Volume2 size={17} /> 發音</button>
            <button aria-label={card.favorite ? "取消收藏" : "收藏"} className={`icon-button${card.favorite ? " is-favorite" : ""}`} onClick={() => void toggleFavorite()} type="button"><Heart fill={card.favorite ? "currentColor" : "none"} size={20} /></button>
            <button aria-label="下一張" className="icon-button" disabled={cards.length < 2} onClick={() => move(1)} type="button"><ArrowRight size={20} /></button>
          </div>
          {flipped && (
            <div className="rating-panel">
              <p>回想得如何？你的評分會用來安排下次複習時間。</p>
              <div className="rating-buttons">
                {ratingButtons.map(({ rating, label, hint }) => (
                  <button className={`rating-button rating-${rating}`} disabled={busy} key={rating} onClick={() => void submitRating(rating)} type="button">
                    <strong>{busy ? "儲存中…" : label}</strong><span>{hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="study-complete">
          <span className="success-orbit"><RotateCcw size={28} /></span>
          <p className="eyebrow">{reviewed ? "SESSION COMPLETE" : "ALL CAUGHT UP"}</p>
          <h2>{reviewed ? "今天的複習完成了！" : "目前沒有到期的單字"}</h2>
          <p>{reviewed ? `你剛剛完成 ${reviewed} 張字卡複習，保持這個節奏。` : "新加入的單字或之後到期的字卡會出現在這裡。"} </p>
          <div className="study-complete-actions">
            <button className="button" onClick={() => void changeDeck(deckId)} type="button">重新整理</button>
            <button className="button button-secondary" onClick={() => router.push("/cards")} type="button">前往字卡庫</button>
          </div>
        </section>
      )}
    </main>
  );
}
