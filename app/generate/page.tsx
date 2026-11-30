"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  CheckCheck,
  LoaderCircle,
  Search,
} from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { listDecks } from "@/lib/firestore/decks";
import {
  importVocabularyCards,
  listVocabularyTopics,
  type VocabularyTopic,
} from "@/lib/firestore/topic-catalog";
import type { Deck } from "@/types/models";

const categoryLabels: Record<VocabularyTopic["category"], string> = {
  general: "一般主題",
  business: "商務英文",
  exam: "考試英文",
};

export default function GeneratePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [topics, setTopics] = useState<VocabularyTopic[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [selectedCardWords, setSelectedCardWords] = useState<Set<string>>(new Set());
  const [deckId, setDeckId] = useState("");
  const [search, setSearch] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    if (user) {
      void Promise.all([
        listDecks(user.uid),
        listVocabularyTopics(user.uid),
      ]).then(([deckResult, topicResult]) => {
        if (!active) return;
        const availableDecks = deckResult.filter((deck) => !deck.deleting);
        setDecks(availableDecks);
        setDeckId((current) => current || availableDecks[0]?.id || "");
        setTopics(topicResult);
        setSelectedTopicId((current) => current || topicResult[0]?.id || "");
        setError(null);
      }).catch((loadError: unknown) => {
        if (active) setError(getFirebaseAuthErrorMessage(loadError));
      }).finally(() => {
        if (active) setCatalogLoading(false);
      });
    }
    return () => { active = false; };
  }, [user]);

  const filteredTopics = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("zh-TW");
    if (!normalized) return topics;
    return topics.filter((topic) =>
      `${topic.name} ${topic.description}`.toLocaleLowerCase("zh-TW").includes(normalized),
    );
  }, [search, topics]);
  const selectedTopic = topics.find((topic) => topic.id === selectedTopicId);
  const selectedCount = selectedCardWords.size;
  const allSelected = selectedTopic?.cards.every((card) =>
    selectedCardWords.has(card.front),
  ) ?? false;

  function chooseTopic(topic: VocabularyTopic) {
    setSelectedTopicId(topic.id);
    setSelectedCardWords(new Set());
    setError(null);
    setMessage(null);
  }

  function toggleCard(word: string) {
    setSelectedCardWords((current) => {
      const next = new Set(current);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  }

  function toggleAllCards() {
    if (!selectedTopic) return;
    setSelectedCardWords(allSelected
      ? new Set()
      : new Set(selectedTopic.cards.map((card) => card.front)),
    );
  }

  async function addSelectedCards() {
    if (!user || !selectedTopic || !deckId || selectedCount === 0) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const cards = selectedTopic.cards
        .filter((card) => selectedCardWords.has(card.front))
        .map((card) => ({
          front: card.front,
          back: card.back,
          meaningZh: card.back,
          partOfSpeech: card.partOfSpeech,
          difficulty: card.difficulty,
          category: card.category,
        }));
      const result = await importVocabularyCards(user.uid, deckId, cards);
      const targetDeck = decks.find((deck) => deck.id === deckId);
      const skipped = result.duplicateCount
        ? `，略過 ${result.duplicateCount} 張重複單字`
        : "";
      setMessage(`已將 ${result.savedCount} 張字卡加入「${targetDeck?.name ?? "字卡集"}」${skipped}。`);
      setSelectedCardWords(new Set());
    } catch (saveError) {
      setError(getFirebaseAuthErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user) return <main className="workspace-page">正在載入主題字彙庫…</main>;

  return (
    <main className="workspace-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">主題單字・自由選學</p>
          <h1>主題字彙庫</h1>
          <p className="muted-copy">從 100 組主題中挑選單字，加入自己的字卡集；每組含 50 張不重複詞卡。</p>
        </div>
        <span className="icon-tile generator-mark"><BookOpen size={21} /></span>
      </header>

      {error && <p className="notice error-notice" role="alert">{error}</p>}
      {message && <p className="notice" role="status">{message}</p>}

      {catalogLoading ? (
        <div className="dashboard-card catalog-loading" role="status">
          <LoaderCircle className="spinner" size={22} />
          <span>正在載入主題字彙並同步到你的資料庫…</span>
        </div>
      ) : (
        <div className="catalog-layout">
          <aside className="dashboard-card catalog-sidebar">
            <label className="field catalog-search">
              搜尋主題
              <span className="search-input-wrap">
                <Search aria-hidden="true" size={17} />
                <input
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="例如：多益、醫療、旅遊"
                  type="search"
                  value={search}
                />
              </span>
            </label>
            <p className="catalog-count">{filteredTopics.length} 組主題</p>
            <nav aria-label="主題清單" className="catalog-topic-list">
              {filteredTopics.map((topic) => (
                <button
                  aria-pressed={selectedTopicId === topic.id}
                  className={`catalog-topic-button${selectedTopicId === topic.id ? " active" : ""}`}
                  key={topic.id}
                  onClick={() => chooseTopic(topic)}
                  type="button"
                >
                  <span>{topic.name}</span>
                  <small>50 張 · {topic.difficulty}</small>
                </button>
              ))}
              {filteredTopics.length === 0 && <p className="muted-copy">找不到符合的主題。</p>}
            </nav>
          </aside>

          <section aria-label="主題字卡預覽" className="dashboard-card catalog-content">
            {selectedTopic ? (
              <>
                <div className="catalog-heading">
                  <div>
                    <p className="eyebrow">{categoryLabels[selectedTopic.category]}・{selectedTopic.difficulty}</p>
                    <h2>{selectedTopic.name}</h2>
                    <p className="muted-copy">{selectedTopic.description}</p>
                  </div>
                  <button
                    className="button button-secondary catalog-select-all"
                    onClick={toggleAllCards}
                    type="button"
                  >
                    <CheckCheck size={17} />
                    {allSelected ? "取消全選" : "全選 50 張"}
                  </button>
                </div>

                <div className="catalog-import-controls">
                  <label className="field">
                    加入至我的字卡集
                    <select
                      onChange={(event) => setDeckId(event.target.value)}
                      value={deckId}
                    >
                      <option disabled value="">選擇字卡集</option>
                      {decks.map((deck) => (
                        <option key={deck.id} value={deck.id}>{deck.name}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="button catalog-import-button"
                    disabled={saving || !deckId || selectedCount === 0}
                    onClick={() => void addSelectedCards()}
                    type="button"
                  >
                    {saving
                      ? <><LoaderCircle className="spinner" size={17} /> 加入中…</>
                      : <><Check size={17} /> 加入 {selectedCount} 張字卡</>}
                  </button>
                </div>
                {decks.length === 0 && (
                  <p className="empty-state compact-empty">
                    你還沒有字卡集，請先到 <Link href="/cards">我的字卡庫</Link> 建立一組。
                  </p>
                )}

                <div className="catalog-card-list">
                  {selectedTopic.cards.map((card) => (
                    <label className="catalog-card-row" key={card.front}>
                      <input
                        checked={selectedCardWords.has(card.front)}
                        onChange={() => toggleCard(card.front)}
                        type="checkbox"
                      />
                      <span className="catalog-card-word">
                        <strong>{card.front}</strong>
                        <small>{card.partOfSpeech} · {card.difficulty}</small>
                      </span>
                      <span className="catalog-card-meaning">{card.back}</span>
                    </label>
                  ))}
                </div>
                <p className="catalog-attribution">
                  <Check aria-hidden="true" size={14} />
                  固定詞庫，不會呼叫 AI；已選 {selectedCount} / 50 張。
                </p>
              </>
            ) : (
              <div className="empty-state">
                <span className="empty-icon"><BookOpen size={26} /></span>
                <h3>{topics.length ? "請選擇一個主題" : "目前沒有可用的主題"}</h3>
                <p>{topics.length ? "從左側清單挑選主題，預覽並勾選要加入的字卡。" : "主題字彙資料尚未載入完成。"}</p>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
