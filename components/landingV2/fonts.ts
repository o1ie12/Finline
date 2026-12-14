import { Geist } from "next/font/google";

/**
 * The landing's number face: Geist, tabular and calm. It replaced Barlow
 * Condensed in the second pass (the squeezed poster numerals read as a
 * template, not as a bank statement).
 */
export const landingNum = Geist({
  variable: "--font-lv-num",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Noto Sans TC as a variable font (weight axis 100 to 900): the offer animates
 * font-weight. Loaded on this page only, the same non-blocking way the root
 * layout loads 400/500/700 (components/FontLink.tsx).
 */
export const NOTO_VARIABLE_HREF = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@100..900&display=swap";
