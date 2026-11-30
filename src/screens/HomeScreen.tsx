import React from 'react';
import { CheckCircle2, Circle, ChevronRight, ShieldAlert, SlidersHorizontal, Sparkles } from 'lucide-react';
import { getDailyEncouragement, type BackupReminderStatus } from '../lib/messages';
import type { RiskWarning, WeeklySummaryData } from '../lib/insights';
import { toLocalDateKey, type HabitStreakStats } from '../lib/streaks';
import type { Habit } from '../types/steady';
import { SunriseStreakRing } from '../components/SunriseStreakRing';
import { Button, Card } from '../components/ui/Primitives';

interface HomeScreenProps {
  habits: Habit[];
  activeHabit: Habit;
  stats: HabitStreakStats;
  riskWarning: RiskWarning | null;
  weeklySummary: WeeklySummaryData;
  backupStatus: BackupReminderStatus;
  isSunday: boolean;
  onSelectHabit: (id: string) => void;
  onOpenHabitManager: () => void;
  onOpenUrge: () => void;
  onOpenSetback: () => void;
  onToggleTodayCheckin: () => void;
  onOpenBackup: () => void;
  onSnoozeBackup: () => void;
  onOpenInsights: () => void;
}

export function HomeScreen({
  habits,
  activeHabit,
  stats,
  riskWarning,
  weeklySummary,
  backupStatus,
  isSunday,
  onSelectHabit,
  onOpenHabitManager,
  onOpenUrge,
  onOpenSetback,
  onToggleTodayCheckin,
  onOpenBackup,
  onSnoozeBackup,
  onOpenInsights,
}: HomeScreenProps) {
  const activeHabits = habits.filter((h) => !h.archived);
  const todayKey = toLocalDateKey(new Date());
  const checkedInToday = activeHabit.checkins.includes(todayKey);
  const dailyMessage = getDailyEncouragement();

  return (
    <div className="space-y-5">
      {/* Habit switcher */}
      <div className="flex items-center justify-between gap-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Active habit"
        >
          {activeHabits.map((habit) => {
            const selected = habit.id === activeHabit.id;
            return (
              <button
                key={habit.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectHabit(habit.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'bg-[var(--steady-surface)] border border-[var(--steady-border)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
                }`}
              >
                {habit.name}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenHabitManager}
          aria-label="Manage habits"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--steady-border)] bg-[var(--steady-surface)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] transition-colors shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Backup reminder banner (every 7 days or large batch of new logs) */}
      {backupStatus.showBanner && (
        <Card className="border-[var(--steady-sun)]/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--steady-text)]">
                Back up your data so you never lose your progress.
              </p>
              <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
                {backupStatus.daysSinceBackup !== null
                  ? `Last backed up ${backupStatus.daysSinceBackup} days ago.`
                  : 'You have several new entries stored only on this device.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="ghost" onClick={onSnoozeBackup}>
                Snooze
              </Button>
              <Button size="sm" variant="sun" onClick={onOpenBackup}>
                Back up now
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Time/Weekday risk banner */}
      {riskWarning && (
        <Card className="border-[var(--steady-accent)]/40">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[var(--steady-sun)] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[var(--steady-text)]">
                {riskWarning.title}
              </p>
              <p className="text-sm text-[var(--steady-text-muted)] leading-relaxed">
                {riskWarning.suggestion}
              </p>
              {riskWarning.personalPlans.length > 1 && (
                <ul className="pt-1 space-y-1">
                  {riskWarning.personalPlans.slice(1).map((plan, idx) => (
                    <li
                      key={`${idx}-${plan.slice(0, 10)}`}
                      className="text-xs text-[var(--steady-text-muted)] leading-relaxed"
                    >
                      • {plan}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Main 2-column responsive layout on desktop, clean vertical flow on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Top: Streak ring + primary urge/setback CTAs */}
        <Card className="lg:col-span-7 flex flex-col items-center py-7">
          <div className="w-full flex items-center justify-between mb-4 px-1">
            <div>
              <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
                {activeHabit.name}
              </h1>
              <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
                {activeHabit.type === 'quit'
                  ? 'Counting days without'
                  : 'Counting days practiced'}{' '}
                · Started {activeHabit.startDate}
              </p>
            </div>
          </div>

          <SunriseStreakRing stats={stats} habitType={activeHabit.type} />

          <div className="mt-7 w-full max-w-sm space-y-3">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={onOpenUrge}
            >
              I'm having an urge
            </Button>
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={onOpenSetback}
            >
              Log a setback
            </Button>
          </div>
        </Card>

        {/* Right/Bottom: Daily check-in, rotating encouragement, Sunday weekly summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Daily Check-in */}
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--steady-accent)]">
                  Daily check-in
                </p>
                <p className="mt-1.5 text-base font-medium text-[var(--steady-text)] leading-snug">
                  {activeHabit.checkinQuestion}
                </p>
                {activeHabit.type === 'build' && stats.weeklyTarget < 7 && (
                  <p className="mt-1.5 text-xs text-[var(--steady-text-muted)] tabular-nums">
                    This week: {stats.weeklyCheckins} of {stats.weeklyTarget} target days
                    {stats.weeklyCheckins >= stats.weeklyTarget ? ' · Target met for this week' : ''}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTodayCheckin}
              aria-pressed={checkedInToday}
              className={`mt-4 w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                checkedInToday
                  ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)]/12 text-[var(--steady-text)]'
                  : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {checkedInToday ? (
                  <CheckCircle2 className="w-5 h-5 text-[var(--steady-accent)]" />
                ) : (
                  <Circle className="w-5 h-5 text-[var(--steady-text-muted)]" />
                )}
                {checkedInToday ? 'Checked in for today' : 'Mark today complete'}
              </span>
              <span className="text-xs text-[var(--steady-text-muted)]">
                {checkedInToday ? 'Tap to undo' : 'Tap to log'}
              </span>
            </button>
          </Card>

          {/* Rotating encouraging message */}
          <Card muted>
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[var(--steady-sun)] shrink-0 mt-1" />
              <div>
                <p className="text-xs font-medium text-[var(--steady-text-muted)]">
                  A quiet reminder
                </p>
                <p className="mt-1.5 font-serif-display text-base text-[var(--steady-text)] leading-relaxed">
                  {dailyMessage}
                </p>
              </div>
            </div>
          </Card>

          {/* Weekly summary card (prominent on Sunday, linkable anytime) */}
          <Card>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--steady-sun-text)]">
                {isSunday ? 'Sunday weekly summary' : 'This week at a glance'}
              </p>
              <button
                type="button"
                onClick={onOpenInsights}
                className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-[var(--steady-accent)] hover:underline cursor-pointer"
              >
                Insights
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-left">
              <div>
                <div className="text-lg font-semibold text-[var(--steady-text)] tabular-nums">
                  {weeklySummary.urgesThisWeek}
                </div>
                <div className="text-xs text-[var(--steady-text-muted)]">Urges this wk</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-[var(--steady-text)] tabular-nums">
                  {weeklySummary.urgesLastWeek}
                </div>
                <div className="text-xs text-[var(--steady-text-muted)]">Last week</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-[var(--steady-text)] truncate">
                  {weeklySummary.bestDayLabel}
                </div>
                <div className="text-xs text-[var(--steady-text-muted)]">Calmest day</div>
              </div>
            </div>
            <p className="mt-3 text-xs text-[var(--steady-text-muted)] leading-relaxed border-t border-[var(--steady-border)] pt-3">
              {weeklySummary.topTrigger
                ? `Top trigger: ${weeklySummary.topTrigger}. `
                : ''}
              {weeklySummary.encouragingLine}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
