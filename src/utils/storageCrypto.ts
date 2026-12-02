import type { AppState, SecurityState, SystemSettings, SystemUser } from '../types';

const PBKDF2_ITERATIONS = 100000;

export interface WrappedKeyMaterial {
  salt: string;
  iv: string;
  wrappedKey: string;
}

export interface VaultPublicUserSummary {
  id: string;
  username: string;
  displayName: string;
  role: SystemUser['role'];
  avatarColor: string;
  isActive: boolean;
}

export interface EncryptedVaultEnvelope {
  __preciseEncryptedVault: true;
  version: 2;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  encryptedAt: number;
  iv: string;
  ciphertext: string;
  wrappedKeyByPassword: WrappedKeyMaterial;
  wrappedKeyByPin?: WrappedKeyMaterial;
  publicMeta: {
    settings: Pick<
      SystemSettings,
      'lang' | 'themePreset' | 'brandName' | 'brandSubtitle' | 'companyLogoData'
    >;
    securitySummary: {
      isLockEnabled: boolean;
      autoLockMinutes: number;
      encryptLocalStorage: boolean;
      failedAttemptsLimit: number;
      lockoutDurationMinutes: number;
      activeUserId: string;
      users: VaultPublicUserSummary[];
    };
  };
}

export interface SensitiveStatePayload {
  projects: AppState['projects'];
  drawings: AppState['drawings'];
  siteLogs: AppState['siteLogs'];
  expenses: AppState['expenses'];
  payments: AppState['payments'];
  purchases: AppState['purchases'];
  workers: AppState['workers'];
  shifts: AppState['shifts'];
  attendance: AppState['attendance'];
  savedInvoices: AppState['savedInvoices'];
  currentInvoice: AppState['currentInvoice'];
  items: AppState['items'];
  contractors: AppState['contractors'];
  settings: AppState['settings'];
  security?: SecurityState;
}

export interface StorageInspectionResult {
  exists: boolean;
  isEncrypted: boolean;
  algorithm: string;
  totalBytes: number;
  encryptedAt: number | null;
  previewSnippet: string;
  protectedCategoriesCount: number;
}

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto API (SubtleCrypto) is not available in this environment.');
  }
  return cryptoObj.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(length);
  const arr = new Uint8Array(buf);
  globalThis.crypto.getRandomValues(arr);
  return arr;
}

function toArrayBufferCopy(view: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(view.byteLength);
  new Uint8Array(copy).set(view);
  return copy;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new ArrayBuffer(buf.length);
    new Uint8Array(out).set(buf);
    return new Uint8Array(out);
  }
  const binary = atob(b64);
  const out = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(out);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isEncryptedVaultEnvelope(value: unknown): value is EncryptedVaultEnvelope {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EncryptedVaultEnvelope>;
  return (
    candidate.__preciseEncryptedVault === true &&
    candidate.version === 2 &&
    typeof candidate.ciphertext === 'string' &&
    typeof candidate.iv === 'string' &&
    Boolean(candidate.wrappedKeyByPassword?.wrappedKey)
  );
}

export async function generateDataEncryptionKey(): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

async function deriveKekFromSecret(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const secretBytes = toArrayBufferCopy(encoder.encode(secret));
  const baseKey = await subtle.importKey(
    'raw',
    secretBytes,
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function wrapDataKeyWithSecret(
  dek: CryptoKey,
  secret: string,
  iterations = PBKDF2_ITERATIONS
): Promise<WrappedKeyMaterial> {
  const subtle = getSubtle();
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const kek = await deriveKekFromSecret(secret, salt, iterations);
  const rawDek = await subtle.exportKey('raw', dek);
  const wrapped = await subtle.encrypt({ name: 'AES-GCM', iv }, kek, rawDek);
  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrappedKey: bytesToBase64(new Uint8Array(wrapped)),
  };
}

async function unwrapDataKeyWithSecret(
  material: WrappedKeyMaterial,
  secret: string,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const salt = base64ToBytes(material.salt);
  const iv = base64ToBytes(material.iv);
  const wrappedBytes = base64ToBytes(material.wrappedKey);
  const kek = await deriveKekFromSecret(secret, salt, iterations);
  const rawDek = await subtle.decrypt({ name: 'AES-GCM', iv }, kek, wrappedBytes);
  return subtle.importKey(
    'raw',
    rawDek,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

function buildPublicMeta(state: AppState): EncryptedVaultEnvelope['publicMeta'] {
  const sec = state.security;
  return {
    settings: {
      lang: state.settings.lang,
      themePreset: state.settings.themePreset,
      brandName: state.settings.brandName,
      brandSubtitle: state.settings.brandSubtitle,
      companyLogoData: state.settings.companyLogoData,
    },
    securitySummary: {
      isLockEnabled: sec?.securitySettings.isLockEnabled ?? true,
      autoLockMinutes: sec?.securitySettings.autoLockMinutes ?? 15,
      encryptLocalStorage: sec?.securitySettings.encryptLocalStorage ?? true,
      failedAttemptsLimit: sec?.securitySettings.failedAttemptsLimit ?? 5,
      lockoutDurationMinutes: sec?.securitySettings.lockoutDurationMinutes ?? 5,
      activeUserId: sec?.activeUserId || 'usr_admin',
      users: (sec?.users || []).map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        avatarColor: u.avatarColor,
        isActive: u.isActive,
      })),
    },
  };
}

