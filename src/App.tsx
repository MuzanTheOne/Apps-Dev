import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Calendar as CalendarIcon,
  EyeOff,
  HeartHandshake,
  Home,
  LifeBuoy,
  Settings as SettingsIcon,
} from 'lucide-react';
import { DiscreetCover } from './components/DiscreetCover';
import { AppSwitcherCurtain, LockScreen } from './components/LockScreen';
import { HabitManagerModal } from './components/HabitManagerModal';
import { LogSetbackModal } from './components/LogSetbackModal';
import { LogUrgeModal } from './components/LogUrgeModal';
import { MilestoneModal } from './components/MilestoneModal';
import { PanicModal } from './components/PanicModal';
import {
  deriveAesKey,
  generateSalt,
  hashSecret,
  encryptBackupPayload,
  decryptBackupPayload,
  safeRandomUUID,
} from './lib/crypto';
import {
  buildLogsCsv,
  buildNeutralIcsReminder,
  buildPlainTextSummary,
} from './lib/exports';
import { computeWeeklySummary, detectTimeRisk } from './lib/insights';
import {
  evaluateBackupReminder,
  getAvailableDistractions,
  getNotificationPermission,
  NEUTRAL_REMINDER_MESSAGES,
  showNeutralNotification,
} from './lib/messages';
import {
  createInitialData,
  eraseAllVaultData,
  loadVaultRecord,
  saveVaultData,
  unlockEncryptedVault,
} from './lib/storage';
import { calculateHabitStats, getUncelebratedMilestone, toLocalDateKey } from './lib/streaks';
import { CalendarScreen } from './screens/CalendarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { JournalScreen } from './screens/JournalScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SupportScreen } from './screens/SupportScreen';
import type {
  CustomDistraction,
  EncryptedVaultRecord,
  Habit,
  HabitType,
  Helpline,
  LockMode,
  Setback,
  SteadyData,
  ThemePreference,
  Urge,
} from './types/steady';

