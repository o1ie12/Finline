import { SOURCES, type SourceId } from "@/content/sources";
import Link from "next/link";
import { stationLetterCode } from "@/lib/design/lineCode";
import { lineVars } from "@/lib/design/lineVars";
import { LINES, START_LINE, endStation, getLine, type LineMeta, type LineSlug } from "@/lib/lines";
import { lineStats } from "@/lib/lineStats";
import { getModule } from "@/lib/modules";
import { sampleQuestion } from "@/lib/coursePreview";
import { SampleQuestion } from "@/components/course/SampleQuestion";
import { SectionTag } from "./bits";
import { Dock, Roll } from "@/components/ui/Roll";
import { FareGate } from "./FareGate";
import { LifePreview } from "./LifePreview";
import { homeHref, homeLabel } from "@/lib/home";
import type { Variant } from "@/lib/anon";
import type { StudentHome } from "@/lib/types";
import { LandingView, TrackedLink } from "./Tracked";
import s from "./landing.module.css";

// The start line first (06 G5 item 3), then three more.
const FEATURED: LineSlug[] = [START_LINE, ...(["xinyong", "cunqian", "zhapian"] as LineSlug[]).filter((s) => s !== START_LINE)].slice(0, 4) as LineSlug[];
/** The game's first run; a guest plays the first chapter without an account. */
const LIFE_START = "/life/start?from=landing";
/** The no-account scam game (user-flow spec B1). */
const GAME_START = "/try/scam";

// The figures the lessons already teach (lib/modules.ts, content/lines/xinyong.ts)
// and the old landing showed; the 0.3% stock rate is pinned by tests/regressions.
// 11 VERIFY-1: every figure has a primary source (content/sources.ts),
// shown under it.
const TAIWAN: { title: string; body: string; figure: string; unit: string; source: SourceId }[] = [
  { title: "股票價差不課所得稅", body: "個人買賣上市櫃股票和 ETF 的價差，目前停徵所得稅；改在賣出時課證交稅，賺賠都收。", figure: "0.1%", unit: "股票型 ETF 證交稅（股票 0.3%）", source: "securitiesTax" },
  { title: "勞退自動幫你存", body: "一上工，雇主每月至少提繳 6%（依月提繳工資分級表）到你的勞退個人專戶，不用申請。", figure: "6%", unit: "雇主每月至少提繳", source: "pension" },
  { title: "全民健保自動納保", body: "上班族的保費由自己、雇主和政府分攤，不綁定任何一家私人保險公司。", figure: "3 方", unit: "分攤保費", source: "healthInsurance" },
  { title: "信用卡利率有上限", body: "信用卡循環利率最高 15%；只繳最低應繳時，沒繳的部分就用這個利率算利息。", figure: "15%", unit: "循環利率上限", source: "revolvingCap" },
];

// 2026-11-17: the 誰在做錢途 section had only placeholders. Set this to true
// once the team's photos and names (and any partner's written agreement) are in.
const SHOW_TEAM = false;

const lineCode = (line: LineMeta) => stationLetterCode(line, 1).replace(/\d+$/, "");
const stationName = (n: number) => getModule(n)?.station ?? "";

/**
 * The public landing (2026-10-24 redesign; 2026-11-13: it opens on doing;
 * 2026-12-05: it opens on 人生): the hero whose button starts 人生 without
 * an account, with the game's own room, phone and pay slip beside it; one
 * real question to try, the first courses, Taiwan's rules, and the fare gate
 * that leads to sign-up. Every line, station and minute comes from the lines
 * themselves.
 */
