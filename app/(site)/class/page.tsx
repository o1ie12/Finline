import type { Metadata } from "next";
import Link from "next/link";
import k from "@/components/course/kit.module.css";

export const metadata: Metadata = {
  title: "課堂模式",
  description: "老師開一個房間，學生用房間代碼加入。題目來自每門課的前後測題庫。",
};

export default function ClassLandingPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold">課堂模式</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
        老師開一場即時測驗，學生用房間代碼加入。題目直接使用各門課的前後測題庫，不用另外準備。
      </p>

      <div className="mt-8 space-y-3">
        <Link
          href="/class/host"
          className="block rounded-2xl bg-ink px-6 py-5 text-white transition-opacity hover:opacity-90"
        >
          <p className="text-lg font-medium">我是老師</p>
          <p className="mt-1 text-sm text-white/70">開一個房間，選一門課的題庫，取得房間代碼。</p>
        </Link>
        <Link
          href="/class/play"
          className={`${k.tile} px-6 py-5`}
        >
          <p className="text-lg font-medium">我是學生</p>
          <p className="mt-1 text-sm text-ink-soft">輸入老師給的房間代碼加入。</p>
        </Link>
        <Link
          href="/class/life/host"
          className={`${k.tile} px-6 py-5`}
        >
          <p className="text-lg font-medium">人生賽局</p>
          <p className="mt-1 text-sm text-ink-soft">全班分隊，每隊經營同一個人生，看誰的財務最健康。</p>
        </Link>
      </div>
      {/* user-flow F: what each course covers, for a teacher matching it to the 課綱 */}
      <Link href="/lines" className="mt-4 inline-flex min-h-11 items-center text-[15px] font-medium text-ink underline underline-offset-4">
        看全部課程和對應課綱
      </Link>
      {/* spec 12 TCH-2.5 */}
      <p className="mt-5 text-sm text-ink-soft">
        第一次用？看{" "}
        <Link href="/teachers" className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4">
          課堂使用說明
        </Link>
        。
      </p>
    </div>
  );
}
