import test from 'node:test';
import assert from 'node:assert/strict';
import { computeInsights, computeWeeklySummary, detectTimeRisk, getCalendarMonthDays } from './insights';
import type { Habit, Setback, Urge } from '../types/steady';

test('computeInsights aggregates triggers, average intensity, and plain-language takeaways', () => {
  const now = new Date(2026, 10, 22, 23, 0, 0); // Sunday 11pm
  const urges: Urge[] = [
    { id: '1', habitId: 'h1', timestamp: new Date(2026, 10, 21, 22, 30).toISOString(), intensity: 4, tags: ['Stress', 'Late night'], note: '' },
    { id: '2', habitId: 'h1', timestamp: new Date(2026, 10, 20, 23, 15).toISOString(), intensity: 2, tags: ['Stress'], note: '' },
    { id: '3', habitId: 'h1', timestamp: new Date(2026, 10, 19, 22, 10).toISOString(), intensity: 3, tags: ['Tired'], note: '' },
  ];

  const insights = computeInsights(urges, 'h1', now);
  assert.equal(insights.totalUrges, 3);
  assert.equal(insights.averageIntensity, 3);
  assert.equal(insights.topTriggers[0].tag, 'Stress');
  assert.equal(insights.topTriggers[0].count, 2);
  assert.ok(insights.takeaways.some((t) => t.includes('after 10pm')));

  const risk = detectTimeRisk(urges, [], 'h1', now);
  assert.ok(risk !== null);
  assert.ok(risk?.title.includes('Tonight is often harder'));
});

test('computeWeeklySummary and getCalendarMonthDays work accurately', () => {
  const now = new Date(2026, 10, 22, 14, 0, 0);
  const habit: Habit = {
    id: 'h1',
    name: 'Test',
    type: 'quit',
    startDate: '2026-11-01',
    checkinQuestion: 'Ok?',
    archived: false,
    checkins: [],
  };
  const urges: Urge[] = [
    { id: 'u1', habitId: 'h1', timestamp: new Date(2026, 10, 21, 18, 0).toISOString(), intensity: 3, tags: ['Boredom'], note: '' },
  ];
  const setbacks: Setback[] = [
    { id: 's1', habitId: 'h1', timestamp: new Date(2026, 10, 10, 20, 0).toISOString(), tags: ['Stress'], note: '' },
  ];

  const summary = computeWeeklySummary(urges, setbacks, 'h1', now);
  assert.equal(summary.urgesThisWeek, 1);
  assert.equal(summary.topTrigger, 'Boredom');

  const days = getCalendarMonthDays(habit, urges, setbacks, [], 2026, 10, now);
  assert.equal(days.length, 30);
  assert.equal(days[9].status, 'setback'); // Nov 10
  assert.equal(days[20].status, 'urge'); // Nov 21
  assert.equal(days[14].status, 'clear'); // Nov 15
  assert.equal(days[24].status, 'future'); // Nov 25
});

test('computeInsights tracks helpful strategies, intensity drop, mood correlations, and If-Then plans', () => {
  const now = new Date(2026, 10, 22, 22, 30, 0);
  const urges: Urge[] = [
    {
      id: 'u1',
      habitId: 'h1',
      timestamp: new Date(2026, 10, 20, 22, 15).toISOString(),
      intensity: 4,
      afterIntensity: 2,
      outcome: 'passed',
      helpedBy: ['Cold water', 'Breathing'],
      tags: ['Stress'],
      note: '',
    },
    {
      id: 'u2',
      habitId: 'h1',
      timestamp: new Date(2026, 10, 21, 22, 45).toISOString(),
      intensity: 5,
      afterIntensity: 2,
      outcome: 'passed',
      helpedBy: ['Cold water'],
      tags: ['Stress'],
      note: '',
    },
    {
      id: 'u3',
      habitId: 'h1',
      timestamp: new Date(2026, 10, 22, 22, 10).toISOString(),
      intensity: 3,
      tags: ['Tired'],
      note: '',
    },
  ];
  const journal = [
    { id: 'j1', timestamp: new Date(2026, 10, 20, 21, 0).toISOString(), mood: 1 as const, text: 'Rough day' },
    { id: 'j2', timestamp: new Date(2026, 10, 21, 21, 0).toISOString(), mood: 2 as const, text: 'Tense' },
    { id: 'j3', timestamp: new Date(2026, 10, 18, 21, 0).toISOString(), mood: 4 as const, text: 'Calm evening' },
  ];

  const insights = computeInsights(urges, 'h1', now, journal, []);
  assert.equal(insights.averageIntensityDrop, 2.5);
  assert.equal(insights.helpfulStrategies[0].strategy, 'Cold water');
  assert.equal(insights.helpfulStrategies[0].count, 2);
  assert.equal(insights.moodCorrelation.averageMoodOnUrgeDays, 1.5);
  assert.equal(insights.moodCorrelation.averageMoodOnCalmDays, 4);
  assert.equal(insights.moodCorrelation.lowMoodTopTriggers[0].tag, 'Stress');

  const risk = detectTimeRisk(urges, [], 'h1', now, ['If stressed at night -> drink cold water']);
  assert.equal(risk?.suggestion, 'If stressed at night -> drink cold water');
  assert.equal(risk?.personalPlans.length, 1);
});

