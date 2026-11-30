import type {
  EncryptedVaultRecord,
  PlainVaultRecord,
  Settings,
  SteadyData,
  VaultRecord,
} from '../types/steady';
import { decryptJsonWithKey, deriveAesKey, encryptJsonWithKey, verifySecret } from './crypto';
import { validateAndSanitizeData } from './sanitize';
import { toLocalDateKey } from './streaks';

const DB_NAME = 'steady-local-db';
const DB_VERSION = 1;
const STORE_NAME = 'vault';
const RECORD_KEY = 'primary';
const LOCAL_STORAGE_KEY = 'steady_vault_v1';

export function createDefaultSettings(): Settings {
  return {
    theme: 'dark',
    lockMode: 'none',
    pinHash: null,
    pinSalt: null,
    encryptionSalt: null,
    lockMinutes: 1,
    trustedName: '',
    trustedPhone: '',
    helplines: [],
    reasons: [
      'I want calmer mornings and steadier sleep.',
      'I feel clearer and more present with the people I care about.',
    ],
    customTags: [],
    customDistractions: [],
    disabledDefaultDistractions: [],
    reminderEnabled: false,
    reminderTime: '20:00',
    backupFrequencyDays: 7,
    lastBackedUpAt: null,
    backupSnoozedUntil: null,
    activeHabitId: 'habit-starter-1',
    celebratedMilestones: {},
  };
}

export function createInitialData(now: Date = new Date()): SteadyData {
  const start = new Date(now);
  start.setDate(start.getDate() - 5);
  const startKey = toLocalDateKey(start);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const twoDaysAgo = new Date(now);
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

  const sampleHabitId = 'habit-starter-1';
  const buildHabitId = 'habit-starter-2';

  const settings = createDefaultSettings();
  settings.activeHabitId = sampleHabitId;

  return {
    version: 1,
    habits: [
      {
        id: sampleHabitId,
        name: 'Mindful evenings',
        type: 'quit',
        startDate: startKey,
        checkinQuestion: 'Have you drunk water and stepped away from screens today?',
        archived: false,
        checkins: [toLocalDateKey(yesterday)],
        ifThenPlans: ['If I feel restless after 9pm -> leave my phone in another room and drink water.'],
        weeklyTarget: 7,
      },
      {
        id: buildHabitId,
        name: 'Morning sunlight walk',
        type: 'build',
        startDate: startKey,
        checkinQuestion: 'Did you get 10 minutes of daylight today?',
        archived: false,
        checkins: [toLocalDateKey(twoDaysAgo), toLocalDateKey(yesterday)],
        ifThenPlans: [],
        weeklyTarget: 5,
      },
    ],
    urges: [
      {
        id: 'urge-sample-1',
        habitId: sampleHabitId,
        timestamp: new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 22, 15).toISOString(),
        intensity: 3,
        tags: ['Late night', 'Tired'],
        note: 'Felt restless before bed, drank water and read for 10 minutes instead.',
      },
    ],
    setbacks: [],
    journal: [
      {
        id: 'journal-sample-1',
        timestamp: new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 20, 45).toISOString(),
        mood: 3,
        text: 'Taking things one evening at a time. Keeping my phone across the room helped.',
      },
    ],
    settings,
    updatedAt: now.toISOString(),
  };
}

let memoryVaultRecord: VaultRecord | null = null;

function isIndexedDbSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'indexedDB' in window &&
      typeof indexedDB !== 'undefined' &&
      indexedDB !== null &&
      typeof indexedDB.open === 'function'
    );
  } catch {
    return false;
  }
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return null;
    }
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbSupported()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        } catch (err) {
          reject(err);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
      req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    } catch (err) {
      reject(err);
    }
  });
}

async function readFromIndexedDb(): Promise<VaultRecord | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openIndexedDb();
  } catch (err) {
    throw err;
  }
  return new Promise((resolve, reject) => {
    try {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as VaultRecord | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB read aborted'));
      tx.oncomplete = () => {
        try {
          db?.close();
        } catch {
          // Ignore close error
        }
      };
    } catch (err) {
      try {
        db?.close();
      } catch {
        // Ignore close error
      }
      reject(err);
    }
  });
}

async function writeToIndexedDb(record: VaultRecord): Promise<void> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record, RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
      tx.oncomplete = () => {
        try {
          db.close();
        } catch {
          // Ignore close error
        }
      };
    } catch (err) {
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      reject(err);
    }
  });
}

async function clearIndexedDb(): Promise<void> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB delete failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB delete aborted'));
      tx.oncomplete = () => {
        try {
          db.close();
        } catch {
          // Ignore close error
        }
      };
    } catch (err) {
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      reject(err);
    }
  });
}

function readFromLocalStorage(): VaultRecord | null {
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return null;
    const raw = ls.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as VaultRecord;
  } catch {
    return null;
  }
}

