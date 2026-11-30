import React, { useEffect, useState } from 'react';
import { Check, CheckSquare, MessageCircle, RefreshCw, Square } from 'lucide-react';
import {
  getAvailableDistractions,
  getRandomDistraction,
  GROUNDING_54321_STEPS,
  type DistractionDeckItem,
} from '../lib/messages';
import { buildSafeSmsHref } from '../lib/sanitize';
import { BreathingTimer } from './BreathingTimer';
import { Button, Modal } from './ui/Primitives';

interface PanicModalProps {
  open: boolean;
  onClose: () => void;
  reasons: string[];
  ifThenPlans?: string[];
  distractionDeck?: DistractionDeckItem[];
  trustedName: string;
  trustedPhone: string;
  onGotThroughIt: () => void;
  onOpenSupportSetup: () => void;
}

type PanicToolMode = 'breathe' | 'surf' | 'grounding';

export function PanicModal({
  open,
  onClose,
  reasons,
  ifThenPlans = [],
  distractionDeck,
  trustedName,
  trustedPhone,
  onGotThroughIt,
  onOpenSupportSetup,
}: PanicModalProps) {
  const activeDeck = distractionDeck && distractionDeck.length > 0
    ? distractionDeck
    : getAvailableDistractions();

  const [toolMode, setToolMode] = useState<PanicToolMode>('breathe');
  const [surfMinutes, setSurfMinutes] = useState<5 | 10>(10);
  const [checkedGrounding, setCheckedGrounding] = useState<number[]>([]);
  const [distraction, setDistraction] = useState(() => getRandomDistraction(undefined, activeDeck));
  const [logged, setLogged] = useState(false);

  useEffect(() => {
    if (open) {
      setDistraction(getRandomDistraction(undefined, activeDeck));
      setCheckedGrounding([]);
      setLogged(false);
    }
  }, [open]);

  const smsHref = buildSafeSmsHref(
    trustedPhone,
    "I'm struggling right now. Can you talk?"
  );

  const handleGotThrough = () => {
    onGotThroughIt();
    setLogged(true);
  };

  const handleClose = () => {
    setLogged(false);
    onClose();
  };

  const toggleGroundingStep = (count: number) => {
    setCheckedGrounding((prev) =>
      prev.includes(count) ? prev.filter((c) => c !== count) : [...prev, count]
    );
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Take a breath"
      subtitle="You are safe right here. You only need to get through the next minute."
    >
      {logged ? (
        <div className="space-y-4 py-2">
          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-surface-muted)] p-4">
            <p className="font-serif-display text-lg text-[var(--steady-text)]">
              You rode out that wave.
            </p>
            <p className="mt-1.5 text-sm text-[var(--steady-text-muted)] leading-relaxed">
              We saved a quick urge check-in so your patterns stay accurate. Take another quiet minute if you need it.
            </p>
          </div>
          <Button variant="primary" size="lg" className="w-full" onClick={handleClose}>
            Return to Home
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Calm tool mode switcher */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Grounding tools">
              <button
                type="button"
                role="tab"
                aria-selected={toolMode === 'breathe'}
                onClick={() => setToolMode('breathe')}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  toolMode === 'breathe'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                Breathe (1m)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toolMode === 'surf'}
                onClick={() => setToolMode('surf')}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  toolMode === 'surf'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                Delay / Surf
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toolMode === 'grounding'}
                onClick={() => setToolMode('grounding')}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  toolMode === 'grounding'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                5-4-3-2-1
              </button>
            </div>

            {toolMode === 'breathe' && (
              <div className="rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3">
                <BreathingTimer durationSeconds={60} autoStart={true} />
              </div>
            )}

            {toolMode === 'surf' && (
              <div className="rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[var(--steady-text-muted)]">
                    Delay acting on the urge while the wave passes:
                  </p>
                  <div className="flex gap-1.5 shrink-0">
                    {([5, 10] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSurfMinutes(m)}
                        aria-pressed={surfMinutes === m}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                          surfMinutes === m
                            ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)]/15 text-[var(--steady-text)]'
                            : 'border-[var(--steady-border)] text-[var(--steady-text-muted)]'
                        }`}
                      >
                        {m} min
                      </button>
                    ))}
                  </div>
                </div>
                <BreathingTimer durationSeconds={surfMinutes * 60} autoStart={true} />
              </div>
            )}

            {toolMode === 'grounding' && (
              <div className="rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-4 space-y-2.5">
                <p className="text-xs font-medium text-[var(--steady-accent)]">
                  5-4-3-2-1 sensory grounding
                </p>
                <ul className="space-y-2">
                  {GROUNDING_54321_STEPS.map((step) => {
                    const done = checkedGrounding.includes(step.count);
                    return (
                      <li key={step.count}>
                        <button
                          type="button"
                          onClick={() => toggleGroundingStep(step.count)}
                          aria-pressed={done}
                          className={`w-full min-h-[44px] flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            done
                              ? 'border-[var(--steady-accent)]/60 bg-[var(--steady-accent)]/10 text-[var(--steady-text-muted)]'
                              : 'border-[var(--steady-border)] bg-[var(--steady-surface)] text-[var(--steady-text)]'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-[var(--steady-accent)] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--steady-text-muted)] shrink-0 mt-0.5" />
                          )}
                          <span className="text-sm leading-snug">
                            <strong className="font-semibold">{step.count} · {step.sense}:</strong>{' '}
                            {step.prompt}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* One random distraction suggestion from user's deck */}
          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--steady-sun-text)]">Try right now</p>
                <p className="mt-1 text-base font-semibold text-[var(--steady-text)]">
                  {distraction.title}
                </p>
                {distraction.detail && (
                  <p className="mt-1 text-sm text-[var(--steady-text-muted)] leading-relaxed">
                    {distraction.detail}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDistraction((prev) => getRandomDistraction(prev.index, activeDeck))}
                aria-label="Show another distraction idea"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Personal If-Then plans */}
          {ifThenPlans.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--steady-accent)]">My If-Then plan</p>
              <ul className="space-y-1.5">
                {ifThenPlans.slice(0, 3).map((plan, idx) => (
                  <li
                    key={`${idx}-${plan.slice(0, 12)}`}
                    className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 py-2.5 text-sm text-[var(--steady-text)] leading-relaxed"
                  >
                    {plan}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Saved "My reasons" */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--steady-text-muted)]">My reasons</p>
            {reasons.length > 0 ? (
              <ul className="space-y-2">
                {reasons.slice(0, 4).map((reason, idx) => (
                  <li
                    key={`${idx}-${reason.slice(0, 12)}`}
                    className="text-sm text-[var(--steady-text)] leading-relaxed pl-3 border-b border-[var(--steady-border)] pb-2 last:border-b-0 last:pb-0"
                  >
                    {reason}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--steady-text-muted)]">
                You have not added any personal reasons yet. You can write them anytime under Support.
              </p>
            )}
          </div>

          {/* Primary actions */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--steady-border)]">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={handleGotThrough}
            >
              <Check className="w-4 h-4" />
              I got through it
            </Button>

            {smsHref ? (
              <a
                href={smsHref}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--steady-border)] bg-transparent px-4 py-3 text-sm font-medium text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Message {trustedName ? trustedName : 'my trusted person'}
              </a>
            ) : (
              <Button
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => {
                  handleClose();
                  onOpenSupportSetup();
                }}
              >
                <MessageCircle className="w-4 h-4" />
                Add a trusted person in Support
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