type TabId = 'home' | 'calendar' | 'journal' | 'insights' | 'support' | 'settings';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SteadyData | null>(null);
  const [lockedRecord, setLockedRecord] = useState<EncryptedVaultRecord | null>(null);
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [hiddenCurtain, setHiddenCurtain] = useState(false);
  const [discreetCover, setDiscreetCover] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [panicOpen, setPanicOpen] = useState(false);
  const [urgeModalOpen, setUrgeModalOpen] = useState(false);
  const [editingUrge, setEditingUrge] = useState<Urge | null>(null);
  const [setbackModalOpen, setSetbackModalOpen] = useState(false);
  const [editingSetback, setEditingSetback] = useState<Setback | null>(null);
  const [habitManagerOpen, setHabitManagerOpen] = useState(false);
  const [milestoneModalDays, setMilestoneModalDays] = useState<number | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const hiddenAtRef = useRef<number | null>(null);
  const lastNotifiedDateRef = useRef<string | null>(null);

  // Initial load from IndexedDB / localStorage / in-memory fallback
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { record, storageBackend } = await loadVaultRecord();
        if (!active) return;
        if (!record) {
          const starter = createInitialData();
          setData(starter);
          const saveRes = await saveVaultData(starter, null);
          if (!active) return;
          if (!saveRes.persisted || saveRes.backend === 'memory') {
            setStorageError(
              "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
            );
          }
        } else if (record.encrypted) {
          setLockedRecord(record);
          if (storageBackend === 'memory') {
            setStorageError(
              "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
            );
          }
        } else {
          setData(record.data);
          if (storageBackend === 'memory') {
            setStorageError(
              "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
            );
          }
        }
      } catch {
        if (!active) return;
        setStorageError(
          "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
        );
        setData(createInitialData());
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Theme application (dark / light / auto)
  useEffect(() => {
    const pref: ThemePreference = data?.settings.theme ?? 'dark';
    let media: MediaQueryList | null = null;
    try {
      media =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-color-scheme: dark)')
          : null;
    } catch {
      media = null;
    }

    const applyTheme = () => {
      const isDark = pref === 'dark' || (pref === 'auto' && Boolean(media?.matches));
      document.documentElement.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#0e1a21' : '#eef3f4');
      }
    };

    applyTheme();
    if (pref === 'auto' && media) {
      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', applyTheme);
        return () => media?.removeEventListener('change', applyTheme);
      }
      if (typeof media.addListener === 'function') {
        media.addListener(applyTheme);
        return () => media?.removeListener(applyTheme);
      }
    }
  }, [data?.settings.theme]);

  // Persist helper
  const commitData = useCallback(
    (updater: (prev: SteadyData) => SteadyData, keyOverride?: CryptoKey | null) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        const keyToUse = keyOverride !== undefined ? keyOverride : encryptionKey;
        void saveVaultData(next, keyToUse)
          .then((res) => {
            if (!res.persisted || res.backend === 'memory') {
              setStorageError(
                "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
              );
            } else {
              setStorageError(null);
            }
          })
          .catch(() => {
            setStorageError(
              "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
            );
          });
        return next;
      });
    },
    [encryptionKey]
  );

  // Lock helper (reloads latest encrypted record from storage or locks current state)
  const lockNow = useCallback(async () => {
    if (!data || data.settings.lockMode === 'none') return;
    try {
      const { record } = await loadVaultRecord();
      if (record && record.encrypted) {
        setLockedRecord(record);
        setData(null);
        setEncryptionKey(null);
        setPanicOpen(false);
        setUrgeModalOpen(false);
        setSetbackModalOpen(false);
        setHabitManagerOpen(false);
      }
    } catch {
      // Ignore if storage read failed
    }
  }, [data]);

  // Idle timer + background visibility curtain + auto-lock after leaving
  useEffect(() => {
    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bumpActivity, { passive: true });
    window.addEventListener('keydown', bumpActivity, { passive: true });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setHiddenCurtain(true);
        hiddenAtRef.current = Date.now();
      } else {
        setHiddenCurtain(false);
        if (
          data &&
          data.settings.lockMode !== 'none' &&
          hiddenAtRef.current !== null &&
          Date.now() - hiddenAtRef.current >= data.settings.lockMinutes * 60_000
        ) {
          void lockNow();
        }
        hiddenAtRef.current = null;
        lastActivityRef.current = Date.now();
      }
    };

    const onBlur = () => {
      if (data && data.settings.lockMode !== 'none') {
        setHiddenCurtain(true);
      }
    };
    const onFocus = () => {
      setHiddenCurtain(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    const idleInterval = window.setInterval(() => {
      if (data && data.settings.lockMode !== 'none') {
        const idleMs = Date.now() - lastActivityRef.current;
        if (idleMs >= data.settings.lockMinutes * 60_000) {
          void lockNow();
        }
      }
    }, 10_000);

    return () => {
      window.removeEventListener('pointerdown', bumpActivity);
      window.removeEventListener('keydown', bumpActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(idleInterval);
    };
  }, [data, lockNow]);

  // Gentle daily reminder scheduler (neutral wording only)
  useEffect(() => {
    if (!data?.settings.reminderEnabled) return;
    const interval = window.setInterval(() => {
      if (getNotificationPermission() !== 'granted') return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = toLocalDateKey(now);
      if (hhmm === data.settings.reminderTime && lastNotifiedDateRef.current !== todayKey) {
        lastNotifiedDateRef.current = todayKey;
        const msg =
          NEUTRAL_REMINDER_MESSAGES[Math.floor(Math.random() * NEUTRAL_REMINDER_MESSAGES.length)];
        showNeutralNotification(msg);
      }
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [data?.settings.reminderEnabled, data?.settings.reminderTime]);

  // Derived active habit & stats
  const activeHabit: Habit | null = useMemo(() => {
    if (!data || data.habits.length === 0) return null;
    const nonArchived = data.habits.filter((h) => !h.archived);
    const pool = nonArchived.length > 0 ? nonArchived : data.habits;
    return pool.find((h) => h.id === data.settings.activeHabitId) ?? pool[0];
  }, [data]);

  const activeStats = useMemo(() => {
    if (!activeHabit || !data) return null;
    return calculateHabitStats(activeHabit, data.setbacks);
  }, [activeHabit, data]);

  // Gentle milestone celebration check
  useEffect(() => {
    if (!data || !activeHabit || !activeStats || lockedRecord) return;
    const celebrated = data.settings.celebratedMilestones[activeHabit.id] ?? [];
    const reached = getUncelebratedMilestone(activeStats.currentStreak, celebrated);
    if (reached !== null) {
      setMilestoneModalDays(reached);
      commitData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          celebratedMilestones: {
            ...prev.settings.celebratedMilestones,
            [activeHabit.id]: [...(prev.settings.celebratedMilestones[activeHabit.id] ?? []), reached],
          },
        },
      }));
    }
  }, [data, activeHabit, activeStats, lockedRecord, commitData]);

  const riskWarning = useMemo(() => {
    if (!data || !activeHabit) return null;
    return detectTimeRisk(
      data.urges,
      data.setbacks,
      activeHabit.id,
      new Date(),
      activeHabit.ifThenPlans ?? []
    );
  }, [data, activeHabit]);

  const distractionDeck = useMemo(() => {
    if (!data) return getAvailableDistractions();
    return getAvailableDistractions(
      data.settings.customDistractions ?? [],
      data.settings.disabledDefaultDistractions ?? []
    );
  }, [data]);

  const weeklySummary = useMemo(() => {
    if (!data || !activeHabit) {
      return {
        urgesThisWeek: 0,
        urgesLastWeek: 0,
        bestDayLabel: 'Today',
        topTrigger: null,
        encouragingLine: '',
      };
    }
    return computeWeeklySummary(data.urges, data.setbacks, activeHabit.id);
  }, [data, activeHabit]);

  const backupStatus = useMemo(() => {
    if (!data) {
      return {
        showBanner: false,
        showSettingsBadge: false,
        daysSinceBackup: null,
        reason: null,
      };
    }
    const totalLogs = data.urges.length + data.setbacks.length + data.journal.length;
    return evaluateBackupReminder(data.settings, totalLogs);
  }, [data]);

  // Handlers
  const handleUnlock = async (secret: string) => {
    if (!lockedRecord) return;
    const { data: unlockedData, key } = await unlockEncryptedVault(lockedRecord, secret);
    setEncryptionKey(key);
    setData(unlockedData);
    setLockedRecord(null);
    lastActivityRef.current = Date.now();
  };

  const handleEraseAllData = async () => {
    await eraseAllVaultData();
    const fresh = createInitialData();
    setLockedRecord(null);
    setEncryptionKey(null);
    setData(fresh);
    const saveRes = await saveVaultData(fresh, null);
    if (!saveRes.persisted || saveRes.backend === 'memory') {
      setStorageError(
        "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
      );
    } else {
      setStorageError(null);
    }
    setActiveTab('home');
  };

  const handleConfigureLock = async (mode: LockMode, secret: string) => {
    if (!data) return;
    if (mode === 'none') {
      const next: SteadyData = {
        ...data,
        settings: {
          ...data.settings,
          lockMode: 'none',
          pinHash: null,
          pinSalt: null,
          encryptionSalt: null,
        },
      };
      setEncryptionKey(null);
      setData(next);
      const saveRes = await saveVaultData(next, null);
      if (!saveRes.persisted || saveRes.backend === 'memory') {
        setStorageError(
          "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
        );
      } else {
        setStorageError(null);
      }
      return;
    }

    const pinSalt = generateSalt(16);
    const encryptionSalt = generateSalt(16);
    const pinHash = await hashSecret(secret, pinSalt);
    const key = await deriveAesKey(secret, encryptionSalt);
    const next: SteadyData = {
      ...data,
      settings: {
        ...data.settings,
        lockMode: mode,
        pinSalt,
        pinHash,
        encryptionSalt,
      },
    };
    setEncryptionKey(key);
    setData(next);
    const saveRes = await saveVaultData(next, key);
    if (!saveRes.persisted || saveRes.backend === 'memory') {
      setStorageError(
        "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
      );
    } else {
      setStorageError(null);
    }
  };

  const triggerTextDownload = useCallback(
    (filename: string, content: string, mimeType: string) => {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    []
  );

  const handleExportBackup = async (passphrase: string) => {
    if (!data) return;
    const envelope = await encryptBackupPayload(data, passphrase);
    const json = JSON.stringify(envelope, null, 2);
    triggerTextDownload(
      `steady-backup-${toLocalDateKey(new Date())}.json`,
      json,
      'application/json'
    );

    commitData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackedUpAt: new Date().toISOString(),
        backupSnoozedUntil: null,
      },
    }));
  };

  const handleImportBackup = async (rawText: string, passphrase: string) => {
    if (!data) return;
    const restored = await decryptBackupPayload(rawText, passphrase, data.settings);
    // Preserve active device lock settings if user already has a lock enabled
    const merged: SteadyData = {
      ...restored,
      settings: {
        ...restored.settings,
        lockMode: data.settings.lockMode,
        pinHash: data.settings.pinHash,
        pinSalt: data.settings.pinSalt,
        encryptionSalt: data.settings.encryptionSalt,
        lastBackedUpAt: new Date().toISOString(),
      },
    };
    setData(merged);
    const saveRes = await saveVaultData(merged, encryptionKey);
    if (!saveRes.persisted || saveRes.backend === 'memory') {
      setStorageError(
        "Data can't be saved on this device (e.g. Private Browsing). Changes will stay in memory until you close this tab."
      );
    } else {
      setStorageError(null);
    }
  };

  // Loading state
  if (loading) {
    return (
      <main className="min-h-screen-safe flex items-center justify-center bg-[var(--steady-bg)] pt-safe pb-safe">
        <p className="font-serif-display text-lg text-[var(--steady-text-muted)]">
          Loading Steady...
        </p>
      </main>
    );
  }

  // Locked screen
  if (lockedRecord) {
    return (
      <>
        <AppSwitcherCurtain visible={hiddenCurtain} />
        <LockScreen
          lockMode={lockedRecord.lockMode}
          onUnlock={handleUnlock}
          onEraseAllData={handleEraseAllData}
        />
      </>
    );
  }

  if (!data || !activeHabit || !activeStats) {
    return null;
  }

  if (discreetCover) {
    return (
      <>
        <AppSwitcherCurtain visible={hiddenCurtain} />
        <DiscreetCover onExit={() => setDiscreetCover(false)} />
      </>
    );
  }

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
    { id: 'journal', label: 'Journal', icon: BookOpen },
    { id: 'insights', label: 'Insights', icon: BarChart2 },
    { id: 'support', label: 'Support', icon: HeartHandshake },
  ];

  const isSunday = new Date().getDay() === 0;

  return (
    <div className="min-h-screen-safe bg-[var(--steady-bg)] text-[var(--steady-text)] flex flex-col">
      <AppSwitcherCurtain visible={hiddenCurtain} />

      {/* Top Navigation Bar (Desktop 3-zone contract; Compact mobile top bar <= 52px) */}
      <header className="sticky top-0 z-30 border-b border-[var(--steady-border)] bg-[var(--steady-bg)]/90 backdrop-blur-md pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-serif-display text-xl font-semibold tracking-tight text-[var(--steady-text)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Steady
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                    active
                      ? 'text-[var(--steady-text)] border-[var(--steady-accent)]'
                      : 'text-[var(--steady-text-muted)] border-transparent hover:text-[var(--steady-text)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              className={`relative text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 inline-flex items-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'text-[var(--steady-text)] border-[var(--steady-accent)]'
                  : 'text-[var(--steady-text-muted)] border-transparent hover:text-[var(--steady-text)]'
              }`}
            >
              Settings
              {backupStatus.showSettingsBadge && (
                <span
                  aria-label="Backup overdue"
                  className="w-2 h-2 rounded-full bg-[var(--steady-sun)]"
                />
              )}
            </button>
          </nav>

          {/* Zone 3: Quick-hide + 1 primary action on desktop, Settings shortcut on mobile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDiscreetCover(true)}
              aria-label="Hide screen (discreet view)"
              title="Quick-hide to Quiet Focus"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Open Settings"
              className="md:hidden relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] cursor-pointer"
            >
              <SettingsIcon className="w-5 h-5" />
              {backupStatus.showSettingsBadge && (
                <span
                  aria-label="Backup overdue"
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--steady-sun)]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPanicOpen(true)}
              className="hidden md:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--steady-sun)] text-[#16120c] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LifeBuoy className="w-4 h-4" />
              Need help now
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-36 md:pb-12">
        {storageError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[var(--steady-sun)]/50 bg-[var(--steady-surface)] p-3.5 text-sm text-[var(--steady-text)]"
          >
            {storageError}
          </div>
        )}

        {activeTab === 'home' && (
          <HomeScreen
            habits={data.habits}
            activeHabit={activeHabit}
            stats={activeStats}
            riskWarning={riskWarning}
            weeklySummary={weeklySummary}
            backupStatus={backupStatus}
            isSunday={isSunday}
            onSelectHabit={(id) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, activeHabitId: id },
              }))
            }
            onOpenHabitManager={() => setHabitManagerOpen(true)}
            onOpenUrge={() => {
              setEditingUrge(null);
              setUrgeModalOpen(true);
            }}
            onOpenSetback={() => {
              setEditingSetback(null);
              setSetbackModalOpen(true);
            }}
            onToggleTodayCheckin={() => {
              const todayKey = toLocalDateKey(new Date());
              commitData((prev) => ({
                ...prev,
                habits: prev.habits.map((h) => {
                  if (h.id !== activeHabit.id) return h;
                  const exists = h.checkins.includes(todayKey);
                  return {
                    ...h,
                    checkins: exists
                      ? h.checkins.filter((d) => d !== todayKey)
                      : [...h.checkins, todayKey],
                  };
                }),
              }));
            }}
            onOpenBackup={() => setActiveTab('settings')}
            onSnoozeBackup={() => {
              const snoozeUntil = new Date(Date.now() + 3 * 86_400_000).toISOString();
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, backupSnoozedUntil: snoozeUntil },
              }));
            }}
            onOpenInsights={() => setActiveTab('insights')}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarScreen
            habit={activeHabit}
            urges={data.urges}
            setbacks={data.setbacks}
            journal={data.journal}
            onEditUrge={(urge) => {
              setEditingUrge(urge);
              setUrgeModalOpen(true);
            }}
            onDeleteUrge={(id) =>
              commitData((prev) => ({
                ...prev,
                urges: prev.urges.filter((u) => u.id !== id),
              }))
            }
            onEditSetback={(setback) => {
              setEditingSetback(setback);
              setSetbackModalOpen(true);
            }}
            onDeleteSetback={(id) =>
              commitData((prev) => ({
                ...prev,
                setbacks: prev.setbacks.filter((s) => s.id !== id),
              }))
            }
            onDeleteJournal={(id) =>
              commitData((prev) => ({
                ...prev,
                journal: prev.journal.filter((j) => j.id !== id),
              }))
            }
          />
        )}

        {activeTab === 'journal' && (
          <JournalScreen
            entries={data.journal}
            reasons={data.settings.reasons}
            onSaveEntry={({ id, mood, text }) => {
              commitData((prev) => {
                if (id) {
                  return {
                    ...prev,
                    journal: prev.journal.map((j) =>
                      j.id === id ? { ...j, mood, text } : j
                    ),
                  };
                }
                return {
                  ...prev,
                  journal: [
                    ...prev.journal,
                    {
                      id: safeRandomUUID(),
                      timestamp: new Date().toISOString(),
                      mood,
                      text,
                    },
                  ],
                };
              });
            }}
            onDeleteEntry={(id) =>
              commitData((prev) => ({
                ...prev,
                journal: prev.journal.filter((j) => j.id !== id),
              }))
            }
            onSaveReasons={(reasons) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, reasons },
              }))
            }
          />
        )}

        {activeTab === 'insights' && (
          <InsightsScreen
            habit={activeHabit}
            stats={activeStats}
            urges={data.urges}
            setbacks={data.setbacks}
            journal={data.journal}
            onCelebrateMilestone={(days) => setMilestoneModalDays(days)}
          />
        )}

        {activeTab === 'support' && (
          <SupportScreen
            trustedName={data.settings.trustedName}
            trustedPhone={data.settings.trustedPhone}
            helplines={data.settings.helplines}
            onSaveTrustedPerson={(trustedName, trustedPhone) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, trustedName, trustedPhone },
              }))
            }
            onSaveHelplines={(helplines: Helpline[]) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, helplines },
              }))
            }
            onOpenJournalReasons={() => setActiveTab('journal')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            settings={data.settings}
            daysSinceBackup={backupStatus.daysSinceBackup}
            onUpdateTheme={(theme) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, theme },
              }))
            }
            onConfigureLock={handleConfigureLock}
            onUpdateLockMinutes={(lockMinutes) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, lockMinutes },
              }))
            }
            onLockNow={() => void lockNow()}
            onEnableDiscreetCover={() => setDiscreetCover(true)}
            onUpdateReminder={(reminderEnabled, reminderTime) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, reminderEnabled, reminderTime },
              }))
            }
            onDownloadIcs={() => {
              const ics = buildNeutralIcsReminder(data.settings.reminderTime);
              triggerTextDownload('steady-checkin.ics', ics, 'text/calendar;charset=utf-8');
            }}
            onUpdateBackupFrequency={(backupFrequencyDays) =>
              commitData((prev) => ({
                ...prev,
                settings: { ...prev.settings, backupFrequencyDays },
              }))
            }
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onDownloadTextSummary={(includeJournal) => {
              const txt = buildPlainTextSummary(data, activeHabit, includeJournal);
              triggerTextDownload(
                `steady-summary-${toLocalDateKey(new Date())}.txt`,
                txt,
                'text/plain;charset=utf-8'
              );
            }}
            onDownloadCsv={() => {
              const csv = buildLogsCsv(data);
              triggerTextDownload(
                `steady-logs-${toLocalDateKey(new Date())}.csv`,
                csv,
                'text/csv;charset=utf-8'
              );
            }}
            onUpdateDistractions={(
              customDistractions: CustomDistraction[],
              disabledDefaultDistractions: string[]
            ) =>
              commitData((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  customDistractions,
                  disabledDefaultDistractions,
                },
              }))
            }
            onOpenHabitManager={() => setHabitManagerOpen(true)}
            onEraseAllData={handleEraseAllData}
          />
        )}
      </main>

      {/* Mobile Floating "Need help now" Panic Button */}
      <button
        type="button"
        onClick={() => setPanicOpen(true)}
        className="md:hidden fixed bottom-20 right-4 z-40 min-h-[48px] px-4 py-2.5 rounded-full bg-[var(--steady-sun)] text-[#16120c] text-sm font-semibold shadow-lg inline-flex items-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
      >
        <LifeBuoy className="w-4 h-4" />
        Need help now
      </button>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--steady-border)] bg-[var(--steady-surface)]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-15 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[var(--steady-accent)]' : 'text-[var(--steady-text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <PanicModal
        open={panicOpen}
        onClose={() => setPanicOpen(false)}
        reasons={data.settings.reasons}
        ifThenPlans={activeHabit.ifThenPlans ?? []}
        distractionDeck={distractionDeck}
        trustedName={data.settings.trustedName}
        trustedPhone={data.settings.trustedPhone}
        onGotThroughIt={() => {
          commitData((prev) => ({
            ...prev,
            urges: [
              ...prev.urges,
              {
                id: safeRandomUUID(),
                habitId: activeHabit.id,
                timestamp: new Date().toISOString(),
                intensity: 3,
                outcome: 'passed',
                helpedBy: ['Breathing'],
                tags: ['Got through it'],
                note: 'Used breathing and grounding pause.',
              },
            ],
          }));
        }}
        onOpenSupportSetup={() => setActiveTab('support')}
      />

      <LogUrgeModal
        open={urgeModalOpen}
        onClose={() => {
          setUrgeModalOpen(false);
          setEditingUrge(null);
        }}
        habitName={activeHabit.name}
        reasons={data.settings.reasons}
        customTags={data.settings.customTags}
        customDistractions={data.settings.customDistractions ?? []}
        editingUrge={editingUrge}
        onSave={({ id, intensity, afterIntensity, outcome, helpedBy, tags, note, newCustomTag }) => {
          commitData((prev) => {
            const nextCustomTags =
              newCustomTag && !prev.settings.customTags.includes(newCustomTag)
                ? [...prev.settings.customTags, newCustomTag]
                : prev.settings.customTags;

            if (id) {
              return {
                ...prev,
                urges: prev.urges.map((u) =>
                  u.id === id
                    ? {
                        ...u,
                        intensity,
                        afterIntensity,
                        outcome,
                        helpedBy,
                        tags,
                        note,
                      }
                    : u
                ),
                settings: { ...prev.settings, customTags: nextCustomTags },
              };
            }

            return {
              ...prev,
              urges: [
                ...prev.urges,
                {
                  id: safeRandomUUID(),
                  habitId: activeHabit.id,
                  timestamp: new Date().toISOString(),
                  intensity,
                  ...(afterIntensity !== undefined ? { afterIntensity } : {}),
                  ...(outcome !== undefined ? { outcome } : {}),
                  ...(helpedBy && helpedBy.length > 0 ? { helpedBy } : {}),
                  tags,
                  note,
                },
              ],
              settings: { ...prev.settings, customTags: nextCustomTags },
            };
          });
        }}
      />

      <LogSetbackModal
        open={setbackModalOpen}
        onClose={() => {
          setSetbackModalOpen(false);
          setEditingSetback(null);
        }}
        habitName={activeHabit.name}
        stats={activeStats}
        customTags={data.settings.customTags}
        editingSetback={editingSetback}
        onSave={({ id, tags, note }) => {
          commitData((prev) => {
            if (id) {
              return {
                ...prev,
                setbacks: prev.setbacks.map((s) =>
                  s.id === id ? { ...s, tags, note } : s
                ),
              };
            }
            return {
              ...prev,
              setbacks: [
                ...prev.setbacks,
                {
                  id: safeRandomUUID(),
                  habitId: activeHabit.id,
                  timestamp: new Date().toISOString(),
                  tags,
                  note,
                },
              ],
            };
          });
        }}
      />

      <HabitManagerModal
        open={habitManagerOpen}
        onClose={() => setHabitManagerOpen(false)}
        habits={data.habits}
        activeHabitId={activeHabit.id}
        onSelectHabit={(id) =>
          commitData((prev) => ({
            ...prev,
            settings: { ...prev.settings, activeHabitId: id },
          }))
        }
        onAddHabit={({ name, type, checkinQuestion, startDate, weeklyTarget, ifThenPlans }) => {
          const newId = safeRandomUUID();
          commitData((prev) => ({
            ...prev,
            habits: [
              ...prev.habits,
              {
                id: newId,
                name,
                type: type as HabitType,
                startDate,
                checkinQuestion,
                archived: false,
                checkins: [],
                weeklyTarget,
                ifThenPlans,
              },
            ],
            settings: { ...prev.settings, activeHabitId: newId },
          }));
        }}
        onUpdateHabit={(id, patch) => {
          commitData((prev) => ({
            ...prev,
            habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
          }));
        }}
        onDeleteHabit={(id) => {
          commitData((prev) => {
            const remaining = prev.habits.filter((h) => h.id !== id);
            if (remaining.length === 0) return prev;
            const nextActive =
              prev.settings.activeHabitId === id ? remaining[0].id : prev.settings.activeHabitId;
            return {
              ...prev,
              habits: remaining,
              urges: prev.urges.filter((u) => u.habitId !== id),
              setbacks: prev.setbacks.filter((s) => s.habitId !== id),
              settings: { ...prev.settings, activeHabitId: nextActive },
            };
          });
        }}
      />

      <MilestoneModal
        open={milestoneModalDays !== null}
        milestoneDays={milestoneModalDays}
        habitName={activeHabit.name}
        onClose={() => setMilestoneModalDays(null)}
      />
    </div>
  );
}
