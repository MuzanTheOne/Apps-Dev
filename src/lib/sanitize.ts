import type { Habit, Helpline, JournalEntry, Setback, Settings, SteadyData, Urge } from '../types/steady';
import { safeRandomUUID } from './crypto';

/**
 * Strips ASCII control characters and normalizes whitespace safely.
 * React text bindings already escape HTML entities; we also strip raw angle-bracket
 * tags only when sanitizing untrusted imported strings, without mangling normal punctuation.
 */
export function sanitizePlainText(input: unknown, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  // Remove non-printable control characters except newline and tab
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*\/?\s*script[^>]*>/gi, '')
    .trim();
  return cleaned.slice(0, maxLength);
}

export function sanitizeSingleLine(input: unknown, maxLength = 120): string {
  return sanitizePlainText(input, maxLength).replace(/[\r\n]+/g, ' ').trim();
}

export function sanitizePhoneNumber(input: unknown): string {
  if (typeof input !== 'string') return '';
  // Allow only digits, +, spaces, hyphens, parentheses
  return input.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 32);
}

export function buildSafeSmsHref(phone: string, body: string): string | null {
  if (!phone || /[a-zA-Z:]/.test(phone)) return null;
  const cleanedPhone = sanitizePhoneNumber(phone).replace(/[^\d+]/g, '');
  const digitCount = cleanedPhone.replace(/\D/g, '').length;
  if (digitCount < 3) return null;
  const encodedBody = encodeURIComponent(sanitizePlainText(body, 300));
  return `sms:${cleanedPhone}?body=${encodedBody}`;
}

export function buildSafeTelHref(phone: string): string | null {
  if (!phone || /[a-zA-Z:]/.test(phone)) return null;
  const cleanedPhone = sanitizePhoneNumber(phone).replace(/[^\d+]/g, '');
  const digitCount = cleanedPhone.replace(/\D/g, '').length;
  if (digitCount < 3) return null;
  return `tel:${cleanedPhone}`;
}

export function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function isValidIsoTimestamp(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(val) ? val.replace(' ', 'T') : val;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms);
}

