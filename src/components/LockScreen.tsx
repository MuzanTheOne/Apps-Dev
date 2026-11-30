import React, { useState } from 'react';
import { Lock, ShieldAlert } from 'lucide-react';
import type { LockMode } from '../types/steady';
import { Button, FieldLabel, TextInput } from './ui/Primitives';

interface LockScreenProps {
  lockMode: Exclude<LockMode, 'none'>;
  onUnlock: (secret: string) => Promise<void>;
  onEraseAllData: () => Promise<void>;
}

export function LockScreen({ lockMode, onUnlock, onEraseAllData }: LockScreenProps) {
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotStep, setForgotStep] = useState<0 | 1 | 2>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secret.trim()) {
      setError(`Please enter your ${lockMode === 'pin' ? 'PIN' : 'passphrase'}.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onUnlock(secret);
      setSecret('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not unlock with that code. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen-safe flex items-center justify-center bg-[var(--steady-bg)] px-5 py-10 pt-safe pb-safe">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-surface)] p-6 space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-[var(--steady-surface-muted)] flex items-center justify-center text-[var(--steady-accent)] mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
            Steady is locked
          </h1>
          <p className="mt-1.5 text-sm text-[var(--steady-text-muted)] leading-relaxed">
            Your data is encrypted on this device. Enter your{' '}
            {lockMode === 'pin' ? '4–6 digit PIN' : 'passphrase'} to unlock.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="unlock-secret-input">
              {lockMode === 'pin' ? 'PIN' : 'Passphrase'}
            </FieldLabel>
            <TextInput
              id="unlock-secret-input"
              type="password"
              inputMode={lockMode === 'pin' ? 'numeric' : 'text'}
              autoComplete="current-password"
              value={secret}
              onChange={(e) => {
                setSecret(e.target.value);
                setError('');
              }}
              placeholder={lockMode === 'pin' ? 'Enter 4–6 digits' : 'Enter your passphrase'}
              autoFocus
            />
          </div>

          {error && (
            <p className="text-sm text-[var(--steady-danger)]" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
            {busy ? 'Unlocking...' : 'Unlock'}
          </Button>
        </form>

        <div className="pt-3 border-t border-[var(--steady-border)]">
          {forgotStep === 0 && (
            <button
              type="button"
              onClick={() => setForgotStep(1)}
              className="w-full min-h-[44px] text-xs font-medium text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
            >
              Forgot {lockMode === 'pin' ? 'PIN' : 'passphrase'}?
            </button>
          )}

          {forgotStep === 1 && (
            <div className="space-y-3 text-left">
              <div className="flex items-start gap-2.5 text-xs text-[var(--steady-text-muted)] leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-[var(--steady-sun)] shrink-0 mt-0.5" />
                <span>
                  Because Steady never stores your PIN or key anywhere, locked data cannot be recovered without it. You can erase all local data to start fresh.
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setForgotStep(0)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  className="flex-1"
                  onClick={() => setForgotStep(2)}
                >
                  Erase data...
                </Button>
              </div>
            </div>
          )}

          {forgotStep === 2 && (
            <div className="space-y-3 text-left">
              <p className="text-xs text-[var(--steady-danger)] leading-relaxed">
                Final confirmation: this will permanently remove all habits, logs, journal entries, and settings from this device.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setForgotStep(0)}
                >
                  Keep locked
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  className="flex-1"
                  onClick={() => {
                    void onEraseAllData();
                  }}
                >
                  Confirm erase all
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export function AppSwitcherCurtain({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--steady-bg)]"
    >
      <div className="text-center px-6">
        <p className="font-serif-display text-2xl text-[var(--steady-text)]">Steady</p>
        <p className="mt-1 text-sm text-[var(--steady-text-muted)]">Content hidden for privacy</p>
      </div>
    </div>
  );
}
