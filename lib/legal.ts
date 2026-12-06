/**
 * 11 LEGAL-2: one date for the privacy policy and the terms, shown on both.
 * Change it, and add a line to LEGAL_CHANGES, on every edit to either page.
 */
export const LEGAL_UPDATED_AT = "2026 年 12 月 6 日";

export const LEGAL_CHANGES: { date: string; page: "privacy" | "terms" | "both"; change: string }[] = [
  { date: "2026-12-06", page: "privacy", change: "「3. 技術性資料」加上一句：匿名使用紀錄，不含姓名或代碼，120 天後刪除。" },
  { date: "2026-12-06", page: "both", change: "頁首加上「本頁為一般說明」；未滿 18 歲請讓家長或老師知道（取代原本的 13 歲）。隱私權政策寫清楚收集哪些資料、為什麼、保存多久、怎麼刪除，以及資料存放在台灣以外的伺服器；列出 AI 教練（Anthropic）和 Google 登入。" },
  { date: "2026-11-27", page: "both", change: "標點修正：隱私權政策兩處破折號改為逗號與冒號；服務條款開頭的驚嘆號改為句號。內容沒有改變。" },
  { date: "2026-11-14", page: "privacy", change: "「3. 技術性資料」加上一句：課堂模式為了防止亂猜房間代碼而暫存的代碼。" },
  { date: "2026-11-03", page: "terms", change: "「三、使用資格」改名為「三、誰可以使用」；「歷史回放投資模擬」加上連結。" },
  { date: "2026-11-03", page: "both", change: "兩頁共用同一個更新日期，並在頁尾列出修改紀錄。" },
  { date: "2026-08", page: "both", change: "第一版。" },
];
