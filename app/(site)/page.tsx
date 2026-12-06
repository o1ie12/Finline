import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { pageMeta } from "@/lib/pageMeta";
import { getCurrentStudent } from "@/lib/session";

// 11 META-1: the home page keeps the site title as is (no template).
export const metadata: Metadata = {
  ...pageMeta({
    title: "錢途 Finline | 從 16 歲開始，過一次你的人生",
    description: "錢途是給台灣高中生的免費理財遊戲。從 16 歲開始過一次人生：打工領薪水、繳帳單、存錢、遇到詐騙訊息，每個決定都會留下來。也可以只上理財課程。",
    path: "/",
  }),
  title: { absolute: "錢途 Finline | 從 16 歲開始，過一次你的人生" },
};

export default async function Home() {
  // A2: the session is read here, so a signed-in student is not shown the guest page.
  const student = await getCurrentStudent();
  return <Landing signedIn={Boolean(student)} />;
}
