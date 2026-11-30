import React, { useRef, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { safeRandomUUID } from '../lib/crypto';
import {
  DISTRACTION_SUGGESTIONS,
  isNotificationsSupported,
  NEUTRAL_REMINDER_MESSAGES,
  requestNotificationPermissionSafely,
  showNeutralNotification,
} from '../lib/messages';
import { sanitizeSingleLine } from '../lib/sanitize';
import type { CustomDistraction, LockMode, Settings, ThemePreference } from '../types/steady';
import { Button, Card, FieldLabel, Modal, TextInput } from '../components/ui/Primitives';

interface SettingsScreenProps {
  settings: Settings;
  daysSinceBackup: number | null;
  onUpdateTheme: (theme: ThemePreference) => void;
  onConfigureLock: (mode: LockMode, secret: string) => Promise<void>;
  onUpdateLockMinutes: (minutes: number) => void;
  onLockNow: () => void;
  onEnableDiscreetCover: () => void;
  onUpdateReminder: (enabled: boolean, time: string) => void;
  onDownloadIcs: () => void;
  onUpdateBackupFrequency: (days: number) => void;
  onExportBackup: (passphrase: string) => Promise<void>;
  onImportBackup: (rawText: string, passphrase: string) => Promise<void>;
  onDownloadTextSummary: (includeJournal: boolean) => void;
  onDownloadCsv: () => void;
  onUpdateDistractions: (custom: CustomDistraction[], disabledDefaults: string[]) => void;
  onOpenHabitManager: () => void;
  onEraseAllData: () => Promise<void>;
}

export function SettingsScreen({
  settings,
  daysSinceBackup,
  onUpdateTheme,
  onConfigureLock,
  onUpdateLockMinutes,
  onLockNow,
  onEnableDiscreetCover,
  onUpdateReminder,
  onDownloadIcs,
  onUpdateBackupFrequency,
  onExportBackup,
  onImportBackup,
  onDownloadTextSummary,
  onDownloadCsv,
  onUpdateDistractions,
  onOpenHabitManager,
  onEraseAllData,
}: SettingsScreenProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Lock setup state
  const [lockModeChoice, setLockModeChoice] = useState<Exclude<LockMode, 'none'>>(
    settings.lockMode === 'passphrase' ? 'passphrase' : 'pin'
  );
  const [secretInput, setSecretInput] = useState('');
  const [secretConfirm, setSecretConfirm] = useState('');
  const [lockError, setLockError] = useState('');
  const [lockStatus, setLockStatus] = useState('');
  const [lockBusy, setLockBusy] = useState(false);

  // Backup & plaintext export state
  const [exportPass, setExportPass] = useState('');
  const [exportMsg, setExportMsg] = useState('');
  const [exportErr, setExportErr] = useState('');
  const [includeJournalInSummary, setIncludeJournalInSummary] = useState(false);
  const [plainExportMsg, setPlainExportMsg] = useState('');

  const [importPass, setImportPass] = useState('');
  const [importFileText, setImportFileText] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [importErr, setImportErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Distraction deck state
  const [newDistTitle, setNewDistTitle] = useState('');
  const [newDistDetail, setNewDistDetail] = useState('');
  const [distError, setDistError] = useState('');

  // Notification test message
  const [notifStatus, setNotifStatus] = useState('');
  const [icsStatus, setIcsStatus] = useState('');
  const notificationsSupported = isNotificationsSupported();

  // Two-step delete all data
  const [eraseStep, setEraseStep] = useState<0 | 1 | 2>(0);

  const handleSaveLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError('');
    setLockStatus('');

    if (lockModeChoice === 'pin') {
      if (!/^\d{4,6}$/.test(secretInput)) {
        setLockError('A PIN must be 4 to 6 digits.');
        return;
      }
    } else {
      if (secretInput.length < 8) {
        setLockError('Please choose a passphrase of at least 8 characters.');
        return;
      }
    }

    if (secretInput !== secretConfirm) {
      setLockError('The two entries do not match.');
      return;
    }

    setLockBusy(true);
    try {
      await onConfigureLock(lockModeChoice, secretInput);
      setSecretInput('');
      setSecretConfirm('');
      setLockStatus('Encryption and lock enabled on this device.');
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Could not update lock settings.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleRemoveLock = async () => {
    setLockBusy(true);
    setLockError('');
    setLockStatus('');
    try {
      await onConfigureLock('none', '');
      setLockStatus('App lock removed.');
    } catch {
      setLockError('Could not remove lock.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleEnableNotifications = async () => {
    setNotifStatus('');
    if (!isNotificationsSupported()) {
      setNotifStatus('Browser notifications are not supported on this device.');
      return;
    }
    try {
      const perm = await requestNotificationPermissionSafely();
      if (perm === 'granted') {
        onUpdateReminder(true, settings.reminderTime);
        const msg =
          NEUTRAL_REMINDER_MESSAGES[Math.floor(Math.random() * NEUTRAL_REMINDER_MESSAGES.length)];
        showNeutralNotification(msg);
        setNotifStatus('Reminders enabled. Notifications only use neutral wording.');
      } else {
        onUpdateReminder(false, settings.reminderTime);
        setNotifStatus('Notification permission was not granted.');
      }
    } catch {
      setNotifStatus('Could not request notification permission here.');
    }
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportErr('');
    setExportMsg('');
    try {
      await onExportBackup(exportPass);
      setExportPass('');
      setExportMsg('Encrypted backup downloaded.');
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : 'Could not create backup.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportErr('');
    setImportMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setImportFileText(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.onerror = () => {
      setImportErr('Could not read that file.');
    };
    reader.readAsText(file);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportErr('');
    setImportMsg('');
    if (!importFileText) {
      setImportErr('Please choose an encrypted backup file first.');
      return;
    }
    try {
      await onImportBackup(importFileText, importPass);
      setImportPass('');
      setImportFileText(null);
      setImportFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setImportMsg('Backup restored safely on this device.');
    } catch (err) {
      setImportErr(err instanceof Error ? err.message : 'Could not decrypt backup.');
    }
  };

  const customDistractions = settings.customDistractions ?? [];
  const disabledDefaultDistractions = settings.disabledDefaultDistractions ?? [];

  const handleAddCustomDistraction = (e: React.FormEvent) => {
    e.preventDefault();
    const title = sanitizeSingleLine(newDistTitle, 80);
    if (!title) {
      setDistError('Add a short title for this grounding idea.');
      return;
    }
    const detail = sanitizeSingleLine(newDistDetail, 200);
    const next: CustomDistraction[] = [
      ...customDistractions,
      { id: safeRandomUUID(), title, detail },
    ];
    onUpdateDistractions(next, disabledDefaultDistractions);
    setNewDistTitle('');
    setNewDistDetail('');
    setDistError('');
  };

  const handleToggleDefaultDistraction = (title: string) => {
    const isDisabled = disabledDefaultDistractions.includes(title);
    const nextDisabled = isDisabled
      ? disabledDefaultDistractions.filter((t) => t !== title)
      : [...disabledDefaultDistractions, title];
    onUpdateDistractions(customDistractions, nextDisabled);
  };

  const lastBackupLabel = settings.lastBackedUpAt
    ? `${new Date(settings.lastBackedUpAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })}${daysSinceBackup !== null ? ` (${daysSinceBackup}d ago)` : ''}`
    : 'Never';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--steady-text-muted)] mt-1">
          Privacy, appearance, reminders, and encrypted backups.
        </p>
      </div>

      {/* Honest privacy statement */}
      <Card muted className="flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[var(--steady-accent)] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[var(--steady-text)]">
            Your data never leaves your device.
          </p>
          <p className="mt-1 text-xs text-[var(--steady-text-muted)] leading-relaxed">
            Steady has no accounts, no servers, no analytics, and makes zero external network requests. Everything stays inside your browser's local storage.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Appearance & Install */}
        <Card className="space-y-5">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Appearance &amp; app
            </h2>
          </div>

          <div>
            <FieldLabel htmlFor="theme-selector">Theme</FieldLabel>
            <div id="theme-selector" className="grid grid-cols-3 gap-2">
              {(['dark', 'light', 'auto'] as const).map((t) => {
                const active = settings.theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdateTheme(t)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl border text-sm font-medium capitalize transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                        : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--steady-border)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--steady-text)]">Habits</p>
              <p className="text-xs text-[var(--steady-text-muted)]">
                Add, rename, archive, or delete habits
              </p>
            </div>
            <Button variant="secondary" onClick={onOpenHabitManager}>
              <SlidersHorizontal className="w-4 h-4" />
              Manage habits
            </Button>
          </div>

          <div className="pt-2 border-t border-[var(--steady-border)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--steady-text)]">Discreet cover</p>
              <p className="text-xs text-[var(--steady-text-muted)]">
                Switch immediately to a neutral breathing &amp; scratchpad view
              </p>
            </div>
            <Button variant="outline" onClick={onEnableDiscreetCover}>
              <EyeOff className="w-4 h-4" />
              Quick-hide view
            </Button>
          </div>

          {!isInstalled && (isInstallable || isIOS) && (
            <div className="pt-3 border-t border-[var(--steady-border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--steady-text)]">Install Steady</p>
                <p className="text-xs text-[var(--steady-text-muted)]">
                  Neutral "Steady" name and icon on your home screen, works fully offline.
                </p>
              </div>
              {isInstallable ? (
                <Button variant="primary" onClick={() => void install()}>
                  <Smartphone className="w-4 h-4" />
                  Install app
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setShowIOSGuide(true)}>
                  Install on iOS
                </Button>
              )}
            </div>
          )}
        </Card>

        {/* Reminders */}
        <Card className="space-y-4">
          <div className="flex items-start gap-2.5">
            <Bell className="w-5 h-5 text-[var(--steady-accent)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
                Gentle reminders
              </h2>
              <p className="text-xs text-[var(--steady-text-muted)] mt-0.5 leading-relaxed">
                Reminders use calm, neutral wording ("Time for your quiet daily check-in.") and never display habit names or personal details.
              </p>
            </div>
          </div>

          {notificationsSupported ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <FieldLabel htmlFor="reminder-time-input">Preferred daily time</FieldLabel>
                  <TextInput
                    id="reminder-time-input"
                    type="time"
                    value={settings.reminderTime}
                    onChange={(e) => onUpdateReminder(settings.reminderEnabled, e.target.value)}
                  />
                </div>

                <div className="flex gap-2">
                  {settings.reminderEnabled ? (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => onUpdateReminder(false, settings.reminderTime)}
                    >
                      Pause reminders
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => void handleEnableNotifications()}
                    >
                      Enable reminders
                    </Button>
                  )}
                </div>
              </div>

              {notifStatus && (
                <p className="text-xs text-[var(--steady-text-muted)]">{notifStatus}</p>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-[var(--steady-text-muted)] leading-relaxed">
                On iPhone, add this app to your Home Screen to turn on reminders.
              </p>
              <div>
                <FieldLabel htmlFor="calendar-reminder-time-input">Preferred daily time</FieldLabel>
                <TextInput
                  id="calendar-reminder-time-input"
                  type="time"
                  value={settings.reminderTime}
                  onChange={(e) => onUpdateReminder(settings.reminderEnabled, e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--steady-border)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--steady-text)]">
                  Calendar reminder (.ics)
                </p>
                <p className="text-xs text-[var(--steady-text-muted)]">
                  Works reliably on iPhone, Mac, and Android calendars with neutral wording.
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  onDownloadIcs();
                  setIcsStatus('Calendar reminder (.ics) downloaded.');
                }}
              >
                <CalendarPlus className="w-4 h-4" />
                Download .ics
              </Button>
            </div>
            {icsStatus && (
              <p className="text-xs text-[var(--steady-accent)]">{icsStatus}</p>
            )}
          </div>
        </Card>

        {/* Security & Device Encryption */}
        <Card className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-5 h-5 text-[var(--steady-accent)] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
                  App lock &amp; encryption
                </h2>
                <p className="text-xs text-[var(--steady-text-muted)] mt-0.5 leading-relaxed">
                  Status: {settings.lockMode === 'none' ? 'Unlocked (no PIN set)' : `Locked with ${settings.lockMode} (AES-256-GCM)`}
                </p>
              </div>
            </div>
            {settings.lockMode !== 'none' && (
              <Button size="sm" variant="secondary" onClick={onLockNow}>
                Lock now
              </Button>
            )}
          </div>

          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5 text-xs text-[var(--steady-text-muted)] leading-relaxed space-y-1.5">
            <p>
              <strong className="text-[var(--steady-text)]">4–6 digit PIN:</strong> Quick to type every day. Protects against casual glances if someone opens the app.
            </p>
            <p>
              <strong className="text-[var(--steady-text)]">Longer passphrase:</strong> Much harder to guess, giving stronger cryptographic protection for your on-device AES-GCM encryption key.
            </p>
          </div>

          <form onSubmit={handleSaveLock} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLockModeChoice('pin')}
                aria-pressed={lockModeChoice === 'pin'}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                  lockModeChoice === 'pin'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                4–6 digit PIN
              </button>
              <button
                type="button"
                onClick={() => setLockModeChoice('passphrase')}
                aria-pressed={lockModeChoice === 'passphrase'}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                  lockModeChoice === 'passphrase'
                    ? 'border-[var(--steady-accent)] bg-[var(--steady-accent)] text-[var(--steady-accent-fg)]'
                    : 'border-[var(--steady-border)] bg-[var(--steady-bg)] text-[var(--steady-text)]'
                }`}
              >
                Passphrase
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <FieldLabel htmlFor="lock-secret-1">
                  {lockModeChoice === 'pin' ? 'New PIN (4–6 digits)' : 'New passphrase (8+ chars)'}
                </FieldLabel>
                <TextInput
                  id="lock-secret-1"
                  type="password"
                  inputMode={lockModeChoice === 'pin' ? 'numeric' : 'text'}
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder={lockModeChoice === 'pin' ? '••••' : 'Enter passphrase'}
                />
              </div>
              <div>
                <FieldLabel htmlFor="lock-secret-2">Confirm</FieldLabel>
                <TextInput
                  id="lock-secret-2"
                  type="password"
                  inputMode={lockModeChoice === 'pin' ? 'numeric' : 'text'}
                  value={secretConfirm}
                  onChange={(e) => setSecretConfirm(e.target.value)}
                  placeholder="Repeat to confirm"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="lock-timeout-select">Auto-lock after leaving or idle</FieldLabel>
              <select
                id="lock-timeout-select"
                value={settings.lockMinutes}
                onChange={(e) => onUpdateLockMinutes(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 text-base text-[var(--steady-text)]"
              >
                <option value={1}>1 minute (default)</option>
                <option value={3}>3 minutes</option>
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
              </select>
            </div>

            {lockError && <p className="text-sm text-[var(--steady-danger)]">{lockError}</p>}
            {lockStatus && <p className="text-sm text-[var(--steady-accent)]">{lockStatus}</p>}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" disabled={lockBusy}>
                {settings.lockMode === 'none' ? 'Enable lock & encrypt' : 'Update lock code'}
              </Button>
              {settings.lockMode !== 'none' && (
                <Button type="button" variant="outline" onClick={() => void handleRemoveLock()} disabled={lockBusy}>
                  Remove lock
                </Button>
              )}
            </div>
          </form>
        </Card>

        {/* Encrypted Backups */}
        <Card id="backup-section" className="space-y-4">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Encrypted backups
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-0.5 tabular-nums">
              Last backed up: {lastBackupLabel}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] p-3.5 text-xs text-[var(--steady-text-muted)] leading-relaxed">
            Backups contain your private journal, habits, and support contacts. Steady encrypts every backup file with AES-256-GCM using the passphrase you enter below.
          </div>

          <div>
            <FieldLabel htmlFor="backup-freq-select">Backup reminder cadence</FieldLabel>
            <select
              id="backup-freq-select"
              value={settings.backupFrequencyDays}
              onChange={(e) => onUpdateBackupFrequency(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 text-base text-[var(--steady-text)]"
            >
              <option value={3}>Every 3 days</option>
              <option value={7}>Every 7 days (default)</option>
              <option value={14}>Every 14 days</option>
              <option value={30}>Every 30 days</option>
            </select>
          </div>

          {/* Export */}
          <form onSubmit={handleExport} className="space-y-2.5 pt-2 border-t border-[var(--steady-border)]">
            <FieldLabel htmlFor="export-passphrase">Export encrypted JSON backup</FieldLabel>
            <div className="flex flex-col sm:flex-row gap-2">
              <TextInput
                id="export-passphrase"
                type="password"
                value={exportPass}
                onChange={(e) => setExportPass(e.target.value)}
                placeholder="Choose a backup passphrase (4+ chars)"
              />
              <Button type="submit" variant="primary">
                <Download className="w-4 h-4" />
                Export
              </Button>
            </div>
            {exportErr && <p className="text-sm text-[var(--steady-danger)]">{exportErr}</p>}
            {exportMsg && <p className="text-sm text-[var(--steady-accent)]">{exportMsg}</p>}
          </form>

          {/* Import */}
          <form onSubmit={handleImport} className="space-y-2.5 pt-3 border-t border-[var(--steady-border)]">
            <FieldLabel htmlFor="import-backup-file">Restore from encrypted backup</FieldLabel>
            <input
              ref={fileInputRef}
              id="import-backup-file"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="block w-full text-base text-[var(--steady-text-muted)] file:mr-3 file:min-h-[40px] file:rounded-xl file:border file:border-[var(--steady-border)] file:bg-[var(--steady-bg)] file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-[var(--steady-text)] cursor-pointer"
            />
            {importFileName && (
              <p className="text-xs text-[var(--steady-text-muted)]">Selected: {importFileName}</p>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <TextInput
                aria-label="Backup decryption passphrase"
                type="password"
                value={importPass}
                onChange={(e) => setImportPass(e.target.value)}
                placeholder="Enter backup passphrase"
              />
              <Button type="submit" variant="secondary">
                <Upload className="w-4 h-4" />
                Restore
              </Button>
            </div>
            {importErr && <p className="text-sm text-[var(--steady-danger)]">{importErr}</p>}
            {importMsg && <p className="text-sm text-[var(--steady-accent)]">{importMsg}</p>}
          </form>

          {/* Unencrypted summary & CSV export */}
          <div className="space-y-3 pt-3 border-t border-[var(--steady-border)]">
            <div>
              <h3 className="text-sm font-semibold text-[var(--steady-text)]">
                Shareable summary &amp; CSV (unencrypted)
              </h3>
              <p className="text-xs text-[var(--steady-text-muted)] mt-0.5 leading-relaxed">
                Readable plain-text or spreadsheet files for personal review or sharing with a counselor. These files are not encrypted.
              </p>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[var(--steady-text)] cursor-pointer select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={includeJournalInSummary}
                onChange={(e) => setIncludeJournalInSummary(e.target.checked)}
                className="w-4 h-4 accent-[var(--steady-accent)] rounded"
              />
              <span>Include recent journal entries in summary (.txt)</span>
            </label>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onDownloadTextSummary(includeJournalInSummary);
                  setPlainExportMsg('Plain-text summary downloaded.');
                }}
              >
                <FileText className="w-4 h-4" />
                Download summary (.txt)
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onDownloadCsv();
                  setPlainExportMsg('CSV log export downloaded.');
                }}
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download logs (.csv)
              </Button>
            </div>
            {plainExportMsg && (
              <p className="text-xs text-[var(--steady-accent)]">{plainExportMsg}</p>
            )}
          </div>
        </Card>
      </div>

      {/* Custom Distraction Deck */}
      <Card className="space-y-4">
        <div>
          <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
            Panic mode distraction deck
          </h2>
          <p className="text-xs text-[var(--steady-text-muted)] mt-0.5 leading-relaxed">
            Customize the grounding ideas shown when you tap "Need help now".
          </p>
        </div>

        <form onSubmit={handleAddCustomDistraction} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <FieldLabel htmlFor="custom-distraction-title">Your calming idea</FieldLabel>
              <TextInput
                id="custom-distraction-title"
                value={newDistTitle}
                onChange={(e) => {
                  setNewDistTitle(e.target.value);
                  setDistError('');
                }}
                placeholder="e.g. Wash face with cool water"
                maxLength={80}
              />
            </div>
            <div>
              <FieldLabel htmlFor="custom-distraction-detail">Optional short step</FieldLabel>
              <TextInput
                id="custom-distraction-detail"
                value={newDistDetail}
                onChange={(e) => setNewDistDetail(e.target.value)}
                placeholder="e.g. Focus on the cold sensation for 20s"
                maxLength={200}
              />
            </div>
          </div>
          {distError && <p className="text-sm text-[var(--steady-danger)]">{distError}</p>}
          <Button type="submit" variant="secondary" size="sm">
            <Plus className="w-4 h-4" />
            Add custom idea
          </Button>
        </form>

        {customDistractions.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[var(--steady-border)]">
            <p className="text-xs font-medium text-[var(--steady-accent)]">Your custom ideas</p>
            <ul className="space-y-2">
              {customDistractions.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--steady-text)]">{item.title}</p>
                    {item.detail && (
                      <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">{item.detail}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDistractions(
                        customDistractions.filter((c) => c.id !== item.id),
                        disabledDefaultDistractions
                      )
                    }
                    aria-label={`Remove ${item.title}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--steady-text-muted)] hover:text-[var(--steady-danger)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-[var(--steady-border)]">
          <p className="text-xs font-medium text-[var(--steady-text-muted)]">Built-in suggestions</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DISTRACTION_SUGGESTIONS.map((item) => {
              const enabled = !disabledDefaultDistractions.includes(item.title);
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => handleToggleDefaultDistraction(item.title)}
                  aria-pressed={enabled}
                  className={`min-h-[44px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    enabled
                      ? 'border-[var(--steady-accent)]/50 bg-[var(--steady-bg)] text-[var(--steady-text)]'
                      : 'border-[var(--steady-border)] bg-[var(--steady-surface-muted)] text-[var(--steady-text-muted)] opacity-75'
                  }`}
                >
                  <span className="font-medium truncate">{item.title}</span>
                  <span className="shrink-0 text-[11px] font-medium">
                    {enabled ? 'Shown' : 'Hidden'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Delete All Data (two-step confirmation) */}
      <Card className="border-[var(--steady-danger)]/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[var(--steady-text)]">
              Delete all data
            </h2>
            <p className="text-xs text-[var(--steady-text-muted)] mt-0.5">
              Permanently erase all habits, logs, journal entries, and settings from this device.
            </p>
          </div>

          {eraseStep === 0 && (
            <Button variant="outline" onClick={() => setEraseStep(1)}>
              <Trash2 className="w-4 h-4" />
              Delete all data
            </Button>
          )}
          {eraseStep === 1 && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEraseStep(0)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => setEraseStep(2)}>
                Continue to final check
              </Button>
            </div>
          )}
          {eraseStep === 2 && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEraseStep(0)}>
                Keep data
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setEraseStep(0);
                  void onEraseAllData();
                }}
              >
                Confirm permanent delete
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Modal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} title="Install on iPhone or iPad">
        <div className="space-y-4 text-sm text-[var(--steady-text-muted)] leading-relaxed">
          <p>1. Tap the <strong className="text-[var(--steady-text)]">Share</strong> button in Safari's toolbar.</p>
          <p>2. Scroll down and tap <strong className="text-[var(--steady-text)]">Add to Home Screen</strong>.</p>
          <Button variant="primary" className="w-full" onClick={() => setShowIOSGuide(false)}>
            Got it
          </Button>
        </div>
      </Modal>
    </div>
  );
}
