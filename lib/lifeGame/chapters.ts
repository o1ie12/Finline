/**
 * 人生 chapters: each course line, played at the life moment it belongs to
 * (docs/archive/redesign/life-phase-2-3-report.md). A part runs one of the line's existing stations
 * (/line/<slug>/station/<n>), so there is no second copy of any content; the
 * station scores on the server and writes task_results and module_progress
 * as it does in 課程. The chapter reads the life's numbers on its intro card
 * and, when its last part is done, marks the line complete for teacher pages.
 */

import type { LineSlug } from "@/lib/lines";
import { careLine } from "@/lib/audience";

export type Skill = "earn" | "manage" | "borrow" | "protect" | "grow";

export const SKILL_LABEL: Record<Skill, string> = {
  earn: "賺",
  manage: "管",
  borrow: "借",
  protect: "守",
  grow: "長",
};

/**
 * When a part opens (master fix spec Phase C, 2026-12-06: the lesson comes
 * after the decision it is about).
 *   - prologue: at the end of month `month`'s summary, the month it follows.
 *     `firstSlip`: or sooner, at the end of the first month with a pay slip.
 *   - bridge: when year `year` begins (year 0: at the path choice; later
 *     years: after the year before's card).
 *   - adult: at a turn, when the emergency fund reaches 3 months, or as an
 *     optional offer.
 * A waiting part holds the month only after it has waited 2 months
 * (prologue, adult); in the bridge it holds the next year (D9). See
 * story.ts `holdingPart`.
 */
export type Trigger =
  | { stage: "prologue"; month: number; firstSlip?: boolean }
  | { stage: "bridge"; year: number; path?: "university" | "work" }
  | { stage: "adult"; turn: number }
  | { stage: "adult"; when: "efReady" }
  | { stage: "adult"; when: "optional"; fromTurn: number };

export interface ChapterPart {
  /** Unique: `${slug}:${part}`. */
  key: string;
  slug: LineSlug;
  part: number;
  station: number;
  trigger: Trigger;
  /** The life moment, on the intro card. */
  moment: string;
  /** One line on what this part is about. */
  lead: string;
  /** The decision this part follows (`Decision.key`), named on the offer card: 「你剛剛選了…」. */
  follows?: string;
  /** One line on the offer card tying what just happened to the lesson. */
  offer?: string;
  /** The offer line for a student without the part-time job (報稅線 part 1). */
  offerNoJob?: string;
  /** D6: in 人生 the unit ends on its score, without the closing review (課程 keeps it). */
  brief?: boolean;
}

export interface ChapterDef {
  slug: LineSlug;
  skill: Skill;
  parts: ChapterPart[];
  /** Never announced as what it is (詐騙線 arrives as messages). */
  hidden?: boolean;
  /** Can be skipped and played later from the map. */
  optional?: boolean;
}

function part(
  slug: LineSlug,
  n: number,
  station: number,
  trigger: Trigger,
  moment: string,
  lead: string,
  more: Pick<ChapterPart, "follows" | "offer" | "offerNoJob" | "brief"> = {},
): ChapterPart {
  return { key: `${slug}:${n}`, slug, part: n, station, trigger, moment, lead, ...more };
}

