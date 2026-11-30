import type { Settings } from '../types/steady';

export const DEFAULT_TRIGGERS = [
  'Boredom',
  'Stress',
  'Late night',
  'Loneliness',
  'Anger',
  'Tired',
] as const;

export const ENCOURAGING_MESSAGES = [
  'Small, quiet steps count just as much as big milestones.',
  'An urge is a wave. You only need to ride out the next few minutes.',
  'Being gentle with yourself makes it easier to keep going tomorrow.',
  'Noticing how you feel right now is already real progress.',
  'You do not have to solve the whole month today—just this hour.',
  'Rest is part of recovery, not a detour from it.',
  'Your pace belongs to you. Steadiness grows slowly and holds.',
] as const;

export const DISTRACTION_SUGGESTIONS = [
  {
    title: 'Take a five-minute walk',
    detail: 'Step outside or walk around the room. Movement shifts your nervous system out of autopilot.',
  },
  {
    title: 'Drink a tall glass of cold water',
    detail: 'Slowly drink a full glass of water and feel the temperature change. Pause for two breaths afterward.',
  },
  {
    title: 'Change rooms right now',
    detail: 'Stand up and move to a brighter, open room or sit somewhere you do not usually scroll or dwell.',
  },
  {
    title: 'Do ten slow push-ups or stretches',
    detail: 'Use a brief burst of physical effort to burn off restless tension and ground your body.',
  },
  {
    title: 'Reach out to someone you trust',
    detail: 'Send a short message—even a simple hello—so you do not have to carry the moment alone.',
  },
] as const;

export const NEUTRAL_REMINDER_MESSAGES = [
  'Time for your quiet daily check-in.',
  'A gentle moment to pause and notice your day.',
  'Steady: take one calm minute for your daily reflection.',
  'Checking in with yourself takes just a few seconds.',
] as const;

export const JOURNAL_PROMPTS = [
  'What felt heavy today, and how did you respond?',
  'What is one small thing you handled well today?',
  'When an urge showed up, what helped create a pause?',
  'What does a calmer evening look like tonight?',
  'What would you say to a close friend having your kind of day?',
] as const;

export const GROUNDING_54321_STEPS = [
  { count: 5, sense: 'See', prompt: 'Name 5 quiet things you can see around you.' },
  { count: 4, sense: 'Feel', prompt: 'Notice 4 physical sensations—your feet on the floor, cool air, fabric.' },
  { count: 3, sense: 'Hear', prompt: 'Listen for 3 distinct sounds near or far.' },
  { count: 2, sense: 'Smell', prompt: 'Notice 2 subtle scents in the room or outside.' },
  { count: 1, sense: 'Taste', prompt: 'Notice 1 taste, or take a slow sip of water.' },
] as const;

export const QUICK_HELPED_OPTIONS = [
  'Breathing',
  'Cold water',
  'Walk',
  'Changed rooms',
  'Talked to someone',
  'Waited it out',
] as const;

export interface DistractionDeckItem {
  id: string;
  title: string;
  detail: string;
  isCustom: boolean;
}

export function getAvailableDistractions(
  customDistractions: { id: string; title: string; detail: string }[] = [],
  disabledDefaultTitles: string[] = []
): DistractionDeckItem[] {
  const defaults = DISTRACTION_SUGGESTIONS.filter(
    (d) => !disabledDefaultTitles.includes(d.title)
  ).map((d, idx) => ({
    id: `default-${idx}`,
    title: d.title,
    detail: d.detail,
    isCustom: false,
  }));

  const customs = customDistractions.map((c) => ({
    id: c.id,
    title: c.title,
    detail: c.detail,
    isCustom: true,
  }));

  const combined = [...customs, ...defaults];
  if (combined.length > 0) return combined;

  // Always keep at least one fallback if user disabled all defaults and has no customs
  return [
    {
      id: 'default-fallback',
      title: DISTRACTION_SUGGESTIONS[0].title,
      detail: DISTRACTION_SUGGESTIONS[0].detail,
      isCustom: false,
    },
  ];
}

export function getDailyEncouragement(now: Date = new Date()): string {
  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  return ENCOURAGING_MESSAGES[Math.abs(dayIndex) % ENCOURAGING_MESSAGES.length];
}

export function getRandomDistraction(
  excludeIndex?: number,
  deck: DistractionDeckItem[] = getAvailableDistractions()
): {
  index: number;
  title: string;
  detail: string;
} {
  const safeDeck = deck.length > 0 ? deck : getAvailableDistractions();
  const len = safeDeck.length;
  let idx = Math.floor(Math.random() * len);
  if (excludeIndex !== undefined && len > 1 && idx === excludeIndex) {
    idx = (idx + 1) % len;
  }
  return {
    index: idx,
    title: safeDeck[idx].title,
    detail: safeDeck[idx].detail,
  };
}

export interface BackupReminderStatus {
  showBanner: boolean;
  showSettingsBadge: boolean;
  daysSinceBackup: number | null;
  reason: 'overdue' | 'batch' | null;
}

export function evaluateBackupReminder(
  settings: Settings,
  totalLogsCount: number,
  now: Date = new Date()
): BackupReminderStatus {
  const nowMs = now.getTime();
  const lastMs = settings.lastBackedUpAt ? Date.parse(settings.lastBackedUpAt) : null;
  const daysSinceBackup =
    lastMs !== null && Number.isFinite(lastMs)
      ? Math.max(0, Math.floor((nowMs - lastMs) / 86_400_000))
      : null;

  const snoozedMs = settings.backupSnoozedUntil ? Date.parse(settings.backupSnoozedUntil) : null;
  const isSnoozed = snoozedMs !== null && Number.isFinite(snoozedMs) && snoozedMs > nowMs;

  // Settings badge appears if > 14 days since backup (or > 0 logs after 14 days without backup)
  const showSettingsBadge =
    daysSinceBackup !== null ? daysSinceBackup > 14 : totalLogsCount >= 12;

  if (isSnoozed) {
    return { showBanner: false, showSettingsBadge, daysSinceBackup, reason: null };
  }

  if (daysSinceBackup !== null && daysSinceBackup >= settings.backupFrequencyDays) {
    return { showBanner: true, showSettingsBadge, daysSinceBackup, reason: 'overdue' };
  }

  if (daysSinceBackup === null && totalLogsCount >= 10) {
    return { showBanner: true, showSettingsBadge, daysSinceBackup: null, reason: 'batch' };
  }

  return { showBanner: false, showSettingsBadge, daysSinceBackup, reason: null };
}

export function isNotificationsSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      typeof Notification !== 'undefined' &&
      typeof Notification.requestPermission === 'function'
    );
  } catch {
    return false;
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  try {
    if (!isNotificationsSupported()) return 'unsupported';
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermissionSafely(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isNotificationsSupported()) return 'unsupported';
  try {
    const result = Notification.requestPermission();
    if (result && typeof (result as Promise<NotificationPermission>).then === 'function') {
      return await result;
    }
    // Older Safari callback fallback
    return await new Promise<NotificationPermission>((resolve) => {
      Notification.requestPermission((perm) => resolve(perm));
    });
  } catch {
    return 'denied';
  }
}

export function showNeutralNotification(body: string): boolean {
  try {
    if (!isNotificationsSupported() || Notification.permission !== 'granted') {
      return false;
    }
    new Notification('Steady', { body });
    return true;
  } catch {
    return false;
  }
}

