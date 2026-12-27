/**
 * 人生 prologue (高二 to graduation): the money, and one choice a month.
 *
 * Every amount is 示意 (illustrative, labelled on screen) except the hourly
 * minimum wage (docs/sources.md item 1) and the payroll rates, which come
 * from lib/lifeGame/constants.ts. Cards arrive on the character's phone.
 * `safety` scores a choice for the birthday recap: +2 protects the future,
 * −2 puts it at risk. Never shown as points.
 */

import { minimumWage, type PayDate } from "@/lib/payroll/brackets";
import type { PhoneAppId } from "./story";
import { careLine } from "@/lib/audience";

/** The prologue runs from September of 高二 (age 16y3m) to June of 高三, graduation at 18. */
export const PROLOGUE_START_AGE_MONTHS = 16 * 12 + 3;
export const PROLOGUE_START_CALENDAR_MONTH = 9;
export const PROLOGUE_MONTHS = 22;

/** 零用錢 from home, 示意. */
export const ALLOWANCE = 3_000;
/** What they start with: 紅包 kept from last year, 示意. */
export const PROLOGUE_START_CASH = 2_000;
export const PROLOGUE_START_BANK = 5_000;

/**
 * The weekend job pays the hourly minimum wage in force on the day played:
 * NT$196 in 2026, NT$205 from 2027-01-01 (勞動部, docs/sources.md items 1
 * and 33; decision D10).
 */
export function partTimeHourly(on?: PayDate): number {
  return minimumWage(on).hourly;
}

/**
 * The weekend job: 10 hours a week, 示意. Under 12 hours a week and not every
 * working day, so 健保 stays with the parents (健保署's part-time rule,
 * docs/sources.md item 27). 勞保 is on the 2026 table's part-time brackets
 * (lib/payroll/brackets.ts, docs/sources.md item 28, verified 2026-12-05).
 */
export const PART_TIME = {
  employer: "週末飲料店",
  hoursPerMonth: 40,
  /** The month the job offer arrives. */
  offerMonth: 1,
} as const;

/** The summer job after 職涯線 part 1: more hours in July and August, 示意. */
export const SUMMER_HOURS = 80;

export interface CardOption {
  id: string;
  label: string;
  /** Change to cash this month (negative = spend). */
  cash: number;
  /** Change to the bank account this month. */
  bank?: number;
  /** A monthly cost from now on (phone plan, subscription), replacing the last. */
  monthly?: { key: string; amount: number };
  safety: -2 | -1 | 0 | 1 | 2;
  /** What happened, shown after the choice. */
  result: string;
  /** A scam turned down. */
  refusedScam?: boolean;
  /** Takes the weekend job. */
  takesJob?: boolean;
}

export interface PrologueCard {
  id: string;
  month: number;
  app: PhoneAppId;
  from?: string;
  title: string;
  body: string;
  options: CardOption[];
  /** A big decision: 「如果當初」 can replay it. */
  big?: boolean;
  /** Arrives the way a scam does; never labelled as one. */
  scam?: boolean;
}

