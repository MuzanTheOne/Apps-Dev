import type { Habit, JournalEntry, Setback, Urge } from '../types/steady';
import { toLocalDateKey } from './streaks';

export interface WeeklyUrgePoint {
  weekLabel: string;
  count: number;
}

export interface BucketPoint {
  label: string;
  count: number;
}

export interface TriggerSummary {
  tag: string;
  count: number;
  share: number;
}

export interface HelpfulStrategySummary {
  strategy: string;
  count: number;
  share: number;
}

export interface MoodCorrelationSummary {
  matchedJournalDays: number;
  averageMoodOnUrgeDays: number | null;
  averageMoodOnCalmDays: number | null;
  lowMoodTopTriggers: TriggerSummary[];
}

export interface HabitInsights {
  totalUrges: number;
  averageIntensity: number;
  averageIntensityDrop: number | null;
  urgesPerWeek: WeeklyUrgePoint[];
  byTimeOfDay: BucketPoint[];
  byDayOfWeek: BucketPoint[];
  topTriggers: TriggerSummary[];
  helpfulStrategies: HelpfulStrategySummary[];
  moodCorrelation: MoodCorrelationSummary;
  takeaways: string[];
}

export interface RiskWarning {
  title: string;
  suggestion: string;
  reason: 'time' | 'weekday';
  personalPlans: string[];
}

export interface WeeklySummaryData {
  urgesThisWeek: number;
  urgesLastWeek: number;
  bestDayLabel: string;
  topTrigger: string | null;
  encouragingLine: string;
}

export type CalendarDayStatus = 'clear' | 'urge' | 'setback' | 'future' | 'before-start';

export interface CalendarDayInfo {
  dateKey: string;
  dayNumber: number;
  status: CalendarDayStatus;
  urges: Urge[];
  setbacks: Setback[];
  journal: JournalEntry[];
}

const TIME_BUCKETS = [
  { key: 'morning', label: 'Morning (5am-12pm)', match: (h: number) => h >= 5 && h < 12 },
  { key: 'afternoon', label: 'Afternoon (12pm-5pm)', match: (h: number) => h >= 12 && h < 17 },
  { key: 'evening', label: 'Evening (5pm-10pm)', match: (h: number) => h >= 17 && h < 22 },
  { key: 'late', label: 'Late night (10pm-5am)', match: (h: number) => h >= 22 || h < 5 },
] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAYS_FULL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'] as const;

