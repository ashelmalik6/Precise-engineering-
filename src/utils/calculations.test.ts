import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  analyzeItemPriceVariance,
  attendanceCost,
  buildExpenseAnalytics,
  buildFinancialHealthData,
  calculateInvoiceSubtotal,
  calculateProjectFinancials,
  evaluateConcreteClimateRisk,
  evaluateContractorAlerts,
  evaluateProjectPerformance,
  formatCountdown,
  formatLiveDuration,
  getNextSequenceCode,
  numberToWordsEGP,
  purchaseTotal,
} from './calculations';

test('calculateInvoiceSubtotal sums quantities * prices strictly with ZERO tax', () => {
  const subtotal = calculateInvoiceSubtotal([
    { qty: 10, price: 38500 },
    { qty: 25, price: 320 },
    { qty: 2.5, price: 1000 },
  ]);
  assert.equal(subtotal, 395500);
});

test('attendanceCost calculates base wage + shift premium + 1.5x overtime accurately', () => {
  // Base 400 EGP/day, 20% night premium, 8 regular hrs, 2 overtime hrs:
  // Regular = 400 * 1.2 * (8/8) = 480
  // OT = 2 * ((400 / 8) * 1.5) = 2 * 75 = 150
  // Total = 630
  const cost = attendanceCost(
    { present: true, hours: 8, overtimeHours: 2 },
    { dailyRate: 400 },
    { premiumPct: 20 }
  );
  assert.equal(cost, 630);

  // Absent worker always costs 0
  const absentCost = attendanceCost(
    { present: false, hours: 8, overtimeHours: 2 },
    { dailyRate: 400 },
    { premiumPct: 20 }
  );
  assert.equal(absentCost, 0);
});

