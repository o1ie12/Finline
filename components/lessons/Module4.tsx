import { lineAccentForModule } from "@/lib/lines";
import {
  Section,
  P,
  Term,
  Bullets,
  Callout,
  InfoBoard,
  MistakeNote,
  Compare,
  Scenario,
} from "@/components/lesson";
import { MicroCheck } from "@/components/MicroCheck";
import { careLine } from "@/lib/audience";

// Use the AA-safe amber ink for in-article accents (the vivid line color
// lives in the page's top strip).
const C = lineAccentForModule(4).color;

export default function Module4() {
  return (
    <>
      <Section title="這一站，照抄美國會學到錯的東西">
        <P>
          關於銀行、信用和保險，很多從國外翻譯過來的內容，直接套用會誤導你。這一課專門把台灣真正的規則講清楚，因為這些差異，未來會實際影響你借不借得到錢、看不看得懂家裡的保單。
        </P>
      </Section>

      <Section title="台灣沒有一個「你自己在養」的信用分數">
        <P>
          你可能聽過美國的{" "}
          <Term>FICO 信用分數</Term>：一個三位數的分數，個人會刻意去「養」它、也能隨時查自己的分數。
          <Term>台灣不是這樣運作的。</Term>
        </P>
        <P>
          台灣的信用紀錄，主要由{" "}
          <Term>JCIC（財團法人金融聯合徵信中心）</Term>{" "}
          保存。當你去申請信用卡、貸款時，銀行等機構會去查你的 JCIC
          紀錄來評估——但它不是一個你平常會拿來比較、天天盯著看的「個人分數」。
        </P>
        <P>
          這份紀錄的影響不只在「借不借得到錢」：自己在外租屋通常需要開立銀行帳戶、設定房租扣繳，有些房東或房仲也會希望看到穩定的金流紀錄——這就是為什麼「信用」跟之後財務決策線要做的「買房還是租屋」決定，其實是連在一起的。
        </P>
        <InfoBoard stat="18 歲" source="金管會銀行局公告">
          <p>
            依民法規定，自 2023 年起成年年齡下修，年滿 18
            歲即可自行申辦信用卡正卡，不再需要滿 20 歲。
          </p>
        </InfoBoard>
        <Compare
          accent={C}
          us={
            <>
              個人有一個 FICO 分數，會主動經營、每月查詢，分數高低影響貸款條件。
            </>
          }
          tw={
            <>
              信用紀錄由 JCIC 保存，供銀行等機構在你申請借貸時調閱評估，
              而不是個人自己追蹤的單一分數。
            </>
          }
        />
      </Section>

      <MicroCheck
        color={C}
        question="台灣的信用紀錄由哪個單位統一管理？"
        options={[
          "聯合徵信中心（JCIC）",
          "各家銀行各自記錄，互不相通",
          "財政部",
          "沒有統一管理",
        ]}
        correctIndex={0}
        explain="銀行核卡、核貸款時都會查詢 JCIC 的紀錄，而不是各自累積的分數。"
      />

      <Section title="那銀行借不借你，看什麼？">
        <P>
          既然沒有一個分數可以「衝高」，銀行評估時看的其實是更實際的東西：
        </P>
        <Bullets
          items={[
            <>你的收入與工作是否穩定（還得起嗎）。</>,
            <>
              你在 JCIC 上的紀錄：過去有沒有按時還款、名下有沒有其他貸款或卡債。
            </>,
            <>有沒有擔保品（例如房子）。</>,
          ]}
        />
        <Callout label="給未來的你" color={C}>
          <p>
            重點不是去「養分數」，而是<Term>準時還款、不要背超過自己能力的債</Term>
            。良好的還款紀錄，就是你將來最好的信用。
          </p>
        </Callout>
        <MistakeNote>
          <p>
            以為信用只跟「借錢」有關，或以為「沒有信用卡就沒有信用紀錄需要擔心」。完全沒有信用紀錄（俗稱
            <Term>信用小白</Term>
            ）在申辦第一張卡或第一筆貸款時，反而容易因為銀行「無從評估」而被拒。
          </p>
        </MistakeNote>
      </Section>

      <MicroCheck
        color={C}
        question="完全沒有信用卡、沒有貸款紀錄的人，申辦第一張卡片時通常會？"
        options={[
          "一定核卡",
          "因為沒有信用紀錄反而容易被拒",
          "利率比較低",
          "不受影響",
        ]}
        correctIndex={1}
        explain="「信用小白」是常見誤區，零紀錄不等於零風險評估。"
      />

      <Section title="全民健保：幾乎每個人都自動有的保險">
        <P>
          <Term>全民健保（NHI）</Term>{" "}
          是台灣一個很特別、也很重要的制度：幾乎所有人都<Term>自動納保</Term>
          ，保費由<Term>個人、雇主、政府三方共同分攤</Term>
          ，每個人負擔的其實是相對小的一份。
        </P>
        <Compare
          accent={C}
          us={
            <>
              健康保險通常綁在私人雇主提供的方案，或自己另外向保險公司購買；
              沒保險看病可能非常貴。
            </>
          }
          tw={
            <>
              政府單一系統、自動納保，三方分攤保費。看病時大部分費用由健保支付，
              自己只付一部分。
            </>
          }
        />
        <P>
          這代表：在台灣，你不必為了「有沒有健康保險」而綁死在某一份工作。這是一個容易被視為理所當然、但其實非常關鍵的財務安全網。
        </P>
      </Section>

      <Section title="台灣人超愛買保險——但很多是「儲蓄型」">
        <P>
          台灣長年是全世界投保率名列前茅的地方之一。有趣的是，其中很大一部分，並不是純粹的「保障」，而是{" "}
          <Term>儲蓄型保單（儲蓄型保險）</Term>。認得這兩者的差別，你就能看懂家裡可能已經持有的是哪一種：
        </P>
        <Bullets
          items={[
            <>
              <Term>純保障型</Term>
              ：只在發生特定事情（例如身故、意外、重病）時理賠，平常不會「還本」。保費相對便宜，功能就是「出事時有一筆錢」。
            </>,
            <>
              <Term>儲蓄型</Term>
              ：把「保障」和「存錢」混在一起。你繳的錢有一部分像在存，之後可能會還本、有滿期金。保費通常較高，常被當成一種強迫儲蓄。
            </>,
          ]}
        />
        <Callout label="怎麼分辨" color={C}>
          <p>
            聽到長輩說某張保單「會還本」「有滿期金」「期滿領一筆回來」，那多半是{" "}
            <Term>儲蓄型</Term>；如果只在出事時才理賠、平常不還錢，那比較接近{" "}
            <Term>純保障型</Term>。兩者沒有絕對好壞，但用途很不一樣。
          </p>
        </Callout>
      </Section>

      <Scenario color={C}>
        <p>
          你未來想跟銀行借一筆錢創業。你知道台灣沒有 FICO
          分數可以「先衝高」，那麼<Term>從現在到那時候</Term>
          ，你可以做哪些事，讓自己在 JCIC 上留下良好紀錄、提高借到錢的機會？
        </p>
        <p>
          {careLine("另外，回家可以問問家人：我們家有沒有保險？是純保障型、還是儲蓄型？", "另外，可以找時間問問：自己有沒有保險？是純保障型、還是儲蓄型？")}
        </p>
      </Scenario>
    </>
  );
}
