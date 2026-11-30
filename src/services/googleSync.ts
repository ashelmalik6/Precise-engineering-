import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppState, ConstructionItem } from '../types';
import { calculateProjectFinancials, purchaseTotal } from '../utils/calculations';
import { uid } from '../utils/fileHelpers';

export interface WorkspaceUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export interface GoogleSpreadsheetSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
  index: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: SpreadsheetTabInfo[];
}

export interface SheetReadResult {
  spreadsheetTitle: string;
  sheetTitle: string;
  range: string;
  values: string[][];
}

export interface SheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetCount: number;
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

export const WORKSPACE_SCOPES = [DRIVE_SCOPE, GMAIL_SCOPE, SHEETS_SCOPE] as const;

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;

// Strictly in-memory OAuth access token cache — NEVER persisted to localStorage or sessionStorage.
let memoryAccessToken: string | null = null;

function getFirebaseAuth(): Auth {
  if (!appInstance) {
    const existing = getApps();
    appInstance = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

export function hasWorkspaceAccessToken(): boolean {
  return Boolean(memoryAccessToken);
}

export function subscribeWorkspaceAuth(callback: (user: WorkspaceUser | null) => void): () => void {
  try {
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, (fbUser: User | null) => {
      if (!fbUser) {
        memoryAccessToken = null;
        callback(null);
        return;
      }
      callback({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email || 'Google Account',
        photoURL: fbUser.photoURL || '',
      });
    });
  } catch {
    callback(null);
    return () => {};
  }
}

export async function signInGoogleWorkspace(): Promise<WorkspaceUser> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'consent' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('لم يتم الحصول على تصريح الوصول من Google. يرجى المحاولة مرة أخرى.');
  }
  memoryAccessToken = credential.accessToken;

  return {
    uid: result.user.uid,
    email: result.user.email || '',
    displayName: result.user.displayName || result.user.email || 'Google Account',
    photoURL: result.user.photoURL || '',
  };
}

export async function signOutGoogleWorkspace(): Promise<void> {
  memoryAccessToken = null;
  const auth = getFirebaseAuth();
  await signOut(auth);
}

async function ensureToken(): Promise<string> {
  if (memoryAccessToken) {
    return memoryAccessToken;
  }
  await signInGoogleWorkspace();
  if (!memoryAccessToken) {
    throw new Error('Google Workspace sign-in is required.');
  }
  return memoryAccessToken;
}

/**
 * Upload full Precise Engineering Co. JSON backup to the user's Google Drive (drive.file scope).
 */
