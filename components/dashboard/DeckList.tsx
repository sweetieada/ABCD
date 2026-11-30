"use client";

import type { Deck } from "@/types/models";

type DeckListProps = {
  decks: Deck[];
  visibleDecks: Deck[];
  deckSearch: string;
  deckCategory: string;
  deletingDeckId: string | null;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onEdit: (deck: Deck) => void;
  onDelete: (deck: Deck) => void;
};

export function DeckList({
  decks,
  visibleDecks,
  deckSearch,
  deckCategory,
  deletingDeckId,
  onSearchChange,
  onCategoryChange,
  onEdit,
  onDelete,
}: Readonly<DeckListProps>) {
  return (
    <section aria-labelledby="deck-list-title">
      <div className="section-title-row">
        <div><p className="eyebrow">YOUR COLLECTIONS</p><h2 id="deck-list-title">我的字卡集</h2></div>
        <div className="deck-filter-controls">
          <input
            aria-label="搜尋字卡集"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="搜尋字卡集"
            value={deckSearch}
          />
          <select
            aria-label="字卡集分類"
            onChange={(event) => onCategoryChange(event.target.value)}
            value={deckCategory}
          >
            <option value="all">所有分類</option>
            <option value="general">一般英文</option>
            <option value="business">商業英文</option>
            <option value="exam">考試英文</option>
          </select>
        </div>
      </div>
      {visibleDecks.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>{decks.length ? "沒有符合的字卡集。" : "正在準備你的字卡集…"}</p>
      ) : (
        visibleDecks.map((deck) => {
          const isDeleting = deletingDeckId === deck.id;
          return (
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
                  disabled={isDeleting || deck.deleting}
                  onClick={() => onEdit(deck)}
                  type="button"
                >
                  編輯
                </button>
                <button
                  className="button button-danger"
                  disabled={isDeleting}
                  onClick={() => onDelete(deck)}
                  type="button"
                >
                  {deck.deleting ? "繼續刪除" : "刪除"}
                </button>
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