export const CHAPTERS: ChapterDef[] = [
  {
    slug: "qixin",
    skill: "manage",
    parts: [
      part("qixin", 1, 1, { stage: "prologue", month: 0 }, "第一個月，自己管錢", "399 還是 599？選手機方案，就是一次需要和想要。", {
        follows: "card:phonePlan",
        offer: "想要和需要，常常在你沒注意的時候就決定了。",
        brief: true,
      }),
      part("qixin", 2, 2, { stage: "prologue", month: 2 }, "記下這個月的錢", "錢進來、錢出去，記一次帳就知道夠不夠用。", {
        follows: "card:drinks",
        offer: "一杯 60 不多，一個月加起來是多少？記一次帳就知道。",
      }),
    ],
  },
  {
    slug: "zhapian",
    skill: "protect",
    hidden: true,
    parts: [
      // D1 option (a): 客服站 after the fake shop; 假投資站 moves to the bridge's 穩賺 5% card.
      part("zhapian", 1, 11, { stage: "prologue", month: 3 }, "那雙半價球鞋", "網購之後，接到「客服」的電話。", {
        follows: "card:sneakers",
        offer: "網購之後，最常接到的就是假客服的電話：說你被設成分期，要你去 ATM 解除。",
      }),
      part("zhapian", 2, 10, { stage: "prologue", month: 10 }, "日領 3,000 的工作", "找暑假工作時看到的那則徵才。", {
        follows: "card:dailyPayJob",
        offer: "日領 3,000、先繳保證金的工作，要的常常是你的帳戶。",
      }),
      part("zhapian", 3, 12, { stage: "prologue", month: 15 }, "好朋友的新帳號", "朋友要你幫忙買點數。", {
        follows: "card:pointsFriend",
        offer: "訊息是熟人傳的，不代表是熟人本人。",
      }),
      part("zhapian", 4, 13, { stage: "bridge", year: 1 }, "一通「地檢署」的電話", "電話裡叫得出你的全名，說你的帳戶涉案。", {
        offer: "對方叫得出你的名字，不代表電話是真的。",
      }),
      part("zhapian", 5, 9, { stage: "bridge", year: 3 }, "穩賺月報酬 5%", "朋友找你投資，說他已經賺好幾個月了。", {
        follows: "bridge:2",
        offer: "保證高報酬的投資群組，是最常見的詐騙起點。",
      }),
    ],
  },
  {
    slug: "cunqian",
    skill: "manage",
    parts: [
      // D1: 習慣站 (goals) after 演唱會, 複利站 after 紅包.
      part("cunqian", 1, 6, { stage: "prologue", month: 4 }, "想要的東西，要存多久", "演唱會、筆電、旅行：訂一個存錢目標。", {
        follows: "card:concert",
        offer: "想要的東西先訂成目標，就知道每個月要存多少。",
      }),
      part("cunqian", 2, 3, { stage: "prologue", month: 5 }, "錢放著會長大嗎", "紅包的錢放著不動，幾年後會變多少？", {
        follows: "card:redEnvelope",
        offer: "存下來的錢放著，時間會幫你把它變大一點。",
      }),
    ],
  },
  {
    slug: "baoshui",
    skill: "earn",
    parts: [
      // D2: after the first payday with a pay slip; without the job, at month 8 (May, 報稅季).
      part("baoshui", 1, 21, { stage: "prologue", month: 8, firstSlip: true }, "第一張薪資單", "有打工的人，年初會收到一張扣繳憑單。看看上面寫什麼。", {
        offer: "薪水單上扣掉的錢，到了報稅季會出現在扣繳憑單上。",
        offerNoJob: "之後打工會用到：薪水單和扣繳憑單上寫的是什麼。",
      }),
      part("baoshui", 2, 19, { stage: "adult", turn: 10 }, "第一次自己報稅", "工作滿一年的五月。"),
    ],
  },
  {
    slug: "zhiya",
    skill: "earn",
    parts: [
      // D2: after the part-time offer (month 1).
      part("zhiya", 1, 39, { stage: "prologue", month: 1 }, "要不要去打工", "從你的興趣出發，看幾條路的樣子。", {
        follows: "card:partTimeOffer",
        offer: "打工之前，先想想自己以後想做什麼。",
      }),
      part("zhiya", 2, 40, { stage: "bridge", year: 3 }, "第一份全職工作", "畢業前，比較兩份工作的收入曲線。"),
    ],
  },
  {
    slug: "xinyong",
    skill: "borrow",
    parts: [
      part("xinyong", 1, 4, { stage: "bridge", year: 1 }, "十八歲，第一個分期邀請", "手機店說：0 利率，每月只要 1,000。", {
        follows: "bridge:0",
        offer: "0 利率分期，看起來不用多付錢。看看它算進了什麼。",
      }),
      part("xinyong", 2, 7, { stage: "bridge", year: 2 }, "第一張帳單", "看懂帳單，才知道最低應繳在騙你什麼。"),
    ],
  },
  {
    slug: "xuedai",
    skill: "borrow",
    parts: [
      part("xuedai", 1, 14, { stage: "bridge", year: 0, path: "university" }, "要不要申請學貸", "學費單來了。", { follows: "bridge:path" }),
      part("xuedai", 2, 15, { stage: "bridge", year: 1, path: "university" }, "學貸怎麼還", "還款從畢業後一年開始。"),
    ],
  },
  {
    slug: "zuwu",
    skill: "protect",
    parts: [
      part("zuwu", 1, 24, { stage: "bridge", year: 0, path: "university" }, "第一次在外面租房", "宿舍抽不到，要找雅房。", { follows: "bridge:path" }),
      part("zuwu", 2, 25, { stage: "adult", turn: 5 }, "看懂租約", "簽名之前先看這幾條。"),
    ],
  },
  {
    slug: "baoxian",
    skill: "protect",
    parts: [
      part("baoxian", 1, 29, { stage: "adult", turn: 1 }, "薪資單上的勞保健保", "第一份全職薪水，扣掉的那幾行是什麼。"),
      part("baoxian", 2, 30, { stage: "adult", turn: 8 }, "要不要買保險", "同事推薦了一張保單。"),
    ],
  },
  {
    slug: "touzi",
    skill: "grow",
    parts: [
      part("touzi", 1, 5, { stage: "adult", when: "efReady" }, "緊急預備金存滿三個月了", "多出來的錢，可以開始想投資了。"),
      part("touzi", 2, 8, { stage: "adult", turn: 18 }, "定期定額", "每個月固定買一點。"),
    ],
  },
  {
    slug: "chuangye",
    skill: "earn",
    optional: true,
    parts: [part("chuangye", 1, 34, { stage: "adult", when: "optional", fromTurn: 12 }, "下班後的副業", "朋友找你一起擺攤。")],
  },
  {
    slug: "caiwujuece",
    skill: "manage",
    parts: [part("caiwujuece", 1, 41, { stage: "adult", turn: 36 }, "有人勸你買預售屋", careLine("工作幾年後，家人說該買房了。", "工作幾年後，身邊的人都說該買房了。"))],
  },
];

