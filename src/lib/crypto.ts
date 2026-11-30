import type { EncryptedBackupEnvelope, Settings, SteadyData } from '../types/steady';
import { validateAndSanitizeData } from './sanitize';

export const PBKDF2_ITERATIONS = 310_000;

export function isWebCryptoAvailable(): boolean {
  try {
    return (
      typeof globalThis !== 'undefined' &&
      Boolean(globalThis.crypto) &&
      typeof globalThis.crypto.getRandomValues === 'function' &&
      Boolean(globalThis.crypto.subtle) &&
      typeof globalThis.crypto.subtle.importKey === 'function' &&
      typeof globalThis.crypto.subtle.deriveBits === 'function' &&
      typeof globalThis.crypto.subtle.deriveKey === 'function' &&
      typeof globalThis.crypto.subtle.encrypt === 'function' &&
      typeof globalThis.crypto.subtle.decrypt === 'function'
    );
  } catch {
    return false;
  }
}

export function safeRandomUUID(): string {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto) {
      if (typeof globalThis.crypto.randomUUID === 'function') {
        return globalThis.crypto.randomUUID();
      }
      if (typeof globalThis.crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex: string[] = [];
        for (let i = 0; i < bytes.length; i++) {
          hex.push(bytes[i].toString(16).padStart(2, '0'));
        }
        return (
          hex.slice(0, 4).join('') +
          '-' +
          hex.slice(4, 6).join('') +
          '-' +
          hex.slice(6, 8).join('') +
          '-' +
          hex.slice(8, 10).join('') +
          '-' +
          hex.slice(10, 16).join('')
        );
      }
    }
  } catch {
    // Fall back to Math.random below
  }
  return 'steady-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function getWebCrypto(): Crypto {
  if (isWebCryptoAvailable()) {
    return globalThis.crypto;
  }
  throw new Error('Encryption requires a secure (HTTPS) connection and Web Crypto support.');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(byteLength = 16): string {
  const cryptoApi = getWebCrypto();
  try {
    const bytes = new Uint8Array(new ArrayBuffer(byteLength));
    cryptoApi.getRandomValues(bytes);
    return bytesToBase64(bytes);
  } catch {
    throw new Error('Could not generate secure random bytes in this browser.');
  }
}

async function importSecretKeyMaterial(secret: string): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  try {
    const encoded = new TextEncoder().encode(secret);
    return await cryptoApi.subtle.importKey('raw', encoded, { name: 'PBKDF2' }, false, ['deriveBits', 'deriveKey']);
  } catch {
    throw new Error('Could not initialize encryption key material in this browser.');
  }
}

export async function hashSecret(
  secret: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const cryptoApi = getWebCrypto();
  try {
    const keyMaterial = await importSecretKeyMaterial(secret);
    const saltBytes = base64ToBytes(saltBase64);
    const bits = await cryptoApi.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return bytesToBase64(new Uint8Array(bits));
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Encryption requires')) {
      throw err;
    }
    throw new Error('Could not derive verification hash in this browser.');
  }
}

export async function verifySecret(
  candidate: string,
  saltBase64: string,
  expectedHashBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<boolean> {
  if (!candidate || !saltBase64 || !expectedHashBase64) return false;
  const candidateHash = await hashSecret(candidate, saltBase64, iterations);
  const a = new TextEncoder().encode(candidateHash);
  const b = new TextEncoder().encode(expectedHashBase64);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function deriveAesKey(
  secret: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  try {
    const keyMaterial = await importSecretKeyMaterial(secret);
    const saltBytes = base64ToBytes(saltBase64);
    return await cryptoApi.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Encryption requires')) {
      throw err;
    }
    throw new Error('Could not derive encryption key in this browser.');
  }
}

export async function encryptJsonWithKey<T>(data: T, key: CryptoKey): Promise<{ iv: string; ciphertext: string }> {
  const cryptoApi = getWebCrypto();
  try {
    const iv = new Uint8Array(new ArrayBuffer(12));
    cryptoApi.getRandomValues(iv);
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const encrypted = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    };
  } catch {
    throw new Error('Could not encrypt data in this browser.');
  }
}

export async function decryptJsonWithKey<T>(
  payload: { iv: string; ciphertext: string },
  key: CryptoKey
): Promise<T> {
  const cryptoApi = getWebCrypto();
  try {
    const iv = base64ToBytes(payload.iv);
    const ciphertext = base64ToBytes(payload.ciphertext);
    const decrypted = await cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const text = new TextDecoder().decode(decrypted);
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Could not decrypt data in this browser.');
  }
}

export async function encryptBackupPayload(
  data: SteadyData,
  passphrase: string,
  iterations = PBKDF2_ITERATIONS
): Promise<EncryptedBackupEnvelope> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Please choose a backup passphrase of at least 4 characters.');
  }
  const salt = generateSalt(16);
  const key = await deriveAesKey(passphrase, salt, iterations);
  // Strip device-local PIN hashes from exported backups so backup restores cleanly
  const exportableData: SteadyData = {
    ...data,
    settings: {
      ...data.settings,
      lockMode: 'none',
      pinHash: null,
      pinSalt: null,
      encryptionSalt: null,
    },
  };
  const { iv, ciphertext } = await encryptJsonWithKey(exportableData, key);
  return {
    format: 'steady-encrypted-backup',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    cipher: 'AES-256-GCM',
    salt,
    iv,
    ciphertext,
    exportedAt: new Date().toISOString(),
  };
}

export async function decryptBackupPayload(
  rawJsonText: string,
  passphrase: string,
  fallbackSettings: Settings
): Promise<SteadyData> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new Error('That file does not appear to be a valid Steady backup.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file format is invalid.');
  }
  const envelope = parsed as Partial<EncryptedBackupEnvelope>;
  if (
    envelope.format !== 'steady-encrypted-backup' ||
    envelope.cipher !== 'AES-256-GCM' ||
    typeof envelope.salt !== 'string' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.ciphertext !== 'string'
  ) {
    throw new Error('This file is not an encrypted Steady backup.');
  }
  const iterations =
    typeof envelope.iterations === 'number' && envelope.iterations >= 10_000 && envelope.iterations <= 2_000_000
      ? envelope.iterations
      : PBKDF2_ITERATIONS;

  let decrypted: unknown;
  try {
    const key = await deriveAesKey(passphrase, envelope.salt, iterations);
    decrypted = await decryptJsonWithKey(
      { iv: envelope.iv, ciphertext: envelope.ciphertext },
      key
    );
  } catch {
    throw new Error('Incorrect passphrase or damaged backup file. Nothing was changed.');
  }
  return validateAndSanitizeData(decrypted, fallbackSettings);
}
