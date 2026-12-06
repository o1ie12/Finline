/**
 * The one pay slip calculation (2026-12-05, fix/pre-pilot Phase 2). Every
 * deduction is looked up in the official bracket tables (./brackets.ts):
 * 勞保 on the 投保薪資 bracket, 健保 on the 投保金額 bracket (the employee
 * alone, no dependants), 勞退自提 on the 月提繳工資 bracket. The game,
 * the lesson documents, the content answers, the tax simulation and the
 * coach all read this; nothing else computes a deduction.
 *
 * Which year's tables: the ones in force on `on` (default: now, in
 * Asia/Taipei). A document passes its own date (「2026/08」 stays on 2026's
 * tables); the 人生 game passes the real date it is played on, so it moves
 * to 2027's tables on 2027-01-01 by itself (decision D10).
 *
 * No income tax is withheld here: at these salaries the monthly withholding
 * is 0 or near it, and the yearly tax notice handles tax (lib/sims/taxFiling.ts).
 */
import { PENSION_EMPLOYER_RATE, PENSION_SELF_MAX, bracketOf, payrollYear, type PayDate, type PayrollYear } from "./brackets";

export type { PayDate } from "./brackets";

export interface PayslipOptions {
  /** 勞退自提, 0 to 0.06. */
  pensionRate?: number;
  /** A part-time worker: pay under the minimum wage goes on the part-time brackets. */
  partTime?: boolean;
  /** 健保 stays with the parents (a high-schooler working under 12 hours a week): no 健保 on the slip. */
  healthWithParents?: boolean;
  /** The date whose tables apply. Default: now. */
  on?: PayDate;
}

export interface Payslip {
  gross: number;
  overtime: number;
  /** 勞保 月投保薪資. */
  laborInsured: number;
  /** 勞保自付 (普通事故 + 就業保險). */
  labor: number;
  /** 健保 月投保金額; 0 when insured with the parents. */
  healthInsured: number;
  /** 健保自付, the employee alone. */
  health: number;
  /** 勞退 月提繳工資. */
  pensionWage: number;
  pensionRate: number;
  /** 勞退自提. */
  pensionSelf: number;
  /** 雇主提繳 6%, into the worker's own account; not on the slip's deductions. */
  pensionEmployer: number;
  /** 實發: gross less 勞保, 健保 and 自提. */
  net: number;
  /** The tables' year (2026, 2027…). */
  year: number;
}

/** 勞保 月投保薪資 for a month's pay. */
export function laborInsuredSalary(gross: number, partTime = false, on?: PayDate): number {
  return laborInsuredOn(payrollYear(on), gross, partTime);
}

function laborInsuredOn(t: PayrollYear, gross: number, partTime = false): number {
  if (partTime && gross < t.minMonthly) {
    if (gross <= t.laborPartTime[t.laborPartTime.length - 1]) return bracketOf(t.laborPartTime, gross);
    if (gross <= t.laborBelowMinimum[t.laborBelowMinimum.length - 1]) return bracketOf(t.laborBelowMinimum, gross);
  }
  return bracketOf(t.laborFullTime, gross);
}

export function healthInsuredAmount(gross: number, on?: PayDate): number {
  return bracketOf(payrollYear(on).healthLevels, gross);
}

export function pensionWage(gross: number, on?: PayDate): number {
  return bracketOf(payrollYear(on).pensionLevels, gross);
}

export function payslipFor(gross: number, options: PayslipOptions = {}): Payslip {
  const t = payrollYear(options.on);
  const pensionRate = Math.min(Math.max(options.pensionRate ?? 0, 0), PENSION_SELF_MAX);
  const laborInsured = laborInsuredOn(t, gross, options.partTime);
  const labor = t.laborEmployeePremium[laborInsured];
  if (labor === undefined) throw new Error(`no 勞保 premium for ${laborInsured} (${t.year})`);
  const healthInsured = options.healthWithParents ? 0 : bracketOf(t.healthLevels, gross);
  const health = options.healthWithParents ? 0 : t.healthEmployeePremium[t.healthLevels.indexOf(healthInsured)];
  if (health === undefined) throw new Error(`no 健保 premium for ${healthInsured} (${t.year})`);
  const wage = bracketOf(t.pensionLevels, gross);
  const pensionSelf = Math.round(wage * pensionRate);
  return {
    gross,
    overtime: 0,
    laborInsured,
    labor,
    healthInsured,
    health,
    pensionWage: wage,
    pensionRate,
    pensionSelf,
    pensionEmployer: Math.round(wage * PENSION_EMPLOYER_RATE),
    net: gross - labor - health - pensionSelf,
    year: t.year,
  };
}

/** 實發 with no 自提, the figure content answers use ("實發多少"). */
export function netPay(gross: number, on?: PayDate): number {
  return payslipFor(gross, { on }).net;
}
