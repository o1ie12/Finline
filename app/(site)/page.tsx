import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Landing } from "@/components/landing/Landing";
import { readVariant, VARIANT_COOKIE } from "@/lib/anon";
import { LANDING_SPLIT, LANDING_V2, SHOW_PLACEHOLDER_VOICES } from "@/lib/flags";
import { LandingV2 } from "@/components/landingV2/LandingV2";
import { landingNum } from "@/components/landingV2/fonts";
import { isGoogleAuthConfigured } from "@/lib/supabaseAuth";
import { pageMeta } from "@/lib/pageMeta";
import { getCurrentStudent } from "@/lib/session";

// 11 META-1: the home page keeps the site title as is (no template).
export const metadata: Metadata = {
  ...pageMeta({
    title: "錢途 Finline | 從 16 歲開始，過一次你的人生",
    description: "錢途是給台灣高中生的免費理財遊戲。從 16 歲開始過一次人生：打工領薪水、繳帳單、存錢、遇到詐騙訊息，每個決定都會留下來。也可以只上理財課程。",
    path: "/",
    // The title already carries the brand; the share card does not add it again.
    shareTitle: "錢途 Finline | 從 16 歲開始，過一次你的人生",
  }),
  title: { absolute: "錢途 Finline | 從 16 歲開始，過一次你的人生" },
};

export default async function Home() {
  // A2: the session is read here, so a signed-in student is not shown the guest page.
  const student = await getCurrentStudent();
  // Landing v2 (the motion landing) takes the signed-out landing over, the
  // hero test included. Signed-in students keep their own home as before.
  if (LANDING_V2 && !student) {
    return <LandingV2 googleOn={isGoogleAuthConfigured()} voices={SHOW_PLACEHOLDER_VOICES} fontClass={landingNum.variable} />;
  }
  // B2: the hero test's version, set by proxy.ts on this same request, so the
  // first paint already has the right button.
  const variant = LANDING_SPLIT && !student ? readVariant((await cookies()).get(VARIANT_COOKIE)?.value) : null;
  return <Landing signedIn={Boolean(student)} home={student?.home ?? null} variant={variant} />;
}
