import { describe, expect, it } from "vitest";
import {
  calculateStreak,
  countReviewedCards,
  countReviewedCardsInPeriod,
  getReviewPeriods,
} from "../lib/reviews/stats";

describe("review statistics", () => {
  it("creates local calendar ranges for today, Monday-based week, month, and year", () => {
    const now = new Date(2026, 10, 25, 12, 30);
    const periods = getReviewPeriods(now);

    expect(periods.today.start).toEqual(new Date(2026, 10, 25));
    expect(periods.today.end).toEqual(new Date(2026, 10, 26));
    expect(periods.thisWeek.start).toEqual(new Date(2026, 10, 23));
    expect(periods.thisWeek.end).toEqual(new Date(2026, 10, 30));
    expect(periods.thisMonth.start).toEqual(new Date(2026, 10, 1));
    expect(periods.thisMonth.end).toEqual(new Date(2026, 11, 1));
    expect(periods.thisYear.start).toEqual(new Date(2026, 0, 1));
    expect(periods.thisYear.end).toEqual(new Date(2027, 0, 1));
  });

  it("counts unique cards within each period", () => {
    const periods = getReviewPeriods(new Date(2026, 10, 25, 12));
    const stats = countReviewedCards(
      [
        { cardId: "today-card", reviewedAt: new Date(2026, 10, 25, 9) },
        { cardId: "today-card", reviewedAt: new Date(2026, 10, 25, 10) },
        { cardId: "week-card", reviewedAt: new Date(2026, 10, 23, 9) },
        { cardId: "month-card", reviewedAt: new Date(2026, 10, 5, 9) },
        { cardId: "year-card", reviewedAt: new Date(2026, 5, 2, 9) },
        { cardId: "last-year-card", reviewedAt: new Date(2025, 11, 31, 23) },
      ],
      periods,
    );

    expect(stats).toEqual({
      today: 1,
      thisWeek: 2,
      thisMonth: 3,
      thisYear: 4,
    });
  });

  it("uses the same unique-card count for the dashboard daily goal and profile", () => {
    const periods = getReviewPeriods(new Date(2026, 10, 25, 12));
    const activities = [
      { cardId: "deck-a/card-1", reviewedAt: new Date(2026, 10, 25, 9) },
      { cardId: "deck-a/card-1", reviewedAt: new Date(2026, 10, 25, 9, 5) },
      { cardId: "deck-b/card-2", reviewedAt: new Date(2026, 10, 25, 10) },
      { cardId: "deck-a/card-3", reviewedAt: new Date(2026, 10, 24, 23, 59) },
    ];

    expect(countReviewedCardsInPeriod(activities, periods.today)).toBe(2);
    expect(countReviewedCards(activities, periods).today).toBe(2);
  });

  it("calculates consecutive study streaks consistently across pages", () => {
    const now = new Date(2026, 10, 25, 12);
    expect(calculateStreak([
      new Date(2026, 10, 25, 9),
      new Date(2026, 10, 24, 18),
      new Date(2026, 10, 23, 8),
      new Date(2026, 10, 21, 8),
    ], now)).toBe(3);

    expect(calculateStreak([
      new Date(2026, 10, 24, 18),
      new Date(2026, 10, 23, 8),
    ], now)).toBe(2);

    expect(calculateStreak([], now)).toBe(0);
  });
});
