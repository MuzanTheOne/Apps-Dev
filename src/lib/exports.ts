import type { Habit, SteadyData } from '../types/steady';
import { computeInsights } from './insights';
import { calculateHabitStats, toLocalDateKey } from './streaks';

function formatIcsUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function formatIcsLocalDateTime(date: Date, hour: number, minute: number): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

/**
 * Builds an RFC 5545 recurring daily calendar reminder using strictly neutral wording.
 * Never embeds habit names, reasons, or journal content.
 */
export function buildNeutralIcsReminder(reminderTime: string, now: Date = new Date()): string {
  const match = /^(\d{2}):(\d{2})$/.exec(reminderTime);
  const rawH = match ? Number(match[1]) : 20;
  const rawM = match ? Number(match[2]) : 0;
  const hour = Number.isFinite(rawH) && rawH >= 0 && rawH <= 23 ? rawH : 20;
  const minute = Number.isFinite(rawM) && rawM >= 0 && rawM <= 59 ? rawM : 0;

  const dtStart = formatIcsLocalDateTime(now, hour, minute);
  const dtStamp = formatIcsUtcStamp(now);
  const uid = `steady-daily-checkin-${toLocalDateKey(now)}@steady.local`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Steady//Quiet Daily Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Steady check-in',
    'DESCRIPTION:Time for your quiet daily check-in.',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Steady check-in',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  str = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLogsCsv(data: SteadyData, habitId?: string): string {
  const habitNames = new Map<string, string>();
  for (const h of data.habits) {
    habitNames.set(h.id, h.name);
  }

  const rows: string[] = [
    [
      'Type',
      'DateTime',
      'Habit',
      'IntensityOrMood',
      'AfterIntensity',
      'Outcome',
      'Tags',
      'WhatHelped',
      'Note',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  const urges = habitId ? data.urges.filter((u) => u.habitId === habitId) : data.urges;
  for (const u of urges) {
    rows.push(
      [
        'Urge',
        u.timestamp,
        habitNames.get(u.habitId) ?? '',
        u.intensity,
        u.afterIntensity ?? '',
        u.outcome ?? 'passed',
        u.tags.join('; '),
        (u.helpedBy ?? []).join('; '),
        u.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const setbacks = habitId ? data.setbacks.filter((s) => s.habitId === habitId) : data.setbacks;
  for (const s of setbacks) {
    rows.push(
      [
        'Setback',
        s.timestamp,
        habitNames.get(s.habitId) ?? '',
        '',
        '',
        'setback',
        s.tags.join('; '),
        '',
        s.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const j of data.journal) {
    rows.push(
      [
        'Journal',
        j.timestamp,
        '',
        j.mood,
        '',
        '',
        '',
        '',
        j.text,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\r\n') + '\r\n';
}

export function buildPlainTextSummary(
  data: SteadyData,
  activeHabit: Habit | null,
  includeJournal: boolean,
  now: Date = new Date()
): string {
  const lines: string[] = [];
  lines.push('STEADY — PERSONAL SUMMARY');
  lines.push(`Generated: ${toLocalDateKey(now)}`);
  lines.push('');

  const habitsToShow = activeHabit ? [activeHabit] : data.habits.filter((h) => !h.archived);
  for (const habit of habitsToShow) {
    const stats = calculateHabitStats(habit, data.setbacks, now);
    const insights = computeInsights(data.urges, habit.id, now, data.journal, data.setbacks);

    lines.push(`Habit: ${habit.name} (${habit.type === 'quit' ? 'Quit' : 'Build'})`);
    lines.push(
      `Current streak: ${stats.currentStreak} days · Longest: ${stats.longestStreak} days · Total days: ${stats.totalDays}`
    );
    if (habit.type === 'build' && stats.weeklyTarget < 7) {
      lines.push(`Weekly target: ${stats.weeklyCheckins}/${stats.weeklyTarget} days this week`);
    }
    if (habit.ifThenPlans && habit.ifThenPlans.length > 0) {
      lines.push('If-Then plans:');
      for (const plan of habit.ifThenPlans) {
        lines.push(`  - ${plan}`);
      }
    }
    lines.push(`Logged urges: ${insights.totalUrges} (avg intensity ${insights.averageIntensity}/5)`);
    if (insights.topTriggers.length > 0) {
      lines.push(
        `Top triggers: ${insights.topTriggers.map((t) => `${t.tag} (${t.count})`).join(', ')}`
      );
    }
    if (insights.helpfulStrategies.length > 0) {
      lines.push(
        `What helped: ${insights.helpfulStrategies.map((s) => `${s.strategy} (${s.count})`).join(', ')}`
      );
    }
    for (const takeaway of insights.takeaways) {
      lines.push(`  • ${takeaway}`);
    }
    lines.push('');
  }

  if (includeJournal && data.journal.length > 0) {
    const moodLabels: Record<number, string> = {
      1: 'Heavy (1/4)',
      2: 'Unsteady (2/4)',
      3: 'Calm (3/4)',
      4: 'Grounded (4/4)',
    };
    lines.push('RECENT JOURNAL REFLECTIONS');
    const recent = [...data.journal]
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
      .slice(0, 25);
    for (const entry of recent) {
      lines.push(`[${toLocalDateKey(new Date(entry.timestamp))}] ${moodLabels[entry.mood] ?? ''}`);
      lines.push(entry.text);
      lines.push('');
    }
  }

  return lines.join('\n');
}
