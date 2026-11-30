"use client";

import type { FormEvent } from "react";
import type { DeckCategory } from "@/components/dashboard/use-dashboard-data";

type DeckFormProps = {
  editingId: string | null;
  name: string;
  description: string;
  category: DeckCategory;
  saving: boolean;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCategoryChange: (value: DeckCategory) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancelEdit: () => void;
};

export function DeckForm({
  editingId,
  name,
  description,
  category,
  saving,
  onNameChange,
  onDescriptionChange,
  onCategoryChange,
  onSubmit,
  onCancelEdit,
}: Readonly<DeckFormProps>) {
  return (
    <form className="stack" onSubmit={onSubmit}>
      <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{editingId ? "編輯字卡集" : "建立字卡集"}</h2>
      <label className="field">
        牌組名稱
        <input
          maxLength={120}
          onChange={(event) => onNameChange(event.target.value)}
          required
          value={name}
        />
      </label>
      <label className="field">
        描述（選填）
        <textarea
          maxLength={1000}
          onChange={(event) => onDescriptionChange(event.target.value)}
          rows={3}
          value={description}
        />
      </label>
      <label className="field">分類
        <select
          onChange={(event) => onCategoryChange(event.target.value as DeckCategory)}
          value={category}
        >
          <option value="general">一般英文</option>
          <option value="business">商業英文</option>
          <option value="exam">考試英文</option>
        </select>
      </label>
      <div className="deck-actions">
        <button className="button" disabled={saving} type="submit">
          {saving ? "儲存中…" : editingId ? "儲存變更" : "建立字卡集"}
        </button>
        {editingId && (
          <button
            className="button button-secondary"
            onClick={onCancelEdit}
            type="button"
          >
            取消編輯
          </button>
        )}
      </div>
    </form>
  );
}
