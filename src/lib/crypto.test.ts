import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptBackupPayload,
  decryptJsonWithKey,
  deriveAesKey,
  encryptBackupPayload,
  encryptJsonWithKey,
  generateSalt,
  hashSecret,
  verifySecret,
} from './crypto';
import { createDefaultSettings, createInitialData } from './storage';
import { buildSafeSmsHref, sanitizePlainText } from './sanitize';

test('PBKDF2 secret hashing and verification works without storing raw secret', async () => {
  const salt = generateSalt();
  const hash = await hashSecret('4829', salt, 10_000);
  assert.equal(await verifySecret('4829', salt, hash, 10_000), true);
  assert.equal(await verifySecret('0000', salt, hash, 10_000), false);
});

test('AES-GCM device encryption and backup export/import roundtrip', async () => {
  const data = createInitialData(new Date(2026, 10, 20));
  const salt = generateSalt();
  const key = await deriveAesKey('calm-ocean-morning', salt, 10_000);
  const encrypted = await encryptJsonWithKey(data, key);
  const decrypted = await decryptJsonWithKey<typeof data>(encrypted, key);
  assert.equal(decrypted.habits.length, data.habits.length);

  const envelope = await encryptBackupPayload(data, 'backup-passphrase-1', 10_000);
  assert.equal(envelope.format, 'steady-encrypted-backup');
  const restored = await decryptBackupPayload(
    JSON.stringify(envelope),
    'backup-passphrase-1',
    createDefaultSettings()
  );
  assert.equal(restored.habits[0].name, data.habits[0].name);

  await assert.rejects(
    () =>
      decryptBackupPayload(JSON.stringify(envelope), 'wrong-passphrase', createDefaultSettings()),
    /Incorrect passphrase/
  );
});

test('sanitize helpers prevent script tags and unsafe sms/tel links', () => {
  assert.equal(sanitizePlainText('Hello <script>alert(1)</script> world'), 'Hello alert(1) world');
  assert.equal(buildSafeSmsHref('javascript:alert(1)', 'hi'), null);
  assert.equal(
    buildSafeSmsHref('+1 (555) 123-4567', "I'm struggling right now. Can you talk?"),
    "sms:+15551234567?body=I'm%20struggling%20right%20now.%20Can%20you%20talk%3F"
  );
});