export function computeInsights(
  allUrges: Urge[],
  habitId: string | null,
  now: Date = new Date(),
  journal: JournalEntry[] = [],
  setbacks: Setback[] = []
): HabitInsights {
  const urges = habitId ? allUrges.filter((u) => u.habitId === habitId) : allUrges;
  const scopedSetbacks = habitId ? setbacks.filter((s) => s.habitId === habitId) : setbacks;
  const totalUrges = urges.length;
  const averageIntensity =
    totalUrges > 0
      ? Math.round((urges.reduce((acc, u) => acc + u.intensity, 0) / totalUrges) * 10) / 10
      : 0;

  // Before/after intensity shift
  const urgesWithAfter = urges.filter(
    (u) => typeof u.afterIntensity === 'number' && u.afterIntensity >= 1 && u.afterIntensity <= 5
  );
  const averageIntensityDrop =
    urgesWithAfter.length > 0
      ? Math.round(
          (urgesWithAfter.reduce((acc, u) => acc + (u.intensity - (u.afterIntensity ?? u.intensity)), 0) /
            urgesWithAfter.length) *
            10
        ) / 10
      : null;

  // Last 6 weeks (Sunday start)
  const urgesPerWeek: WeeklyUrgePoint[] = [];
  const startOfThisWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  startOfThisWeek.setDate(startOfThisWeek.getDate() - startOfThisWeek.getDay());

  for (let w = 5; w >= 0; w--) {
    const wStart = new Date(startOfThisWeek);
    wStart.setDate(wStart.getDate() - w * 7);
    const wEnd = new Date(wStart);
    wEnd.setDate(wEnd.getDate() + 7);
    const count = urges.filter((u) => {
      const t = new Date(u.timestamp).getTime();
      return t >= wStart.getTime() && t < wEnd.getTime();
    }).length;
    const label = `${wStart.toLocaleString('en-US', { month: 'short' })} ${wStart.getDate()}`;
    urgesPerWeek.push({ weekLabel: label, count });
  }

  // Time of day
  const byTimeOfDay: BucketPoint[] = TIME_BUCKETS.map((b) => ({
    label: b.label.split(' ')[0],
    count: urges.filter((u) => b.match(new Date(u.timestamp).getHours())).length,
  }));

  // Day of week
  const byDayOfWeek: BucketPoint[] = WEEKDAYS.map((day, idx) => ({
    label: day,
    count: urges.filter((u) => new Date(u.timestamp).getDay() === idx).length,
  }));

  // Top triggers
  const tagMap = new Map<string, number>();
  for (const u of urges) {
    for (const tag of u.tags) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }
  const topTriggers: TriggerSummary[] = Array.from(tagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag, count]) => ({
      tag,
      count,
      share: totalUrges > 0 ? Math.round((count / totalUrges) * 100) : 0,
    }));

  // What helped most (on urges where user recorded strategies)
  const urgesWithHelped = urges.filter(
    (u) => Array.isArray(u.helpedBy) && u.helpedBy.length > 0 && u.outcome !== 'ongoing'
  );
  const helpedMap = new Map<string, number>();
  for (const u of urgesWithHelped) {
    for (const strat of u.helpedBy ?? []) {
      helpedMap.set(strat, (helpedMap.get(strat) ?? 0) + 1);
    }
  }
  const helpfulStrategies: HelpfulStrategySummary[] = Array.from(helpedMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([strategy, count]) => ({
      strategy,
      count,
      share: urgesWithHelped.length > 0 ? Math.round((count / urgesWithHelped.length) * 100) : 0,
    }));

  // Mood-trigger correlation across same local calendar days
  const urgeDaySet = new Set(urges.map((u) => toLocalDateKey(new Date(u.timestamp))));
  const setbackDaySet = new Set(scopedSetbacks.map((s) => toLocalDateKey(new Date(s.timestamp))));
  const moodByDay = new Map<string, number[]>();
  for (const entry of journal) {
    const key = toLocalDateKey(new Date(entry.timestamp));
    const list = moodByDay.get(key) ?? [];
    list.push(entry.mood);
    moodByDay.set(key, list);
  }

  const urgeDayMoods: number[] = [];
  const calmDayMoods: number[] = [];
  const lowMoodDays = new Set<string>();

  for (const [dayKey, moods] of moodByDay.entries()) {
    const dayAvg = moods.reduce((a, b) => a + b, 0) / moods.length;
    if (dayAvg <= 2) {
      lowMoodDays.add(dayKey);
    }
    if (urgeDaySet.has(dayKey) || setbackDaySet.has(dayKey)) {
      urgeDayMoods.push(dayAvg);
    } else {
      calmDayMoods.push(dayAvg);
    }
  }

  const lowMoodUrges = urges.filter((u) => lowMoodDays.has(toLocalDateKey(new Date(u.timestamp))));
  const lowMoodTagMap = new Map<string, number>();
  for (const u of lowMoodUrges) {
    for (const tag of u.tags) {
      lowMoodTagMap.set(tag, (lowMoodTagMap.get(tag) ?? 0) + 1);
    }
  }
  const lowMoodTopTriggers: TriggerSummary[] = Array.from(lowMoodTagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([tag, count]) => ({
      tag,
      count,
      share: lowMoodUrges.length > 0 ? Math.round((count / lowMoodUrges.length) * 100) : 0,
    }));

  const avg = (nums: number[]): number | null =>
    nums.length > 0 ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null;

  const moodCorrelation: MoodCorrelationSummary = {
    matchedJournalDays: moodByDay.size,
    averageMoodOnUrgeDays: avg(urgeDayMoods),
    averageMoodOnCalmDays: avg(calmDayMoods),
    lowMoodTopTriggers,
  };

  // Plain-language takeaways
  const takeaways: string[] = [];
  if (totalUrges === 0) {
    takeaways.push('As you log urges over time, gentle patterns will appear here without judgment.');
  } else {
    const peakTime = [...byTimeOfDay].sort((a, b) => b.count - a.count)[0];
    if (peakTime && peakTime.count >= 2 && peakTime.count / totalUrges >= 0.35) {
      if (peakTime.label === 'Late') {
        takeaways.push('Most of your urges happen after 10pm. Having a wind-down plan can ease that hour.');
      } else if (peakTime.label === 'Evening') {
        takeaways.push('Evenings tend to bring more urges. Planning a calm transition after work or dinner may help.');
      } else {
        takeaways.push(`${peakTime.label} hours account for the largest share of your logged urges.`);
      }
    }

    if (topTriggers[0] && topTriggers[0].count >= 2) {
      takeaways.push(
        `"${topTriggers[0].tag}" is your most common trigger (${topTriggers[0].share}% of logged urges).`
      );
    }

    if (helpfulStrategies[0] && helpfulStrategies[0].count >= 2) {
      takeaways.push(
        `"${helpfulStrategies[0].strategy}" helped you ride out ${helpfulStrategies[0].count} of ${urgesWithHelped.length} urges where you tracked what helped.`
      );
    }

    if (
      moodCorrelation.averageMoodOnUrgeDays !== null &&
      moodCorrelation.averageMoodOnCalmDays !== null &&
      moodCorrelation.averageMoodOnCalmDays - moodCorrelation.averageMoodOnUrgeDays >= 0.4
    ) {
      takeaways.push(
        `Journal moods averaged ${moodCorrelation.averageMoodOnCalmDays}/4 on urge-free days compared to ${moodCorrelation.averageMoodOnUrgeDays}/4 on harder days.`
      );
    }

    const peakDayIdx = byDayOfWeek.reduce(
      (best, cur, idx, arr) => (cur.count > arr[best].count ? idx : best),
      0
    );
    if (byDayOfWeek[peakDayIdx].count >= 2 && totalUrges >= 4) {
      takeaways.push(`${WEEKDAYS_FULL[peakDayIdx]} show up slightly more often in your logs.`);
    }

    if (takeaways.length === 0) {
      takeaways.push(
        `Your average urge intensity is ${averageIntensity} out of 5. Noticing an urge early is already a win.`
      );
    }
  }

  return {
    totalUrges,
    averageIntensity,
    averageIntensityDrop,
    urgesPerWeek,
    byTimeOfDay,
    byDayOfWeek,
    topTriggers,
    helpfulStrategies,
    moodCorrelation,
    takeaways,
  };
}

