/**
 * The one pay slip calculation (2026-12-05, fix/pre-pilot Phase 2). Every
 * deduction is looked up in the official bracket tables (./brackets.ts):
 * 勞保 on the 投保薪資 bracket, 健保 on the 投保金額 bracket (the employee
 * alone, no dependants), 勞退自提 on the 月提繳工資 bracket. The game,
 * the lesson documents, the content answers, the tax simulation and the
 * coach all read this; nothing else computes a deduction.
 *
 * No income tax is withheld here: at these salaries the monthly withholding
 * is 0 or near it, and the yearly tax notice handles tax (lib/sims/taxFiling.ts).
 */
import {
  HEALTH_EMPLOYEE_PREMIUM,
  HEALTH_LEVELS,
  LABOR_BELOW_MINIMUM,
  LABOR_EMPLOYEE_PREMIUM,
  LABOR_FULL_TIME,
  LABOR_PART_TIME,
  MIN_MONTHLY_WAGE,
  PENSION_EMPLOYER_RATE,
  PENSION_LEVELS,
  PENSION_SELF_MAX,
  bracketOf,
} from "./brackets";

export interface PayslipOptions {
  /** 勞退自提, 0 to 0.06. */
  pensionRate?: number;
  /** A part-time worker: pay under the minimum wage goes on the part-time brackets. */
  partTime?: boolean;
  /** 健保 stays with the parents (a high-schooler working under 12 hours a week): no 健保 on the slip. */
  healthWithParents?: boolean;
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
}

/** 勞保 月投保薪資 for a month's pay. */
export function laborInsuredSalary(gross: number, partTime = false): number {
  if (partTime && gross < MIN_MONTHLY_WAGE) {
    if (gross <= LABOR_PART_TIME[LABOR_PART_TIME.length - 1]) return bracketOf(LABOR_PART_TIME, gross);
    if (gross <= LABOR_BELOW_MINIMUM[LABOR_BELOW_MINIMUM.length - 1]) return bracketOf(LABOR_BELOW_MINIMUM, gross);
  }
  return bracketOf(LABOR_FULL_TIME, gross);
}

export function healthInsuredAmount(gross: number): number {
  return bracketOf(HEALTH_LEVELS, gross);
}

export function pensionWage(gross: number): number {
  return bracketOf(PENSION_LEVELS, gross);
}

export function payslipFor(gross: number, options: PayslipOptions = {}): Payslip {
  const pensionRate = Math.min(Math.max(options.pensionRate ?? 0, 0), PENSION_SELF_MAX);
  const laborInsured = laborInsuredSalary(gross, options.partTime);
  const labor = LABOR_EMPLOYEE_PREMIUM[laborInsured];
  if (labor === undefined) throw new Error(`no 勞保 premium for ${laborInsured}`);
  const healthInsured = options.healthWithParents ? 0 : healthInsuredAmount(gross);
  const health = options.healthWithParents ? 0 : HEALTH_EMPLOYEE_PREMIUM[HEALTH_LEVELS.indexOf(healthInsured as (typeof HEALTH_LEVELS)[number])];
  const wage = pensionWage(gross);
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
  };
}

/** 實發 with no 自提, the figure content answers use ("實發多少"). */
export function netPay(gross: number): number {
  return payslipFor(gross).net;
}
