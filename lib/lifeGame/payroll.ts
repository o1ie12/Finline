/**
 * The game's pay slip is the site's one pay slip (lib/payroll/payslip.ts,
 * 2026-12-05): 勞保, 健保 and 勞退 on the official tables in force on the day
 * played (2026 until 2027-01-01, then 2027; decision D10).
 * This file keeps the game's import path and adds 失業給付.
 */

import { minimumWage } from "@/lib/payroll/brackets";
import { laborInsuredSalary, payslipFor, type Payslip } from "@/lib/payroll/payslip";
import { UNEMPLOYMENT_RATE, roundMoney } from "./constants";

export { laborInsuredSalary, netPay, payslipFor, type Payslip, type PayslipOptions } from "@/lib/payroll/payslip";

/** 失業給付: 60% of the insured salary, per month (就業保險法 §16). */
export function unemploymentBenefit(gross: number): number {
  return roundMoney(laborInsuredSalary(gross) * UNEMPLOYMENT_RATE);
}

/**
 * A full-time job's monthly pay on the day it is paid: the job's own salary,
 * and never under the monthly minimum wage in force that day. Two starter
 * jobs (平面設計, 會計) start at NT$30,000, legal in 2026 and under 2027's
 * NT$30,900 (docs/sources.md item 33).
 */
export function payableGross(grossMonthly: number, on?: Date | string): number {
  return Math.max(grossMonthly, minimumWage(on).monthly);
}

/** The adult job's slip on the day played (decision D10). */
export function jobPayslip(grossMonthly: number, pensionRate: number, on?: Date | string): Payslip {
  return payslipFor(payableGross(grossMonthly, on), { pensionRate, on });
}
