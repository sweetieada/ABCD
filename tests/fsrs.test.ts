import { describe, expect, it } from "vitest";
import { nextFsrsReview, newFsrsCard, toFsrsCardState } from "../lib/srs/fsrs";

describe("FSRS scheduling", () => {
  it("uses the FSRS algorithm and schedules Again earlier than Good", () => {
    const now = new Date("2026-01-02T09:00:00.000Z");
    const again = nextFsrsReview(undefined, "again", now).card;
    const good = nextFsrsReview(undefined, "good", now).card;

    expect(again.due.getTime()).toBeLessThan(good.due.getTime());
    expect(again.reps).toBe(1);
    expect(good.reps).toBe(1);
    expect(toFsrsCardState(good).state).toBe(good.state);
  });

  it("creates an FSRS new card with a real due date", () => {
    const now = new Date("2026-01-02T09:00:00.000Z");
    const card = newFsrsCard(now);
    expect(card.due).toEqual(now);
    expect(card.reps).toBe(0);
    expect(card.stability).toBe(0);
  });
});
