export type ReviewActivity = {
  cardId: string;
  reviewedAt: Date;
};

export type ReviewPeriod = {
  start: Date;
  end: Date;
};

export type ReviewPeriods = {
  today: ReviewPeriod;
  thisWeek: ReviewPeriod;
  thisMonth: ReviewPeriod;
  thisYear: ReviewPeriod;
};

export type ReviewStats = Record<keyof ReviewPeriods, number>;

export function countReviewedCardsInPeriod(
  activities: ReviewActivity[],
  period: ReviewPeriod,
) {
  return new Set(
    activities
      .filter(({ reviewedAt }) => reviewedAt >= period.start && reviewedAt < period.end)
      .map(({ cardId }) => cardId),
  ).size;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getReviewPeriods(now = new Date()): ReviewPeriods {
  const todayStart = startOfDay(now);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);

  const weekStart = new Date(todayStart);
  const daysSinceMonday = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - daysSinceMonday);
  const nextWeekStart = new Date(weekStart);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const nextYearStart = new Date(now.getFullYear() + 1, 0, 1);

  return {
    today: { start: todayStart, end: tomorrowStart },
    thisWeek: { start: weekStart, end: nextWeekStart },
    thisMonth: { start: monthStart, end: nextMonthStart },
    thisYear: { start: yearStart, end: nextYearStart },
  };
}

export function countReviewedCards(
  activities: ReviewActivity[],
  periods: ReviewPeriods,
): ReviewStats {
  const stats: ReviewStats = {
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
    thisYear: 0,
  };

  for (const [key, period] of Object.entries(periods) as [
    keyof ReviewPeriods,
    ReviewPeriod,
  ][]) {
    stats[key] = countReviewedCardsInPeriod(activities, period);
  }

  return stats;
}

export function localDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function calculateStreak(dates: Date[], now = new Date()) {
  const reviewDays = new Set(dates.map((date) => localDayKey(date)));
  const cursor = startOfDay(now);
  if (!reviewDays.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (reviewDays.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