function writeToLocalStorage(record: VaultRecord): boolean {
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return false;
    ls.setItem(LOCAL_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    // Storage quota or private mode failure handled gracefully
    return false;
  }
}

function canWriteLocalStorage(): boolean {
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return false;
    const probeKey = '__steady_storage_probe__';
    ls.setItem(probeKey, '1');
    ls.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export async function loadVaultRecord(): Promise<{
  record: VaultRecord | null;
  storageBackend: 'indexeddb' | 'localstorage' | 'memory';
}> {
  try {
    const idbRecord = await readFromIndexedDb();
    if (idbRecord) {
      memoryVaultRecord = idbRecord;
      return { record: idbRecord, storageBackend: 'indexeddb' };
    }
    const lsRecord = readFromLocalStorage();
    if (lsRecord) {
      memoryVaultRecord = lsRecord;
      // Migrate fallback record back into IndexedDB silently
      try {
        await writeToIndexedDb(lsRecord);
        return { record: lsRecord, storageBackend: 'indexeddb' };
      } catch {
        return { record: lsRecord, storageBackend: 'localstorage' };
      }
    }
    if (memoryVaultRecord) {
      return { record: memoryVaultRecord, storageBackend: 'memory' };
    }
    return { record: null, storageBackend: 'indexeddb' };
  } catch {
    const lsRecord = readFromLocalStorage();
    if (lsRecord) {
      memoryVaultRecord = lsRecord;
      return { record: lsRecord, storageBackend: 'localstorage' };
    }
    if (canWriteLocalStorage()) {
      return { record: null, storageBackend: 'localstorage' };
    }
    return { record: memoryVaultRecord, storageBackend: 'memory' };
  }
}

export async function saveVaultData(
  data: SteadyData,
  encryptionKey: CryptoKey | null
): Promise<{ persisted: boolean; backend: 'indexeddb' | 'localstorage' | 'memory' }> {
  const updated: SteadyData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  let record: VaultRecord;
  if (
    updated.settings.lockMode !== 'none' &&
    updated.settings.pinHash &&
    updated.settings.pinSalt &&
    updated.settings.encryptionSalt &&
    encryptionKey
  ) {
    const { iv, ciphertext } = await encryptJsonWithKey(updated, encryptionKey);
    const encryptedRecord: EncryptedVaultRecord = {
      version: 1,
      encrypted: true,
      lockMode: updated.settings.lockMode,
      pinSalt: updated.settings.pinSalt,
      pinHash: updated.settings.pinHash,
      encryptionSalt: updated.settings.encryptionSalt,
      iv,
      ciphertext,
      updatedAt: updated.updatedAt,
    };
    record = encryptedRecord;
  } else {
    const plainRecord: PlainVaultRecord = {
      version: 1,
      encrypted: false,
      data: updated,
      updatedAt: updated.updatedAt,
    };
    record = plainRecord;
  }

  memoryVaultRecord = record;

  let wroteIdb = false;
  try {
    await writeToIndexedDb(record);
    wroteIdb = true;
  } catch {
    wroteIdb = false;
  }

  // Always mirror encrypted or plain record to localStorage fallback for resilience
  const wroteLs = writeToLocalStorage(record);

  if (wroteIdb) {
    return { persisted: true, backend: 'indexeddb' };
  }
  if (wroteLs) {
    return { persisted: true, backend: 'localstorage' };
  }
  return { persisted: false, backend: 'memory' };
}

export async function unlockEncryptedVault(
  record: EncryptedVaultRecord,
  secret: string
): Promise<{ data: SteadyData; key: CryptoKey }> {
  const isValid = await verifySecret(secret, record.pinSalt, record.pinHash);
  if (!isValid) {
    throw new Error('That code did not match. Please try again.');
  }
  const key = await deriveAesKey(secret, record.encryptionSalt);
  try {
    const rawData = await decryptJsonWithKey<SteadyData>(
      { iv: record.iv, ciphertext: record.ciphertext },
      key
    );
    const sanitized = validateAndSanitizeData(rawData, createDefaultSettings());
    // Restore lock metadata onto sanitized settings
    sanitized.settings.lockMode = record.lockMode;
    sanitized.settings.pinHash = record.pinHash;
    sanitized.settings.pinSalt = record.pinSalt;
    sanitized.settings.encryptionSalt = record.encryptionSalt;
    return { data: sanitized, key };
  } catch {
    throw new Error('Could not decrypt your saved data with that code.');
  }
}

export async function eraseAllVaultData(): Promise<void> {
  memoryVaultRecord = null;
  try {
    await clearIndexedDb();
  } catch {
    // Ignore IDB clear failure
  }
  try {
    const ls = getSafeLocalStorage();
    if (ls) {
      ls.removeItem(LOCAL_STORAGE_KEY);
    }
  } catch {
    // Ignore localStorage failure
  }
}
