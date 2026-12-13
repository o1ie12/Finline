import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import Link from "next/link";
import { LEGAL_CHANGES, LEGAL_UPDATED_AT } from "@/lib/legal";
import { CONTACT_EMAIL, CONTACT_UNAVAILABLE_TEXT } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "隱私權政策",
  description: "錢途收集哪些資料、怎麼使用和保護：暱稱、學校、年級，以及六位數的存取碼。",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="font-display text-sm font-medium text-line-2">
        隱私權政策
      </p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
        錢途隱私權政策
      </h1>
      <p className="mt-3 text-sm text-ink-faint">最後更新日期：{LEGAL_UPDATED_AT}</p>
      <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-soft">
        本頁為一般說明，正式版本將經法律專業人士審閱。
      </p>

      <div className="mt-8 space-y-8 text-[16px] leading-[1.85] text-ink/90">
        <p>
          錢途（Finline，以下稱「錢途」或「我們」）是由兩位台灣高中生共同創辦的免費理財教育平台。我們非常重視使用者的隱私，尤其考量到我們的主要使用族群是未成年的高中生。本隱私權政策說明我們如何收集、使用、保存與保護您的資訊。
        </p>

        <section aria-labelledby="p-1">
          <h2 id="p-1" className="text-xl font-bold text-ink">
            一、我們收集哪些資訊
          </h2>
          <div className="mt-3 space-y-4">
            <p>
              <strong className="font-medium text-ink">
                1. 基本使用方式：建立帳號
              </strong>{" "}
              錢途的核心設計不需要真實身分資訊。建立帳號時，我們會請您提供一個暱稱（不需要是真實姓名），學校名稱與年級可以選填。系統會產生一組六碼代碼，用來登入和記住您的學習進度；您可以隨時在設定裡換一組新的；您不需要提供電話號碼、身分證字號或任何金融帳戶資訊。如果您選擇用 Google 帳號登入，我們會保存 Google 提供的帳號識別碼和電子郵件地址，只用來讓您登入，不會用來寄信給您。
            </p>
            <p>
              <strong className="font-medium text-ink">2. 學習進度資料</strong>{" "}
              我們會記錄與您的帳號綁定的學習紀錄，包括：完成的單元和每次作答的分數、課前和課後小測驗的答案、模擬結果、「人生」遊戲的存檔、您選的角色外觀和目標、每天是否有上課、徽章與戳章，以及您加入的組隊和課堂房間（暱稱、隊名和作答）。您檢舉某個組隊的名字時，我們會記下是哪個組隊、它當時的名字和檢舉時間；開組隊的人看不到是誰檢舉的。您加入班級組隊時，開這個組隊的人（通常是老師）可以下載每位成員課前和課後小測驗的分數，只標示組隊暱稱，不含名字、學校或代碼。開組隊的人打開「本週看板」後，成員會看到這一週有幾個人過了站；五人以上的組隊會列出前三名的暱稱、過了幾站和這週拿到的徽章。您可以在組隊頁選擇不列入排名。這些資料用於讓您回來時能接續學習進度，並讓老師在課堂上看到全班的作答情形。還沒建立帳號時試做的題目，只存在您自己的裝置上，建立帳號後才會送出。
            </p>
            <p>
              <strong className="font-medium text-ink">3. 技術性資料</strong>{" "}
              為了維持網站正常運作，我們可能會自動收集基本的技術性資料，例如瀏覽器類型、裝置類型與造訪頁面。為了防止有人亂猜房間代碼，我們會暫存一組由你的網路位址轉成、無法還原的代碼，10 分鐘後自動刪除。為了防止有人亂猜登入代碼或大量註冊，我們也會用同樣無法還原的方式計算嘗試次數，這些計數最多保存 2 天。登入後，瀏覽器會存一個登入用的 cookie。我們也會留下匿名使用紀錄（例如按了哪個按鈕、在哪一頁待了幾分鐘），用一組隨機的 cookie 代替身分，不含姓名或代碼，120 天後刪除。
            </p>
            <p>
              <strong className="font-medium text-ink">4. AI 教練</strong>{" "}
              部分模擬結束後，會由 AI 教練寫一段回饋。我們只會把那次模擬的選擇和數字送給 Anthropic 產生回饋，不包含您的暱稱、學校或任何可以認出您的資料。
            </p>
          </div>
        </section>

        <section aria-labelledby="p-2">
          <h2 id="p-2" className="text-xl font-bold text-ink">
            二、我們如何使用您的資訊
          </h2>
          <ul className="mt-3 space-y-2 pl-1">
            {[
              "提供並維持您的學習進度",
              "改善平台內容與功能",
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <span
                  className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[50%] bg-ink/40"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4">
            我們不會將您的個人資訊出售給第三方。我們不會使用您的資訊投放廣告，錢途沒有廣告。
          </p>
        </section>

        <section aria-labelledby="p-3">
          <h2 id="p-3" className="text-xl font-bold text-ink">
            三、資訊分享對象（第三方服務）
          </h2>
          <p className="mt-3">
            錢途使用以下第三方服務來營運平台，這些服務可能會處理您的部分資料：
          </p>
          <ul className="mt-3 space-y-2 pl-1">
            {[
              "Supabase（資料庫與後端服務）",
              "Vercel（網站託管）",
              "Anthropic（AI 教練的回饋，只收到模擬的數字）",
              "Google（只在您選擇用 Google 帳號登入時）",
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <span
                  className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[50%] bg-ink/40"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4">
            您的帳號和學習紀錄存放在 Supabase 和 Vercel 的伺服器上，這些伺服器位於台灣以外的地區。這些服務供應商僅能依據其各自的隱私權政策及我們的指示處理資料，不會將您的資料用於其他目的。
          </p>
        </section>

        <section aria-labelledby="p-4">
          <h2 id="p-4" className="text-xl font-bold text-ink">
            四、未成年使用者
          </h2>
          <p className="mt-3">
            我們了解錢途的主要使用族群包含未成年人。因此，我們在設計上刻意將資料收集降到最低：預設不需要任何真實個人資訊即可使用完整功能。未滿 18 歲的使用者，請在家長或老師知情的情況下使用錢途。老師在課堂上使用錢途時，請告知學生的家長。
          </p>
        </section>

        <section aria-labelledby="p-5">
          <h2 id="p-5" className="text-xl font-bold text-ink">
            五、資料保存與刪除
          </h2>
          <p className="mt-3">
            您的帳號和學習紀錄會一直保存，直到您要求刪除為止；我們不會因為您一段時間沒有登入就自動刪除。防止亂猜代碼的計數依上面說的時間自動刪除（10 分鐘或 2 天）。如果您想刪除帳號和所有學習紀錄，請透過下方聯絡信箱告訴我們您的暱稱和學校（請不要在信裡寫出登入代碼），我們確認是您本人後，會在合理時間內刪除，並回信告訴您已完成。只想重來「人生」遊戲的話，可以在設定裡自己重新開始。
          </p>
        </section>

        <section aria-labelledby="p-6">
          <h2 id="p-6" className="text-xl font-bold text-ink">
            六、資料安全
          </h2>
          <p className="mt-3">
            我們採取合理的技術與管理措施保護您的資料，但無法保證絕對的資料安全。若發生資料外洩等事件，我們會依法通知受影響的使用者。
          </p>
        </section>

        <section aria-labelledby="p-7">
          <h2 id="p-7" className="text-xl font-bold text-ink">
            七、您的權利
          </h2>
          <p className="mt-3">
            依據個人資料保護法，您有權查詢、複製、更正、刪除您的個人資料，或請求停止處理您的個人資料。如需行使上述權利，請透過下方聯絡信箱與我們聯繫。
          </p>
        </section>

        <section aria-labelledby="p-8">
          <h2 id="p-8" className="text-xl font-bold text-ink">
            八、政策修改
          </h2>
          <p className="mt-3">
            我們可能會不時更新本隱私權政策。重大修改時，我們會在平台上公告。建議您定期查看本頁面以了解最新內容。
          </p>
        </section>

        <section aria-labelledby="p-9">
          <h2 id="p-9" className="text-xl font-bold text-ink">
            九、聯絡我們
          </h2>
          <p className="mt-3">
            如對本隱私權政策有任何問題，歡迎透過以下方式聯繫我們：
            <br />
            {CONTACT_EMAIL ? (
              <>
                電子郵件：
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-medium text-line-2 underline"
                >
                  {CONTACT_EMAIL}
                </a>
              </>
            ) : (
              CONTACT_UNAVAILABLE_TEXT
            )}
          </p>
        </section>
      </div>

      <p className="mt-12 text-sm text-ink-faint">
        另見{" "}
        <Link href="/terms" className="font-medium text-line-2 underline">
          服務條款
        </Link>
        。
      </p>
      {/* 11 LEGAL-2: what changed, newest first. */}
      <section className="mt-12 border-t border-line pt-6 text-sm text-ink-faint" aria-labelledby="changes-h">
        <h2 id="changes-h" className="font-medium text-ink-soft">修改紀錄</h2>
        <ul className="mt-2 space-y-1">
          {LEGAL_CHANGES.filter((c) => c.page === "both" || c.page === "privacy").map((c) => (
            <li key={c.date + c.change}>
              {c.date}：{c.change}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
