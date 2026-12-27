/**
 * The line under a 徽章 on its share card: the moment in the student's own
 * life, e.g. 「17 歲，拒絕了日領 3,000 的打字工作」. Read from the story's
 * decision log; when the life was started over and the moment is gone,
 * the badge's own description is used. Never money totals, never a wrong
 * choice, never anything but the good moment itself.
 */

import { badgeById } from "@/lib/ledger/rules";
import { careLine } from "@/lib/audience";

interface DecisionLike {
  key: string;
  ageMonths: number;
}

/** The scam cards, and how refusing each one is told. */
const SCAM_MOMENTS: Record<string, string> = {
  sneakers: "沒有先轉帳買半價球鞋",
  dailyPayJob: "拒絕了日領 3,000 的打字工作",
  pointsFriend: "沒有幫「好友」買遊戲點數",
};

/** Card keys whose refusing choice gives scamRefused (the refusing options' labels). */
const REFUSALS: Record<string, readonly string[]> = {
  sneakers: ["先查這個帳號", "不理它"],
  dailyPayJob: [careLine("問家人", "問生輔老師"), "滑掉"],
  pointsFriend: ["打電話問本人"],
};

/** A 徽章 as the shelf, the phone notice and the share card show it. */
export interface BadgeCard {
  id: string;
  label: string;
  rarity: "common" | "uncommon" | "legendary";
  /** The moment in the student's own life (badgeMoment). */
  moment: string;
}

type StoryLike = { decisions?: readonly (DecisionLike & { choice?: string })[] } | null | undefined;

/** Badge rows as cards, unknown ids dropped. */
export function badgeCards(rows: readonly { badge_id: string }[], story: StoryLike): BadgeCard[] {
  return rows.flatMap((r) => {
    const b = badgeById(r.badge_id);
    return b ? [{ id: b.id, label: b.label, rarity: b.rarity, moment: badgeMoment(b.id, story) }] : [];
  });
}

/** The phone notice's title. */
export const badgeNoticeTitle = (label: string) => `你拿到徽章：${label}`;

const age = (months: number) => `${Math.floor(months / 12)} 歲，`;

export function badgeMoment(badgeId: string, story: StoryLike): string {
  const fallback = badgeById(badgeId)?.how ?? "";
  const decisions = story?.decisions ?? [];
  switch (badgeId) {
    case "scamRefused": {
      const d = decisions.find((x) => {
        const card = x.key.startsWith("card:") ? x.key.slice(5) : "";
        return card in SCAM_MOMENTS && REFUSALS[card].includes(x.choice ?? "");
      });
      return d ? `${age(d.ageMonths)}${SCAM_MOMENTS[d.key.slice(5)]}` : fallback;
    }
    case "dca": {
      const d = decisions.find((x) => x.key.startsWith("dca:"));
      return d ? `${age(d.ageMonths)}開始每個月定期定額` : fallback;
    }
    case "debtFree": {
      // The first card paid off after the student started paying interest.
      const from = decisions.findIndex((x) => x.key.startsWith("revolve:"));
      const d = from < 0 ? undefined : decisions.slice(from).find((x) => x.key.startsWith("paid:"));
      return d ? `${age(d.ageMonths)}把循環中的卡債還清` : fallback;
    }
    case "chapterAll":
      return "18 歲，高中篇的每一章都完成";
    case "allLines":
      return "每一條課程線都完成";
    default:
      return fallback;
  }
}
