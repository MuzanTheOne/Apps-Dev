import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from './ui/Primitives';

interface BreathingTimerProps {
  durationSeconds?: number;
  autoStart?: boolean;
}

export function BreathingTimer({
  durationSeconds = 60,
  autoStart = true,
}: BreathingTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const [running, setRunning] = useState(autoStart);

  useEffect(() => {
    setSecondsLeft(durationSeconds);
    setRunning(autoStart);
  }, [durationSeconds, autoStart]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, secondsLeft]);

  const elapsed = Math.max(0, durationSeconds - secondsLeft);
  // 8-second cycle: 4s breathe in, 4s breathe out
  const cyclePos = elapsed % 8;
  const phase = secondsLeft === 0 ? 'Done' : cyclePos < 4 ? 'Breathe in' : 'Breathe out';
  const phaseSecond = secondsLeft === 0 ? 0 : (cyclePos % 4) + 1;
  const scaleFactor =
    secondsLeft === 0
      ? 1
      : cyclePos < 4
      ? 0.86 + ((cyclePos + 1) / 4) * 0.22
      : 1.08 - ((cyclePos - 3) / 4) * 0.22;

  const formatRemaining = (secs: number) => {
    if (secs < 60) return `${secs}s left`;
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${String(rem).padStart(2, '0')} left`;
  };

  const restart = () => {
    setSecondsLeft(durationSeconds);
    setRunning(true);
  };

  return (
    <div className="flex flex-col items-center py-3">
      <div className="relative flex items-center justify-center w-44 h-44">
        <div
          aria-hidden="true"
          className="absolute inset-3 rounded-full bg-[var(--steady-accent)]/15 border border-[var(--steady-accent)]/40 transition-transform duration-1000 ease-in-out"
          style={{ transform: `scale(${scaleFactor})` }}
        />
        <div className="relative z-10 flex flex-col items-center text-center">
          <span className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
            {phase}
          </span>
          {secondsLeft > 0 ? (
            <span className="mt-1 text-xs text-[var(--steady-text-muted)] tabular-nums">
              {phaseSecond} of 4s · {formatRemaining(secondsLeft)}
            </span>
          ) : (
            <span className="mt-1 text-xs text-[var(--steady-accent)]">
              {durationSeconds === 60 ? 'One full minute complete' : 'Session complete'}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        {secondsLeft > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRunning((r) => !r)}
            aria-label={running ? 'Pause breathing timer' : 'Resume breathing timer'}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : 'Resume'}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={restart}
          aria-label="Restart breathing timer"
        >
          <RotateCcw className="w-4 h-4" />
          Restart
        </Button>
      </div>
    </div>
  );
}
