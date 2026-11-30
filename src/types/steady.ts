export type HabitType = 'quit' | 'build';

export interface Habit {
  id: string;
  name: string;
  type: HabitType;
  startDate: string; // ISO date string YYYY-MM-DD
  checkinQuestion: string;
  archived: boolean;
  checkins: string[]; // YYYY-MM-DD dates when daily check-in was completed
  ifThenPlans?: string[]; // Personal "If X -> Then Y" plans for hard moments
  weeklyTarget?: number; // 1-7 days per week for 'build' habits (default 7)
}

export interface Urge {
  id: string;
  habitId: string;
  timestamp: string; // ISO timestamp
  intensity: 1 | 2 | 3 | 4 | 5;
  afterIntensity?: 1 | 2 | 3 | 4 | 5;
  outcome?: 'passed' | 'ongoing';
  helpedBy?: string[];
  tags: string[];
  note: string;
}

export interface Setback {
  id: string;
  habitId: string;
  timestamp: string; // ISO timestamp
  tags: string[];
  note: string;
}

export type MoodLevel = 1 | 2 | 3 | 4;

export interface JournalEntry {
  id: string;
  timestamp: string; // ISO timestamp
  mood: MoodLevel;
  text: string;
}

export interface Helpline {
  id: string;
  name: string;
  phone: string;
  note: string;
}

export interface CustomDistraction {
  id: string;
  title: string;
  detail: string;
}

export type ThemePreference = 'dark' | 'light' | 'auto';
export type LockMode = 'none' | 'pin' | 'passphrase';

export interface Settings {
  theme: ThemePreference;
  lockMode: LockMode;
  pinHash: string | null;
  pinSalt: string | null;
  encryptionSalt: string | null;
  lockMinutes: number;
  trustedName: string;
  trustedPhone: string;
  helplines: Helpline[];
  reasons: string[];
  customTags: string[];
  customDistractions?: CustomDistraction[];
  disabledDefaultDistractions?: string[];
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  backupFrequencyDays: number;
  lastBackedUpAt: string | null;
  backupSnoozedUntil: string | null;
  activeHabitId: string | null;
  celebratedMilestones: Record<string, number[]>;
}

export interface SteadyData {
  version: number;
  habits: Habit[];
  urges: Urge[];
  setbacks: Setback[];
  journal: JournalEntry[];
  settings: Settings;
  updatedAt: string;
}

export interface EncryptedVaultRecord {
  version: number;
  encrypted: true;
  lockMode: Exclude<LockMode, 'none'>;
  pinSalt: string;
  pinHash: string;
  encryptionSalt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface PlainVaultRecord {
  version: number;
  encrypted: false;
  data: SteadyData;
  updatedAt: string;
}

export type VaultRecord = EncryptedVaultRecord | PlainVaultRecord;

export interface EncryptedBackupEnvelope {
  format: 'steady-encrypted-backup';
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}
