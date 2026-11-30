import React, { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import { JOURNAL_PROMPTS } from '../lib/messages';
import { sanitizePlainText } from '../lib/sanitize';
import type { JournalEntry, MoodLevel } from '../types/steady';
import { Button, Card, FieldLabel, TextArea, TextInput } from '../components/ui/Primitives';

interface JournalScreenProps {
  entries: JournalEntry[];
  reasons: string[];
  onSaveEntry: (payload: { id?: string; mood: MoodLevel; text: string }) => void;
  onDeleteEntry: (id: string) => void;
  onSaveReasons: (reasons: string[]) => void;
}

const MOOD_OPTIONS: { level: MoodLevel; emoji: string; label: string }[] = [
  { level: 1, emoji: '😔', label: 'Heavy' },
  { level: 2, emoji: '😐', label: 'Unsteady' },
  { level: 3, emoji: '🙂', label: 'Calm' },
  { level: 4, emoji: '☀️', label: 'Grounded' },
];

export function JournalScreen({
  entries,
  reasons,
  onSaveEntry,
  onDeleteEntry,
  onSaveReasons,
}: JournalScreenProps) {
  const [mood, setMood] = useState<MoodLevel>(3);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [promptVisible, setPromptVisible] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodLevel | 'all'>('all');

  const [newReason, setNewReason] = useState('');
  const [editingReasonIdx, setEditingReasonIdx] = useState<number | null>(null);
  const [editingReasonText, setEditingReasonText] = useState('');

  const sortedEntries = useMemo(
    () =>
      [...entries].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedEntries.filter((entry) => {
      if (moodFilter !== 'all' && entry.mood !== moodFilter) return false;
      if (q && !entry.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sortedEntries, searchQuery, moodFilter]);

  const activePrompt = JOURNAL_PROMPTS[promptIndex % JOURNAL_PROMPTS.length];

  const handleInsertPrompt = () => {
    setError('');
    setText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${activePrompt}\n`;
      return `${prev.trimEnd()}\n\n${activePrompt}\n`;
    });
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePlainText(text, 4000);
    if (!cleaned) {
      setError('Write a few words before saving your journal entry.');
      return;
    }
    onSaveEntry({
      id: editingId ?? undefined,
      mood,
      text: cleaned,
    });
    setText('');
    setMood(3);
    setEditingId(null);
    setError('');
  };

  const startEditEntry = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setMood(entry.mood);
    setText(entry.text);
    setError('');
  };

  const handleAddReason = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePlainText(newReason, 240);
    if (!cleaned) return;
    onSaveReasons([...reasons, cleaned]);
    setNewReason('');
  };

  const handleSaveReasonEdit = (idx: number) => {
    const cleaned = sanitizePlainText(editingReasonText, 240);
    if (!cleaned) return;
    const next = [...reasons];
    next[idx] = cleaned;
    onSaveReasons(next);
    setEditingReasonIdx(null);
  };

  const handleDeleteReason = (idx: number) => {
    onSaveReasons(reasons.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
          Journal &amp; reasons
        </h1>
        <p className="text-sm text-[var(--steady-text-muted)] mt-1">
          Private notes and reminders stored only on this device.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: Journal composer + entries */}
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <form onSubmit={handleSubmitEntry} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
                  {editingId ? 'Edit journal entry' : 'New entry'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPromptVisible((v) => !v)}
                  aria-expanded={promptVisible}
                  className="min-h-[36px] px-3 rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] text-xs font-medium text-[var(--steady-accent)] hover:bg-[var(--steady-surface-muted)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {promptVisible ? 'Hide prompt' : 'Use a prompt'}
                </button>
              </div>

              {promptVisible && (
                <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5 space-y-2.5">
                  <p className="text-sm text-[var(--steady-text)] leading-relaxed">
                    {activePrompt}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleInsertPrompt}
                    >
                      Insert starter
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPromptIndex((i) => (i + 1) % JOURNAL_PROMPTS.length)}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Next prompt
                    </Button>
                  </div>
                </div>
              )}

              <div>
                <FieldLabel htmlFor="journal-mood-picker">How are you feeling?</FieldLabel>
                <div id="journal-mood-picker" className="grid grid-cols-4 gap-2">
                  {MOOD_OPTIONS.map((opt) => {
                    const active = mood === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setMood(opt.level)}
                        aria-pressed={active}
                        className={`min-h-[52px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)]/15 text-[var(--steady-text)]'
                            : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
                        }`}
                      >
                        <span className="text-lg leading-none" aria-hidden="true">
                          {opt.emoji}
                        </span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="journal-text-input">Reflection</FieldLabel>
                <TextArea
                  id="journal-text-input"
                  rows={4}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setError('');
                  }}
                  placeholder="Write freely. Nothing here is shared or scored..."
                  maxLength={4000}
                />
              </div>

              {error && <p className="text-sm text-[var(--steady-danger)]">{error}</p>}

              <div className="flex items-center gap-2">
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setText('');
                      setMood(3);
                    }}
                  >
                    Cancel edit
                  </Button>
                )}
                <Button type="submit" variant="primary" className="flex-1">
                  {editingId ? 'Save changes' : 'Save entry'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Search and mood filters */}
          {sortedEntries.length > 0 && (
            <Card className="space-y-3">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-[var(--steady-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <TextInput
                  aria-label="Search journal entries"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your reflections..."
                  className="pl-10"
                />
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by mood">
                <button
                  type="button"
                  onClick={() => setMoodFilter('all')}
                  aria-pressed={moodFilter === 'all'}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                    moodFilter === 'all'
                      ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                      : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
                  }`}
                >
                  All
                </button>
                {MOOD_OPTIONS.map((opt) => {
                  const active = moodFilter === opt.level;
                  return (
                    <button
                      key={opt.level}
                      type="button"
                      onClick={() => setMoodFilter(opt.level)}
                      aria-pressed={active}
                      className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                          : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
                      }`}
                    >
                      <span aria-hidden="true">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="space-y-3">
            {sortedEntries.length === 0 ? (
              <Card muted>
                <p className="text-sm text-[var(--steady-text-muted)]">
                  No journal entries yet. Even a single sentence on a quiet evening helps you spot what works.
                </p>
              </Card>
            ) : filteredEntries.length === 0 ? (
              <Card muted className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--steady-text-muted)]">
                  No journal entries match your current filter.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchQuery('');
                    setMoodFilter('all');
                  }}
                >
                  Clear filters
                </Button>
              </Card>
            ) : (
              filteredEntries.map((entry) => {
                const moodMeta = MOOD_OPTIONS.find((m) => m.level === entry.mood) ?? MOOD_OPTIONS[2];
                return (
                  <Card key={entry.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-xs text-[var(--steady-text-muted)]">
                        <span aria-hidden="true" className="mr-1.5">
                          {moodMeta.emoji}
                        </span>
                        <span>{moodMeta.label}</span>
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span>
                          {new Date(entry.timestamp).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditEntry(entry)}
                          aria-label="Edit journal entry"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label="Delete journal entry"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-[var(--steady-text)] leading-relaxed whitespace-pre-wrap">
                      {entry.text}
                    </p>
                  </Card>
                );
              })
            )}
          </div>
        </div>

        {/* Right column: My reasons */}
        <Card className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              My reasons
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-1 leading-relaxed">
              Shown during Panic mode and urge check-ins so you can remember why you started.
            </p>
          </div>

          <form onSubmit={handleAddReason} className="flex gap-2">
            <TextInput
              aria-label="Add a personal reason"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Write a reason that matters to you..."
              maxLength={240}
            />
            <Button type="submit" variant="primary" aria-label="Add reason">
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </form>

          {reasons.length === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)] py-2">
              No reasons saved yet. Add one or two honest reminders for hard moments.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {reasons.map((reason, idx) => (
                <li
                  key={`${idx}-${reason.slice(0, 12)}`}
                  className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3"
                >
                  {editingReasonIdx === idx ? (
                    <div className="space-y-2">
                      <TextInput
                        value={editingReasonText}
                        onChange={(e) => setEditingReasonText(e.target.value)}
                        maxLength={240}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingReasonIdx(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleSaveReasonEdit(idx)}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-[var(--steady-text)] leading-relaxed">
                        {reason}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReasonIdx(idx);
                            setEditingReasonText(reason);
                          }}
                          aria-label="Edit reason"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReason(idx)}
                          aria-label="Delete reason"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
