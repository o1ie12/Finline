/**
 * The money objects of a teenager's life, drawn as the real Taiwanese paper
 * and screens they are: a 存摺 page, 手搖 stickers, a thermal 電子發票, a pay
 * slip, a 電信 bill with its three convenience-store barcodes, a lease
 * receipt in ballpoint, bank letters, and three phones. Each drawing gets its
 * own canvas at its own size; scene.ts lays them on the desk. Values are
 * fixed, not random, so the page is the same on every visit; the pay slip
 * uses payslipFor(), the passbook the prologue's own constants.
 * Art: the documents' colors are their own; the page colors come from tokens.
 */
import { ALLOWANCE, PROLOGUE_START_BANK } from "@/lib/lifeGame/prologueCards";
import { payslipFor } from "@/lib/payroll/payslip";
import type { MomentDrawing } from "../../data";

export interface AtlasPalette {
  ink: string;
  paper: string;
  amber: string;
  mute: string;
  stamp: string;
  page: string;
  /** Font stacks: the CJK text face and the number face. */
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
  num: "'Geist', 'Noto Sans TC', sans-serif",
};

/** What the scene builds for a drawing. Sizes are canvas pixels at scale 1. */
export interface DocArt {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  kind: "paper" | "phone" | "sticker" | "glossy";
  /** How far the paper's edges lift off the desk. */
  curl: number;
}

/** The first pay slip: 時薪 205 × 40 小時, the 2027 rules (spec 6.2). */
export const HERO_PAYSLIP = (() => {
  const hours = 40;
  const gross = 205 * hours;
  const slip = payslipFor(gross, { partTime: true, healthWithParents: true, on: "2027-01-01" });
  return { hours, ...slip };
})();

const fmt = (n: number) => n.toLocaleString("en-US");
const MONO = "'Courier New', ui-monospace, Menlo, monospace";
// The documents' own inks.
const PRINT = "#26282b";
const THERMAL = "#3a3a3c";
const BALLPOINT = "#1f3d8a";
const PASSBOOK_TINT = "#e3efe9";
const PASSBOOK_LINE = "#9cc3b2";
const SCREEN = "#f4f5f7";
const BUBBLE = "#ffffff";
const LINK = "#0b5cad";

/** A tiny seeded PRNG so every barcode, speck and chart is fixed. */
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

type Ctx = CanvasRenderingContext2D;

