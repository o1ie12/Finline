/**
 * The one pay slip (lib/payroll/payslip.ts) against the official tables:
 * 勞保局's 保險費分擔金額表 (30-day column, employee) and 健保署's 負擔金額表
 * (本人), at each bracket edge (fix/pre-pilot Phase 2), for 2026 and for
 * 2027 (master fix spec A1). Every case names its date: the default is the
 * real clock, which would make these tests change on 2027-01-01.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HEALTH_EMPLOYEE_PREMIUM,
  HEALTH_LEVELS,
  LABOR_EMPLOYEE_PREMIUM,
  LABOR_EMPLOYEE_PREMIUM_2027,
  PAYROLL_2027,
  PENSION_LEVELS,
  PENSION_LEVELS_2027,
  minimumWage,
  payrollYear,
  taipeiYear,
} from "@/lib/payroll/brackets";
import { netPay, payslipFor } from "@/lib/payroll/payslip";
import { jobPayslip, payableGross } from "@/lib/lifeGame/payroll";

const Y2026 = "2026/08";
const Y2027 = "2027-01-01T09:00:00+08:00";

// gross, 勞保 insured, 勞保自付, 健保 insured, 健保自付, 勞退 月提繳工資
const cases: number[][] = [
  [29_500, 29_500, 738, 29_500, 458, 29_500],
  [29_501, 30_300, 758, 30_300, 470, 30_300],
  [33_300, 33_300, 833, 33_300, 516, 33_300],
  [33_301, 34_800, 870, 34_800, 540, 34_800],
  [34_000, 34_800, 870, 34_800, 540, 34_800],
  [34_800, 34_800, 870, 34_800, 540, 34_800],
  [34_801, 36_300, 908, 36_300, 563, 36_300],
  [45_800, 45_800, 1_145, 45_800, 710, 45_800],
  // 勞保 stops at 45,800; 健保 and 勞退 go on.
  [60_000, 45_800, 1_145, 60_800, 943, 60_800],
];

for (const [gross, laborInsured, labor, healthInsured, health, wage] of cases) {
  test(`2026 payslip at NT$${gross.toLocaleString("en-US")}`, () => {
    const p = payslipFor(gross, { on: Y2026 });
    assert.equal(p.laborInsured, laborInsured);
    assert.equal(p.labor, labor);
    assert.equal(p.healthInsured, healthInsured);
    assert.equal(p.health, health);
    assert.equal(p.pensionWage, wage);
    assert.equal(p.pensionSelf, 0);
    assert.equal(p.pensionEmployer, Math.round(wage * 0.06));
    assert.equal(p.net, gross - labor - health);
    assert.equal(netPay(gross, Y2026), p.net);
    assert.equal(p.year, 2026);
  });
}

test("a document dated 2026/08 keeps 2026's rules: NT$34,000 is 勞保 870 and 健保 540, so 實發 32,590", () => {
  const p = payslipFor(34_000, { on: "2026/08" });
  assert.deepEqual([p.labor, p.health, p.net], [870, 540, 32_590]);
});

test("part-time: 11,100 and 12,540 brackets, then the below-minimum ones, 健保 with the parents", () => {
  const opts = { partTime: true, healthWithParents: true, on: Y2026 } as const;
  assert.deepEqual([payslipFor(7_840, opts).laborInsured, payslipFor(7_840, opts).labor], [11_100, 277]);
  assert.deepEqual([payslipFor(11_100, opts).laborInsured, payslipFor(11_101, opts).laborInsured], [11_100, 12_540]);
  assert.equal(payslipFor(12_540, opts).labor, 313);
  assert.equal(payslipFor(12_541, opts).laborInsured, 13_500);
  assert.equal(payslipFor(15_680, opts).laborInsured, 15_840);
  assert.equal(payslipFor(28_590, opts).laborInsured, 28_590);
  assert.equal(payslipFor(28_591, opts).laborInsured, 29_500);
  assert.equal(payslipFor(7_840, opts).health, 0);
  // Without the part-time option a low wage is on level 1.
  assert.equal(payslipFor(7_840, { on: Y2026 }).laborInsured, 29_500);
});

test("勞退自提 is a share of the 月提繳工資 bracket, capped at 6%", () => {
  assert.equal(payslipFor(34_000, { pensionRate: 0.06, on: Y2026 }).pensionSelf, Math.round(34_800 * 0.06));
  assert.equal(payslipFor(34_000, { pensionRate: 0.2, on: Y2026 }).pensionRate, 0.06);
});

test("the tables are the official ones: sizes, order and the rates behind them", () => {
  assert.equal(HEALTH_LEVELS.length, 58);
  assert.equal(HEALTH_EMPLOYEE_PREMIUM.length, 58);
  assert.equal(PENSION_LEVELS.length, 62);
  for (const t of [HEALTH_LEVELS, PENSION_LEVELS]) for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1]);
  // 健保署's 本人 column is the 投保金額 × 5.17% × 30%, rounded.
  HEALTH_LEVELS.forEach((level, i) => assert.equal(HEALTH_EMPLOYEE_PREMIUM[i], Math.round(level * 0.0517 * 0.3), `level ${i + 1}`));
  // 勞保局's employee share is 普通事故 11.5% and 就業保險 1% at 20%, each rounded.
  for (const [w, amount] of Object.entries(LABOR_EMPLOYEE_PREMIUM)) {
    const insured = Number(w);
    assert.equal(amount, Math.round(insured * 0.115 * 0.2) + Math.round(insured * 0.01 * 0.2), `勞保 ${insured}`);
  }
});

// --- 2027 (民國116年), in force 2027-01-01 ---------------------------------------

// gross, 勞保 insured, 勞保自付, 健保 insured, 健保自付, 勞退 月提繳工資
const cases2027: number[][] = [
  // The lowest bracket is the new minimum wage, 30,900.
  [30_900, 30_900, 804, 31_800, 493, 30_900],
  [30_901, 31_800, 827, 31_800, 493, 31_800],
  [34_000, 34_800, 905, 34_800, 540, 34_800],
  [34_800, 34_800, 905, 34_800, 540, 34_800],
  [34_801, 36_300, 944, 36_300, 563, 36_300],
  // The top 勞保 bracket.
  [45_800, 45_800, 1_191, 45_800, 710, 45_800],
  [60_000, 45_800, 1_191, 60_800, 943, 60_800],
];

for (const [gross, laborInsured, labor, healthInsured, health, wage] of cases2027) {
  test(`2027 payslip at NT$${gross.toLocaleString("en-US")}`, () => {
    const p = payslipFor(gross, { on: Y2027 });
    assert.equal(p.year, 2027);
    assert.equal(p.laborInsured, laborInsured);
    assert.equal(p.labor, labor);
    assert.equal(p.healthInsured, healthInsured);
    assert.equal(p.health, health);
    assert.equal(p.pensionWage, wage);
    assert.equal(p.pensionEmployer, Math.round(wage * 0.06));
    assert.equal(p.net, gross - labor - health);
  });
}

test("2027 part-time: 11,100 and 12,540, then the 16 below-minimum brackets up to 29,500", () => {
  const opts = { partTime: true, healthWithParents: true, on: Y2027 } as const;
  // 40 hours at NT$205 = 8,200.
  assert.deepEqual([payslipFor(8_200, opts).laborInsured, payslipFor(8_200, opts).labor], [11_100, 288]);
  assert.deepEqual([payslipFor(12_540, opts).laborInsured, payslipFor(12_540, opts).labor], [12_540, 326]);
  assert.equal(payslipFor(16_400, opts).labor, 429);
  // 29,500 is now a below-minimum bracket; above it and under 30,900 is level 1.
  assert.deepEqual([payslipFor(29_500, opts).laborInsured, payslipFor(29_500, opts).labor], [29_500, 767]);
  assert.deepEqual([payslipFor(29_501, opts).laborInsured, payslipFor(29_501, opts).labor], [30_900, 804]);
});

test("the year switches at midnight in Taipei, and a document's month picks its own year", () => {
  assert.equal(taipeiYear("2026-12-31T15:59:59Z"), 2026);
  assert.equal(taipeiYear("2026-12-31T16:00:00Z"), 2027);
  assert.equal(taipeiYear("2026/08"), 2026);
  assert.equal(taipeiYear("2027-03"), 2027);
  assert.equal(payrollYear("2025/06").year, 2026); // before the first table: the oldest one
  assert.equal(payrollYear("2031/01").year, 2027); // after the last: the newest one
  assert.deepEqual(minimumWage("2026/12"), { monthly: 29_500, hourly: 196, year: 2026 });
  assert.deepEqual(minimumWage(Y2027), { monthly: 30_900, hourly: 205, year: 2027 });
  assert.equal(netPay(34_000, "2026/08"), 32_590);
  assert.equal(netPay(34_000, "2027/01"), 32_555);
});

test("人生 pays on the day played: a 30,000 job is paid at least 2027's minimum from 2027-01-01", () => {
  assert.equal(payableGross(30_000, "2026-12-31T12:00:00+08:00"), 30_000);
  assert.equal(payableGross(30_000, Y2027), 30_900);
  assert.equal(payableGross(36_000, Y2027), 36_000);
  const slip = jobPayslip(30_000, 0, Y2027);
  assert.deepEqual([slip.gross, slip.labor, slip.year], [30_900, 804, 2027]);
});

test("2027 tables: sizes, order, and the 12% + 1% rates behind the 勞保 shares", () => {
  assert.equal(PENSION_LEVELS_2027.length, 62);
  for (let i = 1; i < PENSION_LEVELS_2027.length; i++) assert.ok(PENSION_LEVELS_2027[i] > PENSION_LEVELS_2027[i - 1]);
  for (const [w, amount] of Object.entries(LABOR_EMPLOYEE_PREMIUM_2027)) {
    const insured = Number(w);
    assert.equal(amount, Math.round(insured * 0.12 * 0.2) + Math.round(insured * 0.01 * 0.2), `勞保 2027 ${insured}`);
  }
  // Every 勞保 level of 2027 has a premium.
  for (const level of [...PAYROLL_2027.laborFullTime, ...PAYROLL_2027.laborPartTime, ...PAYROLL_2027.laborBelowMinimum]) {
    assert.ok(LABOR_EMPLOYEE_PREMIUM_2027[level] !== undefined, `premium for ${level}`);
  }
});

test("健保 2027: 健保署 had not published 116年 tables on 2026-12-06, so 2027 uses 2026's until they are added", () => {
  // When the 116年 投保金額分級表 and 負擔金額表 are added, set healthTableYear to
  // 2027, update the 健保 column of cases2027 above, and this test with it.
  assert.equal(PAYROLL_2027.healthTableYear, 2026);
  assert.equal(PAYROLL_2027.healthLevels, HEALTH_LEVELS);
});
