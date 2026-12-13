import { randomInt } from "node:crypto";
import { CODE_LENGTHS, MAX_CODE_LENGTH, NEW_CODE_LENGTH, OLD_CODE_LENGTH, newCodeLength } from "@/lib/codeLength";

// Unambiguous alphabet — no 0/O, 1/I/L to avoid confusion when read aloud
// or typed from a phone by a returning student.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export { CODE_LENGTHS, MAX_CODE_LENGTH, NEW_CODE_LENGTH, OLD_CODE_LENGTH, newCodeLength };

/**
 * Rebuild Phase 2: a new account's code is 8 characters (31^8, about 853
 * billion codes against 887 million at 6), and always holds a letter and a
 * digit, so it never reads as a number or a word. A 6-character code from
 * before keeps working (lib/codeLength.ts).
 */
export function generateAccessCode(length: number = newCodeLength()): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < length; i++) {
      code += ALPHABET[randomInt(ALPHABET.length)];
    }
    // The longer code always mixes letters and digits; a 6-character code is made as it always was.
    if (length < NEW_CODE_LENGTH || (/[A-Z]/.test(code) && /[2-9]/.test(code))) return code;
  }
}

/**
 * What was typed, as a code: upper case, letters and digits only. `max` is
 * the longest it may be: a login code is up to 8; a class room code passes 6.
 */
export function normalizeAccessCode(input: string, max: number = MAX_CODE_LENGTH): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, max);
}

/** A login code's shape: 6 characters (an older account) or 8 (a new one). */
export function isValidAccessCodeShape(code: string): boolean {
  return [OLD_CODE_LENGTH, NEW_CODE_LENGTH].includes(code.length) && new RegExp(`^[${ALPHABET}]+$`).test(code);
}
