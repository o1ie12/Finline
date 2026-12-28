/**
 * The 社工's guide (docs/care-pilot.md 4.7), one A4 page. The page
 * /session/guide and docs/session-guide.md say the same thing; the minutes
 * are the session's target, timed again on the real devices (section 10).
 */
import { KEEP_DAYS } from "@/lib/classRooms";

export const GUIDE = {
  title: "場次說明：第一次自己管錢",
  steps: [
    { name: "開始前的 5 題", minutes: 3, what: "不給答案，看大家原本知道多少。" },
    { name: "詐騙", minutes: 5, what: "6 則訊息，判斷哪些是詐騙。" },
    { name: "薪資單", minutes: 3, what: "猜第一份薪水真的會進帳多少。" },
    { name: "租約", minutes: 3, what: "找出租約裡不合規定的一條。" },
    { name: "第一個月", minutes: 4, what: "零用錢、手機月租、要不要打工。" },
    { name: "結束前的 5 題", minutes: 3, what: "同樣 5 題，答完會看到答案。" },
  ],
  host: [
    "用登記過的帳號登入，打開 /session/host，選「自立準備」，按開始場次。",
    "把畫面上的網址和 6 個字的代碼念給大家，或寫在白板上。",
    "打開場次畫面，看每一步到了幾個人。畫面每 10 秒更新。",
    "大家都做完之後，按「結束場次」。",
  ],
  stored: `只存暱稱、兩輪的答案、做到哪一步和時間，${KEEP_DAYS} 天後刪除。`,
  stuck: "手機打不開或關掉了：用同一個代碼、同一個暱稱再加入一次，會回到原本那一步。",
  after: ["哪一個遊戲最像真的？", "哪裡看不懂？", "想到 18 歲以後，最擔心哪一件跟錢有關的事？"],
} as const;

export const GUIDE_MINUTES = GUIDE.steps.reduce((n, s) => n + s.minutes, 0);
