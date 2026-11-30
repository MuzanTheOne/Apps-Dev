import React, { useState } from 'react';
import { ArrowLeft, Feather } from 'lucide-react';
import { BreathingTimer } from './BreathingTimer';
import { Button, Card, FieldLabel, TextArea } from './ui/Primitives';

interface DiscreetCoverProps {
  onExit: () => void;
}

export function DiscreetCover({ onExit }: DiscreetCoverProps) {
  // Strictly transient in-memory scratchpad; cleared as soon as cover exits
  const [scratchpad, setScratchpad] = useState('');

  const handleExit = () => {
    setScratchpad('');
    onExit();
  };

  return (
    <div className="min-h-screen-safe bg-[var(--steady-bg)] text-[var(--steady-text)] flex flex-col pt-safe pb-safe">
      <header className="border-b border-[var(--steady-border)] bg-[var(--steady-bg)]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Feather className="w-4 h-4 text-[var(--steady-accent)]" />
            <span className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Quiet Focus
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleExit} aria-label="Return to Steady">
            <ArrowLeft className="w-4 h-4" />
            Return to Steady
          </Button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <Card className="space-y-2">
          <h1 className="font-serif-display text-xl font-semibold text-[var(--steady-text)]">
            A quiet space to reset
          </h1>
          <p className="text-sm text-[var(--steady-text-muted)] leading-relaxed">
            Take a slow minute to breathe or jot down a passing thought. Anything written here disappears when you return.
          </p>
          <div className="pt-2">
            <BreathingTimer durationSeconds={60} autoStart={false} />
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="quiet-focus-scratchpad">Temporary scratchpad</FieldLabel>
            {scratchpad.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setScratchpad('')}>
                Clear
              </Button>
            )}
          </div>
          <TextArea
            id="quiet-focus-scratchpad"
            rows={6}
            value={scratchpad}
            onChange={(e) => setScratchpad(e.target.value)}
            placeholder="Temporary notes (not saved anywhere)..."
            maxLength={2000}
          />
        </Card>
      </main>
    </div>
  );
}
