import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHabitStats, getMilestoneProgress, getUncelebratedMilestone } from './streaks';
import type { Habit, Setback } from '../types/steady';

test('quit habit computes current, longest, and total days without erasing history on setback', () => {
  const habit: Habit = {
    id: 'h1',
    name: 'No late scrolling',
    type: 'quit',
    startDate: '2026-11-01',
    checkinQuestion: 'Stepped away?',
    archived: false,
    checkins: [],
  };
  const setbacks: Setback[] = [
    {
      id: 's1',
      habitId: 'h1',
      timestamp: '2026-11-12T22:00:00',
      tags: ['Tired'],
      note: 'Stayed up late',
    },
  ];
  const now = new Date(2026, 10, 16, 12, 0, 0); // 2026-11-16
  const stats = calculateHabitStats(habit, setbacks, now);

  assert.equal(stats.currentStreak, 4); // Nov 12 -> Nov 16
  assert.equal(stats.longestStreak, 11); // Nov 1 -> Nov 12 preserved!
  assert.equal(stats.totalDays, 15);
  assert.equal(stats.nextMilestone, 7);
});

test('build habit counts consecutive check-in days and preserves longest streak', () => {
  const habit: Habit = {
    id: 'h2',
    name: 'Morning walk',
    type: 'build',
    startDate: '2026-11-01',
    checkinQuestion: 'Walked?',
    archived: false,
    checkins: ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-15', '2026-11-16'],
  };
  const now = new Date(2026, 10, 16, 9, 0, 0);
  const stats = calculateHabitStats(habit, [], now);

  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.longestStreak, 4);
  assert.equal(stats.totalDays, 6);
});

test('milestone progress and uncelebrated milestone detection', () => {
  const p = getMilestoneProgress(10);
  assert.equal(p.prevMilestone, 7);
  assert.equal(p.nextMilestone, 14);
  assert.equal(p.daysToNextMilestone, 4);

  assert.equal(getUncelebratedMilestone(14, [7]), 14);
  assert.equal(getUncelebratedMilestone(14, [7, 14]), null);
  assert.equal(getUncelebratedMilestone(5, []), null);
});

test('build habit with flexible weekly target preserves streak across planned rest days', () => {
  // Week of Nov 8–14 (Sun–Sat): 3 check-ins meeting target 3
  // Week of Nov 15–21: 1 check-in on Nov 16 (now = Nov 17, rest day)
  const habit: Habit = {
    id: 'h3',
    name: 'Strength routine',
    type: 'build',
    startDate: '2026-11-01',
    checkinQuestion: 'Moved today?',
    archived: false,
    weeklyTarget: 3,
    checkins: ['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-16'],
  };
  const now = new Date(2026, 10, 17, 10, 0, 0); // Tuesday Nov 17
  const stats = calculateHabitStats(habit, [], now);

  assert.equal(stats.weeklyTarget, 3);
  assert.equal(stats.weeklyCheckins, 1);
  assert.equal(stats.currentStreak, 4); // 3 from qualifying prior week + 1 this week
  assert.equal(stats.longestStreak, 4);

  // If a prior qualifying week (3 check-ins) is followed by a missed week (1 check-in),
  // current streak resets to this week's check-ins while longest preserves 3
  const missedPriorHabit: Habit = {
    ...habit,
    checkins: ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09', '2026-11-16'],
  };
  const missedStats = calculateHabitStats(missedPriorHabit, [], now);
  assert.equal(missedStats.currentStreak, 1);
  assert.equal(missedStats.longestStreak, 3);
});

