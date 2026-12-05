/**
 * The 2026 (民國115年, in force 2026-01-01) payroll bracket tables, as data.
 * Every number here was read from the official file named beside it on
 * 2026-12-05 (docs/sources.md items 29 to 32). Nothing is computed from a
 * rate: the premiums are the official 30-day amounts, so the slip matches
 * what an employer's payroll prints, rounding included.
 *
 * Next year: 勞動部 has already published the tables for 2027-01-01
 * (116年). Add them as a second year here; do not edit these.
 */

/** 勞工保險投保薪資分級表, 勞動部勞動保2字第1140091863號令, in force 2026-01-01.
 *  https://www.bli.gov.tw/0100493.html (file /Files/25660). Level 1 is
 *  「29,500元以下」; level 11 is 「43,901元以上」 at 45,800. */
export const LABOR_FULL_TIME = [29_500, 30_300, 31_800, 33_300, 34_800, 36_300, 38_200, 40_100, 42_000, 43_900, 45_800] as const;

/** The same table's 備註 2: part-time pay under the minimum wage is insured at
 *  11,100 (11,100 or less) or 12,540 (11,101 to 12,540); above 12,540 it is
 *  declared on 備註 1's brackets, which end at 28,590; pay above 28,590 but
 *  under the minimum wage goes on level 1 (29,500). */
export const LABOR_PART_TIME = [11_100, 12_540] as const;
export const LABOR_BELOW_MINIMUM = [13_500, 15_840, 16_500, 17_280, 17_880, 19_047, 20_008, 21_009, 22_000, 23_100, 24_000, 25_250, 26_400, 27_600, 28_590] as const;

/** 勞工保險普通事故保險費及就業保險保險費合計之被保險人與投保單位分擔金額表
 *  (自115年1月1日起適用), 30-day column, the employee's share (勞工).
 *  https://www.bli.gov.tw/0011588.html (file /Files/25697). 普通事故 11.5%
 *  and 就業保險 1%, employee 20%, each rounded on its own: so 11,100 is 277,
 *  not 11,100 × 12.5% × 20% = 277.5 → 278. */
export const LABOR_EMPLOYEE_PREMIUM: Readonly<Record<number, number>> = {
  11_100: 277, 12_540: 313, 13_500: 338, 15_840: 396, 16_500: 413, 17_280: 432, 17_880: 447, 19_047: 476,
  20_008: 500, 21_009: 525, 22_000: 550, 23_100: 577, 24_000: 600, 25_250: 632, 26_400: 660, 27_600: 690,
  28_590: 715, 29_500: 738, 30_300: 758, 31_800: 795, 33_300: 833, 34_800: 870, 36_300: 908, 38_200: 955,
  40_100: 1_002, 42_000: 1_050, 43_900: 1_098, 45_800: 1_145,
};

/** 全民健康保險投保金額分級表 (115.01.01生效), 58 levels; level 58 is
 *  「303,001以上」 at 313,000. https://www.nhi.gov.tw/ch/cp-19421-f9533-2569-1.html */
export const HEALTH_LEVELS = [
  29_500, 30_300, 31_800, 33_300, 34_800, 36_300, 38_200, 40_100, 42_000, 43_900, 45_800, 48_200, 50_600, 53_000,
  55_400, 57_800, 60_800, 63_800, 66_800, 69_800, 72_800, 76_500, 80_200, 83_900, 87_600, 92_100, 96_600, 101_100,
  105_600, 110_100, 115_500, 120_900, 126_300, 131_700, 137_100, 142_500, 147_900, 150_000, 156_400, 162_800,
  169_200, 175_600, 182_000, 189_500, 197_000, 204_500, 212_000, 219_500, 228_200, 236_900, 245_600, 254_300,
  263_000, 273_000, 283_000, 293_000, 303_000, 313_000,
] as const;

/** 全民健康保險保險費負擔金額表(三) 受僱者 (115.1.1生效), column 本人 (30%, rate
 *  5.17%), one per level above. https://www.nhi.gov.tw/ch/cp-19418-9eefb-2576-1.html */
export const HEALTH_EMPLOYEE_PREMIUM = [
  458, 470, 493, 516, 540, 563, 592, 622, 651, 681, 710, 748, 785, 822, 859, 896, 943, 990, 1_036, 1_083, 1_129,
  1_187, 1_244, 1_301, 1_359, 1_428, 1_498, 1_568, 1_638, 1_708, 1_791, 1_875, 1_959, 2_043, 2_126, 2_210, 2_294,
  2_327, 2_426, 2_525, 2_624, 2_724, 2_823, 2_939, 3_055, 3_172, 3_288, 3_404, 3_539, 3_674, 3_809, 3_944, 4_079,
  4_234, 4_389, 4_544, 4_700, 4_855,
] as const;

/** 勞工退休金月提繳分級表, 勞動部勞動福3字第1140153598號令, in force
 *  2026-01-01, 62 levels; level 62 is 「147,901元以上」 at 150,000.
 *  https://www.bli.gov.tw/0013083.html (file /Files/25708). Amounts are
 *  rounded to the yuan (備註 二). */
export const PENSION_LEVELS = [
  1_500, 3_000, 4_500, 6_000, 7_500, 8_700, 9_900, 11_100, 12_540, 13_500, 15_840, 16_500, 17_280, 17_880, 19_047,
  20_008, 21_009, 22_000, 23_100, 24_000, 25_250, 26_400, 27_600, 28_590, 29_500, 30_300, 31_800, 33_300, 34_800,
  36_300, 38_200, 40_100, 42_000, 43_900, 45_800, 48_200, 50_600, 53_000, 55_400, 57_800, 60_800, 63_800, 66_800,
  69_800, 72_800, 76_500, 80_200, 83_900, 87_600, 92_100, 96_600, 101_100, 105_600, 110_100, 115_500, 120_900,
  126_300, 131_700, 137_100, 142_500, 147_900, 150_000,
] as const;

/** 勞工退休金條例 §14: the employer pays at least 6%; the worker may add 0 to 6%. */
export const PENSION_EMPLOYER_RATE = 0.06;
export const PENSION_SELF_MAX = 0.06;

/** 2026 minimum monthly wage (勞動部, docs/sources.md item 1). */
export const MIN_MONTHLY_WAGE = 29_500;

/** The first level whose amount is at least `pay`; the last level when pay is above them all. */
export function bracketOf(levels: readonly number[], pay: number): number {
  for (const level of levels) if (pay <= level) return level;
  return levels[levels.length - 1];
}
