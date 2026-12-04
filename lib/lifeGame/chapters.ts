/**
 * 人生 chapters: each course line, played at the life moment it belongs to
 * (docs/archive/redesign/life-phase-2-3-report.md). A part runs one of the line's existing stations
 * (/line/<slug>/station/<n>), so there is no second copy of any content; the
 * station scores on the server and writes task_results and module_progress
 * as it does in 課程. The chapter reads the life's numbers on its intro card
 * and, when its last part is done, marks the line complete for teacher pages.
 */

import type { LineSlug } from "@/lib/lines";

export type Skill = "earn" | "manage" | "borrow" | "protect" | "grow";

export const SKILL_LABEL: Record<Skill, string> = {
  earn: "賺",
  manage: "管",
  borrow: "借",
  protect: "守",
  grow: "長",
};

/** When a part opens. */
export type Trigger =
  /** `after: "card"`: once the month's message has been answered (the chapter is about it). */
  | { stage: "prologue"; month: number; after?: "card" }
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

function part(slug: LineSlug, n: number, station: number, trigger: Trigger, moment: string, lead: string): ChapterPart {
  return { key: `${slug}:${n}`, slug, part: n, station, trigger, moment, lead };
}

export const CHAPTERS: ChapterDef[] = [
  {
    slug: "qixin",
    skill: "manage",
    parts: [
      part("qixin", 1, 1, { stage: "prologue", month: 0 }, "第一個月，自己管錢", "零用錢進來了。這個月的錢要怎麼排？"),
      part("qixin", 2, 2, { stage: "prologue", month: 2, after: "card" }, "記下這個月的錢", "錢進來、錢出去，記一次帳就知道夠不夠用。"),
    ],
  },
  {
    slug: "zhapian",
    skill: "protect",
    hidden: true,
    parts: [
      part("zhapian", 1, 9, { stage: "prologue", month: 3, after: "card" }, "那雙半價球鞋", "剛剛那則訊息，到底哪裡不對？"),
      part("zhapian", 2, 10, { stage: "prologue", month: 10, after: "card" }, "日領 3,000 的工作", "找暑假工作時看到的那則徵才。"),
      part("zhapian", 3, 11, { stage: "prologue", month: 15, after: "card" }, "好朋友的新帳號", "朋友要你幫忙買點數。"),
      part("zhapian", 4, 12, { stage: "bridge", year: 1 }, "一通「地檢署」的電話", "電話說你的帳戶涉案。"),
      part("zhapian", 5, 13, { stage: "adult", turn: 3 }, "客服說你被設成分期", "第一張卡之後的那通電話。"),
    ],
  },
  {
    slug: "cunqian",
    skill: "manage",
    parts: [
      part("cunqian", 1, 3, { stage: "prologue", month: 4, after: "card" }, "想要的東西，要存多久", "演唱會、筆電、旅行：訂一個存錢目標。"),
      part("cunqian", 2, 6, { stage: "prologue", month: 8 }, "錢放著會長大嗎", "存了半年，看時間怎麼幫你。"),
    ],
  },
  {
    slug: "baoshui",
    skill: "earn",
    parts: [
      part("baoshui", 1, 21, { stage: "prologue", month: 8 }, "五月，報稅季", "有打工的人會收到一張扣繳憑單。看看上面寫什麼。"),
      part("baoshui", 2, 19, { stage: "adult", turn: 10 }, "第一次自己報稅", "工作滿一年的五月。"),
    ],
  },
  {
    slug: "zhiya",
    skill: "earn",
    parts: [
      part("zhiya", 1, 39, { stage: "prologue", month: 9 }, "暑假前，想想以後做什麼", "從你的興趣出發，看幾條路的樣子。"),
      part("zhiya", 2, 40, { stage: "bridge", year: 3 }, "第一份全職工作", "畢業前，比較兩份工作的收入曲線。"),
    ],
  },
  {
    slug: "xinyong",
    skill: "borrow",
    parts: [
      part("xinyong", 1, 4, { stage: "bridge", year: 0 }, "十八歲，第一個分期邀請", "手機店說：0 利率，每月只要 1,000。"),
      part("xinyong", 2, 7, { stage: "bridge", year: 2 }, "第一張帳單", "看懂帳單，才知道最低應繳在騙你什麼。"),
    ],
  },
  {
    slug: "xuedai",
    skill: "borrow",
    parts: [
      part("xuedai", 1, 14, { stage: "bridge", year: 0, path: "university" }, "要不要申請學貸", "學費單來了。"),
      part("xuedai", 2, 15, { stage: "bridge", year: 1, path: "university" }, "學貸怎麼還", "還款從畢業後一年開始。"),
    ],
  },
  {
    slug: "zuwu",
    skill: "protect",
    parts: [
      part("zuwu", 1, 24, { stage: "bridge", year: 0, path: "university" }, "第一次在外面租房", "宿舍抽不到，要找雅房。"),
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
    parts: [part("caiwujuece", 1, 41, { stage: "adult", turn: 36 }, "有人勸你買預售屋", "工作幾年後，家人說該買房了。")],
  },
];

export const CHAPTER_PARTS: ChapterPart[] = CHAPTERS.flatMap((c) => c.parts);

export function chapterOf(slug: string): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.slug === slug);
}

export function partOf(key: string): ChapterPart | undefined {
  return CHAPTER_PARTS.find((p) => p.key === key);
}

/** The chapter's quick questions: three from the line's pre/post bank, the same before and after. */
export const QUICK_QUESTION_COUNT = 3;