export function Landing({
  signedIn = false,
  home: studentHome = null,
  variant = null,
}: {
  signedIn?: boolean;
  /** the signed-in student's home (migration-37) */
  home?: StudentHome | null;
  /** the hero test (user-flow spec B2): null when NEXT_PUBLIC_LANDING_SPLIT is off */
  variant?: Variant | null;
}) {
  const lines = (slugs: LineSlug[]) => slugs.map((slug) => getLine(slug)!);
  const credit = getLine(START_LINE)!;
  const creditFirst = credit.stationModules[0];
  // 2026-11-13: the first module plays without an account (lib/tasks/check.ts).
  const firstModule = `/line/${START_LINE}/station/${creditFirst}`;
  const sample = sampleQuestion(START_LINE);
  // A signed-in student goes back to their own life (A2, 2026-12-06), not to a guest start.
  const home = { href: homeHref(studentHome), label: homeLabel(studentHome) };
  const heroHref = signedIn ? home.href : LIFE_START;
  // Signed in: no test, the way back home.
  const game = !signedIn && variant === "game";

  return (
    <div className={s.page}>
      {signedIn ? null : <LandingView />}
      {/* The hero sells 人生 (fix/pre-pilot Phase 1): one life from 16, the
          game's own pieces beside it; the courses are the second way in. */}
      <section className={s.hero}>
        <div className={s.heroText}>
          <h1 className={s.h1}>
            從 16 歲開始，
            <br />
            過一次你的人生
          </h1>
          <p className={s.lede}>
            打工領薪水、繳帳單、存錢、遇到詐騙訊息。你做的每個理財決定都會留下來，下個月、下一年都還在。
          </p>
          {signedIn ? (
            <div className={s.heroCta}>
              <Link href={home.href} className={s.primary}>
                <Roll>{home.label}</Roll>
                <Dock />
              </Link>
            </div>
          ) : (
            <div className={s.heroCta}>
              <TrackedLink href={game ? GAME_START : LIFE_START} event="hero_click" props={{ target: game ? "game" : "life" }} className={s.primary}>
                <Roll>{game ? "先玩一局：60 秒抓詐騙" : "開始你的人生"}</Roll>
                <Dock />
              </TrackedLink>
              <span className={s.heroNote}>
                免費 · 不用註冊
                {game ? null : (
                  <>
                    <br />
                    就能玩第一章
                  </>
                )}
              </span>
            </div>
          )}
          <div className={s.heroLinks}>
            {game ? (
              <TrackedLink href={LIFE_START} event="hero_click" props={{ target: "life" }} className={s.more}>
                直接開始你的人生
              </TrackedLink>
            ) : null}
            <TrackedLink href="/lines" event="courses_link_click" className={s.more}>
              只想上課？看課程目錄
            </TrackedLink>
          </div>
        </div>

        <LifePreview startHref={heroHref} />
      </section>

      {/* FL02 one real question (2026-11-13): what a module asks, before anything else is explained */}
      {sample ? (
        <section className={s.section} aria-labelledby="try-h" style={lineVars(credit)}>
          <SectionTag code="FL02">
            <h2 id="try-h" className={s.h2}>
              先做一題看看
            </h2>
          </SectionTag>
          <p className={s.sub}>這是課程裡真的會出現的一題{sample.materials.length > 0 ? "，旁邊是你要讀的文件" : ""}。選完按「對答案」，馬上知道建議答案和原因。</p>
          <SampleQuestion q={sample} signedIn={signedIn} startHref={firstModule} />
        </section>
      ) : null}

      {/* FL03 the first lines */}
      <section className={s.section} aria-labelledby="lines-h">
        <div className={s.sectionHead}>
          <SectionTag code="FL03">
            <h2 id="lines-h" className={s.h2}>
              從核心課程開始
            </h2>
          </SectionTag>
          <Link href="/lines" className={s.more}>
            全部 {LINES.length} 門課程 →
          </Link>
        </div>
        <div className={s.lines}>
          {lines(FEATURED).map((line) => {
            const { stations: total, minutes } = lineStats(line);
            return (
              <Link key={line.slug} href={`/line/${line.slug}`} className={s.lineCard} style={lineVars(line)}>
                <span className={s.lineName}>
                  <span className={s.code}>{lineCode(line)}</span>
                  {line.name}
                </span>
                <span className={s.linePromise}>{line.short}</span>
                <span className={s.track} aria-hidden="true">
                  <span className={s.trackBar} />
                  <span className={s.trackDots}>
                    {Array.from({ length: total }, (_, i) => (
                      <span key={i} data-terminal={i === total - 1 || undefined} />
                    ))}
                  </span>
                </span>
                <span className={s.trackEnds}>
                  <span>{stationName(line.stationModules[0])}</span>
                  <span>{endStation(line).name}</span>
                </span>
                <span className={s.lineMeta}>
                  {total} 個單元 · 約 {minutes} 分鐘
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* FL04 Taiwan's rules */}
      <section className={s.section} aria-labelledby="tw-h">
        <SectionTag code="FL04">
          <h2 id="tw-h" className={s.h2}>
            這裡不是美國
          </h2>
        </SectionTag>
        <p className={s.sub}>網路上多數理財內容講的是美國制度。錢途用台灣的規則和數字：</p>
        <dl className={s.rules}>
          {TAIWAN.map((r) => (
            <div key={r.title} className={s.rule}>
              <span className={s.ruleBar} aria-hidden="true" />
              <dt>{r.title}</dt>
              <dd className={s.ruleBody}>{r.body}</dd>
              <dd className={s.ruleFigure}>
                {r.figure}
                <small>{r.unit}</small>
              </dd>
              <dd className={s.ruleSource}>
                資料：
                <a href={SOURCES[r.source].url} target="_blank" rel="noreferrer">
                  {SOURCES[r.source].title}
                </a>
                {r.source === "securitiesTax" ? (
                  <>
                    ；股票價差停徵所得稅見
                    <a href={SOURCES.capitalGains.url} target="_blank" rel="noreferrer">
                      {SOURCES.capitalGains.title}
                    </a>
                  </>
                ) : null}
                （{SOURCES[r.source].checkedOn} 查證）
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* FL05 who is behind it. Photos, names and partner organisations go
          here once each is supplied and has agreed in writing (11 ABOUT-1);
          nothing is claimed until then. Hidden until there is something real
          to show (SHOW_TEAM above): empty frames read as an unfinished site. */}
      {SHOW_TEAM ? (
      <section className={s.section} aria-labelledby="who-h">
        <SectionTag code="FL05">
          <h2 id="who-h" className={s.h2}>
            誰在做錢途
          </h2>
        </SectionTag>
        <p className={s.sub}>團隊和合作單位的介紹整理中，照片和名字確認後會放在這裡。</p>
        <ul className={s.people}>
          {["團隊成員", "團隊成員", "顧問"].map((role, i) => (
            <li key={i}>
              <span className={s.photo} aria-hidden="true" />
              <b>{role}</b>
              <small>照片與介紹待補</small>
            </li>
          ))}
          <li className={s.partners}>
            <b>合作單位</b>
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <small>標誌待補，取得同意後放上</small>
          </li>
        </ul>
      </section>
      ) : null}

      {/* The fare gate: the last stop, FL06 with the team section and FL05 without it. */}
      <section className={`${s.section} ${s.last}`} aria-labelledby="go-h">
        <FareGate code={SHOW_TEAM ? "FL06" : "FL05"} home={signedIn ? home : null} />
      </section>
    </div>
  );
}
