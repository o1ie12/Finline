"use client";

import Link from "next/link";
import { useState } from "react";
import { LifeCharacter } from "@/components/life/LifeCharacter";
import { BottomSheet } from "@/components/life/ui/BottomSheet";
import { Card } from "@/components/life/ui/Card";
import { MomentCard } from "@/components/life/ui/MomentCard";
import { NumberTicker, formatMoney } from "@/components/life/ui/NumberTicker";
import { PhoneNotice } from "@/components/life/ui/PhoneNotice";
import { StatChip } from "@/components/life/ui/StatChip";
import { TapButton } from "@/components/life/ui/TapButton";
import { LifeShell } from "@/components/life/ui/LifeShell";
import { Payslip } from "@/components/life/Payslip";
import {
  ArrowRightIcon,
  ChartLineUpIcon,
  CreditCardIcon,
  IdentificationCardIcon,
  LifebuoyIcon,
  PiggyBankIcon,
  ShuffleIcon,
  WalletIcon,
} from "@/components/life/ui/icons";
import { ACCESSORIES, DEFAULT_AVATAR, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, type Avatar, type Mood } from "@/lib/avatar";
import { payslipFor } from "@/lib/lifeGame/payroll";
import { Swatches } from "@/components/life/Swatches";
import s from "./kit.module.css";

const LABEL: Record<string, string> = {
  character: "角色",
  buttons: "按鈕",
  money: "數字",
  phone: "手機",
  sheet: "抽屜",
  moment: "大時刻",
};

export function LifeKit({ screen, screens }: { screen: string; screens: string[] }) {
  return (
    <LifeShell className={s.page}>
      <nav className={s.tabs} aria-label="UI kit 畫面">
        {screens.map((k) => (
          <Link key={k} href={`/life-kit?s=${k}`} className={s.tab} aria-current={k === screen ? "page" : undefined}>
            {LABEL[k]}
          </Link>
        ))}
      </nav>
      <div className={s.body}>
        {screen === "character" ? <CharacterScreen /> : null}
        {screen === "buttons" ? <ButtonsScreen /> : null}
        {screen === "money" ? <MoneyScreen /> : null}
        {screen === "phone" ? <PhoneScreen /> : null}
        {screen === "sheet" ? <SheetScreen /> : null}
        {screen === "moment" ? <MomentScreen /> : null}
      </div>
    </LifeShell>
  );
}

function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function CharacterScreen() {
  const [a, setA] = useState<Avatar>(DEFAULT_AVATAR);
  const [mood, setMood] = useState<Mood>("calm");
  return (
    <>
      <div className={s.stage}>
        <LifeCharacter avatar={a} mood={mood} size={144} title={`${a.name}的角色`} />
      </div>
      <Swatches label="膚色" options={SKIN_TONES} value={a.skin} onChange={(skin) => setA({ ...a, skin })} />
      <Swatches label="髮色" options={HAIR_COLORS} value={a.hairColor} onChange={(hairColor) => setA({ ...a, hairColor })} />
      <Swatches label="上衣" options={OUTFIT_COLORS} value={a.outfitColor} onChange={(outfitColor) => setA({ ...a, outfitColor })} />
      <div className={s.row}>
        {ACCESSORIES.map((o) => (
          <TapButton key={o.id} small tone={a.accessory === o.id ? "go" : "plain"} aria-pressed={a.accessory === o.id} onClick={() => setA({ ...a, accessory: o.id })}>
            {o.label}
          </TapButton>
        ))}
        <TapButton
          small
          icon={ShuffleIcon}
          onClick={() =>
            setA({
              ...a,
              skin: randomOf(SKIN_TONES).id,
              hairColor: randomOf(HAIR_COLORS).id,
              outfitColor: randomOf(OUTFIT_COLORS).id,
              accessory: randomOf(ACCESSORIES).id,
            })
          }
        >
          隨機
        </TapButton>
      </div>
      <div className={s.row}>
        {(["calm", "tense", "stressed"] as const).map((m) => (
          <TapButton key={m} small tone={mood === m ? "go" : "plain"} aria-pressed={mood === m} onClick={() => setMood(m)}>
            {m === "calm" ? "安心" : m === "tense" ? "有點緊" : "很緊"}
          </TapButton>
        ))}
      </div>
    </>
  );
}

