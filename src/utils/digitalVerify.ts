import type { InvoiceDoc, InvoiceDocType, SystemSettings, VoucherKind, VoucherPayload } from '../types';
import { calculateInvoiceSubtotal } from './calculations';

export interface DigitalVoucherSnapshot {
  v: 1;
  t: 'v';
  k: VoucherKind;
  no: string;
  dt: string;
  prj: string;
  pty: string;
  amt: number;
  mth: string;
  ref: string;
  pur: string;
  st: string;
  li?: Array<[string, number, string, number, number]>;
  br: string;
  sub: string;
  ph: string;
  em: string;
  sig: string;
}

export interface DigitalInvoiceSnapshot {
  v: 1;
  t: 'i';
  dt: InvoiceDocType;
  no: string;
  d: string;
  prj: string;
  cn: string;
  cp: string;
  ca: string;
  n: string;
  it: Array<[string, string, number, number]>;
  tot: number;
  cnt: number;
  more?: number;
  br: string;
  sub: string;
  ph: string;
  em: string;
  sig: string;
}

export type ParsedVerificationResult =
  | {
      valid: true;
      kind: 'voucher';
      snapshot: DigitalVoucherSnapshot;
      verifyCode: string;
    }
  | {
      valid: true;
      kind: 'invoice';
      snapshot: DigitalInvoiceSnapshot;
      verifyCode: string;
    }
  | {
      valid: false;
      reason: 'malformed' | 'tampered' | 'unsupported';
    };

/**
 * Deterministic 32-bit FNV-1a checksum formatted as an 8-character uppercase hex code.
 * Detects accidental truncation or tampering of verification URL parameters.
 */
