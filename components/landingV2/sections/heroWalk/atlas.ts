/**
 * Draws the money objects of a teenager's life into one texture atlas for the
 * hero walk (port of docs/landing-v2-prototype/src/atlas.js). Every tile is
 * 300x400, drawn at `scale`. Values are fixed, not random, so the page is the
 * same on every visit; the pay slip uses payslipFor(), the transfer and the
 * balance the prologue's own constants. Art: document colors are the
 * documents' own; the page colors come from the landing tokens.
 */
import { ALLOWANCE, PROLOGUE_START_BANK } from "@/lib/lifeGame/prologueCards";
import { payslipFor } from "@/lib/payroll/payslip";
import type { MomentDrawing } from "../../data";

export const TW = 300;
export const TH = 400;

export interface AtlasPalette {
  ink: string;
  paper: string;
  amber: string;
  mute: string;
  stamp: string;
  page: string;
  /** Font stacks: the CJK text face and the condensed number face. */
  text: string;
  num: string;
}

/** The brand values, used when a token cannot be read (tokens.css is the source). */
export const DEFAULT_PALETTE: AtlasPalette = {
  ink: "#14171a",
  paper: "#fffdf6",
  amber: "#f8b61c",
  mute: "#5c6670",
  stamp: "#c8102e",
  page: "#f2f3f4",
  text: "'Noto Sans TC', sans-serif",
  num: "'Barlow Condensed', sans-serif",
};

type Ctx = CanvasRenderingContext2D;
const fmt = (n: number) => n.toLocaleString("en-US");

/** A tiny seeded PRNG so the barcode, the QR and the chart are fixed. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The first pay slip: 時薪 205 × 40 小時, the 2027 rules (spec 6.2). */
export const HERO_PAYSLIP = (() => {
  const hours = 40;
  const gross = 205 * hours;
  const slip = payslipFor(gross, { partTime: true, healthWithParents: true, on: "2027-01-01" });
  return { hours, ...slip };
})();

