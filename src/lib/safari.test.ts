import test from 'node:test';
import assert from 'node:assert/strict';
import { safeRandomUUID } from './crypto';
import { isNotificationsSupported } from './messages';
import { createInitialData, eraseAllVaultData, loadVaultRecord, saveVaultData } from './storage';

test('safeRandomUUID returns valid non-empty IDs even if crypto.randomUUID is unavailable', () => {
  const originalCrypto = globalThis.crypto;
  const fakeCrypto = {
    getRandomValues: <T extends ArrayBufferView<ArrayBuffer>>(arr: T) =>
      originalCrypto.getRandomValues(arr),
  };

  Object.defineProperty(globalThis, 'crypto', {
    value: fakeCrypto,
    configurable: true,
  });
  try {
    const id = safeRandomUUID();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  } finally {
    Object.defineProperty(globalThis, 'crypto', {
      value: originalCrypto,
      configurable: true,
    });
  }
});

test('isNotificationsSupported returns false safely when Notification is absent', () => {
  assert.equal(isNotificationsSupported(), false);
});

test('storage falls back to in-memory when IndexedDB and localStorage fail', async () => {
  const sample = createInitialData(new Date(2026, 10, 20));
  const saveRes = await saveVaultData(sample, null);
  assert.equal(saveRes.persisted, false);
  assert.equal(saveRes.backend, 'memory');

  const loaded = await loadVaultRecord();
  assert.equal(loaded.storageBackend, 'memory');
  assert.ok(loaded.record && !loaded.record.encrypted);
  assert.equal(loaded.record.data.habits.length, sample.habits.length);

  await eraseAllVaultData();
});
