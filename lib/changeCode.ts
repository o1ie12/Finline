/**
 * 換一組代碼 (master fix Phase G2): the words, shared by the route
 * (app/api/account/code) and the settings control. No server code here.
 */
export const CHANGE_CODE_COPY = {
  no_code: "你是用 Google 登入的，沒有代碼可以換。",
  unavailable: "現在還不能換代碼，之後再試一次。",
  too_many: "今天已經換過好幾次了，明天再換。",
  failed: "沒有換成。檢查網路後再試一次。",
} as const;

export const CHANGE_CODE_ASK = {
  button: "換一組代碼",
  title: "要換一組新的代碼嗎？",
  body: "舊代碼馬上不能用，其他手機和電腦都會登出。這台會留著，新的代碼只會出現一次。",
  confirm: "換新代碼",
  done: "這是你的新代碼。換裝置時用它登入，舊的已經不能用了。",
} as const;
