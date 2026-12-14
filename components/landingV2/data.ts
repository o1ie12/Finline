import { FRAUD_CARDS, type FraudCard } from "@/lib/sims/fraud";
import { getLine, LINES, type LineMeta, type LineSlug } from "@/lib/lines";
import { ALLOWANCE, PROLOGUE_START_BANK, PROLOGUE_START_CASH } from "@/lib/lifeGame/prologueCards";
import { saveAmount } from "@/lib/lifeGame/story";

/**
 * Landing v2's content (spec 2026-12-13). Copy is the spec's, word for word.
 * Figures come from lib/ (payroll, prologue, fraud cards) or are labelled 示意.
 */

/** The 12 moments of the hero walk (spec 6.1). `d` picks the atlas drawing. */
export type MomentDrawing =
  | "invoice" | "payslip" | "alert" | "lineScam" | "sms" | "phoneBill"
  | "etf" | "transfer" | "rent" | "installment" | "cup" | "loan";

export interface Moment {
  age: number;
  d: MomentDrawing;
  caption: string;
  line: LineSlug;
}

export const MOMENTS: Moment[] = [
  { age: 16, d: "transfer", caption: "零用錢第一次直接匯進你的帳戶。", line: "cunqian" },
  { age: 16, d: "cup", caption: "一週七杯手搖。你沒算過。", line: "qixin" },
  { age: 17, d: "lineScam", caption: "陌生人說：時薪 800，在家就能做。", line: "zhapian" },
  { age: 17, d: "payslip", caption: "第一張薪資單，數字跟老闆說的不一樣。", line: "zhiya" },
  { age: 18, d: "phoneBill", caption: "手機月租，從這個月開始自己付。", line: "qixin" },
  { age: 18, d: "installment", caption: "新手機 0 元帶回家，分 30 期。", line: "qixin" },
  { age: 19, d: "loan", caption: "學貸，開始算利息之前。", line: "xuedai" },
  { age: 20, d: "etf", caption: "第一次自己買 0050。", line: "touzi" },
  { age: 20, d: "sms", caption: "又一封「包裹地址不完整」的簡訊。", line: "zhapian" },
  { age: 21, d: "alert", caption: "朋友的帳戶，被列為警示帳戶。", line: "zhapian" },
  { age: 22, d: "rent", caption: "搬出去，第一份租約。", line: "zuwu" },
  { age: 22, d: "invoice", caption: "每兩個月，對一次發票。", line: "qixin" },
];

export const AGES = [16, 17, 18, 19, 20, 21, 22] as const;

export const lineName = (slug: LineSlug) => getLine(slug)?.name ?? "";

/** The scam offer's steps (spec 6.3). push: [text, left %, top %]. */
export interface OfferStep {
  t: string;
  n: number;
  s: string;
  w: number;
  sc: number;
  push: [string, number, number] | null;
}

export const OFFER_STEPS: OfferStep[] = [
  { t: "時薪", n: 800, s: "在家就能做。只要借我們你的帳戶收款。", w: 300, sc: 1, push: null }, /* speech */
  { t: "時薪", n: 1000, s: "不用面試，今天就能開始。", w: 500, sc: 1.08, push: ["名額剩 3 個", 22, 30] },
  { t: "時薪", n: 1200, s: "我朋友都在做，很多學生。", w: 650, sc: 1.16, push: ["做一天就可以退出", 70, 26] },
  { t: "日領", n: 3000, s: "把提款卡寄過來就好，我們幫你保管。", w: 800, sc: 1.26, push: ["不用怕，很安全", 16, 70] }, /* speech */
  { t: "日領", n: 5000, s: "今天就能領。你還在想什麼？", w: 900, sc: 1.38, push: ["最後一個名額了", 74, 68] },
];

/** 警政署 警政統計通報 114 年第 42 週 (content/sources.ts youthFraudSuspects). */
export const YOUTH_FRAUD_SUSPECTS = 17_942;

/** The three scam cards of playtest 01, from the 詐騙線 game itself. */
export const SCAM_CARDS: FraudCard[] = ["c1", "c2", "c3"].map((id) => {
  const card = FRAUD_CARDS.find((c) => c.id === id);
  if (!card) throw new Error(`landing v2: no fraud card ${id}`);
  return card;
});

