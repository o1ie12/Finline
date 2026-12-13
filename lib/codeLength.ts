/**
 * How long a login code is (rebuild Phase 2). Client-safe: the forms read
 * it too. An account made before the rebuild has 6 characters and keeps
 * them for good; a new account gets 8 once NEXT_PUBLIC_TABS_V2 is on.
 */
import { TABS_V2 } from "@/lib/flags";

export const OLD_CODE_LENGTH = 6;
export const NEW_CODE_LENGTH = 8;
/** The longest code a form takes, with the flag on or off. */
export const MAX_CODE_LENGTH = TABS_V2 ? NEW_CODE_LENGTH : OLD_CODE_LENGTH;
/** Every length a login code can have. */
export const CODE_LENGTHS: readonly number[] = TABS_V2 ? [OLD_CODE_LENGTH, NEW_CODE_LENGTH] : [OLD_CODE_LENGTH];

/** How long a new account's code is: 8 with the flag, 6 without. */
export function newCodeLength(v2: boolean = TABS_V2): number {
  return v2 ? NEW_CODE_LENGTH : OLD_CODE_LENGTH;
}

/** The words for the code field: with both lengths in use, the field does not name one. */
export const CODE_PLACEHOLDER = TABS_V2 ? "輸入代碼" : "輸入 6 碼";
/** 「用建立帳號時拿到的 …」 */
export const CODE_NOUN = TABS_V2 ? "代碼" : "6 碼";
