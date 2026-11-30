import { beforeEach, describe, expect, it, vi } from "vitest";

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn(() => ({ path: "cards" })),
  doc: vi.fn(() => ({ id: "new-card" })),
  getDocs: vi.fn(),
  serverTimestamp: vi.fn(() => "server-time"),
  writeBatch: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
}));

vi.mock("firebase/firestore", async (importOriginal) => ({
  ...await importOriginal<typeof import("firebase/firestore")>(),
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  getDocs: firestoreMocks.getDocs,
  serverTimestamp: firestoreMocks.serverTimestamp,
  writeBatch: firestoreMocks.writeBatch,
}));

vi.mock("@/lib/firebase/client", () => ({
  getFirestoreDb: vi.fn(() => ({})),
}));

import {
  importVocabularyCards,
  listVocabularyTopics,
} from "../lib/firestore/topic-catalog";
import bundledTopics from "../lib/firestore/topic-vocabulary.json";

describe("importVocabularyCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.getDocs.mockResolvedValue({
      docs: [{ data: () => ({ front: "Company" }) }],
    });
    firestoreMocks.writeBatch.mockReturnValue({
      set: firestoreMocks.batchSet,
      commit: firestoreMocks.batchCommit,
    });
    firestoreMocks.batchCommit.mockResolvedValue(undefined);
  });

  it("skips case-insensitive duplicates and writes remaining cards", async () => {
    const result = await importVocabularyCards("user-1", "deck-1", [
      { front: "company", back: "公司", partOfSpeech: "名詞" },
      { front: "negotiate", back: "協商", partOfSpeech: "動詞" },
      { front: "NEGOTIATE", back: "協商", partOfSpeech: "動詞" },
    ]);

    expect(result).toEqual({ savedCount: 1, duplicateCount: 2 });
    expect(firestoreMocks.batchSet).toHaveBeenCalledTimes(1);
    expect(firestoreMocks.batchCommit).toHaveBeenCalledOnce();
  });

  it("rejects empty imports without reading or writing Firestore", async () => {
    await expect(importVocabularyCards("user-1", "deck-1", []))
      .rejects.toThrow("一次請選擇 1 到 50 張字卡。");
    expect(firestoreMocks.getDocs).not.toHaveBeenCalled();
    expect(firestoreMocks.batchCommit).not.toHaveBeenCalled();
  });

  it("writes missing topic documents and returns the verified catalog", async () => {
    firestoreMocks.getDocs
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({
        docs: bundledTopics.map((topic) => ({
          id: topic.id,
          data: () => ({ ...topic, version: 1 }),
        })),
      });

    const topics = await listVocabularyTopics("user-1");

    expect(topics).toHaveLength(100);
    expect(firestoreMocks.batchSet).toHaveBeenCalledTimes(100);
    expect(firestoreMocks.batchCommit).toHaveBeenCalledOnce();
  });

  it("surfaces catalog database failures", async () => {
    firestoreMocks.getDocs.mockRejectedValueOnce(new Error("Firestore unavailable"));

    await expect(listVocabularyTopics("user-1")).rejects.toThrow("Firestore unavailable");
    expect(firestoreMocks.batchCommit).not.toHaveBeenCalled();
  });
});