function kit(c: Ctx, p: AtlasPalette, seed: number) {
  const r = seeded(seed);
  const t = (s: string, x: number, y: number, size: number, o: { w?: number; col?: string; font?: string; align?: CanvasTextAlign; ls?: number } = {}) => {
    c.font = `${o.w ?? 400} ${size}px ${o.font ?? p.text}`;
    c.fillStyle = o.col ?? PRINT;
    c.textAlign = o.align ?? "left";
    if ("letterSpacing" in c) (c as Ctx & { letterSpacing: string }).letterSpacing = `${o.ls ?? 0}px`;
    c.fillText(s, x, y);
  };
  const rule = (x0: number, x1: number, y: number, col = "rgba(38,40,43,.35)", dash: number[] = []) => {
    c.strokeStyle = col;
    c.lineWidth = 1;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.stroke();
    c.setLineDash([]);
  };
  const rr = (x: number, y: number, w: number, h: number, rad: number) => {
    c.beginPath();
    c.roundRect(x, y, w, h, rad);
  };
  /** Paper: a tone, then specks and short fibres, faint enough to read as stock. */
  const paper = (w: number, h: number, tone: string, amount = 1) => {
    c.fillStyle = tone;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h * 0.004 * amount; i++) {
      c.fillStyle = `rgba(60,50,40,${0.03 + r() * 0.05})`;
      c.fillRect(r() * w, r() * h, 1, 1);
    }
    c.strokeStyle = "rgba(90,80,70,.05)";
    c.lineWidth = 0.6;
    for (let i = 0; i < w * h * 0.0004 * amount; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      c.stroke();
    }
  };
  const barcode = (x: number, y: number, w: number, h: number, col = PRINT) => {
    let cx = x;
    c.fillStyle = col;
    while (cx < x + w) {
      const bw = r() < 0.35 ? 2.2 : 1.1;
      if (r() < 0.62) c.fillRect(cx, y, bw, h);
      cx += bw + (r() < 0.5 ? 1.1 : 2.2);
    }
  };
  const qr = (x: number, y: number, size: number, col = PRINT) => {
    const n = 21;
    const m = size / n;
    c.fillStyle = col;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const finder = (i < 7 && j < 7) || (i > 13 && j < 7) || (i < 7 && j > 13);
        if (finder) {
          const fi = i > 13 ? i - 14 : i;
          const fj = j > 13 ? j - 14 : j;
          const ring = fi === 0 || fi === 6 || fj === 0 || fj === 6;
          const core = fi >= 2 && fi <= 4 && fj >= 2 && fj <= 4;
          if (ring || core) c.fillRect(x + i * m, y + j * m, m, m);
        } else if (r() < 0.48) c.fillRect(x + i * m, y + j * m, m, m);
      }
  };
  /** A round seal in the bank's red, slightly turned and unevenly inked. */
  const seal = (x: number, y: number, rad: number, label: string, rot: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.globalAlpha = 0.82;
    c.strokeStyle = p.stamp;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, rad, 0, Math.PI * 2);
    c.stroke();
    t(label, 0, rad * 0.22, rad * 0.62, { w: 700, col: p.stamp, align: "center" });
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(0,0,0,${r() * 0.5})`;
      c.fillRect((r() - 0.5) * rad * 2.2, (r() - 0.5) * rad * 2.2, 2, 2);
    }
    c.restore();
  };
  return { r, t, rule, rr, paper, barcode, qr, seal };
}

/** A phone's lit screen, with the status bar every screenshot has. */
function phoneScreen(c: Ctx, p: AtlasPalette, w: number, h: number, title: string, bg = SCREEN) {
  const k = kit(c, p, 7);
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  k.t("21:37", 26, 34, 15, { w: 600, col: PRINT });
  c.fillStyle = PRINT;
  c.fillRect(w - 46, 24, 22, 11);
  c.fillRect(w - 23, 27, 2, 5);
  c.fillStyle = "rgba(38,40,43,.06)";
  c.fillRect(0, 50, w, 48);
  k.t("‹", 18, 84, 28, { w: 300, col: PRINT });
  k.t(title, w / 2, 82, 17, { w: 600, col: PRINT, align: "center" });
  return k;
}

function draw(d: MomentDrawing, p: AtlasPalette, scale: number): DocArt[] {
  const make = (w: number, h: number, kind: DocArt["kind"], curl: number, paint: (c: Ctx) => void): DocArt => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const c = canvas.getContext("2d");
    if (!c) throw new Error("no 2d context");
    c.scale(scale, scale);
    paint(c);
    return { canvas, w, h, kind, curl };
  };

  switch (d) {
    // 存摺: the page the bank's printer fills, one row per transaction.
    case "transfer":
      return [
        make(440, 300, "paper", 0.015, (c) => {
          const k = kit(c, p, 3);
          k.paper(440, 300, PASSBOOK_TINT, 0.6);
          // The fine security pattern printed on every page.
          c.strokeStyle = "rgba(120,170,150,.18)";
          c.lineWidth = 0.7;
          for (let i = -300; i < 440; i += 9) {
            c.beginPath();
            c.moveTo(i, 0);
            c.bezierCurveTo(i + 60, 100, i + 120, 200, i + 180, 300);
            c.stroke();
          }
          // The fold between the two pages.
          const g = c.createLinearGradient(205, 0, 235, 0);
          g.addColorStop(0, "rgba(0,0,0,0)");
          g.addColorStop(0.5, "rgba(0,0,0,.12)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = g;
          c.fillRect(205, 0, 30, 300);
          const cols = [22, 92, 168, 248, 330];
          ["日期", "摘要", "支出", "存入", "結餘"].forEach((h, i) => k.t(h, cols[i], 34, 12, { w: 500, col: "#4f7d6c" }));
          k.rule(16, 424, 44, PASSBOOK_LINE);
          for (let y = 72; y < 300; y += 26) k.rule(16, 424, y, "rgba(156,195,178,.45)");
          const row = (y: number, date: string, memo: string, out: string, inn: string, bal: string) => {
            const o = { font: MONO, col: PRINT, w: 700 } as const;
            k.t(date, cols[0], y, 13, o);
            k.t(memo, cols[1], y, 13, { ...o, font: p.text, w: 500 });
            if (out) k.t(out, cols[2] + 58, y, 13, { ...o, align: "right" });
            if (inn) k.t(inn, cols[3] + 58, y, 13, { ...o, align: "right" });
            k.t(bal, 418, y, 13, { ...o, align: "right" });
          };
          row(66, "115/08/31", "上頁結轉", "", "", fmt(PROLOGUE_START_BANK));
          row(92, "115/09/01", "跨行轉入", "", fmt(ALLOWANCE), fmt(PROLOGUE_START_BANK + ALLOWANCE));
          k.t("備註：零用錢", 92, 116, 11, { col: "#4f7d6c" });
        }),
      ];
    // 手搖: one sticker a cup, seven in a week.
    case "cup":
      return Array.from({ length: 7 }, (_, i) =>
        make(190, 118, "sticker", 0, (c) => {
          const k = kit(c, p, 40 + i);
          k.paper(190, 118, "#fbfbf8", 0.4);
          k.t(`#${470 + i * 3}`, 12, 26, 18, { w: 700, font: MONO, col: THERMAL });
          k.t(`11/0${2 + i} 15:4${i}`, 178, 24, 11, { font: MONO, col: THERMAL, align: "right" });
          k.t("珍珠奶茶 (大)", 12, 58, 18, { w: 700, col: THERMAL });
          k.t(i % 3 === 2 ? "微糖 去冰" : "半糖 少冰", 12, 84, 15, { w: 500, col: THERMAL });
          k.t("$65", 178, 106, 16, { w: 700, font: MONO, col: THERMAL, align: "right" });
          k.t(`${i + 1}/1`, 12, 106, 11, { font: MONO, col: THERMAL });
        }),
      );
    case "lineScam":
      return [
        make(280, 600, "phone", 0, (c) => {
          const k = phoneScreen(c, p, 280, 600, "徵 在家打工", "#dfe5ec");
          const bubble = (y: number, lines: string[], mine = false) => {
            const w = 196;
            const x = mine ? 280 - w - 16 : 56;
            k.rr(x, y, w, 22 + lines.length * 26, 16);
            c.fillStyle = mine ? "#cfe9c4" : BUBBLE;
            c.fill();
            lines.forEach((s, i) => k.t(s, x + 14, y + 32 + i * 26, 16, { w: 500, col: PRINT }));
            if (!mine) {
              c.fillStyle = "#b9c3cf";
              c.beginPath();
              c.arc(32, y + 18, 15, 0, Math.PI * 2);
              c.fill();
            }
          };
          k.t("今天", 140, 132, 12, { col: "#6b7785", align: "center" });
          bubble(150, ["同學你好～", "有在找打工嗎？"]);
          bubble(238, ["時薪 800，", "在家就能做。"]);
          bubble(326, ["名額剩 3 個"]);
          bubble(394, ["真的嗎？"], true);
          k.t("已讀 21:36", 74, 440, 11, { col: "#6b7785" });
          c.fillStyle = "#ffffff";
          c.fillRect(0, 548, 280, 52);
          k.rr(14, 558, 252, 32, 16);
          c.fillStyle = "#eef0f3";
          c.fill();
        }),
      ];
    case "payslip": {
      const s = HERO_PAYSLIP;
      return [
        make(240, 430, "paper", 0.03, (c) => {
          const k = kit(c, p, 5);
          k.paper(240, 430, "#fdfcf9");
          // Torn off a perforated roll at the top.
          c.fillStyle = "rgba(0,0,0,.05)";
          for (let x = 4; x < 240; x += 8) c.fillRect(x, 6, 4, 1.4);
          k.t("飲料店 · 薪資明細", 18, 46, 13, { w: 500, col: "#5a5d61" });
          k.t("116 年 1 月", 18, 74, 20, { w: 700 });
          k.t("週末班", 222, 74, 13, { align: "right", col: "#5a5d61" });
          k.rule(18, 222, 92);
          const rows: [string, string][] = [
            [`時薪 205 × ${s.hours}`, fmt(s.gross)],
            ["勞保自付", `-${fmt(s.labor)}`],
            ["健保", fmt(s.health)],
            ["勞退自提", fmt(s.pensionSelf)],
          ];
          rows.forEach(([a, b], i) => {
            k.t(a, 18, 128 + i * 40, 15);
            k.t(b, 222, 128 + i * 40, 16, { w: 700, font: MONO, align: "right" });
            k.rule(18, 222, 142 + i * 40, "rgba(38,40,43,.18)", [2, 3]);
          });
          k.rule(18, 222, 300, PRINT);
          k.t("實領", 18, 340, 17, { w: 700 });
          k.t(fmt(s.net), 222, 344, 30, { w: 700, font: MONO, align: "right" });
          k.t("匯入帳戶 末四碼 0418", 18, 392, 11, { col: "#5a5d61" });
        }),
      ];
    }
    // 電信帳單: the top of the bill and the three barcodes the store scans.
    case "phoneBill":
      return [
        make(310, 430, "paper", 0.02, (c) => {
          const k = kit(c, p, 9);
          k.paper(310, 430, "#fcfcfb");
          c.fillStyle = "#2f6db5";
          c.fillRect(0, 0, 310, 8);
          k.t("行動電話費帳單", 20, 48, 20, { w: 700 });
          k.t("115 年 9 月", 290, 48, 13, { align: "right", col: "#5a5d61" });
          k.rule(20, 290, 66);
          k.t("本期應繳總金額", 20, 100, 13, { col: "#5a5d61" });
          k.t("399", 20, 150, 46, { w: 700, font: p.num });
          k.t("繳費期限 115/10/15", 290, 150, 13, { align: "right" });
          k.t("月租型 399 · 非吃到飽", 20, 182, 13, { col: "#5a5d61" });
          k.rule(20, 290, 204, "rgba(38,40,43,.25)", [3, 3]);
          k.t("便利商店代收專用", 20, 232, 12, { w: 500 });
          for (let i = 0; i < 3; i++) {
            k.barcode(20, 248 + i * 56, 200, 34);
            k.t(["1510156Q8", "8016094211873", "1015000000399"][i], 20, 296 + i * 56, 10, { font: MONO });
          }
        }),
      ];
    case "installment":
      return [
        make(300, 380, "glossy", 0.01, (c) => {
          const k = kit(c, p, 13);
          c.fillStyle = "#16181b";
          c.fillRect(0, 0, 300, 380);
          k.t("新機上市", 22, 52, 15, { w: 500, col: "#c9d3db" });
          k.t("0 元", 18, 158, 96, { w: 800, col: "#ffffff", ls: -3 });
          k.t("帶回家", 22, 212, 32, { w: 700, col: "#ffffff" });
          c.fillStyle = p.amber;
          c.fillRect(22, 240, 120, 4);
          k.t("分 30 期 每月 1,000", 22, 280, 17, { w: 500, col: "#ffffff" });
          k.t("＊須搭配 36 個月 999 資費", 22, 348, 12, { col: "#8a949c" });
        }),
      ];
    case "loan":
      return [
        make(310, 430, "paper", 0.025, (c) => {
          const k = kit(c, p, 17);
          k.paper(310, 430, "#fdfdfb");
          k.t("就學貸款 還款通知書", 20, 50, 18, { w: 700 });
          k.t("示意", 290, 50, 12, { align: "right", col: "#8a8d91" });
          k.rule(20, 290, 66, PRINT);
          const rows: [string, string][] = [
            ["貸款餘額", "240,000"],
            ["開始還款", "畢業後一年"],
            ["還款方式", "按月平均攤還"],
          ];
          rows.forEach(([a, b], i) => {
            k.t(a, 20, 110 + i * 44, 14, { col: "#5a5d61" });
            k.t(b, 290, 110 + i * 44, i ? 14 : 22, { w: 700, font: i ? p.text : MONO, align: "right" });
            k.rule(20, 290, 124 + i * 44, "rgba(38,40,43,.18)");
          });
          for (let i = 0; i < 6; i++) {
            c.fillStyle = "rgba(38,40,43,.14)";
            c.fillRect(20, 268 + i * 18, 150 + ((i * 37) % 110), 6);
          }
          k.seal(240, 370, 30, "銀行", -0.18);
        }),
      ];
    case "etf":
      return [
        make(280, 600, "phone", 0, (c) => {
          const k = phoneScreen(c, p, 280, 600, "自選股");
          k.t("0050", 20, 150, 34, { w: 700, font: p.num });
          k.t("元大台灣50", 20, 176, 14, { col: "#5a5d61" });
          k.t("一年走勢 · 示意", 20, 214, 12, { col: "#5a5d61" });
          const r = seeded(50);
          const pts: number[] = [];
          let v = 140;
          for (let i = 0; i < 80; i++) {
            v += (r() - 0.44) * 5;
            pts.push(v);
          }
          const mn = Math.min(...pts);
          const mx = Math.max(...pts);
          const path = () => {
            c.beginPath();
            pts.forEach((q, i) => {
              const x = 20 + i * 3.04;
              const y = 420 - ((q - mn) / (mx - mn)) * 170;
              if (i) c.lineTo(x, y);
              else c.moveTo(x, y);
            });
          };
          path();
          c.lineTo(260, 450);
          c.lineTo(20, 450);
          c.fillStyle = "rgba(38,40,43,.06)";
          c.fill();
          path();
          c.strokeStyle = PRINT;
          c.lineWidth = 2;
          c.stroke();
          k.rule(20, 260, 450);
          k.rr(20, 500, 240, 48, 10);
          c.fillStyle = PRINT;
          c.fill();
          k.t("定期定額", 140, 530, 16, { w: 600, col: "#ffffff", align: "center" });
        }),
      ];
    case "sms":
      return [
        make(280, 600, "phone", 0, (c) => {
          const k = phoneScreen(c, p, 280, 600, "0912-xxx-386");
          k.t("今天 21:37", 140, 132, 12, { col: "#6b7785", align: "center" });
          k.rr(16, 150, 220, 170, 18);
          c.fillStyle = "#e4e7eb";
          c.fill();
          ["【物流通知】您的包裹", "地址不完整，請於 24", "小時內補填，逾期將退", "回。"].forEach((s, i) => k.t(s, 30, 182 + i * 26, 15, { w: 500 }));
          k.t("tw-parcel.top/r", 30, 300, 15, { w: 500, col: LINK });
        }),
      ];
    // A bank letter, not a phone: the account is frozen by post.
    case "alert":
      return [
        make(310, 430, "paper", 0.025, (c) => {
          const k = kit(c, p, 21);
          k.paper(310, 430, "#fdfdfb");
          k.t("存款帳戶 通知函", 20, 50, 18, { w: 700 });
          k.rule(20, 290, 66, PRINT);
          ["台端帳戶經通報為", "警示帳戶，", "即日起暫停", "存提款及轉帳交易。"].forEach((s, i) => k.t(s, 20, 112 + i * 34, i === 1 ? 26 : 18, { w: i === 1 ? 800 : 500 }));
          for (let i = 0; i < 4; i++) {
            c.fillStyle = "rgba(38,40,43,.14)";
            c.fillRect(20, 270 + i * 18, 180 + ((i * 53) % 80), 6);
          }
          k.seal(230, 372, 34, "警示", -0.2);
        }),
      ];
    // A receipt from the landlord's booklet, filled in with a blue ballpoint.
    case "rent":
      return [
        make(360, 240, "paper", 0.02, (c) => {
          const k = kit(c, p, 23);
          k.paper(360, 240, "#fbf6ec");
          c.fillStyle = "#c0392b";
          k.t("收 據", 180, 40, 22, { w: 700, col: "#b0413e", align: "center", ls: 6 });
          k.t("No. 0071", 340, 32, 11, { font: MONO, col: "#b0413e", align: "right" });
          const field = (y: number, label: string, value: string) => {
            k.t(label, 22, y, 13, { col: "#b0413e" });
            k.rule(84, 338, y + 6, "rgba(176,65,62,.45)");
            c.save();
            c.translate(96, y);
            c.rotate(-0.02);
            k.t(value, 0, 0, 17, { w: 500, col: BALLPOINT });
            c.restore();
          };
          field(84, "茲收到", "十月份房租");
          field(122, "金額", "新台幣 陸仟伍佰元整");
          field(160, "押金", "兩個月（另收）");
          k.t("NT$ 6,500", 338, 208, 18, { w: 700, font: MONO, col: BALLPOINT, align: "right" });
          k.seal(70, 200, 22, "收訖", -0.1);
        }),
      ];
    // 電子發票證明聯: thermal paper, the period, the number, two QR codes.
    case "invoice":
      return [
        make(220, 440, "paper", 0.06, (c) => {
          const k = kit(c, p, 29);
          k.paper(220, 440, "#f7f7f5", 0.5);
          k.t("便利商店", 110, 40, 14, { w: 700, col: THERMAL, align: "center" });
          k.t("電子發票證明聯", 110, 76, 20, { w: 800, col: THERMAL, align: "center" });
          k.t("115年11-12月", 110, 108, 19, { w: 700, col: THERMAL, align: "center" });
          k.t("KQ-48271936", 110, 140, 21, { w: 700, font: MONO, col: THERMAL, align: "center" });
          k.t("2026-11-08 21:14:06", 16, 170, 11, { font: MONO, col: THERMAL });
          k.t("隨機碼 4821", 16, 188, 11, { col: THERMAL });
          k.t("總計 65", 204, 188, 11, { col: THERMAL, align: "right" });
          k.t("賣方 28165530", 16, 206, 11, { font: MONO, col: THERMAL });
          k.barcode(16, 220, 188, 38, THERMAL);
          k.qr(16, 274, 84, THERMAL);
          k.qr(120, 274, 84, THERMAL);
          k.t("珍珠奶茶(大)  1  65", 16, 392, 11, { col: THERMAL });
          k.t("退貨憑電子發票證明聯正本辦理", 16, 418, 10, { col: "#8a8a8d" });
        }),
      ];
  }
}

/** The drawings for one moment, at `scale` (2 on phones, 3 on desktops). */
export function drawDocument(d: MomentDrawing, scale: number, palette: AtlasPalette): DocArt[] {
  return draw(d, palette, scale);
}