test('formatLiveDuration computes exact days, hours, minutes, seconds', () => {
  const start = 1_700_000_000_000;
  // + 2 days, 3 hours, 4 minutes, 5 seconds
  const deltaMs = (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000;
  const res = formatLiveDuration(start, null, start + deltaMs, 'en');
  assert.equal(res.days, 2);
  assert.equal(res.hours, 3);
  assert.equal(res.minutes, 4);
  assert.equal(res.seconds, 5);
  assert.equal(res.compact, '2d 03:04:05');

  // Completed project freezes at endTimestamp
  const frozen = formatLiveDuration(start, start + 3661_000, start + deltaMs, 'en');
  assert.equal(frozen.hours, 1);
  assert.equal(frozen.minutes, 1);
  assert.equal(frozen.seconds, 1);
});

test('formatCountdown returns HH:MM:SS and clamps at 00:00:00', () => {
  assert.equal(formatCountdown(10_000 + 6 * 3600 * 1000, 10_000), '06:00:00');
  assert.equal(formatCountdown(500, 10_000), '00:00:00');
});

test('evaluateProjectPerformance rewards on-budget completion and penalizes overrun', () => {
  const great = evaluateProjectPerformance(
    { budget: 1_000_000, progress: 100, status: 'completed' },
    900_000
  );
  assert.ok(great.score >= 88, `Expected >= 88, got ${great.score}`);

  const overrun = evaluateProjectPerformance(
    { budget: 100_000, progress: 40, status: 'active' },
    160_000
  );
  assert.ok(overrun.score < 55, `Expected < 55, got ${overrun.score}`);
});

test('calculateProjectFinancials aggregates purchases, labor, expenses, payments & man-days', () => {
  assert.equal(purchaseTotal({ qty: 4, unitPrice: 1250 }), 5000);

  const financials = calculateProjectFinancials(
    'p1',
    100_000,
    [{ id: 'pu1', projectId: 'p1', category: 'steel', itemName: 'Steel', supplier: 'Ezz', unit: 'Ton', qty: 1, unitPrice: 38000, date: '2026-01-10', paid: true, createdAt: 1 }],
    [
      { id: 'a1', date: '2026-01-10', projectId: 'p1', workerId: 'w1', shiftId: 's1', present: true, hours: 8, overtimeHours: 0 },
      { id: 'a2', date: '2026-01-10', projectId: 'p1', workerId: 'w2', shiftId: 's1', present: true, hours: 8, overtimeHours: 0 },
      { id: 'a3', date: '2026-01-11', projectId: 'p1', workerId: 'w1', shiftId: 's1', present: true, hours: 8, overtimeHours: 0 },
    ],
    [
      { id: 'w1', name: 'Ali', trade: 'Mason', phone: '', dailyRate: 500, defaultShiftId: 's1' },
      { id: 'w2', name: 'Omar', trade: 'Helper', phone: '', dailyRate: 300, defaultShiftId: 's1' },
    ],
    [{ id: 's1', nameAr: 'نهاري', nameEn: 'Day', startTime: '08:00', endTime: '16:00', hours: 8, premiumPct: 0 }],
    [{ id: 'e1', projectId: 'p1', type: 'operational', subCategory: 'transport', title: 'Fuel', amount: 2000, date: '2026-01-10', method: 'cash', createdAt: 1 }],
    [{ id: 'pay1', voucherNo: 'RV-2026-001', projectId: 'p1', payer: 'Client', amount: 60000, date: '2026-01-12', method: 'bank', receiptData: 'data:image/png;base64,abc', receiptName: 'r.png', receiptType: 'image/png', createdAt: 1 }]
  );

  assert.equal(financials.purchases, 38000);
  assert.equal(financials.labor, 1300);
  assert.equal(financials.expenses, 2000);
  assert.equal(financials.totalSpent, 41300);
  assert.equal(financials.paymentsReceived, 60000);
  assert.equal(financials.netBalance, 18700);
  assert.equal(financials.workingDays, 2);
  assert.equal(financials.manDays, 3);
});

test('buildFinancialHealthData compares total project income vs expenses accurately', () => {
  const summary = buildFinancialHealthData(
    [
      {
        id: 'p1',
        name: 'Tower A — Concrete & Finishing',
        client: 'Client A',
        location: 'Cairo',
        budget: 500_000,
        startDate: '2026-01-01',
        startTimestamp: 1_700_000_000_000,
        status: 'active',
        progress: 50,
        createdAt: 1,
      },
    ],
    [{ id: 'pu1', projectId: 'p1', category: 'steel', itemName: 'Steel', supplier: 'Ezz', unit: 'Ton', qty: 2, unitPrice: 38000, date: '2026-01-05', paid: true, createdAt: 1 }],
    [{ id: 'a1', date: '2026-01-05', projectId: 'p1', workerId: 'w1', shiftId: 's1', present: true, hours: 8, overtimeHours: 0 }],
    [{ id: 'w1', name: 'Ali', trade: 'Mason', phone: '', dailyRate: 500, defaultShiftId: 's1' }],
    [{ id: 's1', nameAr: 'نهاري', nameEn: 'Day', startTime: '08:00', endTime: '16:00', hours: 8, premiumPct: 0 }],
    [
      { id: 'e1', projectId: 'p1', type: 'operational', subCategory: 'site', title: 'Crane', amount: 3500, date: '2026-01-06', method: 'cash', createdAt: 1 },
      { id: 'e2', projectId: 'general', type: 'admin', subCategory: 'office', title: 'Office Rent', amount: 5000, date: '2026-01-07', method: 'cash', createdAt: 1 },
    ],
    [{ id: 'pay1', voucherNo: 'RV-1', projectId: 'p1', payer: 'Client A', amount: 150_000, date: '2026-01-10', method: 'bank', receiptData: 'data:image/png;base64,x', receiptName: 'r.png', receiptType: 'image/png', createdAt: 1 }],
    'en'
  );

  assert.equal(summary.items.length, 2);
  assert.equal(summary.items[0].income, 150_000);
  assert.equal(summary.items[0].expenses, 80_000);
  assert.equal(summary.items[0].net, 70_000);
  assert.equal(summary.items[1].id, 'general');
  assert.equal(summary.items[1].expenses, 5_000);
  assert.equal(summary.totalIncome, 150_000);
  assert.equal(summary.totalExpenses, 85_000);
  assert.equal(summary.netCashflow, 65_000);
});

test('numberToWordsEGP formats Arabic Tafqeet and English legal words accurately', () => {
  const arWhole = numberToWordsEGP(350_000, 'ar');
  assert.equal(arWhole, 'فقط ثلاثمائة وخمسون ألف جنيهاً مصرياً لا غير');

  const arDecimal = numberToWordsEGP(1250.5, 'ar');
  assert.equal(arDecimal, 'فقط ألف ومائتان وخمسون جنيهاً مصرياً وخمسون قرشاً لا غير');

  const enWhole = numberToWordsEGP(350_000, 'en');
  assert.equal(enWhole, 'Three Hundred Fifty Thousand Egyptian Pounds Only');

  const enDecimal = numberToWordsEGP(42.25, 'en');
  assert.equal(enDecimal, 'Forty-Two Egyptian Pounds and Twenty-Five Piasters Only');
});

test('getNextSequenceCode avoids collisions after deletions', () => {
  assert.equal(getNextSequenceCode([], 'RV', '2026'), 'RV-2026-001');
  assert.equal(
    getNextSequenceCode(['RV-2026-001', 'RV-2026-004'], 'RV', '2026'),
    'RV-2026-005'
  );
  assert.equal(
    getNextSequenceCode(['RV-2025-009', 'PV-2026-003'], 'RV', '2026'),
    'RV-2026-001'
  );
});

test('evaluateConcreteClimateRisk classifies ideal, hot-windy, and stormy site conditions accurately', () => {
  const ideal = evaluateConcreteClimateRisk({
    tempC: 24,
    humidityPct: 55,
    windKmh: 12,
    rainMm: 0,
  });
  assert.equal(ideal.level, 'safe');
  assert.equal(ideal.craneSafe, true);
  assert.equal(ideal.coatingSafe, true);

  const criticalHot = evaluateConcreteClimateRisk({
    tempC: 41,
    humidityPct: 18,
    windKmh: 38,
    rainMm: 0,
  });
  assert.equal(criticalHot.level, 'critical');
  assert.ok(criticalHot.evaporationRateKgM2Hr >= 0.8);

  const highWindRain = evaluateConcreteClimateRisk({
    tempC: 20,
    humidityPct: 90,
    windKmh: 54,
    rainMm: 4.5,
  });
  assert.equal(highWindRain.level, 'critical');
  assert.equal(highWindRain.craneSafe, false);
  assert.equal(highWindRain.coatingSafe, false);
});

test('analyzeItemPriceVariance detects critical price hikes, competitive drops, warnings, and aligned items', () => {
  // Market price jumped +15% -> critical higher variance
  const hike = analyzeItemPriceVariance(1000, 1150, 10);
  assert.equal(hike.direction, 'higher');
  assert.equal(hike.severity, 'critical');
  assert.equal(hike.signedPct, 15);
  assert.equal(hike.diffAmount, 150);

  // Market price dropped -12% -> critical lower variance (opportunity to cut competitive quote)
  const drop = analyzeItemPriceVariance(1000, 880, 10);
  assert.equal(drop.direction, 'lower');
  assert.equal(drop.severity, 'critical');
  assert.equal(drop.signedPct, -12);
  assert.equal(drop.absPct, 12);

  // Market price moved +6% with 10% threshold -> warning
  const warn = analyzeItemPriceVariance(1000, 1060, 10);
  assert.equal(warn.severity, 'warning');

  // Market price moved +2% -> aligned
  const aligned = analyzeItemPriceVariance(1000, 1020, 10);
  assert.equal(aligned.severity, 'aligned');
  assert.equal(aligned.direction, 'higher');
});

test('buildExpenseAnalytics groups expenses accurately by categories and by daily/monthly dates', () => {
  const sample = [
    { id: 'e1', projectId: 'p1', type: 'operational' as const, subCategory: 'transport', title: 'Fuel 1', amount: 4000, date: '2026-10-12', method: 'cash', createdAt: 1 },
    { id: 'e2', projectId: 'p1', type: 'admin' as const, subCategory: 'permits', title: 'Prints', amount: 2000, date: '2026-10-12', method: 'bank', createdAt: 2 },
    { id: 'e3', projectId: 'p2', type: 'operational' as const, subCategory: 'transport', title: 'Fuel 2', amount: 3000, date: '2026-11-03', method: 'cash', createdAt: 3 },
    { id: 'e4', projectId: '', type: 'admin' as const, subCategory: 'office_rent', title: 'Rent', amount: 1000, date: '2026-11-18', method: 'bank', createdAt: 4 },
  ];

  const resolver = (_t: 'admin' | 'operational', sub: string) => sub;

  const daily = buildExpenseAnalytics(sample, resolver, 'daily');
  assert.equal(daily.totalAmount, 10000);
  assert.equal(daily.operationalTotal, 7000);
  assert.equal(daily.adminTotal, 3000);
  assert.equal(daily.byCategory.length, 3);
  assert.equal(daily.byCategory[0].subCategory, 'transport');
  assert.equal(daily.byCategory[0].total, 7000);
  assert.equal(daily.byCategory[0].sharePct, 70);
  assert.equal(daily.byDate.length, 3);
  assert.equal(daily.byDate[0].dateKey, '2026-10-12');
  assert.equal(daily.byDate[0].operational, 4000);
  assert.equal(daily.byDate[0].admin, 2000);
  assert.equal(daily.byDate[0].total, 6000);

  const monthly = buildExpenseAnalytics(sample, resolver, 'monthly');
  assert.equal(monthly.byDate.length, 2);
  assert.equal(monthly.byDate[0].dateKey, '2026-10');
  assert.equal(monthly.byDate[0].total, 6000);
  assert.equal(monthly.byDate[1].dateKey, '2026-11');
  assert.equal(monthly.byDate[1].total, 4000);

  const empty = buildExpenseAnalytics([], resolver, 'daily');
  assert.equal(empty.totalAmount, 0);
  assert.equal(empty.byCategory.length, 0);
  assert.equal(empty.byDate.length, 0);
  assert.equal(empty.topCategory, null);
});

test('evaluateContractorAlerts and addDaysISO track expired, critical, upcoming, and active contracts/supplies', () => {
  assert.equal(addDaysISO('2026-11-29', 30), '2026-12-29');
  assert.equal(addDaysISO('2026-11-29', -5), '2026-11-24');

  const summary = evaluateContractorAlerts(
    [
      {
        id: 'c1',
        name: 'Steel Subcontractor',
        role: 'Contractor',
        specialty: 'Rebar',
        phone: '01000000001',
        email: '',
        contractEndDate: '2026-11-25', // expired (-4 days)
        supplyEndDate: '2026-12-03', // critical (+4 days)
        alertDaysBefore: 14,
      },
      {
        id: 'c2',
        name: 'Cement Supplier',
        role: 'Supplier',
        specialty: 'Cement',
        phone: '01000000002',
        email: '',
        supplyEndDate: '2026-12-10', // upcoming (+11 days <= 14)
        alertDaysBefore: 14,
      },
      {
        id: 'c3',
        name: 'MEP Partner',
        role: 'Contractor',
        specialty: 'MEP',
        phone: '01000000003',
        email: '',
        contractEndDate: '2027-02-15', // active (+78 days)
        alertDaysBefore: 14,
      },
      {
        id: 'c4',
        name: 'Consultant No Dates',
        role: 'Consultant',
        specialty: 'Arch',
        phone: '01000000004',
        email: '',
      },
    ],
    '2026-11-29'
  );

  assert.equal(summary.expiredCount, 1);
  assert.equal(summary.criticalCount, 1);
  assert.equal(summary.upcomingCount, 1);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.urgentCount, 3);
  assert.equal(summary.alerts[0].severity, 'expired');
  assert.equal(summary.alerts[0].daysRemaining, -4);
  assert.equal(summary.alerts[1].severity, 'critical');
  assert.equal(summary.alerts[1].kind, 'supply');
  assert.equal(summary.worstSeverityByContractor['c1'], 'expired');
  assert.equal(summary.worstSeverityByContractor['c2'], 'upcoming');
  assert.equal(summary.worstSeverityByContractor['c3'], 'active');
  assert.equal(summary.worstSeverityByContractor['c4'], undefined);
});



