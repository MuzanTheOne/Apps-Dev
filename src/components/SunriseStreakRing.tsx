import React from 'react';
import type { HabitStreakStats } from '../lib/streaks';
import type { HabitType } from '../types/steady';

interface SunriseStreakRingProps {
  stats: HabitStreakStats;
  habitType: HabitType;
}

export function SunriseStreakRing({ stats, habitType }: SunriseStreakRingProps) {
  const size = 236;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // Minimum visible sliver (4%) when streak > 0 so progress feels tangible
  const clampedRatio =
    stats.currentStreak > 0 ? Math.max(0.05, Math.min(1, stats.progressRatio)) : 0;
  const dashOffset = circumference * (1 - clampedRatio);

  const unitLabel = stats.currentStreak === 1 ? 'day' : 'days';
  const subtitle =
    habitType === 'quit' ? `${unitLabel} steady` : `${unitLabel} in a row`;

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-label={`${stats.currentStreak} ${subtitle}, next milestone ${stats.nextMilestone} days`}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="steadySunriseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--steady-sun)" />
              <stop offset="100%" stopColor="var(--steady-accent)" />
            </linearGradient>
            <radialGradient id="steadySunriseGlow" cx="50%" cy="62%" r="52%">
              <stop offset="0%" stopColor="var(--steady-sun)" stopOpacity="0.22" />
              <stop offset="65%" stopColor="var(--steady-accent)" stopOpacity="0.06" />
              <stop offset="100%" stopColor="var(--steady-sun)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle sunrise glow inside ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius - 12}
            fill="url(#steadySunriseGlow)"
          />

          {/* Track circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--steady-surface-muted)"
            strokeWidth={strokeWidth}
          />

          {/* Progress arc */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#steadySunriseGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="font-serif-display text-6xl font-semibold tracking-tight text-[var(--steady-text)] tabular-nums leading-none">
            {stats.currentStreak}
          </span>
          <span className="mt-2 text-sm font-medium text-[var(--steady-text-muted)]">
            {subtitle}
          </span>
          <span className="mt-1.5 text-xs text-[var(--steady-sun-text)] tabular-nums">
            {stats.daysToNextMilestone === 0
              ? `Milestone ${stats.nextMilestone}d reached`
              : `${stats.daysToNextMilestone}d to ${stats.nextMilestone}-day sunrise`}
          </span>
        </div>
      </div>

      {/* Clean unboxed stats row underneath */}
      <div className="mt-5 grid grid-cols-3 gap-6 w-full max-w-xs text-center border-t border-[var(--steady-border)] pt-4">
        <div>
          <div className="font-serif-display text-xl font-semibold text-[var(--steady-text)] tabular-nums">
            {stats.currentStreak}
          </div>
          <div className="text-xs text-[var(--steady-text-muted)] mt-0.5">Current</div>
        </div>
        <div>
          <div className="font-serif-display text-xl font-semibold text-[var(--steady-text)] tabular-nums">
            {stats.longestStreak}
          </div>
          <div className="text-xs text-[var(--steady-text-muted)] mt-0.5">Longest</div>
        </div>
        <div>
          <div className="font-serif-display text-xl font-semibold text-[var(--steady-text)] tabular-nums">
            {stats.totalDays}
          </div>
          <div className="text-xs text-[var(--steady-text-muted)] mt-0.5">Total days</div>
        </div>
      </div>
    </div>
  );
}