function draw(c: Ctx, d: MomentDrawing, p: AtlasPalette) {
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };
  const base = (bg: string, r = 10) => {
    rr(0, 0, TW, TH, r);
    c.fillStyle = bg;
    c.fill();
  };
  const t = (s: string, x: number, y: number, size: number, w = 400, col = p.ink, font = p.text, align: CanvasTextAlign = "left") => {
    c.font = `${w} ${size}px ${font}`;
    c.fillStyle = col;
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  const line = (y: number, col = "rgba(20,23,26,.25)", dash = true) => {
    c.strokeStyle = col;
    c.lineWidth = 1.5;
    c.setLineDash(dash ? [4, 4] : []);
    c.beginPath();
    c.moveTo(20, y);
    c.lineTo(TW - 20, y);
    c.stroke();
    c.setLineDash([]);
  };
  const WHITE = "#ffffff";
  const SOFT = "#c9d3db";
  const LINK = "#0b5cad";

  switch (d) {
    case "invoice": {
      base(WHITE, 4);
      t("便利商店", 150, 46, 18, 700, p.ink, p.text, "center");
      t("電子發票證明聯", 150, 84, 26, 900, p.ink, p.text, "center");
      t("115年11-12月", 150, 118, 22, 700, p.ink, p.text, "center");
      t("KQ-48271936", 150, 152, 26, 800, p.ink, p.num, "center");
      t("2026-11-08 21:14", 24, 186, 15, 400, p.mute);
      t("總計 65", 276, 186, 15, 700, p.ink, p.text, "right");
      const r = seeded(11);
      for (let i = 0; i < 46; i++) {
        c.fillStyle = p.ink;
        c.fillRect(30 + i * 5.3, 204, r() < 0.4 ? 4 : 2, 46);
      }
      for (let k = 0; k < 2; k++)
        for (let y = 0; y < 9; y++)
          for (let x = 0; x < 9; x++)
            if (r() < 0.5 || (x < 3 && y < 3)) {
              c.fillStyle = p.ink;
              c.fillRect(40 + k * 124 + x * 10, 270 + y * 10, 10, 10);
            }
      t("珍珠奶茶 半糖少冰", 24, 382, 14, 400, p.mute);
      break;
    }
    case "payslip": {
      const s = HERO_PAYSLIP;
      base(p.paper, 4);
      t("薪資單", 22, 50, 28, 900);
      t("1 月 · 週末班", 278, 48, 15, 400, p.mute, p.text, "right");
      const rows: [string, string][] = [
        [`時薪 205 × ${s.hours}`, fmt(s.gross)],
        ["勞保自付", `− ${fmt(s.labor)}`],
        ["健保", fmt(s.health)],
        ["勞退自提", fmt(s.pensionSelf)],
      ];
      rows.forEach(([a, b], i) => {
        line(84 + i * 56);
        t(a, 22, 120 + i * 56, 18, 400);
        t(b, 278, 122 + i * 56, 30, 700, p.ink, p.num, "right");
      });
      line(312, p.ink, false);
      t("實領", 22, 360, 22, 900);
      t(fmt(s.net), 278, 366, 50, 800, p.ink, p.num, "right");
      break;
    }
    case "alert": {
      base(WHITE, 6);
      t("銀行通知", 22, 48, 16, 700, p.mute);
      t("存款帳戶", 22, 74, 16, 400, p.mute);
      ["你的帳戶已列為", "警示帳戶，", "暫停所有交易。"].forEach((s, i) => t(s, 22, 140 + i * 40, 28, 900));
      c.save();
      c.translate(170, 300);
      c.rotate(-0.22);
      c.strokeStyle = p.stamp;
      c.lineWidth = 5;
      c.strokeRect(-92, -34, 184, 68);
      t("警示帳戶", 0, 12, 36, 900, p.stamp, p.text, "center");
      c.restore();
      break;
    }
    case "lineScam": {
      base(p.ink, 18);
      t("徵 在家打工", 22, 44, 16, 700, SOFT);
      rr(20, 70, 250, 104, 16);
      c.fillStyle = p.page;
      c.fill();
      ["時薪 800，", "在家就能做。"].forEach((s, i) => t(s, 38, 112 + i * 38, 24, 700));
      rr(70, 196, 210, 60, 16);
      c.fillStyle = p.page;
      c.fill();
      t("名額剩 3 個", 90, 236, 22, 700);
      rr(150, 290, 130, 52, 16);
      c.fillStyle = p.amber;
      c.fill();
      t("真的嗎？", 215, 325, 22, 700, p.ink, p.text, "center");
      t("已讀", 140, 336, 13, 400, SOFT, p.text, "right");
      break;
    }
    case "sms": {
      base("#e9ecef", 18);
      t("簡訊 · 0912-xxx-386", 22, 44, 15, 700, p.mute);
      rr(18, 64, 264, 210, 18);
      c.fillStyle = WHITE;
      c.fill();
      ["您的包裹地址不完整，", "請於 24 小時內補填，", "逾期將退回。"].forEach((s, i) => t(s, 34, 106 + i * 34, 20, 500));
      t("http://tw-parcel.top/r", 34, 220, 18, 500, LINK);
      t("今天 21:37", 150, 320, 14, 400, p.mute, p.text, "center");
      break;
    }
    case "phoneBill": {
      base(p.paper, 4);
      t("電信帳單", 22, 50, 26, 900);
      t("本期應繳金額", 22, 112, 16, 400, p.mute);
      t("399", 22, 196, 84, 800, p.ink, p.num);
      line(232);
      t("繳費期限", 22, 268, 16, 400, p.mute);
      t("10 / 15", 278, 270, 28, 700, p.ink, p.num, "right");
      line(296);
      t("流量吃到飽", 22, 332, 16, 400, p.mute);
      t("否", 278, 332, 18, 700, p.ink, p.text, "right");
      break;
    }
    case "etf": {
      base(WHITE, 10);
      t("0050", 22, 52, 40, 800, p.ink, p.num);
      t("元大台灣50", 110, 50, 16, 400, p.mute);
      const r = seeded(50);
      const pts: number[] = [];
      let v = 140;
      for (let i = 0; i < 60; i++) {
        v += (r() - 0.44) * 6;
        pts.push(v);
      }
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      c.strokeStyle = p.ink;
      c.lineWidth = 3;
      c.beginPath();
      pts.forEach((q, i) => {
        const x = 22 + i * 4.3;
        const y = 300 - ((q - mn) / (mx - mn)) * 190;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.stroke();
      // Spec 6.1: the chart is illustrative, so no percentage claim.
      t("示意", 278, 362, 30, 800, p.mute, p.text, "right");
      t("一年走勢", 22, 360, 16, 400, p.mute);
      break;
    }
    case "transfer": {
      base(p.amber, 10);
      t("轉帳通知", 22, 48, 16, 700);
      t("轉入", 22, 140, 22, 700);
      t(`+${fmt(ALLOWANCE)}`, 22, 230, 90, 800, p.ink, p.num);
      t("備註：零用錢", 22, 300, 20, 500);
      t(`帳戶餘額 ${fmt(PROLOGUE_START_BANK + ALLOWANCE)}`, 22, 360, 16, 400);
      break;
    }
    case "rent": {
      base(p.paper, 4);
      t("租金收據", 22, 50, 26, 900);
      t("雅房 · 共用衛浴", 22, 84, 16, 400, p.mute);
      const rows: [string, string][] = [["月租", "6,500"], ["押金", "兩個月"], ["水費", "含"], ["電費", "一度 5 元"]];
      rows.forEach(([a, b], i) => {
        line(112 + i * 56);
        t(a, 22, 148 + i * 56, 18);
        t(b, 278, 150 + i * 56, i ? 18 : 30, 700, p.ink, i ? p.text : p.num, "right");
      });
      c.save();
      c.translate(220, 360);
      c.rotate(-0.1);
      c.strokeStyle = p.stamp;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 26, 0, 7);
      c.stroke();
      t("收訖", 0, 7, 18, 900, p.stamp, p.text, "center");
      c.restore();
      break;
    }
    case "installment": {
      base(p.ink, 10);
      t("新手機", 22, 60, 22, 700, SOFT);
      t("0 元", 22, 160, 90, 900, WHITE);
      t("帶回家", 22, 210, 34, 900, WHITE);
      t("分 30 期，每月只要 1,000", 22, 290, 18, 500, p.amber);
      t("＊需搭配 36 個月資費方案", 22, 360, 13, 400, "#8a949c");
      break;
    }
    case "cup": {
      base(WHITE, 8);
      t("#482", 22, 60, 48, 800, p.ink, p.num);
      t("珍珠奶茶", 22, 130, 32, 900);
      t("半糖少冰", 22, 176, 22, 500);
      line(210, p.ink, false);
      t("NT$65", 22, 280, 54, 800, p.ink, p.num);
      t("這週第 7 杯", 22, 350, 18, 500, p.mute);
      break;
    }
    case "loan": {
      base(WHITE, 4);
      t("就學貸款", 22, 50, 26, 900);
      t("還款通知", 22, 82, 18, 500, p.mute);
      t("剩餘本金", 22, 150, 16, 400, p.mute);
      t("240,000", 22, 226, 72, 800, p.ink, p.num);
      line(262);
      t("示意", 278, 304, 22, 700, p.mute, p.text, "right");
      t("本期應繳", 22, 300, 16, 400, p.mute);
      line(326);
      t("畢業後一年開始還", 22, 364, 16, 400, p.mute);
      break;
    }
  }
}

/** One tile per drawing in `list`; returns the canvas and each tile's UV rect. */
export function buildAtlas(list: MomentDrawing[], scale: number, palette: AtlasPalette) {
  const cols = Math.min(4, list.length);
  const rows = Math.ceil(list.length / cols);
  const cv = document.createElement("canvas");
  cv.width = cols * TW * scale;
  cv.height = rows * TH * scale;
  const c = cv.getContext("2d");
  if (!c) throw new Error("no 2d context");
  const tiles = list.map((d, i) => {
    const x = (i % cols) * TW;
    const y = Math.floor(i / cols) * TH;
    c.save();
    c.scale(scale, scale);
    c.translate(x, y);
    draw(c, d, palette);
    c.restore();
    return [x / (cols * TW), 1 - (y + TH) / (rows * TH), TW / (cols * TW), TH / (rows * TH)] as const;
  });
  return { canvas: cv, tiles };
}