export function computeDocumentChecksum(canonicalInput: string): string {
  const bytes = new TextEncoder().encode(`PEC-VERIFY-V1::${canonicalInput}`);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x27d4eb2d) >>> 0;
  }
  const combined = ((h1 ^ (h2 >>> 1)) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `PEC-${combined}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  let base64: string;
  if (typeof btoa === 'function') {
    base64 = btoa(binary);
  } else {
    base64 = Buffer.from(bytes).toString('base64');
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

export function encodePayloadToBase64Url(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeBase64UrlPayload<T>(token: string): T | null {
  try {
    if (!token || token.length > 8192) return null;
    const bytes = base64UrlToBytes(token);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function getCanonicalVoucherSignatureInput(s: Omit<DigitalVoucherSnapshot, 'sig'>): string {
  return [
    s.v,
    s.t,
    s.k,
    s.no,
    s.dt,
    s.prj,
    s.pty,
    Number(s.amt).toFixed(2),
    s.mth,
    s.ref,
    s.pur,
    s.st,
    s.br,
  ].join('|');
}

function getCanonicalInvoiceSignatureInput(s: Omit<DigitalInvoiceSnapshot, 'sig'>): string {
  const itemsSig = s.it.map((row) => `${row[0]}~${row[1]}~${row[2]}~${row[3]}`).join(';');
  return [
    s.v,
    s.t,
    s.dt,
    s.no,
    s.d,
    s.prj,
    s.cn,
    Number(s.tot).toFixed(2),
    s.cnt,
    itemsSig,
    s.br,
  ].join('|');
}

function resolveBaseOrigin(baseUrl?: string): string {
  if (baseUrl && baseUrl.trim()) {
    return baseUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    const pathname = window.location.pathname && window.location.pathname !== '/'
      ? window.location.pathname.replace(/\/+$/, '')
      : '';
    return `${window.location.origin}${pathname}`;
  }
  return 'https://precise-engineering.app';
}

export function buildVoucherVerificationUrl(
  voucher: VoucherPayload,
  projectName: string,
  settings: Pick<SystemSettings, 'brandName' | 'brandSubtitle' | 'companyPhone' | 'companyEmail'>,
  baseUrl?: string
): { url: string; verifyCode: string; snapshot: DigitalVoucherSnapshot } {
  const compactItems =
    voucher.lineItems && voucher.lineItems.length > 0
      ? voucher.lineItems
          .slice(0, 6)
          .map((l): [string, number, string, number, number] => [
            l.desc.slice(0, 48),
            Number(l.qty) || 0,
            l.unit.slice(0, 14),
            Number(l.unitPrice) || 0,
            Number(l.total) || 0,
          ])
      : undefined;

  const unsigned: Omit<DigitalVoucherSnapshot, 'sig'> = {
    v: 1,
    t: 'v',
    k: voucher.kind,
    no: voucher.voucherNo.trim(),
    dt: voucher.date,
    prj: (projectName || '').trim().slice(0, 64),
    pty: voucher.partyName.trim().slice(0, 64),
    amt: Math.round((Number(voucher.amount) || 0) * 100) / 100,
    mth: (voucher.method || '').trim().slice(0, 40),
    ref: (voucher.reference || '').trim().slice(0, 40),
    pur: (voucher.purpose || '').trim().slice(0, 110),
    st: (voucher.statusLabel || voucher.subCategoryLabel || '').trim().slice(0, 40),
    ...(compactItems ? { li: compactItems } : {}),
    br: settings.brandName.trim().slice(0, 48),
    sub: settings.brandSubtitle.trim().slice(0, 48),
    ph: settings.companyPhone.trim().slice(0, 28),
    em: settings.companyEmail.trim().slice(0, 48),
  };

  const sig = computeDocumentChecksum(getCanonicalVoucherSignatureInput(unsigned));
  const snapshot: DigitalVoucherSnapshot = { ...unsigned, sig };
  const encoded = encodePayloadToBase64Url(snapshot);
  const origin = resolveBaseOrigin(baseUrl);
  const url = `${origin}/?verify=voucher&data=${encoded}`;
  return { url, verifyCode: sig, snapshot };
}

export function buildInvoiceVerificationUrl(
  invoice: InvoiceDoc,
  projectName: string,
  settings: Pick<SystemSettings, 'brandName' | 'brandSubtitle' | 'companyPhone' | 'companyEmail'>,
  baseUrl?: string
): { url: string; verifyCode: string; snapshot: DigitalInvoiceSnapshot } {
  const totalDue = Math.round(calculateInvoiceSubtotal(invoice.items) * 100) / 100;
  const maxEmbedded = 10;
  const embedded = invoice.items.slice(0, maxEmbedded).map(
    (row): [string, string, number, number] => [
      (row.desc || '').trim().slice(0, 44),
      (row.unit || '').trim().slice(0, 12),
      Number(row.qty) || 0,
      Number(row.price) || 0,
    ]
  );
  const more = invoice.items.length > maxEmbedded ? invoice.items.length - maxEmbedded : undefined;

  const unsigned: Omit<DigitalInvoiceSnapshot, 'sig'> = {
    v: 1,
    t: 'i',
    dt: invoice.docType,
    no: invoice.number.trim(),
    d: invoice.date,
    prj: (projectName || '').trim().slice(0, 64),
    cn: (invoice.clientName || '').trim().slice(0, 64),
    cp: (invoice.clientPhone || '').trim().slice(0, 28),
    ca: (invoice.clientAddress || '').trim().slice(0, 64),
    n: (invoice.notes || '').trim().slice(0, 110),
    it: embedded,
    tot: totalDue,
    cnt: invoice.items.length,
    ...(more ? { more } : {}),
    br: settings.brandName.trim().slice(0, 48),
    sub: settings.brandSubtitle.trim().slice(0, 48),
    ph: settings.companyPhone.trim().slice(0, 28),
    em: settings.companyEmail.trim().slice(0, 48),
  };

  const sig = computeDocumentChecksum(getCanonicalInvoiceSignatureInput(unsigned));
  const snapshot: DigitalInvoiceSnapshot = { ...unsigned, sig };
  const encoded = encodePayloadToBase64Url(snapshot);
  const origin = resolveBaseOrigin(baseUrl);
  const url = `${origin}/?verify=invoice&data=${encoded}`;
  return { url, verifyCode: sig, snapshot };
}

export function parseVerificationSearch(search: string): ParsedVerificationResult | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const verifyType = params.get('verify');
  const dataToken = params.get('data');

  if (!verifyType) return null;
  if (verifyType !== 'voucher' && verifyType !== 'invoice') {
    return { valid: false, reason: 'unsupported' };
  }
  if (!dataToken) {
    return { valid: false, reason: 'malformed' };
  }

  if (verifyType === 'voucher') {
    const decoded = decodeBase64UrlPayload<DigitalVoucherSnapshot>(dataToken);
    if (!decoded || decoded.v !== 1 || decoded.t !== 'v' || typeof decoded.no !== 'string' || typeof decoded.sig !== 'string') {
      return { valid: false, reason: 'malformed' };
    }
    const { sig, ...rest } = decoded;
    const expected = computeDocumentChecksum(getCanonicalVoucherSignatureInput(rest));
    if (sig !== expected) {
      return { valid: false, reason: 'tampered' };
    }
    return { valid: true, kind: 'voucher', snapshot: decoded, verifyCode: sig };
  }

  const decoded = decodeBase64UrlPayload<DigitalInvoiceSnapshot>(dataToken);
  if (
    !decoded ||
    decoded.v !== 1 ||
    decoded.t !== 'i' ||
    typeof decoded.no !== 'string' ||
    !Array.isArray(decoded.it) ||
    typeof decoded.sig !== 'string'
  ) {
    return { valid: false, reason: 'malformed' };
  }
  const { sig, ...rest } = decoded;
  const expected = computeDocumentChecksum(getCanonicalInvoiceSignatureInput(rest));
  if (sig !== expected) {
    return { valid: false, reason: 'tampered' };
  }
  return { valid: true, kind: 'invoice', snapshot: decoded, verifyCode: sig };
}
