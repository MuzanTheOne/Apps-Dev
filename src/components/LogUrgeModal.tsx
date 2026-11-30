import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { DEFAULT_TRIGGERS, getRandomDistraction, QUICK_HELPED_OPTIONS } from '../lib/messages';
import { sanitizePlainText, sanitizeSingleLine } from '../lib/sanitize';
import type { CustomDistraction, Urge } from '../types/steady';
import { BreathingTimer } from './BreathingTimer';
import { Button, FieldLabel, Modal, TextArea, TextInput } from './ui/Primitives';

interface LogUrgeModalProps {
  open: boolean;
  onClose: () => void;
  habitName: string;
  reasons: string[];
  customTags: string[];
  customDistractions?: CustomDistraction[];
  editingUrge?: Urge | null;
  onSave: (payload: {
    id?: string;
    intensity: 1 | 2 | 3 | 4 | 5;
    afterIntensity?: 1 | 2 | 3 | 4 | 5;
    outcome?: 'passed' | 'ongoing';
    helpedBy?: string[];
    tags: string[];
    note: string;
    newCustomTag?: string;
  }) => void;
}

const INTENSITY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Mild',
  2: 'Noticeable',
  3: 'Moderate',
  4: 'Strong',
  5: 'Intense',
};

export function LogUrgeModal({
  open,
  onClose,
  habitName,
  reasons,
  customTags,
  customDistractions = [],
  editingUrge,
  onSave,
}: LogUrgeModalProps) {
  const [intensity, setIntensity] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [afterIntensity, setAfterIntensity] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [outcome, setOutcome] = useState<'passed' | 'ongoing'>('passed');
  const [helpedBy, setHelpedBy] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [note, setNote] = useState('');
  const [savedView, setSavedView] = useState(false);
  const [suggestion] = useState(() => getRandomDistraction());

  useEffect(() => {
    if (!open) return;
    setSavedView(false);
    if (editingUrge) {
      setIntensity(editingUrge.intensity);
      setAfterIntensity(editingUrge.afterIntensity);
      setOutcome(editingUrge.outcome ?? 'passed');
      setHelpedBy(editingUrge.helpedBy ?? []);
      setSelectedTags(editingUrge.tags);
      setNote(editingUrge.note);
    } else {
      setIntensity(3);
      setAfterIntensity(undefined);
      setOutcome('passed');
      setHelpedBy([]);
      setSelectedTags([]);
      setNote('');
    }
    setNewTagInput('');
  }, [open, editingUrge]);

  const allTags = Array.from(new Set([...DEFAULT_TRIGGERS, ...customTags, ...selectedTags]));
  const helpedOptions = Array.from(
    new Set([
      ...QUICK_HELPED_OPTIONS,
      ...customDistractions.map((d) => d.title.slice(0, 40)),
      ...helpedBy,
    ])
  );

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleHelped = (item: string) => {
    setHelpedBy((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const handleAddCustomTag = () => {
    const cleaned = sanitizeSingleLine(newTagInput, 32);
    if (!cleaned) return;
    if (!selectedTags.includes(cleaned)) {
      setSelectedTags((prev) => [...prev, cleaned]);
    }
    setNewTagInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPending = sanitizeSingleLine(newTagInput, 32);
    const finalTags =
      cleanedPending && !selectedTags.includes(cleanedPending)
        ? [...selectedTags, cleanedPending]
        : selectedTags;

    onSave({
      id: editingUrge?.id,
      intensity,
      afterIntensity,
      outcome,
      helpedBy: helpedBy.length > 0 ? helpedBy : undefined,
      tags: finalTags,
      note: sanitizePlainText(note, 1000),
      newCustomTag: cleanedPending || undefined,
    });

    if (editingUrge) {
      onClose();
    } else {
      setSavedView(true);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        savedView
          ? 'You paused and checked in'
          : editingUrge
          ? 'Edit urge log'
          : 'Notice an urge'
      }
      subtitle={savedView ? undefined : `Habit: ${habitName}`}
    >
      {savedView ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-surface-muted)] p-4">
            <p className="text-sm text-[var(--steady-text)] leading-relaxed">
              Naming an urge creates breathing room between feeling it and acting on it. This moment will pass.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-4">
            <p className="text-xs font-medium text-[var(--steady-sun-text)]">Gentle suggestion</p>
            <p className="mt-1 text-sm font-semibold text-[var(--steady-text)]">
              {suggestion.title}
            </p>
            <p className="mt-1 text-sm text-[var(--steady-text-muted)] leading-relaxed">
              {suggestion.detail}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-2">
            <BreathingTimer durationSeconds={60} autoStart={true} />
          </div>

          <Button variant="primary" size="lg" className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {reasons.length > 0 && !editingUrge && (
            <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5">
              <p className="text-xs font-medium text-[var(--steady-text-muted)]">
                Remembering your reason
              </p>
              <p className="mt-1 text-sm text-[var(--steady-text)] leading-relaxed">
                {reasons[0]}
              </p>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="urge-intensity-group">
              How strong is it right now? ({intensity}/5 · {INTENSITY_LABELS[intensity]})
            </FieldLabel>
            <div id="urge-intensity-group" className="grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as const).map((level) => {
                const active = intensity === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setIntensity(level)}
                    aria-pressed={active}
                    className={`min-h-[46px] rounded-xl border text-sm font-medium tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                        : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="custom-trigger-input">What might be behind it?</FieldLabel>
            <div className="flex flex-wrap gap-2 mb-3">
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
                        ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                        : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <TextInput
                id="custom-trigger-input"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="Add a custom trigger..."
                maxLength={32}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddCustomTag}
                aria-label="Add custom trigger tag"
              >
                <Plus className="w-4 h-4" />
                Add
              </Button>
            </div>
          </div>

          {/* Optional what helped + after intensity */}
          <div className="space-y-3 pt-2 border-t border-[var(--steady-border)]">
            <div>
              <FieldLabel htmlFor="urge-outcome-group">Outcome (optional)</FieldLabel>
              <div id="urge-outcome-group" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOutcome('passed')}
                  aria-pressed={outcome === 'passed'}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    outcome === 'passed'
                      ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)]/15 text-[var(--steady-text)]'
                      : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)]'
                  }`}
                >
                  Urge passed
                </button>
                <button
                  type="button"
                  onClick={() => setOutcome('ongoing')}
                  aria-pressed={outcome === 'ongoing'}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    outcome === 'ongoing'
                      ? 'border-[var(--steady-sun)] bg-[var(--steady-sun)]/15 text-[var(--steady-text)]'
                      : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)]'
                  }`}
                >
                  Still riding it out
                </button>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="urge-helped-group">What helped? (optional)</FieldLabel>
              <div id="urge-helped-group" className="flex flex-wrap gap-2">
                {helpedOptions.map((item) => {
                  const active = helpedBy.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleHelped(item)}
                      aria-pressed={active}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                          : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="urge-after-group">
                Intensity afterward (optional){afterIntensity ? `: ${afterIntensity}/5` : ''}
              </FieldLabel>
              <div id="urge-after-group" className="grid grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as const).map((level) => {
                  const active = afterIntensity === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAfterIntensity((prev) => (prev === level ? undefined : level))}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-xl border text-sm font-medium tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                          : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text-muted)] hover:text-[var(--steady-text)]'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="urge-note-input">Optional note</FieldLabel>
            <TextArea
              id="urge-note-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What happened right before this, or what is helping right now?"
              maxLength={1000}
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="flex-1">
              {editingUrge ? 'Save changes' : 'Save urge log'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
