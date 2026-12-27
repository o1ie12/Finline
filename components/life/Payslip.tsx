"use client";

/**
 * The pay slip, the 人生 moment every working person in Taiwan sees each
 * month: gross pay, then 勞保, 健保, 勞退自提 and any tax withheld, ending at
 * what lands in the account. The lines arrive one after another (60 ms
 * apart) and the net counts up; reduced motion shows it all at once.
 * Figures come from lib/lifeGame/payroll.ts (docs/sources.md).
 */
import { motion, useReducedMotion } from "motion/react";
import { NumberTicker, formatMoney } from "./ui/NumberTicker";
import s from "./payslip.module.css";
import { careLine } from "@/lib/audience";

export interface PayslipView {
  gross: number;
  labor: number;
  health: number;
  pensionSelf: number;
  pensionRate: number;
  /** 預扣所得稅; 0 or absent when nothing is withheld. */
  taxWithheld?: number;
  /** For a part-time slip: hours × hourly. */
  hours?: number;
  hourly?: number;
}

export function payslipNet(p: PayslipView): number {
  return p.gross - p.labor - p.health - p.pensionSelf - (p.taxWithheld ?? 0);
}

export function Payslip({ slip, employer }: { slip: PayslipView; employer?: string }) {
  const reduce = useReducedMotion();
  const lines: { label: string; value: number; note?: string }[] = [
    { label: "勞保（自付）", value: -slip.labor },
    { label: "健保（自付）", value: -slip.health, note: slip.health === 0 ? careLine("依附家長投保", "這份工作不另外扣健保") : undefined },
    {
      label: `勞退自提 ${Math.round(slip.pensionRate * 100)}%`,
      value: -slip.pensionSelf,
      note: slip.pensionRate === 0 ? "沒有自提" : "存進你自己的退休帳戶",
    },
    { label: "預扣所得稅", value: -(slip.taxWithheld ?? 0), note: (slip.taxWithheld ?? 0) === 0 ? "未達扣繳門檻" : undefined },
  ];
  const net = payslipNet(slip);
  const row = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, x: -8 }, animate: { opacity: 1, x: 0 }, transition: { delay: 0.12 + i * 0.06, duration: 0.2 } };
  return (
    <div className={s.slip}>
      {employer ? <div className={s.employer}>{employer}</div> : null}
      <div className={s.gross}>
        <span>應發薪資</span>
        <span className={s.num}>{formatMoney(slip.gross)}</span>
      </div>
      {slip.hours && slip.hourly ? (
        <div className={s.note}>
          {slip.hours} 小時 × NT$ {slip.hourly}
        </div>
      ) : null}
      <ul className={s.lines}>
        {lines.map((l, i) => (
          <motion.li key={l.label} className={s.line} {...row(i)}>
            <span>
              {l.label}
              {l.note ? <span className={s.note}>{l.note}</span> : null}
            </span>
            <span className={s.num}>{l.value === 0 ? "0" : formatMoney(l.value, { unit: false })}</span>
          </motion.li>
        ))}
      </ul>
      <div className={s.net}>
        <span>實領，存進帳戶</span>
        <NumberTicker value={net} className={s.netNum} durationMs={600} />
      </div>
    </div>
  );
}