function extractSensitivePayload(state: AppState): SensitiveStatePayload {
  return {
    projects: state.projects,
    drawings: state.drawings,
    siteLogs: state.siteLogs,
    expenses: state.expenses,
    payments: state.payments,
    purchases: state.purchases,
    workers: state.workers,
    shifts: state.shifts,
    attendance: state.attendance,
    savedInvoices: state.savedInvoices,
    currentInvoice: state.currentInvoice,
    items: state.items,
    contractors: state.contractors,
    settings: state.settings,
    security: state.security,
  };
}

export async function encryptStateToVault(
  state: AppState,
  passwordSecret: string,
  pinSecret?: string,
  existingDek?: CryptoKey
): Promise<{ envelope: EncryptedVaultEnvelope; dek: CryptoKey }> {
  const subtle = getSubtle();
  const dek = existingDek || (await generateDataEncryptionKey());
  const iv = getRandomBytes(12);
  const encoder = new TextEncoder();
  const payloadBytes = toArrayBufferCopy(
    encoder.encode(JSON.stringify(extractSensitivePayload(state)))
  );
  const encryptedBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, dek, payloadBytes);

  const wrappedKeyByPassword = await wrapDataKeyWithSecret(dek, passwordSecret, PBKDF2_ITERATIONS);
  const wrappedKeyByPin =
    pinSecret && pinSecret.trim().length >= 4
      ? await wrapDataKeyWithSecret(dek, pinSecret.trim(), PBKDF2_ITERATIONS)
      : undefined;

  const envelope: EncryptedVaultEnvelope = {
    __preciseEncryptedVault: true,
    version: 2,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    encryptedAt: Date.now(),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
    wrappedKeyByPassword,
    ...(wrappedKeyByPin ? { wrappedKeyByPin } : {}),
    publicMeta: buildPublicMeta(state),
  };

  return { envelope, dek };
}

export async function reencryptStateWithDek(
  state: AppState,
  dek: CryptoKey,
  previousEnvelope: EncryptedVaultEnvelope
): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtle();
  const iv = getRandomBytes(12);
  const encoder = new TextEncoder();
  const payloadBytes = toArrayBufferCopy(
    encoder.encode(JSON.stringify(extractSensitivePayload(state)))
  );
  const encryptedBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, dek, payloadBytes);

  return {
    ...previousEnvelope,
    encryptedAt: Date.now(),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
    publicMeta: buildPublicMeta(state),
  };
}

export async function unlockVaultWithSecret(
  envelope: EncryptedVaultEnvelope,
  secret: string
): Promise<{ state: SensitiveStatePayload; dek: CryptoKey }> {
  const subtle = getSubtle();
  const iterations = envelope.iterations || PBKDF2_ITERATIONS;

  let dek: CryptoKey | null = null;
  const candidates: WrappedKeyMaterial[] = [envelope.wrappedKeyByPassword];
  if (envelope.wrappedKeyByPin) {
    candidates.push(envelope.wrappedKeyByPin);
  }

  for (const material of candidates) {
    try {
      dek = await unwrapDataKeyWithSecret(material, secret, iterations);
      break;
    } catch {
      // Try next key wrapper
    }
  }

  if (!dek) {
    throw new Error('INVALID_VAULT_SECRET');
  }

  const iv = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);
  const decryptedBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, dek, cipherBytes);
  const decoder = new TextDecoder();
  const parsed = JSON.parse(decoder.decode(decryptedBuf)) as SensitiveStatePayload;

  return { state: parsed, dek };
}

export function inspectLocalStorageStatus(storageKey: string): StorageInspectionResult {
  try {
    if (typeof localStorage === 'undefined') {
      return {
        exists: false,
        isEncrypted: false,
        algorithm: 'NONE',
        totalBytes: 0,
        encryptedAt: null,
        previewSnippet: '',
        protectedCategoriesCount: 0,
      };
    }
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return {
        exists: false,
        isEncrypted: false,
        algorithm: 'NONE',
        totalBytes: 0,
        encryptedAt: null,
        previewSnippet: '',
        protectedCategoriesCount: 0,
      };
    }
    const parsed = JSON.parse(raw) as unknown;
    const totalBytes = new Blob([raw]).size;
    if (isEncryptedVaultEnvelope(parsed)) {
      return {
        exists: true,
        isEncrypted: true,
        algorithm: `${parsed.algorithm} + ${parsed.kdf}`,
        totalBytes,
        encryptedAt: parsed.encryptedAt,
        previewSnippet: `${parsed.ciphertext.slice(0, 72)}...`,
        protectedCategoriesCount: 11,
      };
    }
    return {
      exists: true,
      isEncrypted: false,
      algorithm: 'Plain JSON (غير مشفّر)',
      totalBytes,
      encryptedAt: null,
      previewSnippet: `${raw.slice(0, 96)}...`,
      protectedCategoriesCount: 0,
    };
  } catch {
    return {
      exists: false,
      isEncrypted: false,
      algorithm: 'UNKNOWN',
      totalBytes: 0,
      encryptedAt: null,
      previewSnippet: '',
      protectedCategoriesCount: 0,
    };
  }
}