/** Playtest 04's lease (spec 6.4). The second clause is the one over the cap. */
export const LEASE_RENT = 6_500;
export const LEASE_CLAUSES: { text: string; bad: boolean }[] = [
  { text: "租期一年，到期前一個月通知是否續租。", bad: false },
  { text: `押金為三個月租金，共 ${(LEASE_RENT * 3).toLocaleString("en-US")} 元。`, bad: true },
  { text: "每月 5 日前繳交當月租金。", bad: false },
  { text: "電費依台電帳單，按房間分攤。", bad: false },
];

/**
 * The ring's one line per game, checked against each line's own end
 * simulation (lib/lines.ts sim.title / subtitle) on 2026-12-13.
 */
const RING_LINE: Record<LineSlug, string> = {
  zhiya: "選一條路，五年後差多少",
  cunqian: "先存再花，守不守得住",
  qixin: "一個月的錢，怎麼分",
  xinyong: "全額繳，還是只繳最低",
  touzi: "放著、買 ETF，還是花掉",
  zhapian: "60 秒抓詐騙",
  xuedai: "四年後要還多少",
  baoshui: "第一次自己報稅",
  zuwu: "在租約裡找碴",
  baoxian: "三個業務員，買不買",
  chuangye: "手搖飲攤位，30 天",
  caiwujuece: "買房還是租屋",
};

export const RING: { line: LineMeta; blurb: string }[] = LINES.map((line) => ({ line, blurb: RING_LINE[line.slug] }));

/** The groups race (spec 6.6), 示意. Scale: 25 chapters. */
export const RACE_SCALE = 25;
export const TEAMS: { name: string; members: string[]; chapters: number; me?: boolean; line: LineSlug }[] = [
  { name: "高二 3 班", members: ["宇", "晴", "哲"], chapters: 21, me: true, line: "qixin" },
  { name: "熬夜存錢社", members: ["安", "佑"], chapters: 17, line: "zhapian" },
  { name: "週末打工仔", members: ["睿", "芸", "彥", "萱"], chapters: 14, line: "cunqian" },
  { name: "不買限量鞋", members: ["柏", "妤"], chapters: 9, line: "touzi" },
];
export const GROUP_CODE = "K7Q2";

/** The teacher dashboard mock (spec 6.7), all fake. */
export const CLASS_NICKS = ["小宇", "阿哲", "晴晴", "佑佑", "芸", "睿睿", "萱", "柏"];
export const PRE_POST = [
  { label: "前測", value: 52, max: 100, suffix: " 分", tone: "mute" },
  { label: "後測", value: 78, max: 100, suffix: " 分", tone: "amber" },
  { label: "完成人生第一年", value: 21, max: 32, suffix: " / 32", tone: "page" },
] as const;

/**
 * The voices (spec 6.8). INVENTED PLACEHOLDERS: rendered only when
 * SHOW_PLACEHOLDER_VOICES (lib/flags.ts) is on, never in production. Real
 * quotes replace this list with written consent from the student and, for a
 * minor, a parent or guardian.
 */
export const PLACEHOLDER_VOICES: { quote: string; who: string; tone: "paper" | "amber" | "ink" }[] = [
  { quote: "我以為詐騙只會騙阿嬤。玩到第三個月，我差點把帳戶借出去。", who: "高二，台北", tone: "paper" },
  { quote: "第一次知道勞保會從薪水扣。我打工半年都沒看過薪資單。", who: "高三，新北", tone: "amber" },
  { quote: "比上課的投影片好玩，因為選錯了真的會少錢。", who: "高二，台中", tone: "ink" },
  { quote: "我們班用組隊在比，誰先走完信用線。", who: "高二，桃園", tone: "paper" }, /* speech */
  { quote: "住雅房那段很真實，房租扣完真的剩很少。", who: "高三，台北", tone: "paper" },
  { quote: "老師說可以當作業，結果大家下課還在玩。", who: "高職老師，新北", tone: "amber" },
  { quote: "599 方案我真的選了，然後一年多花 2,400。", who: "高二，高雄", tone: "paper" },
  { quote: "手搖那個算完我安靜了很久。", who: "高一，台南", tone: "ink" },
];

/** Playtest 05: the wallet after the first card (the allowance arrives, part of it is saved). */
export function walletAfterSave(choice: "most" | "some" | "none") {
  const saved = saveAmount(ALLOWANCE, choice);
  return { saved, cash: PROLOGUE_START_CASH + ALLOWANCE - saved, bank: PROLOGUE_START_BANK + saved };
}
