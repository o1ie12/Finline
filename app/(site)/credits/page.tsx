import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import k from "@/components/course/kit.module.css";
import { CREDITS } from "@/lib/credits";

export const metadata: Metadata = pageMeta({
  title: "素材來源",
  description: "錢途使用的角色、字型、圖示和程式庫，作者與授權。",
  path: "/credits",
});

export default function CreditsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">素材來源</h1>
      <p className="mt-4 text-[16px] leading-[1.85] text-ink/90">
        錢途的角色、字型和圖示來自這些作者。謝謝他們用開放授權分享作品。
      </p>
      <ul className="mt-8 space-y-3">
        {CREDITS.map((c) => (
          <li key={c.name} className={`${k.card} px-5 py-4`}>
            <p className="font-medium">{c.name}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{c.what}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-faint">
              作者：{c.author}
              <br />
              授權：
              <a className="underline" href={c.licenseUrl} rel="noopener noreferrer" target="_blank">
                {c.license}
              </a>
              <br />
              來源：
              <a className="break-all underline" href={c.source} rel="noopener noreferrer" target="_blank">
                {c.source}
              </a>
              {c.changes ? (
                <>
                  <br />
                  修改：{c.changes}
                </>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