export function detectTimeRisk(
  urges: Urge[],
  setbacks: Setback[],
  habitId: string | null,
  now: Date = new Date(),
  ifThenPlans: string[] = []
): RiskWarning | null {
  const scopedUrges = habitId ? urges.filter((u) => u.habitId === habitId) : urges;
  const scopedSetbacks = habitId ? setbacks.filter((s) => s.habitId === habitId) : setbacks;
  const events = [...scopedUrges, ...scopedSetbacks];
  if (events.length < 3) return null;

  const personalPlans = ifThenPlans.filter(Boolean).slice(0, 3);
  const currentHour = now.getHours();
  const activeBucket = TIME_BUCKETS.find((b) => b.match(currentHour));
  if (activeBucket) {
    const bucketCount = events.filter((e) => activeBucket.match(new Date(e.timestamp).getHours())).length;
    if (bucketCount >= 2 && bucketCount / events.length >= 0.4) {
      const timePhrase =
        activeBucket.key === 'late' || activeBucket.key === 'evening'
          ? 'Tonight is often harder.'
          : activeBucket.key === 'morning'
          ? 'Mornings can feel heavier.'
          : 'Afternoons can feel harder.';
      return {
        title: `${timePhrase} Here's your plan.`,
        suggestion:
          personalPlans[0] ??
          'Keep water nearby, open your reasons if a wave hits, and remember urges usually peak and soften within 15 minutes.',
        reason: 'time',
        personalPlans,
      };
    }
  }

  const currentDay = now.getDay();
  const dayCount = events.filter((e) => new Date(e.timestamp).getDay() === currentDay).length;
  if (dayCount >= 2 && dayCount / events.length >= 0.3) {
    return {
      title: `${WEEKDAYS_FULL[currentDay]} are often harder. Here's your plan.`,
      suggestion:
        personalPlans[0] ??
        'Give yourself an easier schedule today and lean on a calming routine or your trusted person if needed.',
      reason: 'weekday',
      personalPlans,
    };
  }

  return null;
}

