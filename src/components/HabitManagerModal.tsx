import React, { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, X } from 'lucide-react';
import { sanitizeSingleLine } from '../lib/sanitize';
import { toLocalDateKey } from '../lib/streaks';
import type { Habit, HabitType } from '../types/steady';
import { Button, FieldLabel, Modal, TextInput } from './ui/Primitives';

interface HabitManagerModalProps {
  open: boolean;
  onClose: () => void;
  habits: Habit[];
  activeHabitId: string | null;
  onSelectHabit: (id: string) => void;
  onAddHabit: (payload: {
    name: string;
    type: HabitType;
    checkinQuestion: string;
    startDate: string;
    weeklyTarget: number;
    ifThenPlans: string[];
  }) => void;
  onUpdateHabit: (id: string, patch: Partial<Habit>) => void;
  onDeleteHabit: (id: string) => void;
}

export function HabitManagerModal({
  open,
  onClose,
  habits,
  activeHabitId,
  onSelectHabit,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
}: HabitManagerModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<HabitType>('quit');
  const [question, setQuestion] = useState('');
  const [newWeeklyTarget, setNewWeeklyTarget] = useState<number>(5);
  const [newPlanInput, setNewPlanInput] = useState('');
  const [newPlans, setNewPlans] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editQuestion, setEditQuestion] = useState('');
  const [editWeeklyTarget, setEditWeeklyTarget] = useState<number>(7);
  const [editPlans, setEditPlans] = useState<string[]>([]);
  const [editPlanInput, setEditPlanInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const handleAddNewPlan = () => {
    const cleaned = sanitizeSingleLine(newPlanInput, 200);
    if (!cleaned || newPlans.length >= 5) return;
    setNewPlans((prev) => [...prev, cleaned]);
    setNewPlanInput('');
  };

  const handleAddEditPlan = () => {
    const cleaned = sanitizeSingleLine(editPlanInput, 200);
    if (!cleaned || editPlans.length >= 5) return;
    setEditPlans((prev) => [...prev, cleaned]);
    setEditPlanInput('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = sanitizeSingleLine(name, 80);
    if (!cleanedName) {
      setFormError('Please enter a habit name before adding it.');
      return;
    }
    const cleanedQuestion =
      sanitizeSingleLine(question, 140) ||
      (type === 'quit'
        ? 'Have you drunk water and taken a quiet breath today?'
        : `Did you practice "${cleanedName}" today?`);
    const pendingPlan = sanitizeSingleLine(newPlanInput, 200);
    const finalPlans = pendingPlan ? [...newPlans, pendingPlan].slice(0, 5) : newPlans;

    onAddHabit({
      name: cleanedName,
      type,
      checkinQuestion: cleanedQuestion,
      startDate: toLocalDateKey(new Date()),
      weeklyTarget: type === 'build' ? newWeeklyTarget : 7,
      ifThenPlans: finalPlans,
    });
    setName('');
    setQuestion('');
    setNewWeeklyTarget(5);
    setNewPlans([]);
    setNewPlanInput('');
    setFormError('');
  };

  const startEdit = (habit: Habit) => {
    setEditingId(habit.id);
    setEditName(habit.name);
    setEditQuestion(habit.checkinQuestion);
    setEditWeeklyTarget(habit.weeklyTarget ?? 7);
    setEditPlans(habit.ifThenPlans ?? []);
    setEditPlanInput('');
    setConfirmDeleteId(null);
  };

  const saveEdit = (habit: Habit) => {
    const cleanedName = sanitizeSingleLine(editName, 80);
    if (!cleanedName) return;
    const pendingPlan = sanitizeSingleLine(editPlanInput, 200);
    const finalPlans = pendingPlan ? [...editPlans, pendingPlan].slice(0, 5) : editPlans;

    onUpdateHabit(habit.id, {
      name: cleanedName,
      checkinQuestion: sanitizeSingleLine(editQuestion, 140) || 'Checked in today?',
      weeklyTarget: habit.type === 'build' ? editWeeklyTarget : 7,
      ifThenPlans: finalPlans,
    });
    setEditingId(null);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Manage habits"
      subtitle="Add, rename, archive, or remove habits. Each keeps its own streak and logs."
    >
      <div className="space-y-6">
        {/* Existing habits list */}
        <div className="space-y-3">
          {habits.map((habit) => {
            const isEditing = editingId === habit.id;
            const isActive = habit.id === activeHabitId;

            return (
              <div
                key={habit.id}
                className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <FieldLabel htmlFor={`edit-name-${habit.id}`}>Habit name</FieldLabel>
                      <TextInput
                        id={`edit-name-${habit.id}`}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`edit-q-${habit.id}`}>Daily check-in question</FieldLabel>
                      <TextInput
                        id={`edit-q-${habit.id}`}
                        value={editQuestion}
                        onChange={(e) => setEditQuestion(e.target.value)}
                      />
                    </div>

                    {habit.type === 'build' && (
                      <div>
                        <FieldLabel htmlFor={`edit-target-${habit.id}`}>
                          Weekly target
                        </FieldLabel>
                        <select
                          id={`edit-target-${habit.id}`}
                          value={editWeeklyTarget}
                          onChange={(e) => setEditWeeklyTarget(Number(e.target.value))}
                          className="w-full min-h-[44px] rounded-xl border border-[var(--steady-border)] bg-[var(--steady-surface)] px-3.5 text-base text-[var(--steady-text)]"
                        >
                          <option value={7}>Every day (7 days/week)</option>
                          <option value={6}>6 days/week (1 rest day)</option>
                          <option value={5}>5 days/week (2 rest days)</option>
                          <option value={4}>4 days/week</option>
                          <option value={3}>3 days/week</option>
                          <option value={2}>2 days/week</option>
                          <option value={1}>1 day/week</option>
                        </select>
                      </div>
                    )}

                    <div className="space-y-2">
                      <FieldLabel htmlFor={`edit-plan-${habit.id}`}>
                        If-Then plans for hard moments
                      </FieldLabel>
                      {editPlans.map((plan, idx) => (
                        <div
                          key={`${idx}-${plan.slice(0, 10)}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--steady-border)] bg-[var(--steady-surface)] px-3 py-2 text-xs text-[var(--steady-text)]"
                        >
                          <span className="leading-snug">{plan}</span>
                          <button
                            type="button"
                            onClick={() => setEditPlans((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove plan"
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <TextInput
                          id={`edit-plan-${habit.id}`}
                          value={editPlanInput}
                          onChange={(e) => setEditPlanInput(e.target.value)}
                          placeholder="e.g. If stressed after 10pm -> drink tea"
                          maxLength={200}
                        />
                        <Button size="sm" variant="secondary" onClick={handleAddEditPlan}>
                          Add
                        </Button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="primary" onClick={() => saveEdit(habit)}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectHabit(habit.id);
                              onClose();
                            }}
                            className="text-left text-base font-medium text-[var(--steady-text)] hover:underline cursor-pointer truncate"
                          >
                            {habit.name}
                          </button>
                          {isActive && (
                            <span className="text-xs text-[var(--steady-accent)] shrink-0">
                              · Active
                            </span>
                          )}
                          {habit.archived && (
                            <span className="text-xs text-[var(--steady-text-muted)] shrink-0">
                              · Archived
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
                          {habit.type === 'quit'
                            ? 'Quit something'
                            : `Build something (${habit.weeklyTarget ?? 7}d/wk)`}{' '}
                          · Started {habit.startDate}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(habit)}
                          aria-label={`Rename ${habit.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHabit(habit.id, { archived: !habit.archived })
                          }
                          aria-label={
                            habit.archived ? `Unarchive ${habit.name}` : `Archive ${habit.name}`
                          }
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
                        >
                          {habit.archived ? (
                            <ArchiveRestore className="w-4 h-4" />
                          ) : (
                            <Archive className="w-4 h-4" />
                          )}
                        </button>
                        {habits.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === habit.id ? null : habit.id))
                            }
                            aria-label={`Delete ${habit.name}`}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {confirmDeleteId === habit.id && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--steady-border)]">
                        <span className="text-xs text-[var(--steady-text-muted)]">
                          Remove this habit and its logs?
                        </span>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Keep
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              onDeleteHabit(habit.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add new habit */}
        <form
          onSubmit={handleCreate}
          className="space-y-4 pt-4 border-t border-[var(--steady-border)]"
        >
          <h3 className="font-serif-display text-base font-semibold text-[var(--steady-text)]">
            Add a habit
          </h3>

          <div>
            <FieldLabel htmlFor="new-habit-name">Name</FieldLabel>
            <TextInput
              id="new-habit-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFormError('');
              }}
              placeholder="e.g. Alcohol-free evenings, Morning reading"
              maxLength={80}
            />
          </div>

          <div>
            <FieldLabel htmlFor="new-habit-type">Type</FieldLabel>
            <div id="new-habit-type" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('quit')}
                aria-pressed={type === 'quit'}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  type === 'quit'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                Quit something
              </button>
              <button
                type="button"
                onClick={() => setType('build')}
                aria-pressed={type === 'build'}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  type === 'build'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                Build something
              </button>
            </div>
          </div>

          {type === 'build' && (
            <div>
              <FieldLabel htmlFor="new-habit-target">Weekly target</FieldLabel>
              <select
                id="new-habit-target"
                value={newWeeklyTarget}
                onChange={(e) => setNewWeeklyTarget(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 text-base text-[var(--steady-text)]"
              >
                <option value={7}>Every day (7 days/week)</option>
                <option value={6}>6 days/week (1 rest day)</option>
                <option value={5}>5 days/week (2 rest days)</option>
                <option value={4}>4 days/week</option>
                <option value={3}>3 days/week</option>
                <option value={2}>2 days/week</option>
                <option value={1}>1 day/week</option>
              </select>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="new-habit-checkin">Daily check-in prompt (optional)</FieldLabel>
            <TextInput
              id="new-habit-checkin"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Have you drunk water today?"
              maxLength={140}
            />
          </div>

          <div className="space-y-2">
            <FieldLabel htmlFor="new-habit-plan">Personal If-Then plan (optional)</FieldLabel>
            {newPlans.map((plan, idx) => (
              <div
                key={`${idx}-${plan.slice(0, 10)}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3 py-2 text-xs text-[var(--steady-text)]"
              >
                <span className="leading-snug">{plan}</span>
                <button
                  type="button"
                  onClick={() => setNewPlans((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove plan"
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <TextInput
                id="new-habit-plan"
                value={newPlanInput}
                onChange={(e) => setNewPlanInput(e.target.value)}
                placeholder="e.g. If tempted at night -> leave phone in kitchen"
                maxLength={200}
              />
              <Button type="button" variant="secondary" onClick={handleAddNewPlan}>
                Add
              </Button>
            </div>
          </div>

          {formError && <p className="text-sm text-[var(--steady-danger)]">{formError}</p>}

          <Button type="submit" variant="primary" className="w-full">
            <Plus className="w-4 h-4" />
            Add habit
          </Button>
        </form>
      </div>
    </Modal>
  );
}
