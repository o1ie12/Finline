import { Barlow_Condensed } from "next/font/google";

/** The landing's number face (spec 3): Barlow Condensed 500 to 800. */
export const landingNum = Barlow_Condensed({
  variable: "--font-lv-num",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

/**
 * Noto Sans TC as a variable font (weight axis 100 to 900): the offer animates
 * font-weight. Loaded on this page only, the same non-blocking way the root
 * layout loads 400/500/700 (components/FontLink.tsx).
 */
export const NOTO_VARIABLE_HREF = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@100..900&display=swap";
