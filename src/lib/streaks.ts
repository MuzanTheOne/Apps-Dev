import type { Habit, Setback } from '../types/steady';

export const MILESTONES = [7, 14, 30, 60, 90, 180, 365] as const;

export interface HabitStreakStats {
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  prevMilestone: number;
  nextMilestone: number;
  progressRatio: number; // 0 to 1 within current milestone band
  daysToNextMilestone: number;
  weeklyCheckins: number;
  weeklyTarget: number;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function diffDaysLocal(startKey: string, endKey: string): number {
  const a = parseLocalDateKey(startKey).getTime();
  const b = parseLocalDateKey(endKey).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function getMilestoneProgress(currentStreak: number): {
  prevMilestone: number;
  nextMilestone: number;
  progressRatio: number;
  daysToNextMilestone: number;
} {
  for (let i = 0; i < MILESTONES.length; i++) {
    const target = MILESTONES[i];
    if (currentStreak < target) {
      const prev = i === 0 ? 0 : MILESTONES[i - 1];
      const span = Math.max(1, target - prev);
      const ratio = Math.max(0, Math.min(1, (currentStreak - prev) / span));
      return {
        prevMilestone: prev,
        nextMilestone: target,
        progressRatio: ratio,
        daysToNextMilestone: target - currentStreak,
      };
    }
  }
  const prev = Math.floor(currentStreak / 365) * 365;
  const next = prev + 365;
  return {
    prevMilestone: prev,
    nextMilestone: next,
    progressRatio: Math.max(0.05, Math.min(1, (currentStreak - prev) / 365)),
    daysToNextMilestone: next - currentStreak,
  };
}

export function getLocalWeekStartKey(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  d.setDate(d.getDate() - d.getDay());
  return toLocalDateKey(d);
}

export function getWeeklyCheckinCount(habit: Habit, now: Date = new Date()): number {
  const todayKey = toLocalDateKey(now);
  const currentWeekKey = getLocalWeekStartKey(todayKey);
  const unique = new Set(habit.checkins);
  let count = 0;
  for (const d of unique) {
    if (d <= todayKey && getLocalWeekStartKey(d) === currentWeekKey) {
      count += 1;
    }
  }
  return count;
}

export function calculateHabitStats(
  habit: Habit,
  setbacks: Setback[],
  now: Date = new Date()
): HabitStreakStats {
  const todayKey = toLocalDateKey(now);
  const weeklyTarget =
    typeof habit.weeklyTarget === 'number' && habit.weeklyTarget >= 1 && habit.weeklyTarget <= 7
      ? Math.round(habit.weeklyTarget)
      : 7;

  if (habit.type === 'build') {
    const uniqueDates = Array.from(new Set(habit.checkins))
      .filter((d) => d <= todayKey)
      .sort();
    const totalDays = uniqueDates.length;
    const currentWeekKey = getLocalWeekStartKey(todayKey);
    const weeklyCheckins = uniqueDates.filter(
      (d) => getLocalWeekStartKey(d) === currentWeekKey
    ).length;

    if (weeklyTarget < 7) {
      const countsByWeek = new Map<string, number>();
      for (const d of uniqueDates) {
        const wk = getLocalWeekStartKey(d);
        countsByWeek.set(wk, (countsByWeek.get(wk) ?? 0) + 1);
      }

      let longest = 0;
      let run = 0;

      if (uniqueDates.length > 0) {
        const startWeek = parseLocalDateKey(getLocalWeekStartKey(uniqueDates[0]));
        const endWeek = parseLocalDateKey(currentWeekKey);
        const cursor = new Date(startWeek);

        let safety = 0;
        while (cursor.getTime() < endWeek.getTime() && safety < 2000) {
          const wkKey = toLocalDateKey(cursor);
          const count = countsByWeek.get(wkKey) ?? 0;
          if (count >= weeklyTarget) {
            run += count;
            if (run > longest) longest = run;
          } else {
            run = 0;
          }
          cursor.setDate(cursor.getDate() + 7);
          safety += 1;
        }
      }

      const current = run + weeklyCheckins;
      if (current > longest) longest = current;

      const milestoneInfo = getMilestoneProgress(current);
      return {
        currentStreak: current,
        longestStreak: longest,
        totalDays,
        weeklyCheckins,
        weeklyTarget,
        ...milestoneInfo,
      };
    }

    // Standard daily consecutive build streak (weeklyTarget === 7)
    let longest = 0;
    let run = 0;
    for (let i = 0; i < uniqueDates.length; i++) {
      if (i === 0) {
        run = 1;
      } else {
        const gap = diffDaysLocal(uniqueDates[i - 1], uniqueDates[i]);
        run = gap === 1 ? run + 1 : 1;
      }
      if (run > longest) longest = run;
    }

    // Current consecutive run ending today or yesterday
    let current = 0;
    const dateSet = new Set(uniqueDates);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);

    let cursor: Date | null = null;
    if (dateSet.has(todayKey)) {
      cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (dateSet.has(yesterdayKey)) {
      cursor = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
    }

    while (cursor && dateSet.has(toLocalDateKey(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const milestoneInfo = getMilestoneProgress(current);
    return {
      currentStreak: current,
      longestStreak: longest,
      totalDays,
      weeklyCheckins,
      weeklyTarget: 7,
      ...milestoneInfo,
    };
  }

  // 'quit' habit: days without a setback
  const habitSetbacks = setbacks
    .filter((s) => s.habitId === habit.id)
    .map((s) => toLocalDateKey(new Date(s.timestamp)))
    .filter((d) => d >= habit.startDate && d <= todayKey)
    .sort();

  const uniqueSetbackDays = Array.from(new Set(habitSetbacks));
  const totalElapsed = diffDaysLocal(habit.startDate, todayKey);
  // Total clean days: if today has no setback and startDate <= today, count elapsed days minus unique setback days (minimum 0)
  const totalDays = Math.max(0, totalElapsed - uniqueSetbackDays.length + (habit.startDate <= todayKey && !uniqueSetbackDays.includes(todayKey) ? 1 : 0));

  // Segments between startDate -> setback1 -> setback2 -> ... -> todayKey
  let longest = 0;
  let anchor = habit.startDate;
  for (const setbackDay of uniqueSetbackDays) {
    const span = diffDaysLocal(anchor, setbackDay);
    if (span > longest) longest = span;
    anchor = setbackDay;
  }
  const current = uniqueSetbackDays.length > 0 ? diffDaysLocal(anchor, todayKey) : diffDaysLocal(habit.startDate, todayKey);
  if (current > longest) longest = current;

  const milestoneInfo = getMilestoneProgress(current);
  return {
    currentStreak: current,
    longestStreak: longest,
    totalDays,
    weeklyCheckins: 0,
    weeklyTarget: 7,
    ...milestoneInfo,
  };
}

export function getUncelebratedMilestone(
  currentStreak: number,
  celebratedList: number[] = []
): number | null {
  const reached = MILESTONES.filter((m) => currentStreak >= m);
  if (reached.length === 0) return null;
  const highest = reached[reached.length - 1];
  if (!celebratedList.includes(highest)) {
    return highest;
  }
  return null;
}
