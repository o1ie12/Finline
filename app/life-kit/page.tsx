import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIFE_MAIN } from "@/lib/flags";
import { LifeKit } from "./LifeKit";

export const metadata: Metadata = { title: "人生 UI kit", robots: { index: false, follow: false } };

const SCREENS = ["character", "buttons", "money", "phone", "sheet", "moment"] as const;
export type KitScreen = (typeof SCREENS)[number];

/**
 * 人生 Phase 1: every piece of the game UI kit, one phone screen at a time
 * (?s=character|buttons|money|phone|sheet|moment), for the owner to try on a
 * phone and for check:screens to capture. 404 with NEXT_PUBLIC_LIFE_MAIN off.
 * The figures on it are labelled examples, not anyone's money.
 */
export default async function LifeKitPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  if (!LIFE_MAIN) notFound();
  const { s } = await searchParams;
  const screen = (SCREENS as readonly string[]).includes(s ?? "") ? (s as KitScreen) : "character";
  return <LifeKit screen={screen} screens={[...SCREENS]} />;
}
