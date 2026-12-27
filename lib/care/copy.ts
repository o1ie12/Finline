/**
 * The session's own words (docs/care-pilot.md 4.3 to 4.5). One sentence per
 * screen. The same for both audiences: none of them names a family or the
 * situation. Ryan reads these out loud with the audit (docs/care-copy-audit.md).
 */
import type { GameStep } from "./session";

/** 這是什麼意思？ on each game: one plain sentence about what to do. */
export const HELP: Record<GameStep | "pre" | "post", string> = {
  pre: "選你覺得對的答案；不知道就選「不知道」，這一輪不算分。",
  fraud: "看完訊息，判斷它是詐騙還是一般訊息：要你先付錢、交出帳戶或對別人保密的，通常是詐騙。",
  payslip: "應發是公司寫的薪水，實發是扣掉勞保和健保之後，真的進到你帳戶的錢。",
  lease: "押金是租屋時先交給房東的錢，退租時要還你；法律限制它最多是 2 個月的租金。",
  month: "每個月固定要付的錢（像手機月租）會一直扣，選之前先想一年是多少。",
  post: "跟開始時一樣的題目；這次答完會告訴你答案。",
};

/** What each game asks, as its screen's title. */
export const ASK: Record<GameStep, string> = {
  fraud: "這則訊息是詐騙嗎？",
  payslip: "你覺得這個月真的會拿到多少？",
  lease: "這份租約有一條違反規定，是哪一條？",
  month: "",
};

/** The screen between games: one sentence about what just happened (4.3). */
export const BETWEEN: Record<GameStep, string> = {
  fraud: "要你先付錢、交出帳戶，或叫你不要跟任何人說的，都是詐騙的訊號。",
  payslip: "薪水進帳前會先扣勞保和健保，所以實發一定比月薪少。",
  lease: "押金超過 2 個月租金的條款不合規定，簽之前要先看。",
  month: "每個月固定的支出，選的時候乘以 12 再決定。",
};

export const COPY = {
  joinTitle: "輸入代碼",
  joinHint: "代碼有 6 個字，會寫在前面或念給你聽。",
  codeLabel: "代碼",
  next: "下一步",
  nickTitle: "取一個暱稱",
  nickLabel: "暱稱",
  nickHint: "不要用本名",
  start: "開始",
  itsMe: "是我，繼續",
  another: "換一個暱稱",
  checkKicker: (round: "pre" | "post", i: number, n: number) => `${round === "pre" ? "開始前" : "結束前"}・第 ${i} 題，共 ${n} 題`,
  dontKnow: "不知道",
  goOn: "繼續",
  nextGame: "下一個",
  helpLink: "這是什麼意思？",
  scam: "是詐騙",
  normal: "一般訊息",
  rightScam: "對，這是詐騙。",
  rightNormal: "對，這是一般訊息。",
  wrongScam: "這其實是詐騙。",
  wrongNormal: "這其實是一般訊息。",
  ifBelieved: "如果你照做：",
  answerIs: (a: string) => `答案是：${a}`,
  endTitle: "做完了",
  endLine: "今天的四件事：詐騙、薪資單、租約、每個月的錢。之後真的會遇到。",
  ended: "這個場次已經結束了。",
  loading: "載入中",
  offline: "連不上，請再按一次。",
} as const;

/** The end screen's line with the player's own numbers (4.4). */
export function endScore(pre: number, post: number): string {
  return `你答對的題數：開始 ${pre} 題 → 結束 ${post} 題`;
}
