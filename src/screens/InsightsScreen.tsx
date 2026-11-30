import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award } from 'lucide-react';
import { computeInsights, computeWeeklySummary } from '../lib/insights';
import { MILESTONES, type HabitStreakStats } from '../lib/streaks';
import type { Habit, JournalEntry, Setback, Urge } from '../types/steady';
import { Card } from '../components/ui/Primitives';

interface InsightsScreenProps {
  habit: Habit;
  stats: HabitStreakStats;
  urges: Urge[];
  setbacks: Setback[];
  journal: JournalEntry[];
  onCelebrateMilestone: (days: number) => void;
}

export function InsightsScreen({
  habit,
  stats,
  urges,
  setbacks,
  journal,
  onCelebrateMilestone,
}: InsightsScreenProps) {
  const insights = useMemo(
    () => computeInsights(urges, habit.id, undefined, journal, setbacks),
    [urges, habit.id, journal, setbacks]
  );
  const weekly = useMemo(
    () => computeWeeklySummary(urges, setbacks, habit.id),
    [urges, setbacks, habit.id]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
          Insights &amp; milestones
        </h1>
        <p className="text-sm text-[var(--steady-text-muted)] mt-1">
          Patterns for {habit.name}. Everything is computed locally on your device.
        </p>
      </div>

      {/* Plain-language takeaways & key metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 space-y-3">
          <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
            What your logs suggest
          </h2>
          <ul className="space-y-2.5">
            {insights.takeaways.map((line, i) => (
              <li
                key={i}
                className="text-sm text-[var(--steady-text)] leading-relaxed pb-2.5 border-b border-[var(--steady-border)] last:border-b-0 last:pb-0"
              >
                {line}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
            Weekly summary
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-serif-display text-2xl font-semibold text-[var(--steady-text)] tabular-nums">
                {weekly.urgesThisWeek}
              </div>
              <div className="text-xs text-[var(--steady-text-muted)]">
                Urges this week (vs {weekly.urgesLastWeek} last)
              </div>
            </div>
            <div>
              <div className="font-serif-display text-2xl font-semibold text-[var(--steady-text)] tabular-nums">
                {insights.averageIntensity ? `${insights.averageIntensity}/5` : '—'}
              </div>
              <div className="text-xs text-[var(--steady-text-muted)]">Average intensity</div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--steady-text)]">
                {weekly.bestDayLabel}
              </div>
              <div className="text-xs text-[var(--steady-text-muted)]">Calmest day</div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--steady-text)]">
                {weekly.topTrigger ?? 'None yet'}
              </div>
              <div className="text-xs text-[var(--steady-text-muted)]">Top trigger</div>
            </div>
          </div>
          <p className="text-xs text-[var(--steady-text-muted)] leading-relaxed pt-3 border-t border-[var(--steady-border)]">
            {weekly.encouragingLine}
          </p>
        </Card>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)] mb-4">
            Urges per week
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insights.urgesPerWeek} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--steady-border)" vertical={false} />
                <XAxis dataKey="weekLabel" stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <YAxis allowDecimals={false} stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'var(--steady-surface-muted)' }}
                  contentStyle={{
                    backgroundColor: 'var(--steady-surface)',
                    borderColor: 'var(--steady-border)',
                    borderRadius: '12px',
                    color: 'var(--steady-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Urges" fill="var(--steady-accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)] mb-4">
            Urges by time of day
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insights.byTimeOfDay} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--steady-border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <YAxis allowDecimals={false} stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'var(--steady-surface-muted)' }}
                  contentStyle={{
                    backgroundColor: 'var(--steady-surface)',
                    borderColor: 'var(--steady-border)',
                    borderRadius: '12px',
                    color: 'var(--steady-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Urges" fill="var(--steady-sun)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)] mb-4">
            Urges by day of week
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insights.byDayOfWeek} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--steady-border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <YAxis allowDecimals={false} stroke="var(--steady-text-muted)" fontSize={12} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'var(--steady-surface-muted)' }}
                  contentStyle={{
                    backgroundColor: 'var(--steady-surface)',
                    borderColor: 'var(--steady-border)',
                    borderRadius: '12px',
                    color: 'var(--steady-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Urges" fill="var(--steady-accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Top triggers */}
        <Card className="space-y-4">
          <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)]">
            Top triggers
          </h2>
          {insights.topTriggers.length === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)] py-6">
              Add trigger tags when logging urges to see what tends to spark them.
            </p>
          ) : (
            <div className="space-y-3">
              {insights.topTriggers.map((t) => (
                <div key={t.tag} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--steady-text)] font-medium">{t.tag}</span>
                    <span className="text-xs text-[var(--steady-text-muted)] tabular-nums">
                      {t.count} · {t.share}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--steady-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--steady-accent)]"
                      style={{ width: `${Math.max(8, t.share)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* What helped most & Mood correlation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <div>
            <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)]">
              What helped most
            </h2>
            {insights.averageIntensityDrop !== null && (
              <p className="text-xs text-[var(--steady-accent)] mt-1">
                {insights.averageIntensityDrop > 0
                  ? `Average urge intensity dropped by ${insights.averageIntensityDrop} ${
                      insights.averageIntensityDrop === 1 ? 'point' : 'points'
                    } after pausing.`
                  : insights.averageIntensityDrop === 0
                  ? 'Average intensity stayed steady after pausing.'
                  : `Average intensity shifted by +${Math.abs(insights.averageIntensityDrop)} ${
                      Math.abs(insights.averageIntensityDrop) === 1 ? 'point' : 'points'
                    } afterward.`}
              </p>
            )}
          </div>

          {insights.helpfulStrategies.length === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)] py-4">
              Select what helped when logging an urge to see which calming steps work best for you.
            </p>
          ) : (
            <div className="space-y-3">
              {insights.helpfulStrategies.map((item) => (
                <div key={item.strategy} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--steady-text)] font-medium">{item.strategy}</span>
                    <span className="text-xs text-[var(--steady-text-muted)] tabular-nums">
                      {item.count} · {item.share}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--steady-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--steady-sun)]"
                      style={{ width: `${Math.max(8, item.share)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="font-serif-display text-base font-semibold text-[var(--steady-text)]">
              Mood &amp; trigger patterns
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
              Compares your journal mood ratings on calm days vs. days with urges or setbacks.
            </p>
          </div>

          {insights.moodCorrelation.matchedJournalDays === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)] py-4">
              Keep adding journal check-ins to see how mood and triggers connect over time.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3">
                  <div className="font-serif-display text-xl font-semibold text-[var(--steady-text)] tabular-nums">
                    {insights.moodCorrelation.averageMoodOnCalmDays !== null
                      ? `${insights.moodCorrelation.averageMoodOnCalmDays}/4`
                      : '—'}
                  </div>
                  <div className="text-xs text-[var(--steady-text-muted)] mt-0.5">
                    Avg mood on urge-free days
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3">
                  <div className="font-serif-display text-xl font-semibold text-[var(--steady-text)] tabular-nums">
                    {insights.moodCorrelation.averageMoodOnUrgeDays !== null
                      ? `${insights.moodCorrelation.averageMoodOnUrgeDays}/4`
                      : '—'}
                  </div>
                  <div className="text-xs text-[var(--steady-text-muted)] mt-0.5">
                    Avg mood on urge days
                  </div>
                </div>
              </div>

              {insights.moodCorrelation.lowMoodTopTriggers.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--steady-border)]">
                  <p className="text-xs font-medium text-[var(--steady-text-muted)]">
                    Triggers on lower-mood days
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {insights.moodCorrelation.lowMoodTopTriggers.map((t) => (
                      <span
                        key={t.tag}
                        className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-2.5 py-1 text-xs text-[var(--steady-text)]"
                      >
                        {t.tag} ({t.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Milestones */}
      <Card className="space-y-4">
        <div>
          <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
            Milestones
          </h2>
          <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
            Each sunrise ring fills toward your next milestone.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {MILESTONES.map((days) => {
            const reached = stats.longestStreak >= days || stats.currentStreak >= days;
            return (
              <button
                key={days}
                type="button"
                disabled={!reached}
                onClick={() => reached && onCelebrateMilestone(days)}
                className={`min-h-[68px] rounded-xl border p-3 flex flex-col items-center justify-center text-center transition-colors ${
                  reached
                    ? 'border-[var(--steady-sun)]/60 bg-[var(--steady-sun-soft)] text-[var(--steady-text)] cursor-pointer hover:opacity-90'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] opacity-70 cursor-default'
                }`}
              >
                <Award
                  className={`w-4 h-4 mb-1 ${
                    reached ? 'text-[var(--steady-sun)]' : 'text-[var(--steady-text-muted)]'
                  }`}
                />
                <span className="font-serif-display text-base font-semibold tabular-nums">
                  {days} days
                </span>
                <span className="text-[11px] text-[var(--steady-text-muted)]">
                  {reached ? 'Reached' : `${Math.max(0, days - stats.currentStreak)}d left`}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
