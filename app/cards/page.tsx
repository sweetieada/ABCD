"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Heart, Library, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { createCard, deleteCard, listCards, setCardFavorite, updateCard } from "@/lib/firestore/cards";
import { listDecks } from "@/lib/firestore/decks";
import type { Deck, Flashcard } from "@/types/models";

export default function CardsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [deckId, setDeckId] = useState("");
  const [filterDeckId, setFilterDeckId] = useState("");
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [showFavorites, setShowFavorites] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [partOfSpeech, setPartOfSpeech] = useState("");
  const [exampleEn, setExampleEn] = useState("");
  const [exampleZh, setExampleZh] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh(nextDecks?: Deck[]) {
    if (!user) return;
    const currentDecks = nextDecks ?? decks;
    const cardsByDeck = await Promise.all(
      currentDecks.filter((deck) => !deck.deleting)
        .map((deck) => listCards(user.uid, deck.id)),
    );
    setCards(cardsByDeck.flat().filter((card) => !card.deleting));
  }

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) return;
      try {
        const foundDecks = (await listDecks(user.uid)).filter((deck) => !deck.deleting);
        const cardsByDeck = await Promise.all(
          foundDecks.map((deck) => listCards(user.uid, deck.id)),
        );
        if (active) {
          setDecks(foundDecks);
          setDeckId((current) => current || foundDecks[0]?.id || "");
          setCards(cardsByDeck.flat().filter((card) => !card.deleting));
        }
      } catch (error) {
        if (active) setMessage(getFirebaseAuthErrorMessage(error));
      }
    }
    void load();
    return () => { active = false; };
  }, [user]);

  const visibleCards = useMemo(() => cards.filter((card) => {
    const inDeck = !filterDeckId || card.deckId === filterDeckId;
    const matchesText = `${card.front} ${card.back} ${card.exampleEn}`
      .toLocaleLowerCase("zh-TW")
      .includes(search.trim().toLocaleLowerCase("zh-TW"));
    const matchesCategory = category === "all" || card.category === category;
    return inDeck && matchesText && matchesCategory && (!showFavorites || card.favorite);
  }), [cards, category, filterDeckId, search, showFavorites]);

  async function handleAddCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !deckId) return;
    setBusy(true);
    setMessage(null);
    try {
      const input = { front, back, partOfSpeech, exampleEn, exampleZh };
      if (editingCardId) await updateCard(user.uid, deckId, editingCardId, input);
      else await createCard(user.uid, deckId, input);
      const wasEditing = Boolean(editingCardId);
      setEditingCardId(null);
      setFront("");
      setBack("");
      setPartOfSpeech("");
      setExampleEn("");
      setExampleZh("");
      await refresh();
      setMessage(wasEditing ? "單字卡已更新。" : "單字卡已加入字卡庫。");
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user) return <main className="page-shell">正在載入字卡庫…</main>;

  return (
    <main className="workspace-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">WORDS THAT STAY</p>
          <h1>我的字卡庫</h1>
          <p className="muted-copy">整理、搜尋並管理你的個人字彙收藏。</p>
        </div>
      </header>
      {message && <p className="notice" role="status">{message}</p>}

      <section className="library-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input aria-label="搜尋單字" onChange={(event) => setSearch(event.target.value)} placeholder="搜尋單字、翻譯或例句" value={search} />
        </label>
        <select aria-label="篩選字卡集" onChange={(event) => setFilterDeckId(event.target.value)} value={filterDeckId}>
          <option value="">所有字卡集</option>
          {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
        </select>
        <select aria-label="依分類篩選" onChange={(event) => setCategory(event.target.value)} value={category}>
          <option value="all">所有分類</option>
          <option value="general">一般英文</option>
          <option value="business">商業英文</option>
          <option value="exam">考試英文</option>
        </select>
        <button aria-pressed={showFavorites} className={`button button-secondary${showFavorites ? " selected" : ""}`} onClick={() => setShowFavorites((current) => !current)} type="button">
          <Heart size={16} /> 收藏
        </button>
      </section>

      {decks.length === 0 ? (
        <section className="empty-state">
          <LibraryEmpty />
          <h2>字卡庫還是空的</h2>
          <p>先建立一個字卡集，再開始收藏你的單字。</p>
          <a className="button" href="/dashboard">前往建立字卡集</a>
        </section>
      ) : (
        <div className="library-layout">
          <form className="panel stack card-create-form" onSubmit={(event) => void handleAddCard(event)}>
            <div className="section-title-row">
              <div><p className="eyebrow">{editingCardId ? "EDIT A WORD" : "ADD A WORD"}</p><h2>{editingCardId ? "編輯單字卡" : "新增單字卡"}</h2></div>
              <span className="icon-tile"><Plus size={19} /></span>
            </div>
            <label className="field">新增至字卡集（必填）
              <select
                aria-label="新增至字卡集"
                onChange={(event) => setDeckId(event.target.value)}
                required
                value={deckId}
              >
                <option disabled value="">請選擇字卡集</option>
                {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
              </select>
            </label>
            <label className="field">英文單字（必填）<input maxLength={500} onChange={(event) => setFront(event.target.value)} required value={front} /></label>
            <label className="field">中文翻譯（必填）<input maxLength={1000} onChange={(event) => setBack(event.target.value)} required value={back} /></label>
            <label className="field">詞性（必填）<input maxLength={40} onChange={(event) => setPartOfSpeech(event.target.value)} placeholder="noun / verb" required value={partOfSpeech} /></label>
            <label className="field">英文例句（選填）<textarea maxLength={1000} onChange={(event) => setExampleEn(event.target.value)} rows={2} value={exampleEn} /></label>
            <label className="field">例句中文（選填）<textarea maxLength={1000} onChange={(event) => setExampleZh(event.target.value)} rows={2} value={exampleZh} /></label>
            <div className="deck-actions">
              <button className="button" disabled={busy || !deckId} type="submit">{busy ? "儲存中…" : editingCardId ? "儲存變更" : "加入字卡庫"}</button>
              {editingCardId && <button className="button button-secondary" onClick={() => cancelEdit()} type="button">取消</button>}
            </div>
          </form>

          <section className="word-list" aria-label="字卡清單">
            <div className="section-title-row">
              <div><p className="eyebrow">YOUR COLLECTION</p><h2>{visibleCards.length} 張單字卡</h2></div>
            </div>
            {visibleCards.length === 0 ? (
              <div className="empty-state compact-empty"><h3>沒有符合條件的單字</h3><p>調整搜尋關鍵字或篩選條件。</p></div>
            ) : visibleCards.map((card) => (
              <article className="word-row" key={`${card.deckId}-${card.id}`}>
                <div className="word-main">
                  <div className="word-title-line">
                    <h3>{card.front}</h3>
                    {card.partOfSpeech && <span className="word-pos">{card.partOfSpeech}</span>}
                  </div>
                  <p>{card.meaningZh ?? card.back}</p>
                  {card.exampleEn && <small>{card.exampleEn}{card.exampleZh ? ` · ${card.exampleZh}` : ""}</small>}
                  <span className="word-deck-label">{decks.find((deck) => deck.id === card.deckId)?.name ?? "字卡集"}</span>
                </div>
                <div className="word-actions">
                  <button aria-label={`${card.favorite ? "取消收藏" : "收藏"} ${card.front}`} className={`icon-button${card.favorite ? " is-favorite" : ""}`} onClick={() => void toggleFavorite(card)} type="button"><Heart size={18} fill={card.favorite ? "currentColor" : "none"} /></button>
                  <button aria-label={`編輯 ${card.front}`} className="icon-button" onClick={() => startEdit(card)} type="button"><Pencil size={17} /></button>
                  <button aria-label={`刪除 ${card.front}`} className="icon-button danger-icon" onClick={() => void handleDeleteCard(card)} type="button"><Trash2 size={18} /></button>
                </div>
              </article>
            ))}
          </section>
        </div>
      )}
    </main>
  );

  async function toggleFavorite(card: Flashcard) {
    if (!user) return;
    try {
      await setCardFavorite(user.uid, card.deckId, card.id, !card.favorite);
      setCards((items) => items.map((item) => item.id === card.id ? { ...item, favorite: !card.favorite } : item));
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    }
  }

  function startEdit(card: Flashcard) {
    setDeckId(card.deckId);
    setFilterDeckId(card.deckId);
    setEditingCardId(card.id);
    setFront(card.front);
    setBack(card.meaningZh ?? card.back);
    setPartOfSpeech(card.partOfSpeech ?? "");
    setExampleEn(card.exampleEn ?? "");
    setExampleZh(card.exampleZh ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingCardId(null);
    setFront("");
    setBack("");
    setPartOfSpeech("");
    setExampleEn("");
    setExampleZh("");
  }

  async function handleDeleteCard(card: Flashcard) {
    if (!user) return;
    if (!window.confirm(`確定刪除「${card.front}」及其複習紀錄嗎？`)) return;
    try {
      await deleteCard(user.uid, card.deckId, card.id);
      setCards((items) => items.filter((item) => item.id !== card.id));
      setMessage(`已刪除「${card.front}」。`);
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    }
  }
}

function LibraryEmpty() {
  return <span className="empty-icon"><Library size={28} /></span>;
}
