import React from 'react';
import { Button, Modal } from './ui/Primitives';

interface MilestoneModalProps {
  open: boolean;
  milestoneDays: number | null;
  habitName: string;
  onClose: () => void;
}

const CONFETTI_DOTS = [
  { x: 18, y: 20, r: 4, color: 'var(--steady-sun)' },
  { x: 42, y: 12, r: 3, color: 'var(--steady-accent)' },
  { x: 68, y: 26, r: 4, color: 'var(--steady-sun)' },
  { x: 88, y: 16, r: 3, color: 'var(--steady-accent)' },
  { x: 112, y: 24, r: 4, color: 'var(--steady-sun)' },
  { x: 140, y: 14, r: 3, color: 'var(--steady-accent)' },
  { x: 166, y: 22, r: 4, color: 'var(--steady-sun)' },
  { x: 192, y: 14, r: 3, color: 'var(--steady-accent)' },
  { x: 214, y: 26, r: 4, color: 'var(--steady-sun)' },
];

export function MilestoneModal({
  open,
  milestoneDays,
  habitName,
  onClose,
}: MilestoneModalProps) {
  if (!milestoneDays) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${milestoneDays} days steady`}
      subtitle={habitName}
    >
      <div className="space-y-5 text-center py-2">
        <div className="relative flex flex-col items-center justify-center py-4">
          <svg
            viewBox="0 0 240 48"
            className="w-60 h-12 mb-2"
            aria-hidden="true"
          >
            {CONFETTI_DOTS.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={d.r}
                fill={d.color}
                opacity={0.78}
              />
            ))}
          </svg>
          <div className="w-24 h-24 rounded-full border-2 border-[var(--steady-sun)] bg-[var(--steady-sun-soft)] flex items-center justify-center">
            <span className="font-serif-display text-3xl font-semibold text-[var(--steady-sun)] tabular-nums">
              {milestoneDays}d
            </span>
          </div>
        </div>

        <p className="text-sm text-[var(--steady-text)] leading-relaxed max-w-sm mx-auto">
          Take a quiet moment to notice what got you here—every pause, every check-in, and every small decision added up to {milestoneDays} days.
        </p>

        <Button variant="primary" size="lg" className="w-full" onClick={onClose}>
          Keep going gently
        </Button>
      </div>
    </Modal>
  );
}
