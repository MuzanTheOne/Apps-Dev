import React, { useEffect, useState } from 'react';
import { DEFAULT_TRIGGERS } from '../lib/messages';
import { sanitizePlainText } from '../lib/sanitize';
import type { HabitStreakStats } from '../lib/streaks';
import type { Setback } from '../types/steady';
import { Button, FieldLabel, Modal, TextArea } from './ui/Primitives';

interface LogSetbackModalProps {
  open: boolean;
  onClose: () => void;
  habitName: string;
  stats: HabitStreakStats;
  customTags: string[];
  editingSetback?: Setback | null;
  onSave: (payload: { id?: string; tags: string[]; note: string }) => void;
}

export function LogSetbackModal({
  open,
  onClose,
  habitName,
  stats,
  customTags,
  editingSetback,
  onSave,
}: LogSetbackModalProps) {
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSetback) {
      setSelectedTags(editingSetback.tags);
      setNote(editingSetback.note);
    } else {
      setSelectedTags([]);
      setNote('');
    }
  }, [open, editingSetback]);

  const allTags = Array.from(new Set([...DEFAULT_TRIGGERS, ...customTags, ...selectedTags]));

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: editingSetback?.id,
      tags: selectedTags,
      note: sanitizePlainText(note, 1000),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSetback ? 'Edit setback note' : "Setbacks happen. Let's learn from it."}
      subtitle={`Habit: ${habitName}`}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-4">
          <p className="text-sm text-[var(--steady-text)] leading-relaxed">
            This does not erase your progress. Your longest streak ({stats.longestStreak} days) and total days ({stats.totalDays}) stay right where they are while today begins fresh.
          </p>
        </div>

        <div>
          <FieldLabel htmlFor="setback-tags">What led up to this moment?</FieldLabel>
          <div id="setback-tags" className="flex flex-wrap gap-2">
            {allTags.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={active}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--steady-sun)] bg-[var(--steady-sun)] text-[#16120c]'
                      : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="setback-note-input">
            What would I do differently next time? (optional)
          </FieldLabel>
          <TextArea
            id="setback-note-input"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="One small adjustment to try next time..."
            maxLength={1000}
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="sun" className="flex-1">
            {editingSetback ? 'Save changes' : 'Save & start fresh'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
