/**
 * 第一個月 for the care session (docs/care-pilot.md 4.3, step 4): the first
 * two months of 人生's prologue, as the guest plays them, cut to what fits a
 * phone in five minutes. Same cards, same numbers (lib/lifeGame/prologueCards.ts),
 * care lines applied; no engine, no save, no animation library.
 */
import { line, type Audience } from "@/lib/audience";
import { ALLOWANCE, PART_TIME, PROLOGUE_START_CASH, findCard, partTimeHourly, type CardOption } from "@/lib/lifeGame/prologueCards";
import { nt, signedNT } from "./session";

export interface MonthChoice {
  id: string;
  label: string;
  /** What happened, in words with the number (4.5). */
  result: string;
}

export interface MonthScreen {
  month: 0 | 1;
  /** One line: the money that came in this month. */
  payday: string;
  from: string | null;
  title: string;
  body: string;
  choices: MonthChoice[];
}

const CARD_IDS = ["phonePlan", "partTimeOffer"] as const;

function fill(text: string, on?: Date): string {
  return text.replace("{時薪}", nt(partTimeHourly(on)));
}

/** A choice's result with its number spelled out over a year or a month. */
function resultFor(o: CardOption, audience: Audience, on?: Date): string {
  const base = line(o.result, audience) ?? o.result;
  if (o.monthly) return `${base}一年是 ${nt(o.monthly.amount * 12)}。`;
  if (o.takesJob) {
    const pay = partTimeHourly(on) * PART_TIME.hoursPerMonth;
    return `一個月大約 ${PART_TIME.hoursPerMonth} 小時，薪水大約 ${nt(pay)}，還要扣勞保。`;
  }
  return base;
}

export function firstMonth(audience: Audience, on?: Date): MonthScreen[] {
  return CARD_IDS.map((id, month) => {
    const card = findCard(id);
    if (!card) throw new Error(`prologue card ${id} is missing`);
    const t = (s: string) => line(s, audience) ?? s;
    return {
      month: month as 0 | 1,
      payday: `這個月的零用錢 ${signedNT(ALLOWANCE)}（示意）。`,
      from: card.from ? t(card.from) : null,
      title: t(card.title),
      body: fill(t(card.body), on),
      choices: card.options.map((o) => ({ id: o.id, label: t(o.label), result: resultFor(o, audience, on) })),
    };
  });
}

/**
 * The two months in words with the numbers (4.5): what came in, what the
 * phone took, what is left. The phone plan is paid in both months.
 */
export function monthSummary(choices: Record<string, string>): { start: number; allowance: number; phone: number; cash: number; text: string } {
  const plan = findCard("phonePlan")!.options.find((o) => o.id === choices.phonePlan);
  const phone = (plan?.monthly?.amount ?? 0) * CARD_IDS.length;
  const allowance = ALLOWANCE * CARD_IDS.length;
  const cash = PROLOGUE_START_CASH + allowance - phone;
  return {
    start: PROLOGUE_START_CASH,
    allowance,
    phone,
    cash,
    text: `兩個月下來：零用錢 ${signedNT(allowance)}，手機 ${signedNT(-phone)}，手上還有 ${nt(cash)}。`,
  };
}

export { CARD_IDS as MONTH_CARD_IDS };
