/**
 * The game's pay slip is the site's one pay slip (lib/payroll/payslip.ts,
 * 2026-12-05): 勞保, 健保 and 勞退 on the official 2026 bracket tables.
 * This file keeps the game's import path and adds 失業給付.
 */

import { laborInsuredSalary } from "@/lib/payroll/payslip";
import { UNEMPLOYMENT_RATE, roundMoney } from "./constants";

export { laborInsuredSalary, netPay, payslipFor, type Payslip, type PayslipOptions } from "@/lib/payroll/payslip";

/** 失業給付: 60% of the insured salary, per month (就業保險法 §16). */
export function unemploymentBenefit(gross: number): number {
  return roundMoney(laborInsuredSalary(gross) * UNEMPLOYMENT_RATE);
}