export const CHAPTER_PARTS: ChapterPart[] = CHAPTERS.flatMap((c) => c.parts);

export function chapterOf(slug: string): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.slug === slug);
}

export function partOf(key: string): ChapterPart | undefined {
  return CHAPTER_PARTS.find((p) => p.key === key);
}

/**
 * D7 (master fix Phase D): the part that asks the quick questions after. It
 * is the line's last part inside the stage of its first part (prologue,
 * bridge or adult), where the questions before were asked, so a 4-week club
 * test in the prologue gets its pair instead of waiting years for 詐騙線's
 * last part in adult life.
 */
export function isPostPart(p: ChapterPart): boolean {
  const def = chapterOf(p.slug);
  if (!def) return false;
  const stage = def.parts[0].trigger.stage;
  const inStage = def.parts.filter((x) => x.trigger.stage === stage);
  return inStage[inStage.length - 1].key === p.key;
}

/** The chapter's quick questions: three from the line's pre/post bank, the same before and after. */
export const QUICK_QUESTION_COUNT = 3;

const BRIDGE_YEAR = ["十八歲", "大一", "大二", "大三", "大四"] as const;

/**
 * When the life first reaches a line (user-flow spec D2), for the locked
 * cards on 練習: its first part's trigger, in the words the life uses.
 *   prologue month → 高二 · 3 月 (the same labels as story.ts)
 *   bridge year    → 十八歲 for year 0, then 大一 to 大四
 *   adult          → 出社會
 */
export function lineMeetsAt(slug: string): string | null {
  const t = chapterOf(slug)?.parts[0]?.trigger;
  if (!t) return null;
  if (t.stage === "prologue") {
    // story.ts schoolYearLabel and prologueCalendarMonth (not imported: story.ts imports this file)
    const school = t.month < 10 ? "高二" : "高三";
    const calendar = ((9 - 1 + t.month) % 12) + 1;
    return `${school} · ${calendar} 月`;
  }
  if (t.stage === "bridge") return BRIDGE_YEAR[Math.min(t.year, BRIDGE_YEAR.length - 1)];
  return "出社會";
}
