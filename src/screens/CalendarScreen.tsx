import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { getCalendarMonthDays, type CalendarDayInfo } from '../lib/insights';
import { toLocalDateKey } from '../lib/streaks';
import type { Habit, JournalEntry, Setback, Urge } from '../types/steady';
import { Button, Card } from '../components/ui/Primitives';

interface CalendarScreenProps {
  habit: Habit;
  urges: Urge[];
  setbacks: Setback[];
  journal: JournalEntry[];
  onEditUrge: (urge: Urge) => void;
  onDeleteUrge: (id: string) => void;
  onEditSetback: (setback: Setback) => void;
  onDeleteSetback: (id: string) => void;
  onDeleteJournal: (id: string) => void;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function CalendarScreen({
  habit,
  urges,
  setbacks,
  journal,
  onEditUrge,
  onDeleteUrge,
  onEditSetback,
  onDeleteSetback,
  onDeleteJournal,
}: CalendarScreenProps) {
  const now = new Date();
  const [cursorYear, setCursorYear] = useState(now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(() => toLocalDateKey(now));

  const days = useMemo(
    () => getCalendarMonthDays(habit, urges, setbacks, journal, cursorYear, cursorMonth, now),
    [habit, urges, setbacks, journal, cursorYear, cursorMonth]
  );

  const firstWeekday = new Date(cursorYear, cursorMonth, 1).getDay();
  const monthLabel = new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDay: CalendarDayInfo | undefined =
    days.find((d) => d.dateKey === selectedDateKey) ?? days[0];

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
          Calendar
        </h1>
        <p className="text-sm text-[var(--steady-text-muted)] mt-1">
          Showing {habit.name}. Tap any day to inspect, edit, or remove logs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
            {WEEKDAY_HEADERS.map((w) => (
              <div key={w} className="text-xs font-medium text-[var(--steady-text-muted)] py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`pad-${i}`} aria-hidden="true" />
            ))}
            {days.map((day) => {
              const isSelected = day.dateKey === selectedDay?.dateKey;
              let statusStyle =
                'bg-[var(--steady-bg)] text-[var(--steady-text-muted)] border-[var(--steady-border)]';
              let marker = '';
              let statusText = 'No logs';

              if (day.status === 'clear') {
                statusStyle =
                  'bg-[var(--steady-accent)]/12 text-[var(--steady-text)] border-[var(--steady-accent)]/35';
                marker = '·';
                statusText = 'Clear day';
              } else if (day.status === 'urge') {
                statusStyle =
                  'bg-[var(--steady-sun)]/15 text-[var(--steady-text)] border-[var(--steady-sun)]/50';
                marker = '▲';
                statusText = `${day.urges.length} urge logged`;
              } else if (day.status === 'setback') {
                statusStyle =
                  'bg-[var(--steady-danger)]/18 text-[var(--steady-text)] border-[var(--steady-danger)]/60';
                marker = '●';
                statusText = `${day.setbacks.length} setback logged`;
              } else if (day.status === 'future') {
                statusStyle =
                  'bg-transparent text-[var(--steady-text-muted)]/45 border-transparent';
                statusText = 'Upcoming day';
              }

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(day.dateKey)}
                  aria-label={`${day.dateKey}: ${statusText}`}
                  aria-pressed={isSelected}
                  className={`min-h-[46px] rounded-xl border flex flex-col items-center justify-center text-sm tabular-nums transition-colors cursor-pointer ${statusStyle} ${
                    isSelected ? 'ring-2 ring-[var(--steady-accent)] ring-offset-1 ring-offset-[var(--steady-surface)]' : ''
                  }`}
                >
                  <span className="leading-none">{day.dayNumber}</span>
                  <span className="text-[10px] leading-none mt-1 opacity-80" aria-hidden="true">
                    {marker || '\u00A0'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Accessible legend with text + symbol */}
          <div className="mt-4 pt-3 border-t border-[var(--steady-border)] flex flex-wrap items-center gap-4 text-xs text-[var(--steady-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--steady-accent)] font-bold">·</span> Clear day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--steady-sun)]">▲</span> Urge logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--steady-danger)]">●</span> Setback
            </span>
          </div>
        </Card>

        {/* Day Inspector */}
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              {selectedDay?.dateKey ?? 'Select a day'}
            </h2>
            <span className="text-xs text-[var(--steady-text-muted)] capitalize">
              {selectedDay?.status === 'before-start'
                ? 'Before start date'
                : selectedDay?.status ?? ''}
            </span>
          </div>

          {selectedDay &&
          selectedDay.urges.length === 0 &&
          selectedDay.setbacks.length === 0 &&
          selectedDay.journal.length === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)] py-4">
              No urges, setbacks, or journal entries were logged on this day.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedDay?.urges.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[var(--steady-sun-text)]">
                        Urge · Intensity {u.intensity}/5 ·{' '}
                        {new Date(u.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      {u.tags.length > 0 && (
                        <p className="text-xs text-[var(--steady-text-muted)] mt-1">
                          {u.tags.join(' · ')}
                        </p>
                      )}
                      {u.note && (
                        <p className="text-sm text-[var(--steady-text)] mt-1.5 leading-relaxed">
                          {u.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditUrge(u)}
                        aria-label="Edit urge log"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteUrge(u.id)}
                        aria-label="Delete urge log"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {selectedDay?.setbacks.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[var(--steady-danger)]/40 bg-[var(--steady-bg)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[var(--steady-danger)]">
                        Setback ·{' '}
                        {new Date(s.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      {s.tags.length > 0 && (
                        <p className="text-xs text-[var(--steady-text-muted)] mt-1">
                          {s.tags.join(' · ')}
                        </p>
                      )}
                      {s.note && (
                        <p className="text-sm text-[var(--steady-text)] mt-1.5 leading-relaxed">
                          {s.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditSetback(s)}
                        aria-label="Edit setback log"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSetback(s.id)}
                        aria-label="Delete setback log"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {selectedDay?.journal.map((j) => (
                <div
                  key={j.id}
                  className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[var(--steady-accent)]">
                        Journal entry ·{' '}
                        {new Date(j.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      <p className="text-sm text-[var(--steady-text)] mt-1.5 leading-relaxed">
                        {j.text}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onDeleteJournal(j.id)}
                      aria-label="Delete journal entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
