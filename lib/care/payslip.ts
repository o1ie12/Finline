/**
 * 薪資單 for the care session (docs/care-pilot.md 4.3, step 2): a first
 * full-time job at the monthly minimum wage in force on the day played, its
 * deductions from payslipFor() (the official bracket tables). One question:
 * how much lands in the account. Every figure is computed, none typed.
 */
import { payslipFor } from "@/lib/payroll/payslip";
import { minimumWage, type PayDate } from "@/lib/payroll/brackets";
import { nt, signedNT } from "./session";

export const SLIP_COMPANY = "第一份工作的公司";

/** "2027/01", the slip's month in Asia/Taipei. */
export function slipMonth(on: PayDate = new Date()): string {
  const d = new Date(new Date(on).getTime() + 8 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export interface CareSlip {
  month: string;
  gross: number;
  labor: number;
  health: number;
  net: number;
  /** Three guesses, smallest first; one is `net`. */
  choices: number[];
  /** The result in words with the numbers (4.5). */
  result: string;
}

export function careSlip(on: PayDate = new Date()): CareSlip {
  const month = slipMonth(on);
  const gross = minimumWage(on).monthly;
  const p = payslipFor(gross, { on: month });
  const off = gross - p.net;
  return {
    month,
    gross,
    labor: p.labor,
    health: p.health,
    net: p.net,
    choices: [p.net - off, p.net, gross],
    result: `月薪 ${nt(gross)}，真的進帳 ${nt(p.net)}：勞保 ${signedNT(-p.labor)}，健保 ${signedNT(-p.health)}。`,
  };
}