export function computeWeeklySummary(
  urges: Urge[],
  setbacks: Setback[],
  habitId: string | null,
  now: Date = new Date()
): WeeklySummaryData {
  const scopedUrges = habitId ? urges.filter((u) => u.habitId === habitId) : urges;
  const scopedSetbacks = habitId ? setbacks.filter((s) => s.habitId === habitId) : setbacks;

  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
  const startThisWeek = endToday - 7 * 86_400_000 + 1;
  const startLastWeek = startThisWeek - 7 * 86_400_000;

  const thisWeekUrges = scopedUrges.filter((u) => {
    const t = new Date(u.timestamp).getTime();
    return t >= startThisWeek && t <= endToday;
  });
  const lastWeekUrges = scopedUrges.filter((u) => {
    const t = new Date(u.timestamp).getTime();
    return t >= startLastWeek && t < startThisWeek;
  });

  // Best day over the last 7 days (fewest urges + setbacks)
  let bestDayLabel = 'Today';
  let bestScore = Infinity;
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const key = toLocalDateKey(d);
    const dayUrges = thisWeekUrges.filter((u) => toLocalDateKey(new Date(u.timestamp)) === key).length;
    const daySetbacks = scopedSetbacks.filter((s) => toLocalDateKey(new Date(s.timestamp)) === key).length;
    const score = dayUrges + daySetbacks * 5;
    if (score < bestScore) {
      bestScore = score;
      bestDayLabel = d.toLocaleDateString('en-US', { weekday: 'long' });
    }
  }

  const tagCounts = new Map<string, number>();
  for (const u of thisWeekUrges) {
    for (const tag of u.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const topTrigger = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  let encouragingLine = 'Every quiet check-in builds steadiness over time.';
  if (thisWeekUrges.length < lastWeekUrges.length) {
    encouragingLine = 'Fewer urges showed up this week than last week. Notice how your footing is settling.';
  } else if (thisWeekUrges.length > 0) {
    encouragingLine = 'Each urge you logged instead of acting on is real practice.';
  }

  return {
    urgesThisWeek: thisWeekUrges.length,
    urgesLastWeek: lastWeekUrges.length,
    bestDayLabel,
    topTrigger,
    encouragingLine,
  };
}

export function getCalendarMonthDays(
  habit: Habit | null,
  urges: Urge[],
  setbacks: Setback[],
  journal: JournalEntry[],
  year: number,
  month: number, // 0-indexed
  now: Date = new Date()
): CalendarDayInfo[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toLocalDateKey(now);
  const scopedUrges = habit ? urges.filter((u) => u.habitId === habit.id) : urges;
  const scopedSetbacks = habit ? setbacks.filter((s) => s.habitId === habit.id) : setbacks;

  const result: CalendarDayInfo[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    const dateKey = toLocalDateKey(d);
    const dayUrges = scopedUrges.filter((u) => toLocalDateKey(new Date(u.timestamp)) === dateKey);
    const daySetbacks = scopedSetbacks.filter((s) => toLocalDateKey(new Date(s.timestamp)) === dateKey);
    const dayJournal = journal.filter((j) => toLocalDateKey(new Date(j.timestamp)) === dateKey);

    let status: CalendarDayStatus = 'clear';
    if (dateKey > todayKey) {
      status = 'future';
    } else if (habit && dateKey < habit.startDate && dayUrges.length === 0 && daySetbacks.length === 0) {
      status = 'before-start';
    } else if (daySetbacks.length > 0) {
      status = 'setback';
    } else if (dayUrges.length > 0) {
      status = 'urge';
    }

    result.push({
      dateKey,
      dayNumber: day,
      status,
      urges: dayUrges,
      setbacks: daySetbacks,
      journal: dayJournal,
    });
  }
  return result;
}
