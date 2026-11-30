import { describe, expect, it } from "vitest";
import topics from "../lib/firestore/topic-vocabulary.json";

describe("topic vocabulary catalog", () => {
  it("contains 100 topics with 50 unique words in each topic and across the catalog", () => {
    expect(topics).toHaveLength(100);
    const allWords: string[] = [];

    for (const topic of topics) {
      expect(topic.cards).toHaveLength(50);
      expect(new Set(topic.cards.map((card) => card.front.toLowerCase())).size).toBe(50);
      for (const card of topic.cards) {
        expect(card.front.trim()).not.toBe("");
        expect(card.back.trim()).not.toBe("");
        expect(card.partOfSpeech.trim()).not.toBe("");
        allWords.push(card.front.toLowerCase());
      }
    }

    expect(new Set(allWords)).toHaveLength(5000);
    expect(new Set(topics.map((topic) => topic.id))).toHaveLength(100);
  });
});