function ButtonsScreen() {
  return (
    <>
      <p className={s.note}>按住看按下去的樣子。一個畫面只有一個綠色主按鈕。</p>
      <TapButton tone="go" block icon={ArrowRightIcon}>
        下個月
      </TapButton>
      <TapButton block>看薪資單</TapButton>
      <TapButton tone="warn" block>
        刷卡分 12 期
      </TapButton>
      <TapButton block disabled>
        還沒解鎖
      </TapButton>
      <div className={s.row}>
        <TapButton small>存起來</TapButton>
        <TapButton small>先花掉</TapButton>
      </div>
      <Card title="卡片">
        <p className={s.note}>白底、細線，沒有陰影雲。浮起來的只有抽屜和大時刻。</p>
      </Card>
    </>
  );
}

function MoneyScreen() {
  const [cash, setCash] = useState(12_400);
  return (
    <>
      <p className={s.note}>範例數字。錢變的時候，數字會數過去。</p>
      <Card title="現金">
        <div className={s.big}>
          <NumberTicker value={cash} />
        </div>
      </Card>
      <div className={s.row}>
        <TapButton small onClick={() => setCash((c) => c + 7_840)}>
          打工薪水入帳
        </TapButton>
        <TapButton small onClick={() => setCash((c) => c - 1_299)}>
          付手機帳單
        </TapButton>
      </div>
      <div className={s.chips}>
        <StatChip icon={WalletIcon} label="現金" value={formatMoney(cash)} />
        <StatChip icon={PiggyBankIcon} label="存款" value={formatMoney(30_000)} />
        <StatChip icon={CreditCardIcon} label="負債" value={formatMoney(0)} />
        <StatChip icon={LifebuoyIcon} label="緊急預備金" value="1.5 個月" />
        <StatChip icon={ChartLineUpIcon} label="投資" value={formatMoney(0)} />
        <StatChip icon={IdentificationCardIcon} label="信用紀錄" value="還沒有" />
      </div>
    </>
  );
}

function PhoneScreen() {
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <>
      <p className={s.note}>錢的事和朋友的訊息都從手機來。詐騙也是。</p>
      <div className={s.stack}>
        <PhoneNotice index={0} app="bank" when="剛剛" title="薪資入帳" body="您的帳戶存入 NT$ 7,840，摘要：薪資。" onOpen={() => setOpened("bank")} />
        <PhoneNotice index={1} app="chat" from="阿哲" when="5 分鐘前" title="週末要不要去看電影？" body="我買票，你出爆米花？" onOpen={() => setOpened("chat")} />
        <PhoneNotice index={2} app="bill" when="今天" title="電信帳單 NT$ 399" body="繳費期限 7 月 25 日。" onOpen={() => setOpened("bill")} />
        <PhoneNotice index={3} app="chat" from="陌生帳號" when="1 小時前" title="在家打字一天賺 3,000" body="加我好友就教你，只要先繳保證金。" onOpen={() => setOpened("scam")} />
      </div>
      {opened ? <p className={s.note}>打開了：{opened}</p> : null}
    </>
  );
}

function SheetScreen() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <TapButton block onClick={() => setOpen(true)}>
        打開信用紀錄
      </TapButton>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="信用紀錄">
        <p className={s.note}>像聯徵報告一樣：有沒有卡、有沒有遲繳、有沒有欠款。範例內容。</p>
        <Card>
          <dl className={s.dl}>
            <dt>信用卡</dt>
            <dd>無</dd>
            <dt>遲繳紀錄</dt>
            <dd>無</dd>
            <dt>目前欠款</dt>
            <dd>NT$ 0</dd>
          </dl>
        </Card>
        <TapButton tone="go" block onClick={() => setOpen(false)}>
          知道了
        </TapButton>
      </BottomSheet>
    </>
  );
}

function MomentScreen() {
  const [open, setOpen] = useState(true);
  const slip = payslipFor(29_500);
  return (
    <>
      <TapButton block onClick={() => setOpen(true)}>
        再打開一次
      </TapButton>
      <MomentCard
        open={open}
        kicker="第一份全職薪水"
        title="薪資單"
        lead="範例：月薪 NT$ 29,500（2026 年最低工資）。"
        onDismiss={() => setOpen(false)}
        actions={
          <TapButton tone="go" block onClick={() => setOpen(false)}>
            收下
          </TapButton>
        }
      >
        <Payslip slip={slip} />
      </MomentCard>
    </>
  );
}