export const PROLOGUE_CARDS: PrologueCard[] = [
  {
    id: "phonePlan",
    month: 0,
    app: "bill",
    title: "手機要換方案了",
    body: careLine("爸媽說：月租從這個月起你自己付。399 的夠用，599 的流量多一倍。", "生輔老師說：手機月租從這個月起你自己付。399 的夠用，599 的流量多一倍。"),
    big: true,
    options: [
      { id: "basic", label: "399 就好", cash: 0, monthly: { key: "phone", amount: 399 }, safety: 1, result: "每個月 399，流量省著用也夠。" },
      { id: "plus", label: "599 比較爽", cash: 0, monthly: { key: "phone", amount: 599 }, safety: -1, result: "每個月 599。一年多花 2,400。" },
    ],
  },
  {
    id: "partTimeOffer",
    month: PART_TIME.offerMonth,
    app: "chat",
    from: "學姊",
    title: "飲料店週末缺人",
    body: careLine("時薪{時薪}，一週大概 10 小時，要你爸媽簽同意書。要不要來？", "時薪{時薪}，一週大概 10 小時，要法定代理人簽同意書。要不要來？"),
    big: true,
    options: [
      { id: "take", label: "去打工", cash: 0, safety: 1, takesJob: true, result: "下個月開始有薪水。第一張薪資單會告訴你錢去了哪裡。" },
      { id: "skip", label: "先專心念書", cash: 0, safety: 0, result: "這學期先不打工，只有零用錢。" },
    ],
  },
  {
    id: "drinks",
    month: 2,
    app: "chat",
    from: "同學群組",
    title: "放學一起去買飲料？",
    body: "一杯 60。大家幾乎每天都去。",
    options: [
      { id: "daily", label: "每天都去", cash: -1_200, safety: -1, result: "這個月飲料花了 1,200。" },
      { id: "twice", label: "一週兩次", cash: -480, safety: 1, result: "這個月飲料 480，還是有跟到大家。" },
      { id: "never", label: "自己帶水", cash: 0, safety: 0, result: "省下來了，不過少了一些聊天時間。" },
    ],
  },
  {
    id: "sneakers",
    month: 3,
    app: "chat",
    from: "陌生帳號",
    title: "限量球鞋半價，今天最後一雙",
    body: "原價 3,600，現在 1,800。先轉帳我就寄出，不能貨到付款。",
    scam: true,
    big: true,
    options: [
      { id: "pay", label: "轉 1,800 過去", cash: -1_800, safety: -2, result: "錢轉過去之後，帳號就不見了。1,800 拿不回來。" },
      { id: "check", label: "先查這個帳號", cash: 0, safety: 2, refusedScam: true, result: "一查，同一個帳號被好幾個人回報沒出貨。你沒有轉。" },
      { id: "ignore", label: "不理它", cash: 0, safety: 1, refusedScam: true, result: "你沒有回。" },
    ],
  },
  {
    id: "concert",
    month: 4,
    app: "chat",
    from: "阿哲",
    title: "三月的演唱會開賣了",
    body: "票 2,800，要買就要現在搶。",
    big: true,
    options: [
      { id: "buyNow", label: "用存款買", cash: 0, bank: -2_800, safety: -1, result: "買到了。存款少了 2,800。" },
      { id: "plan", label: "這三個月存起來再買", cash: -2_800, bank: 0, safety: 1, result: "你先用這個月的錢付，之後三個月少花一點補回來。" },
      { id: "skip", label: "這次不去", cash: 0, safety: 0, result: "下次再說。" },
    ],
  },
  {
    id: "redEnvelope",
    month: 5,
    app: "bank",
    title: "過年紅包 6,000",
    body: "阿公阿嬤和親戚包的。要怎麼放？",
    big: true,
    options: [
      { id: "saveAll", label: "全部存起來", cash: 0, bank: 6_000, safety: 2, result: "存款多了 6,000。" },
      { id: "half", label: "存一半，一半花", cash: 3_000, bank: 3_000, safety: 1, result: "存 3,000，留 3,000 自由用。" },
      { id: "spend", label: "全部自己用", cash: 6_000, safety: -1, result: "6,000 都在錢包裡。" },
    ],
  },
  {
    id: "friendLoan",
    month: 6,
    app: "chat",
    from: "小安",
    title: "可以先借我 1,000 嗎？",
    body: "下個月一定還你，我手機摔壞了。",
    big: true,
    options: [
      { id: "lend", label: "借她 1,000", cash: -1_000, safety: -1, result: "借出去了。有沒有還，要看她。" },
      { id: "part", label: "借 300，說清楚哪天還", cash: -300, safety: 1, result: "你借了 300，也約好還錢的日子。" },
      { id: "no", label: "說自己也不夠", cash: 0, safety: 0, result: "她說沒關係，去問別人。" },
    ],
  },
  {
    id: "gameTopUp",
    month: 7,
    app: "alert",
    title: "限時禮包：990 點",
    body: "只到今晚。可以用手機帳單付款。",
    options: [
      { id: "buy", label: "買", cash: -990, safety: -1, result: "點數到了，錢包少了 990。" },
      { id: "skip", label: "不買", cash: 0, safety: 1, result: "禮包明天就換新的了。" },
    ],
  },
  {
    id: "classTrip",
    month: 8,
    app: "school",
    title: "畢業旅行訂金 3,000",
    body: careLine("六月底前要交。家裡出一半，另一半自己出。", "六月底前要交，你自己要出 1,500。"),
    options: [
      { id: "pay", label: "用存款付 1,500", cash: 0, bank: -1_500, safety: 1, result: "訂金交了。" },
      { id: "cash", label: "用零用錢付 1,500", cash: -1_500, safety: 0, result: "訂金交了，這個月比較緊。" },
    ],
  },
  {
    id: "dailyPayJob",
    month: 10,
    app: "chat",
    from: "徵才粉專",
    title: "暑假日領 3,000，在家打字",
    body: "加 LINE 就教你，只要先繳 2,000 保證金。",
    scam: true,
    big: true,
    options: [
      { id: "pay", label: "繳保證金", cash: -2_000, safety: -2, result: "繳了之後，對方說名額滿了，保證金不退。" },
      { id: "ask", label: careLine("問家人", "問生輔老師"), cash: 0, safety: 2, refusedScam: true, result: careLine("家人說正常的工作不會要你先付錢。你沒有繳。", "生輔老師說正常的工作不會要你先付錢。你沒有繳。") },
      { id: "ignore", label: "滑掉", cash: 0, safety: 1, refusedScam: true, result: "你滑掉了。" },
    ],
  },
  {
    id: "laptop",
    month: 13,
    app: "school",
    title: "高三要交報告，需要筆電",
    body: "新的 18,000。學長有一台二手的 8,000。",
    big: true,
    options: [
      { id: "new", label: "買新的（存款付）", cash: 0, bank: -18_000, safety: -1, result: "存款少了 18,000。" },
      { id: "used", label: "買學長的二手", cash: 0, bank: -8_000, safety: 1, result: "8,000 買到一台還能用的。" },
      { id: "library", label: "用學校電腦", cash: 0, safety: 0, result: "多跑幾趟圖書館。" },
    ],
  },
  {
    id: "pointsFriend",
    month: 15,
    app: "chat",
    from: "好友（新帳號）",
    title: "幫我買 1,000 點遊戲點數",
    body: "我帳號被鎖了，拍卡號給我，我晚點轉你。",
    scam: true,
    big: true,
    options: [
      { id: "buy", label: "買點數拍給他", cash: -1_000, safety: -2, result: "拍過去之後他就不讀了。是假帳號。" },
      { id: "call", label: "打電話問本人", cash: 0, safety: 2, refusedScam: true, result: "本人說帳號被盜了。你沒有買。" },
    ],
  },
  {
    id: "redEnvelope2",
    month: 17,
    app: "bank",
    title: "過年紅包 6,000",
    body: "今年也拿到了。",
    big: true,
    options: [
      { id: "saveAll", label: "全部存起來", cash: 0, bank: 6_000, safety: 2, result: "存款多了 6,000。" },
      { id: "half", label: "存一半", cash: 3_000, bank: 3_000, safety: 1, result: "存 3,000，留 3,000。" },
      { id: "spend", label: "全部自己用", cash: 6_000, safety: -1, result: "6,000 都在錢包裡。" },
    ],
  },
  {
    id: "gradTrip",
    month: 20,
    app: "chat",
    from: "同學群組",
    title: "畢業後要不要一起去墾丁？",
    body: "三天兩夜，一個人大概 6,000。",
    big: true,
    options: [
      { id: "go", label: "去，用存款", cash: 0, bank: -6_000, safety: 0, result: "去了。存款少了 6,000。" },
      { id: "cheap", label: "去，選便宜的行程", cash: 0, bank: -3_500, safety: 1, result: "住青旅，一樣好玩。" },
      { id: "no", label: "不去", cash: 0, safety: 0, result: "你留在家。" },
    ],
  },
];

/** A card's text on a date: 「{時薪}」 becomes the hourly minimum wage in force. */
export function cardBody(card: PrologueCard, on?: PayDate): string {
  return card.body.replaceAll("{時薪}", ` ${partTimeHourly(on)}`);
}

export function cardForMonth(month: number): PrologueCard | null {
  return PROLOGUE_CARDS.find((c) => c.month === month) ?? null;
}

export function findCard(id: string): PrologueCard | null {
  return PROLOGUE_CARDS.find((c) => c.id === id) ?? null;
}