export async function uploadBackupToGoogleDrive(
  state: AppState,
  customFileName?: string
): Promise<DriveBackupFile> {
  const token = await ensureToken();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = customFileName || `Precise_Engineering_Backup_${stamp}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: 'Precise Engineering Co. full engineering & contracting backup',
  };

  const payloadJson = JSON.stringify(
    {
      app: 'Precise Engineering Co.',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );

  const boundary = 'precise_backup_boundary_' + Date.now();
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${payloadJson}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Drive. يرجى إعادة تسجيل الدخول والمحاولة.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  return (await res.json()) as DriveBackupFile;
}

/**
 * List JSON backup files previously created by this app in Google Drive.
 */
export async function listGoogleDriveBackups(): Promise<DriveBackupFile[]> {
  const token = await ensureToken();
  const q = encodeURIComponent(
    "mimeType='application/json' and trashed=false and name contains 'Precise_Engineering_Backup'"
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=15&fields=files(id,name,modifiedTime,size)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Drive. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to list Drive backups (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as { files?: DriveBackupFile[] };
  return json.files || [];
}

/**
 * Download and parse a specific Google Drive backup file by ID.
 */
export async function downloadGoogleDriveBackup(fileId: string): Promise<AppState> {
  const token = await ensureToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Drive. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    throw new Error(`Failed to download Drive backup (${res.status})`);
  }

  const rawText = await res.text();
  return parseBackupJson(rawText);
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function toBase64Url(str: string): string {
  return encodeBase64Utf8(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Send a full backup email with JSON attachment via Gmail API v1 (gmail.send scope).
 */
export async function sendBackupViaGmail(
  toEmail: string,
  state: AppState,
  lang: 'ar' | 'en'
): Promise<{ id: string }> {
  const token = await ensureToken();
  const cleanTo = toEmail.trim();
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    throw new Error(lang === 'ar' ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
  }

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const fileName = `Precise_Engineering_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  const subjectText =
    lang === 'ar'
      ? `نسخة احتياطية — Precise Engineering Co. (${stamp})`
      : `Precise Engineering Co. Backup (${stamp})`;

  const encodedSubject = `=?UTF-8?B?${encodeBase64Utf8(subjectText)}?=`;
  const summaryLines = [
    'Precise Engineering Co. — Arch. Loai Hussien Dirar',
    `Date: ${stamp}`,
    `Projects: ${state.projects.length}`,
    `Drawings: ${state.drawings.length}`,
    `Site Reports / WIR: ${state.siteLogs.length}`,
    `Expenses: ${state.expenses.length}`,
    `Payments Received: ${state.payments.length}`,
    `Purchases: ${state.purchases.length}`,
    `Workers: ${state.workers.length}`,
    `Saved Invoices: ${state.savedInvoices.length}`,
    '',
    'The attached JSON file can be restored directly inside Precise Engineering Co. -> Cloud Sync.',
  ].join('\r\n');

  const payloadJson = JSON.stringify(
    {
      app: 'Precise Engineering Co.',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );

  const boundary = 'precise_gmail_mix_' + Date.now();
  const rawMime = [
    `To: ${cleanTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(summaryLines),
    '',
    `--${boundary}`,
    `Content-Type: application/json; name="${fileName}"`,
    `Content-Disposition: attachment; filename="${fileName}"`,
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(payloadJson),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: toBase64Url(rawMime) }),
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Gmail. يرجى إعادة تسجيل الدخول والمحاولة.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail send failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  return (await res.json()) as { id: string };
}

/**
 * Local JSON backup download & parser for offline/manual restore.
 */
export function exportBackupJsonFile(state: AppState): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `Precise_Engineering_Backup_${stamp}.json`;
  const payload = JSON.stringify(
    {
      app: 'Precise Engineering Co.',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

export function parseBackupJson(rawText: string): AppState {
  const parsed = JSON.parse(rawText);
  const candidate = parsed?.data ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.projects)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو تالف.');
  }
  return candidate as AppState;
}

/* ==================== Google Sheets API v4 Integration ==================== */

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

/**
 * List Google Spreadsheets created or opened by this app (drive.file + spreadsheets scopes).
 */
export async function listGoogleSpreadsheets(): Promise<GoogleSpreadsheetSummary[]> {
  const token = await ensureToken();
  const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime,webViewLink)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Sheets. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to list Google Spreadsheets (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as { files?: GoogleSpreadsheetSummary[] };
  return json.files || [];
}

/**
 * Fetch spreadsheet metadata dynamically (properties.title + sheets.properties) so we NEVER hardcode "Sheet1".
 */
export async function getSpreadsheetMetadata(spreadsheetIdOrUrl: string): Promise<SpreadsheetMetadata> {
  const token = await ensureToken();
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('يرجى إدخال معرف أو رابط جدول Google Sheets صحيح.');
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,index)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Sheets. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to load spreadsheet metadata (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string; index?: number } }>;
  };

  return {
    spreadsheetId: json.spreadsheetId,
    title: json.properties?.title || spreadsheetId,
    sheets: (json.sheets || []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title || `Sheet${idx + 1}`,
      index: s.properties?.index ?? idx,
    })),
  };
}

/**
 * Read values from a specific tab discovered via getSpreadsheetMetadata.
 */
export async function readGoogleSheetRange(
  spreadsheetIdOrUrl: string,
  sheetTitle: string,
  spreadsheetTitle = '',
  cellRange = 'A1:Z200'
): Promise<SheetReadResult> {
  const token = await ensureToken();
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  const safeSheetName = sheetTitle.replace(/'/g, "''");
  const fullRange = `'${safeSheetName}'!${cellRange}`;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(fullRange)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Sheets. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to read sheet values (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as { range?: string; values?: string[][] };
  return {
    spreadsheetTitle: spreadsheetTitle || spreadsheetId,
    sheetTitle,
    range: json.range || fullRange,
    values: json.values || [],
  };
}

/**
 * Append rows to a specific Google Sheet tab.
 */
export async function appendRowsToGoogleSheet(
  spreadsheetIdOrUrl: string,
  sheetTitle: string,
  rows: Array<Array<string | number>>
): Promise<{ updatedRange: string; updatedRows: number }> {
  const token = await ensureToken();
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  const safeSheetName = sheetTitle.replace(/'/g, "''");
  const targetRange = `'${safeSheetName}'!A1`;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(targetRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: rows,
    }),
  });

  if (res.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Sheets. يرجى إعادة تسجيل الدخول.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to append rows (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    updates?: { updatedRange?: string; updatedRows?: number };
  };
  return {
    updatedRange: json.updates?.updatedRange || targetRange,
    updatedRows: json.updates?.updatedRows ?? rows.length,
  };
}

/**
 * Create a structured multi-tab Google Spreadsheet with all Precise Engineering Co. data.
 */
export async function exportAppStateToGoogleSheet(
  state: AppState,
  customTitle?: string
): Promise<SheetExportResult> {
  const token = await ensureToken();
  const stamp = new Date().toISOString().slice(0, 10);
  const title = (customTitle || `Precise Engineering Co. — Ledger (${stamp})`).trim();
  const projectMap = new Map(state.projects.map((p) => [p.id, p.name]));

  const tabTitles = ['Projects', 'Payments', 'Expenses', 'Purchases', 'Labor', 'BOQ Items'];

  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: tabTitles.map((tabName, index) => ({
        properties: { title: tabName, index },
      })),
    }),
  });

  if (createRes.status === 401) {
    memoryAccessToken = null;
    throw new Error('انتهت جلسة Google Sheets. يرجى إعادة تسجيل الدخول والمحاولة.');
  }
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Google Sheets creation failed (${createRes.status}): ${errText.slice(0, 180)}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
  };

  const projectRows: Array<Array<string | number>> = [
    ['Project ID', 'Project Name', 'Client', 'Location', 'Status', 'Progress (%)', 'Budget (EGP)', 'Income / Payments (EGP)', 'Total Expenses (EGP)', 'Net Cashflow (EGP)', 'Man-Days'],
    ...state.projects.map((p) => {
      const fin = calculateProjectFinancials(
        p.id,
        p.budget,
        state.purchases,
        state.attendance,
        state.workers,
        state.shifts,
        state.expenses,
        state.payments
      );
      return [
        p.id,
        p.name,
        p.client,
        p.location,
        p.status,
        p.progress,
        p.budget,
        fin.paymentsReceived,
        fin.totalSpent,
        fin.netBalance,
        fin.manDays,
      ];
    }),
  ];

  const paymentRows: Array<Array<string | number>> = [
    ['Voucher No', 'Date', 'Project', 'Payer', 'Method', 'Amount (EGP)', 'Reference', 'Notes'],
    ...state.payments.map((pay) => [
      pay.voucherNo,
      pay.date,
      projectMap.get(pay.projectId) || pay.projectId,
      pay.payer,
      pay.method,
      pay.amount,
      pay.reference || '',
      pay.notes || '',
    ]),
  ];

  const expenseRows: Array<Array<string | number>> = [
    ['Date', 'Project', 'Type', 'Sub-Category', 'Title', 'Method', 'Amount (EGP)', 'Paid By'],
    ...state.expenses.map((exp) => [
      exp.date,
      projectMap.get(exp.projectId) || exp.projectId || 'General',
      exp.type,
      exp.subCategory,
      exp.title,
      exp.method,
      exp.amount,
      exp.paidBy || '',
    ]),
  ];

  const purchaseRows: Array<Array<string | number>> = [
    ['Date', 'Project', 'Category', 'Item', 'Supplier', 'Unit', 'Qty', 'Unit Price (EGP)', 'Total (EGP)', 'Paid'],
    ...state.purchases.map((pur) => [
      pur.date,
      projectMap.get(pur.projectId) || pur.projectId,
      pur.category,
      pur.itemName,
      pur.supplier,
      pur.unit,
      pur.qty,
      pur.unitPrice,
      purchaseTotal(pur),
      pur.paid ? 'Paid' : 'Pending',
    ]),
  ];

  const laborRows: Array<Array<string | number>> = [
    ['Worker ID', 'Name', 'Trade', 'Phone', 'Daily Rate (EGP)', 'Default Shift'],
    ...state.workers.map((w) => [w.id, w.name, w.trade, w.phone, w.dailyRate, w.defaultShiftId]),
  ];

  const boqRows: Array<Array<string | number>> = [
    ['Category', 'Arabic Name', 'English Name', 'Unit', 'Price (EGP)'],
    ...state.items.map((it) => [it.category, it.nameAr, it.nameEn, it.unit, it.price]),
  ];

  const valueRanges = [
    { range: `'Projects'!A1`, values: projectRows },
    { range: `'Payments'!A1`, values: paymentRows },
    { range: `'Expenses'!A1`, values: expenseRows },
    { range: `'Purchases'!A1`, values: purchaseRows },
    { range: `'Labor'!A1`, values: laborRows },
    { range: `'BOQ Items'!A1`, values: boqRows },
  ];

  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueRanges,
      }),
    }
  );

  if (!batchRes.ok) {
    const errText = await batchRes.text();
    throw new Error(`Google Sheet created, but data write failed (${batchRes.status}): ${errText.slice(0, 180)}`);
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title,
    sheetCount: tabTitles.length,
  };
}

/**
 * Parse rows read from a Google Sheet tab into BOQ ConstructionItem entries.
 * Supports either 5-col export format [Category, NameAr, NameEn, Unit, Price]
 * or generic 3-4 col format [Name/Item, Unit, Price] / [Category, Name, Unit, Price].
 */
export function parseBoqItemsFromSheetRows(rows: string[][]): ConstructionItem[] {
  if (!rows || rows.length === 0) return [];
  const items: ConstructionItem[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].map((c) => String(c ?? '').trim());
    if (row.every((c) => !c)) continue;

    // Skip likely header row
    if (i === 0) {
      const joined = row.join(' ').toLowerCase();
      if (
        joined.includes('price') ||
        joined.includes('category') ||
        joined.includes('السعر') ||
        joined.includes('البند') ||
        joined.includes('اسم')
      ) {
        continue;
      }
    }

    if (row.length >= 5) {
      const priceNum = Number(row[4].replace(/[^\d.-]/g, ''));
      if (!row[1] && !row[2]) continue;
      items.push({
        id: uid('sh_it'),
        category: row[0] || 'Google Sheets',
        nameAr: row[1] || row[2],
        nameEn: row[2] || row[1],
        unit: row[3] || 'وحدة',
        price: Number.isFinite(priceNum) ? Math.max(0, priceNum) : 0,
      });
    } else if (row.length >= 4) {
      const priceNum = Number(row[3].replace(/[^\d.-]/g, ''));
      if (!row[1]) continue;
      items.push({
        id: uid('sh_it'),
        category: row[0] || 'Google Sheets',
        nameAr: row[1],
        nameEn: row[1],
        unit: row[2] || 'وحدة',
        price: Number.isFinite(priceNum) ? Math.max(0, priceNum) : 0,
      });
    } else if (row.length >= 2) {
      const priceNum = Number((row[2] || '0').replace(/[^\d.-]/g, ''));
      items.push({
        id: uid('sh_it'),
        category: 'Google Sheets',
        nameAr: row[0],
        nameEn: row[0],
        unit: row[1] || 'وحدة',
        price: Number.isFinite(priceNum) ? Math.max(0, priceNum) : 0,
      });
    }
  }

  return items;
}
