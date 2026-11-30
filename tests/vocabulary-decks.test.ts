import { describe, expect, it } from "vitest";
import { curatedVocabularyDecks } from "../lib/firestore/vocabulary-decks";

describe("curated vocabulary decks", () => {
  it("provides four complete decks of 20 unique cards without phonetics", () => {
    expect(curatedVocabularyDecks).toHaveLength(4);
    for (const deck of curatedVocabularyDecks) {
      expect(deck.cards).toHaveLength(20);
      expect(new Set(deck.cards.map((card) => card.front.toLocaleLowerCase("en-US"))).size)
        .toBe(20);
      for (const card of deck.cards) {
        expect(card.front.trim()).not.toBe("");
        expect(card.back.trim()).not.toBe("");
        expect(card.partOfSpeech.trim()).not.toBe("");
        expect(card.exampleEn?.trim()).not.toBe("");
        expect(card.exampleZh?.trim()).not.toBe("");
        expect(card).not.toHaveProperty("phonetic");
      }
    }
  });
});
