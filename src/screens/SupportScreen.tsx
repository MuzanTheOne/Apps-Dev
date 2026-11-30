import React, { useState } from 'react';
import { MessageCircle, Phone, Plus, Trash2 } from 'lucide-react';
import { safeRandomUUID } from '../lib/crypto';
import { buildSafeSmsHref, buildSafeTelHref, sanitizePhoneNumber, sanitizeSingleLine } from '../lib/sanitize';
import type { Helpline } from '../types/steady';
import { Button, Card, FieldLabel, TextInput } from '../components/ui/Primitives';

interface SupportScreenProps {
  trustedName: string;
  trustedPhone: string;
  helplines: Helpline[];
  onSaveTrustedPerson: (name: string, phone: string) => void;
  onSaveHelplines: (helplines: Helpline[]) => void;
  onOpenJournalReasons: () => void;
}

export function SupportScreen({
  trustedName,
  trustedPhone,
  helplines,
  onSaveTrustedPerson,
  onSaveHelplines,
  onOpenJournalReasons,
}: SupportScreenProps) {
  const [nameInput, setNameInput] = useState(trustedName);
  const [phoneInput, setPhoneInput] = useState(trustedPhone);
  const [trustedSaved, setTrustedSaved] = useState(false);

  const [hlName, setHlName] = useState('');
  const [hlPhone, setHlPhone] = useState('');
  const [hlNote, setHlNote] = useState('');
  const [hlError, setHlError] = useState('');

  const smsHref = buildSafeSmsHref(
    trustedPhone,
    "I'm struggling right now. Can you talk?"
  );

  const handleSaveTrusted = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTrustedPerson(
      sanitizeSingleLine(nameInput, 80),
      sanitizePhoneNumber(phoneInput)
    );
    setTrustedSaved(true);
    window.setTimeout(() => setTrustedSaved(false), 2500);
  };

  const handleAddHelpline = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = sanitizeSingleLine(hlName, 80);
    const cleanedPhone = sanitizePhoneNumber(hlPhone);
    if (!cleanedName || cleanedPhone.replace(/\D/g, '').length < 3) {
      setHlError('Please enter both a name and a valid phone or text number.');
      return;
    }
    onSaveHelplines([
      ...helplines,
      {
        id: safeRandomUUID(),
        name: cleanedName,
        phone: cleanedPhone,
        note: sanitizeSingleLine(hlNote, 140),
      },
    ]);
    setHlName('');
    setHlPhone('');
    setHlNote('');
    setHlError('');
  };

  const handleRemoveHelpline = (id: string) => {
    onSaveHelplines(helplines.filter((h) => h.id !== id));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
          Support
        </h1>
        <p className="text-sm text-[var(--steady-text-muted)] mt-1">
          Set up people and numbers you trust. Nothing here is pre-filled or shared automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Trusted person */}
        <Card className="lg:col-span-6 space-y-4">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Trusted person
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-1 leading-relaxed">
              In Panic mode, tapping "Message my trusted person" opens a pre-written SMS draft so you do not have to explain from scratch.
            </p>
          </div>

          <form onSubmit={handleSaveTrusted} className="space-y-3">
            <div>
              <FieldLabel htmlFor="trusted-name-input">Name</FieldLabel>
              <TextInput
                id="trusted-name-input"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Sam"
                maxLength={80}
              />
            </div>
            <div>
              <FieldLabel htmlFor="trusted-phone-input">Phone number</FieldLabel>
              <TextInput
                id="trusted-phone-input"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="e.g. +1 555 234 5678"
                maxLength={32}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" variant="primary">
                {trustedSaved ? 'Saved' : 'Save trusted person'}
              </Button>
              {smsHref && (
                <a
                  href={smsHref}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--steady-border)] px-4 py-2 text-sm font-medium text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Message {trustedName || 'trusted person'}
                </a>
              )}
            </div>
          </form>
        </Card>

        {/* Editable Helplines list (no hardcoded numbers) */}
        <Card className="lg:col-span-6 space-y-4">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Helplines
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-1 leading-relaxed">
              Add local or personal support numbers that apply to your region. Steady never hardcodes external phone numbers.
            </p>
          </div>

          {helplines.length === 0 ? (
            <p className="text-sm text-[var(--steady-text-muted)]">
              No helplines added yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {helplines.map((hl) => {
                const telHref = buildSafeTelHref(hl.phone);
                return (
                  <li
                    key={hl.id}
                    className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--steady-text)] truncate">
                        {hl.name}
                      </p>
                      <p className="text-xs text-[var(--steady-text-muted)] tabular-nums">
                        {hl.phone}
                        {hl.note ? ` · ${hl.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {telHref && (
                        <a
                          href={telHref}
                          aria-label={`Call ${hl.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-accent)] hover:bg-[var(--steady-surface-muted)]"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveHelpline(hl.id)}
                        aria-label={`Remove ${hl.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleAddHelpline} className="space-y-3 pt-3 border-t border-[var(--steady-border)]">
            <p className="text-xs font-medium text-[var(--steady-text-muted)]">Add a helpline</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <TextInput
                aria-label="Helpline name"
                value={hlName}
                onChange={(e) => {
                  setHlName(e.target.value);
                  setHlError('');
                }}
                placeholder="Name (e.g. Local support)"
                maxLength={80}
              />
              <TextInput
                aria-label="Helpline phone number"
                type="tel"
                value={hlPhone}
                onChange={(e) => {
                  setHlPhone(e.target.value);
                  setHlError('');
                }}
                placeholder="Number"
                maxLength={32}
              />
            </div>
            <TextInput
              aria-label="Helpline note (optional)"
              value={hlNote}
              onChange={(e) => setHlNote(e.target.value)}
              placeholder="Optional note (e.g. 24/7 free & confidential)"
              maxLength={140}
            />
            {hlError && <p className="text-sm text-[var(--steady-danger)]">{hlError}</p>}
            <Button type="submit" variant="secondary">
              <Plus className="w-4 h-4" />
              Add helpline
            </Button>
          </form>
        </Card>
      </div>

      {/* My reasons shortcut + self-help disclaimer */}
      <Card muted className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[var(--steady-text-muted)] leading-relaxed">
          Steady is a self-help tool, not a replacement for professional care.
        </p>
        <Button variant="outline" onClick={onOpenJournalReasons}>
          Edit My reasons
        </Button>
      </Card>
    </div>
  );
}
