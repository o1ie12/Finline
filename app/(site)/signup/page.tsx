import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import { safeNext } from "@/lib/safeNext";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import SignupForm from "@/components/SignupForm";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { isGoogleAuthConfigured } from "@/lib/supabaseAuth";
import { SIGNUP_WORDS } from "@/lib/signupWords";
import { newCodeLength } from "@/lib/codeLength";
import { TABS_V2 } from "@/lib/flags";

export const metadata: Metadata = pageMeta({
  title: SIGNUP_WORDS.title,
  description: TABS_V2 ? "只要一個暱稱，拿到一組代碼就能開始。不收真實姓名或電話。" : "只要暱稱和年級，拿到一組六位數存取碼就能開始。不收真實姓名、電話或 email。",
  path: "/signup",
});

function errorBanner(code: string | undefined): string | null {
  switch (code) {
    case "google_failed":
      return "Google 登入沒有成功，請再試一次。";
    case "google_domain":
      return "這個 Google 帳號不屬於允許的網域，暫時無法用它登入。";
    case "google_not_configured":
      return "Google 登入尚未設定，暫時無法使用。";
    case "google_session_expired":
      return "驗證已過期，請重新用 Google 登入一次。";
    case "not_signed_in":
      return "連結 Google 帳號前，請先用代碼登入。";
    case "backend_not_configured":
      return "系統的資料庫尚未設定，暫時無法使用。";
    case "server_error":
      return "發生了一點問題，請再試一次。";
    default:
      return null;
  }
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tap?: string; next?: string }>;
}) {
  const { error, tap, next: wanted } = await searchParams;
  // Only a plain path on this site (lib/safeNext.ts).
  const next = safeNext(wanted);
  const banner = errorBanner(error);

  return (
    <div className="relative overflow-hidden">
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:py-14">
        <div className="flex flex-col gap-5">
          {tap ? (
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 items-center gap-1 rounded-lg bg-[var(--good-soft)] px-2.5 text-[13px] font-medium text-[var(--good)]">
                <Icon name="check" size={14} strokeWidth={3} />
                已感應
              </span>
              <span className="text-sm text-ink-soft">最後一步</span>
            </div>
          ) : null}
          <h1 className="text-5xl font-bold leading-[1.08] tracking-[-0.02em] sm:text-[64px]">
            {SIGNUP_WORDS.headline[0]}
            <br />
            {SIGNUP_WORDS.headline[1]}
          </h1>
          <p className="max-w-[460px] text-lg leading-[1.75] text-ink-soft">
            {TABS_V2 ? "只需要暱稱。" : "只需要暱稱，學校選填。"}建立後你會拿到一組 {newCodeLength()} 碼代碼，換手機或電腦都用它登入。不收真實姓名、電話或金融帳號。用代碼登入就不需要 email 或密碼；選 Google 登入的話，錢途只存 Google 給的帳號識別碼和 email，用來登入。
          </p>
          {/* 11 LEGAL-1: until a legal review, a plain line; no claim of compliance. */}
          <p className="max-w-[460px] text-base font-medium leading-[1.7] text-ink">未滿 18 歲請讓家長或老師知道你在使用。</p>
          <div
            aria-hidden="true"
            className="mt-2 hidden h-[188px] w-[300px] -rotate-[4deg] overflow-hidden rounded-[var(--r-20)] bg-ink shadow-[0_16px_40px_rgba(20,23,26,.18)] lg:block"
          >
            <div className="h-2.5" style={{ background: "var(--stripe)" }} />
            <div className="flex flex-col gap-1.5 px-6 py-6 text-white">
              <span className="text-[22px] font-medium">錢途 學習卡</span>
              <span className="text-xs text-white/60">Finline · Student</span>
              <span className="mt-6 text-[22px] font-medium text-[var(--metro-yellow)]">• • • • • •</span>
            </div>
          </div>
        </div>
        <div>
          {banner && (
            <p className="mb-6 rounded-2xl bg-negative/10 px-4 py-3 text-sm text-negative" role="alert">
              {banner}
            </p>
          )}
          {/* Google sign-in sits in the login card, next to the code login. */}
          <SignupForm next={next} googleLogin={isGoogleAuthConfigured() ? <GoogleSignInButton intent="signin" /> : null} />
          <p className="mt-6 text-center text-xs text-ink-faint">
            建立帳號即代表您同意
            <Link href="/terms" className="underline hover:text-ink">
              《服務條款》
            </Link>
            與
            <Link href="/privacy" className="underline hover:text-ink">
              《隱私權政策》
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
