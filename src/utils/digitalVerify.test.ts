import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoiceVerificationUrl,
  buildVoucherVerificationUrl,
  parseVerificationSearch,
} from './digitalVerify.ts';
import type { InvoiceDoc, VoucherPayload } from '../types.ts';

const SAMPLE_SETTINGS = {
  brandName: 'Precise Engineering Co.',
  brandSubtitle: 'Arch. Loai Hussien Dirar',
  companyPhone: '01070317280',
  companyEmail: 'Loai171@gmail.com',
};

test('buildVoucherVerificationUrl & parseVerificationSearch round-trip Arabic + English voucher accurately', () => {
  const voucher: VoucherPayload = {
    id: 'pay_test_1',
    kind: 'receipt',
    voucherNo: 'RV-2026-001',
    date: '2026-11-29',
    projectId: 'p1',
    partyName: 'مجموعة النيل للتطوير العقاري',
    amount: 125500.5,
    method: 'تحويل بنكي / InstaPay',
    reference: 'IPN-998811',
    purpose: 'دفعة أولى من مستخلص الأعمال المدنية',
    statusLabel: 'معتمد',
  };

  const { url, verifyCode } = buildVoucherVerificationUrl(
    voucher,
    'برج النخيل الإداري',
    SAMPLE_SETTINGS,
    'https://precise.example.com'
  );

  assert.ok(url.startsWith('https://precise.example.com/?verify=voucher&data='));
  assert.match(verifyCode, /^PEC-[0-9A-F]{8}$/);

  const parsedUrl = new URL(url);
  const parsed = parseVerificationSearch(parsedUrl.search);
  assert.ok(parsed && parsed.valid && parsed.kind === 'voucher');
  assert.equal(parsed.verifyCode, verifyCode);
  assert.equal(parsed.snapshot.no, 'RV-2026-001');
  assert.equal(parsed.snapshot.pty, 'مجموعة النيل للتطوير العقاري');
  assert.equal(parsed.snapshot.amt, 125500.5);
  assert.equal(parsed.snapshot.prj, 'برج النخيل الإداري');
});

test('buildInvoiceVerificationUrl & parseVerificationSearch round-trip zero-tax invoice & cap large line lists safely', () => {
  const manyItems = Array.from({ length: 14 }, (_, idx) => ({
    id: `li_${idx + 1}`,
    desc: `بند هندسي رقم ${idx + 1}`,
    unit: 'م2',
    qty: 10,
    price: 500,
  }));

  const invoice: InvoiceDoc = {
    id: 'inv_1',
    number: 'PEC-2026-009',
    docType: 'certificate',
    projectId: 'p1',
    date: '2026-11-29',
    clientName: 'شركة الرواد للاستثمار',
    clientPhone: '01011223344',
    clientAddress: 'التجمع الخامس',
    notes: 'صافي بدون ضرائب',
    items: manyItems,
    showSignatureOnPrint: true,
    showStampOnPrint: true,
    updatedAt: 1700000000000,
  };

  const { url, verifyCode } = buildInvoiceVerificationUrl(
    invoice,
    'فيلا التجمع الخامس',
    SAMPLE_SETTINGS,
    'https://precise.example.com'
  );

  assert.ok(url.length < 1900, `QR URL should remain compact (<1900 chars), got ${url.length}`);
  const parsed = parseVerificationSearch(new URL(url).search);
  assert.ok(parsed && parsed.valid && parsed.kind === 'invoice');
  assert.equal(parsed.verifyCode, verifyCode);
  assert.equal(parsed.snapshot.no, 'PEC-2026-009');
  assert.equal(parsed.snapshot.tot, 70000);
  assert.equal(parsed.snapshot.cnt, 14);
  assert.equal(parsed.snapshot.it.length, 10);
  assert.equal(parsed.snapshot.more, 4);
});

test('parseVerificationSearch rejects tampered voucher payload', () => {
  const voucher: VoucherPayload = {
    id: 'pay_test_2',
    kind: 'receipt',
    voucherNo: 'RV-2026-002',
    date: '2026-11-29',
    projectId: 'p1',
    partyName: 'عميل تجريبي',
    amount: 5000,
    method: 'كاش',
  };
  const { snapshot } = buildVoucherVerificationUrl(
    voucher,
    'مشروع أ',
    SAMPLE_SETTINGS,
    'https://precise.example.com'
  );
  // Tamper with amount without recomputing checksum
  const tampered = { ...snapshot, amt: 999999 };
  const tamperedB64 = Buffer.from(JSON.stringify(tampered), 'utf8').toString('base64url');
  const parsed = parseVerificationSearch(`?verify=voucher&data=${tamperedB64}`);
  assert.ok(parsed && !parsed.valid);
  assert.equal(parsed.reason, 'tampered');
});
