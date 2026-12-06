import { HOME_LABEL, LIFE_MAIN } from "@/lib/flags";

/**
 * The words at sign-up (master fix Phase F1). With 人生 on, the account is
 * where a life is kept, not a ticket to a course; with it off the course
 * site keeps its own words. One place, so the page, the form and the saved
 * card say the same thing.
 */
export const SIGNUP_WORDS = LIFE_MAIN
  ? {
      title: "存下你的人生",
      headline: ["存下", "你的人生。"],
      create: "建立帳號，繼續過",
      done: HOME_LABEL,
      cardNote: "換手機或電腦時，用這組代碼接著過你的人生。不要給別人看。",
    }
  : {
      title: "建立學習卡",
      headline: ["拿一張", "學習卡。"],
      create: "建立並開始上課",
      done: "開始上課",
      cardNote: "換手機或電腦時，用這組代碼接著上課。不要給別人看。",
    };
