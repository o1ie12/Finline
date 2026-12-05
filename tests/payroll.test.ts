/**
 * The one pay slip (lib/payroll/payslip.ts) against the official 2026 tables:
 * 勞保局's 保險費分擔金額表 (30-day column, employee) and 健保署's 負擔金額表
 * (本人), at each bracket edge (fix/pre-pilot Phase 2).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { HEALTH_EMPLOYEE_PREMIUM, HEALTH_LEVELS, LABOR_EMPLOYEE_PREMIUM, PENSION_LEVELS } from "@/lib/payroll/brackets";
import { netPay, payslipFor } from "@/lib/payroll/payslip";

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
  test(`payslip at NT$${gross.toLocaleString("en-US")}`, () => {
    const p = payslipFor(gross);
    assert.equal(p.laborInsured, laborInsured);
    assert.equal(p.labor, labor);
    assert.equal(p.healthInsured, healthInsured);
    assert.equal(p.health, health);
    assert.equal(p.pensionWage, wage);
    assert.equal(p.pensionSelf, 0);
    assert.equal(p.pensionEmployer, Math.round(wage * 0.06));
    assert.equal(p.net, gross - labor - health);
    assert.equal(netPay(gross), p.net);
  });
}

test("the spec's example: NT$34,000 is 勞保 870 and 健保 540, so 實發 32,590", () => {
  const p = payslipFor(34_000);
  assert.deepEqual([p.labor, p.health, p.net], [870, 540, 32_590]);
});

test("part-time: 11,100 and 12,540 brackets, then the below-minimum ones, 健保 with the parents", () => {
  const opts = { partTime: true, healthWithParents: true } as const;
  assert.deepEqual([payslipFor(7_840, opts).laborInsured, payslipFor(7_840, opts).labor], [11_100, 277]);
  assert.deepEqual([payslipFor(11_100, opts).laborInsured, payslipFor(11_101, opts).laborInsured], [11_100, 12_540]);
  assert.equal(payslipFor(12_540, opts).labor, 313);
  assert.equal(payslipFor(12_541, opts).laborInsured, 13_500);
  assert.equal(payslipFor(15_680, opts).laborInsured, 15_840);
  assert.equal(payslipFor(28_590, opts).laborInsured, 28_590);
  assert.equal(payslipFor(28_591, opts).laborInsured, 29_500);
  assert.equal(payslipFor(7_840, opts).health, 0);
  // Without the part-time option a low wage is on level 1.
  assert.equal(payslipFor(7_840).laborInsured, 29_500);
});

test("勞退自提 is a share of the 月提繳工資 bracket, capped at 6%", () => {
  assert.equal(payslipFor(34_000, { pensionRate: 0.06 }).pensionSelf, Math.round(34_800 * 0.06));
  assert.equal(payslipFor(34_000, { pensionRate: 0.2 }).pensionRate, 0.06);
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