export function validateAndSanitizeData(raw: unknown, fallbackSettings: Settings): SteadyData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup data is empty or unreadable.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.habits)) {
    throw new Error('Backup file is missing habit records.');
  }

  const habits: Habit[] = obj.habits
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => {
      const wt = Number(h.weeklyTarget);
      const weeklyTarget =
        Number.isFinite(wt) && wt >= 1 && wt <= 7 ? Math.round(wt) : 7;
      const ifThenPlans = Array.isArray(h.ifThenPlans)
        ? h.ifThenPlans.map((p) => sanitizeSingleLine(p, 200)).filter(Boolean).slice(0, 10)
        : [];
      return {
        id: sanitizeSingleLine(h.id, 64) || safeRandomUUID(),
        name: sanitizeSingleLine(h.name, 80) || 'Untitled habit',
        type: h.type === 'build' ? 'build' : 'quit',
        startDate: isValidIsoDate(h.startDate) ? h.startDate : new Date().toISOString().slice(0, 10),
        checkinQuestion: sanitizeSingleLine(h.checkinQuestion, 140) || 'Did you check in with yourself today?',
        archived: Boolean(h.archived),
        checkins: Array.isArray(h.checkins)
          ? Array.from(new Set(h.checkins.filter(isValidIsoDate)))
          : [],
        ifThenPlans,
        weeklyTarget,
      };
    });

  const habitIds = new Set(habits.map((h) => h.id));

  const urges: Urge[] = Array.isArray(obj.urges)
    ? obj.urges
        .filter((u): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
        .filter((u) => typeof u.habitId === 'string' && habitIds.has(u.habitId))
        .map((u) => {
          const intensityNum = Number(u.intensity);
          const intensity = (
            intensityNum >= 1 && intensityNum <= 5 ? Math.round(intensityNum) : 3
          ) as 1 | 2 | 3 | 4 | 5;
          const afterNum = Number(u.afterIntensity);
          const afterIntensity =
            Number.isFinite(afterNum) && afterNum >= 1 && afterNum <= 5
              ? (Math.round(afterNum) as 1 | 2 | 3 | 4 | 5)
              : undefined;
          const outcome = u.outcome === 'ongoing' ? 'ongoing' : u.outcome === 'passed' ? 'passed' : undefined;
          const helpedBy = Array.isArray(u.helpedBy)
            ? u.helpedBy.map((s) => sanitizeSingleLine(s, 40)).filter(Boolean).slice(0, 12)
            : undefined;
          return {
            id: sanitizeSingleLine(u.id, 64) || safeRandomUUID(),
            habitId: String(u.habitId),
            timestamp: isValidIsoTimestamp(u.timestamp) ? u.timestamp : new Date().toISOString(),
            intensity,
            ...(afterIntensity !== undefined ? { afterIntensity } : {}),
            ...(outcome !== undefined ? { outcome } : {}),
            ...(helpedBy && helpedBy.length > 0 ? { helpedBy } : {}),
            tags: Array.isArray(u.tags)
              ? u.tags.map((t) => sanitizeSingleLine(t, 40)).filter(Boolean).slice(0, 12)
              : [],
            note: sanitizePlainText(u.note, 1000),
          };
        })
    : [];

  const setbacks: Setback[] = Array.isArray(obj.setbacks)
    ? obj.setbacks
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .filter((s) => typeof s.habitId === 'string' && habitIds.has(s.habitId))
        .map((s) => ({
          id: sanitizeSingleLine(s.id, 64) || safeRandomUUID(),
          habitId: String(s.habitId),
          timestamp: isValidIsoTimestamp(s.timestamp) ? s.timestamp : new Date().toISOString(),
          tags: Array.isArray(s.tags)
            ? s.tags.map((t) => sanitizeSingleLine(t, 40)).filter(Boolean).slice(0, 12)
            : [],
          note: sanitizePlainText(s.note, 1000),
        }))
    : [];

  const journal: JournalEntry[] = Array.isArray(obj.journal)
    ? obj.journal
        .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === 'object'))
        .map((j) => {
          const moodNum = Number(j.mood);
          const mood = (moodNum >= 1 && moodNum <= 4 ? Math.round(moodNum) : 3) as 1 | 2 | 3 | 4;
          return {
            id: sanitizeSingleLine(j.id, 64) || safeRandomUUID(),
            timestamp: isValidIsoTimestamp(j.timestamp) ? j.timestamp : new Date().toISOString(),
            mood,
            text: sanitizePlainText(j.text, 4000),
          };
        })
    : [];

  const rawSettings = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;

  const helplines: Helpline[] = Array.isArray(rawSettings.helplines)
    ? rawSettings.helplines
        .filter((hl): hl is Record<string, unknown> => Boolean(hl && typeof hl === 'object'))
        .map((hl) => ({
          id: sanitizeSingleLine(hl.id, 64) || safeRandomUUID(),
          name: sanitizeSingleLine(hl.name, 80) || 'Support line',
          phone: sanitizePhoneNumber(hl.phone),
          note: sanitizeSingleLine(hl.note, 140),
        }))
        .filter((hl) => hl.phone.length > 0)
    : fallbackSettings.helplines;

  const reasons = Array.isArray(rawSettings.reasons)
    ? rawSettings.reasons.map((r) => sanitizePlainText(r, 240)).filter(Boolean).slice(0, 50)
    : fallbackSettings.reasons;

  const customTags = Array.isArray(rawSettings.customTags)
    ? rawSettings.customTags.map((t) => sanitizeSingleLine(t, 32)).filter(Boolean).slice(0, 24)
    : fallbackSettings.customTags;

  const customDistractions = Array.isArray(rawSettings.customDistractions)
    ? rawSettings.customDistractions
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
        .map((d) => ({
          id: sanitizeSingleLine(d.id, 64) || safeRandomUUID(),
          title: sanitizeSingleLine(d.title, 80),
          detail: sanitizeSingleLine(d.detail, 200),
        }))
        .filter((d) => d.title.length > 0)
        .slice(0, 30)
    : fallbackSettings.customDistractions ?? [];

  const disabledDefaultDistractions = Array.isArray(rawSettings.disabledDefaultDistractions)
    ? rawSettings.disabledDefaultDistractions
        .map((t) => sanitizeSingleLine(t, 80))
        .filter(Boolean)
        .slice(0, 12)
    : fallbackSettings.disabledDefaultDistractions ?? [];

  const theme =
    rawSettings.theme === 'light' || rawSettings.theme === 'dark' || rawSettings.theme === 'auto'
      ? rawSettings.theme
      : fallbackSettings.theme;

  const settings: Settings = {
    ...fallbackSettings,
    theme,
    lockMinutes:
      typeof rawSettings.lockMinutes === 'number' && rawSettings.lockMinutes >= 1 && rawSettings.lockMinutes <= 60
        ? Math.round(rawSettings.lockMinutes)
        : fallbackSettings.lockMinutes,
    trustedName: sanitizeSingleLine(rawSettings.trustedName, 80),
    trustedPhone: sanitizePhoneNumber(rawSettings.trustedPhone),
    helplines,
    reasons,
    customTags,
    customDistractions,
    disabledDefaultDistractions,
    reminderEnabled: Boolean(rawSettings.reminderEnabled),
    reminderTime:
      typeof rawSettings.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(rawSettings.reminderTime)
        ? rawSettings.reminderTime
        : fallbackSettings.reminderTime,
    backupFrequencyDays:
      typeof rawSettings.backupFrequencyDays === 'number' &&
      [3, 7, 14, 30].includes(rawSettings.backupFrequencyDays)
        ? rawSettings.backupFrequencyDays
        : fallbackSettings.backupFrequencyDays,
    lastBackedUpAt: isValidIsoTimestamp(rawSettings.lastBackedUpAt)
      ? rawSettings.lastBackedUpAt
      : fallbackSettings.lastBackedUpAt,
    backupSnoozedUntil: isValidIsoTimestamp(rawSettings.backupSnoozedUntil)
      ? rawSettings.backupSnoozedUntil
      : null,
    activeHabitId:
      typeof rawSettings.activeHabitId === 'string' && habitIds.has(rawSettings.activeHabitId)
        ? rawSettings.activeHabitId
        : habits.find((h) => !h.archived)?.id ?? habits[0]?.id ?? null,
    celebratedMilestones:
      rawSettings.celebratedMilestones && typeof rawSettings.celebratedMilestones === 'object'
        ? (rawSettings.celebratedMilestones as Record<string, number[]>)
        : {},
  };

  return {
    version: 1,
    habits,
    urges,
    setbacks,
    journal,
    settings,
    updatedAt: new Date().toISOString(),
  };
}
