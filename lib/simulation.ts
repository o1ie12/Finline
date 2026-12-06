/**
 * First Salary Simulation — pure, testable financial math.
 *
 * Every figure is a named constant grounded in the data given in the brief
 * (Ministry of Labor starting salary, Labor Insurance / NHI employee shares,
 * TPASS fare, Taipei rent ranges). No number is invented at the call site.
 */

import { payslipFor } from "@/lib/payroll/payslip";

// --- Fixed monthly figures (NT$) ---
export const GROSS_SALARY = 36000; // MoL average new-graduate starting salary

// Employee-side deductions, from the site's one pay slip (lib/payroll/payslip.ts),
// looked up on every call so the tables in force that day apply (2026's until
// 2027-01-01, then 2027's): 36,000 is insured at 36,300 for both 勞保 and 健保.
function slipToday() {
  return payslipFor(GROSS_SALARY);
}
export const INCOME_TAX = 0; // ~0 at this income after standard deductions

/** 實發 today: gross less 勞保, 健保 and tax. */
export function netSalary(): number {
  const slip = slipToday();
  return GROSS_SALARY - slip.labor - slip.health - INCOME_TAX;
}

// Employer contributes 6% to your Labor Pension account ON TOP of salary, on
// the 月提繳工資 bracket. Not deducted from take-home.

// Baseline living costs (food, phone, daily necessities) excluding rent + transit.
export const LIVING_COST = 12000;

// Transit
export const TPASS_COST = 1200; // TPASS monthly pass
export const TRANSIT_PER_RIDE = 1500; // typical pay-per-ride commuter estimate

export type RentChoiceId = "roommates" | "studio" | "central";

export interface RentOption {
  id: RentChoiceId;
  cost: number;
  label: string; // zh short label
  area: string; // zh district framing
  blurb: string; // zh one-liner
}

export const RENT_OPTIONS: RentOption[] = [
  {
    id: "roommates",
    cost: 10000,
    label: "與室友合租",
    area: "市中心外圍",
    blurb: "通勤較久，但每月省下最多錢。",
  },
  {
    id: "studio",
    cost: 18000,
    label: "套房",
    area: "外圍行政區（內湖、板橋）",
    blurb: "一個人住，離市中心一段距離。",
  },
  {
    id: "central",
    cost: 30000,
    label: "市中心一房",
    area: "蛋黃區（大安、信義）",
    blurb: "生活機能最好，但房租壓力最大。",
  },
];

export function getRentOption(id: RentChoiceId): RentOption {
  const opt = RENT_OPTIONS.find((o) => o.id === id);
  if (!opt) throw new Error(`Unknown rent choice: ${id}`);
  return opt;
}

export interface SimInput {
  rent: RentChoiceId;
  tpass: boolean; // true = TPASS monthly pass, false = pay per ride
  savingsRate: number; // 0–100, percent of leftover cash saved
}

export interface RentOutcome {
  rent: RentChoiceId;
  rentCost: number;
  transitCost: number;
  livingCost: number;
  leftover: number; // net − rent − transit − living (may be negative)
  deficit: boolean; // leftover < 0
  monthlySavings: number;
  monthlySpending: number; // discretionary cash left after saving
  annualSavings: number; // 12 × monthly savings
}

export interface SimOutcome {
  gross: number;
  laborInsurance: number;
  nhi: number;
  incomeTax: number;
  net: number;
  employerPension: number;
  livingCost: number;
  tpass: boolean;
  transitCost: number;
  savingsRate: number;
  chosen: RentOutcome;
  all: RentOutcome[]; // outcome under every rent choice, same transit + savings rate
  alternatives: RentOutcome[]; // the other two rent choices
}

function clampRate(rate: number): number {
  if (Number.isNaN(rate)) return 0;
  return Math.max(0, Math.min(100, Math.round(rate)));
}

export function transitCostFor(tpass: boolean): number {
  return tpass ? TPASS_COST : TRANSIT_PER_RIDE;
}

export function computeRentOutcome(
  rent: RentChoiceId,
  tpass: boolean,
  savingsRate: number,
): RentOutcome {
  const rate = clampRate(savingsRate);
  const rentCost = getRentOption(rent).cost;
  const transitCost = transitCostFor(tpass);
  const leftover = netSalary() - rentCost - transitCost - LIVING_COST;
  const deficit = leftover < 0;
  const monthlySavings = deficit ? 0 : Math.round((leftover * rate) / 100);
  const monthlySpending = leftover - monthlySavings; // negative if in deficit
  return {
    rent,
    rentCost,
    transitCost,
    livingCost: LIVING_COST,
    leftover,
    deficit,
    monthlySavings,
    monthlySpending,
    annualSavings: monthlySavings * 12,
  };
}

export function computeSimulation(input: SimInput): SimOutcome {
  const rate = clampRate(input.savingsRate);
  const transitCost = transitCostFor(input.tpass);
  const all = RENT_OPTIONS.map((o) =>
    computeRentOutcome(o.id, input.tpass, rate),
  );
  const chosen = all.find((o) => o.rent === input.rent);
  if (!chosen) throw new Error(`Unknown rent choice: ${input.rent}`);
  const slip = slipToday();
  return {
    gross: GROSS_SALARY,
    laborInsurance: slip.labor,
    nhi: slip.health,
    incomeTax: INCOME_TAX,
    net: GROSS_SALARY - slip.labor - slip.health - INCOME_TAX,
    employerPension: slip.pensionEmployer,
    livingCost: LIVING_COST,
    tpass: input.tpass,
    transitCost,
    savingsRate: rate,
    chosen,
    all,
    alternatives: all.filter((o) => o.rent !== input.rent),
  };
}

export function isValidRentChoice(v: unknown): v is RentChoiceId {
  return v === "roommates" || v === "studio" || v === "central";
}
