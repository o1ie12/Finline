// Draws the money objects of a teenager's life into one texture atlas.
// Every tile is 300x400. Designs repeat with different numbers.
export const TW = 300, TH = 400;
const F = "'Noto Sans TC','Noto Sans CJK TC',sans-serif";
const N = "'Barlow Condensed','Noto Sans TC',sans-serif";
const INK = '#14171a', PAPER = '#fffdf6', MUTE = '#6b737b', AMBER = '#f8b61c', RED = '#c8102e';

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function base(c, bg, r = 10) { rr(c, 0, 0, TW, TH, r); c.fillStyle = bg; c.fill(); }
function t(c, s, x, y, size, w = 400, col = INK, font = F, align = 'left') { c.font = `${w} ${size}px ${font}`; c.fillStyle = col; c.textAlign = align; c.fillText(s, x, y); }
function line(c, y, col = 'rgba(20,23,26,.25)', dash = true) { c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash(dash ? [4, 4] : []); c.beginPath(); c.moveTo(20, y); c.lineTo(TW - 20, y); c.stroke(); c.setLineDash([]); }
const R = (a, b) => Math.floor(a + Math.random() * (b - a));
const fmt = (n) => n.toLocaleString('en-US');

const designs = [
  // 電子發票證明聯
  (c) => {
    base(c, '#ffffff', 4);
    t(c, '便利商店', 150, 46, 18, 700, INK, F, 'center');
    t(c, '電子發票證明聯', 150, 84, 26, 900, INK, F, 'center');
    t(c, `115年${['01-02', '03-04', '09-10', '11-12'][R(0, 4)]}月`, 150, 118, 22, 700, INK, F, 'center');
    t(c, `${['AB', 'KQ', 'ZX', 'MT'][R(0, 4)]}-${R(10000000, 99999999)}`, 150, 152, 26, 800, INK, N, 'center');
    t(c, '2026-11-0' + R(1, 9) + ' 21:' + R(10, 59), 24, 186, 15, 400, MUTE);
    t(c, '總計 ' + R(35, 260), 276, 186, 15, 700, INK, F, 'right');
    for (let i = 0; i < 46; i++) { c.fillStyle = INK; const w = Math.random() < 0.4 ? 4 : 2; c.fillRect(30 + i * 5.3, 204, w, 46); }
    for (let k = 0; k < 2; k++) for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (Math.random() < 0.5 || (x < 3 && y < 3)) { c.fillStyle = INK; c.fillRect(40 + k * 124 + x * 10, 270 + y * 10, 10, 10); }
    t(c, '珍珠奶茶 半糖少冰', 24, 382, 14, 400, MUTE);
  },
  // 薪資單
  (c) => {
    base(c, PAPER, 4);
    t(c, '薪資單', 22, 50, 28, 900);
    t(c, `${R(1, 12)} 月 · 週末班`, 278, 48, 15, 400, MUTE, F, 'right');
    const h = R(40, 72), pay = 205 * h, lab = Math.round(pay * 0.035);
    const rows = [[`時薪 205 × ${h}`, fmt(pay)], ['勞保自付', '− ' + lab], ['健保', '0'], ['勞退自提', '0']];
    rows.forEach(([a, b], i) => { line(c, 84 + i * 56); t(c, a, 22, 120 + i * 56, 18, 400); t(c, b, 278, 122 + i * 56, 30, 700, INK, N, 'right'); });
    line(c, 312, INK, false);
    t(c, '實領', 22, 360, 22, 900); t(c, fmt(pay - lab), 278, 366, 50, 800, INK, N, 'right');
  },
  // 銀行通知 警示帳戶
  (c) => {
    base(c, '#ffffff', 6);
    t(c, '銀行通知', 22, 48, 16, 700, MUTE);
    t(c, '存款帳戶', 22, 74, 16, 400, MUTE);
    ['你的帳戶已列為', '警示帳戶，', '暫停所有交易。'].forEach((s, i) => t(c, s, 22, 140 + i * 40, 28, 900));
    c.save(); c.translate(170, 300); c.rotate(-0.22); c.strokeStyle = RED; c.lineWidth = 5; c.strokeRect(-92, -34, 184, 68); t(c, '警示帳戶', 0, 12, 36, 900, RED, F, 'center'); c.restore();
  },
  // LINE 詐騙
  (c) => {
    base(c, INK, 18);
    t(c, ['徵 在家打工', '飆股研究室', '二手拍賣', '陌生帳號'][R(0, 4)], 22, 44, 16, 700, '#c9d3db');
    const msgs = [['時薪 800，', '在家就能做。'], ['只要借你的帳戶', '收款，日結。'], ['老師今天又', '報中三檔！'], ['限量球鞋半價，', '先轉帳再寄。']];
    const m = msgs[R(0, 4)];
    rr(c, 20, 70, 250, 104, 16); c.fillStyle = '#f2f3f4'; c.fill();
    m.forEach((s, i) => t(c, s, 38, 112 + i * 38, 24, 700));
    rr(c, 70, 196, 210, 60, 16); c.fillStyle = '#f2f3f4'; c.fill(); t(c, ['名額剩 3 個', '不用面試', '今天就能領'][R(0, 3)], 90, 236, 22, 700);
    rr(c, 150, 290, 130, 52, 16); c.fillStyle = AMBER; c.fill(); t(c, '真的嗎？', 215, 325, 22, 700, INK, F, 'center');
    t(c, '已讀', 140, 336, 13, 400, '#c9d3db', F, 'right');
  },
  // 簡訊
  (c) => {
    base(c, '#e9ecef', 18);
    t(c, '簡訊 · 0912-xxx-' + R(100, 999), 22, 44, 15, 700, MUTE);
    rr(c, 18, 64, 264, 210, 18); c.fillStyle = '#ffffff'; c.fill();
    ['您的包裹地址不完整，', '請於 24 小時內補填，', '逾期將退回。'].forEach((s, i) => t(c, s, 34, 106 + i * 34, 20, 500));
    t(c, 'http://t-cat-tw.' + ['cc', 'top', 'xyz'][R(0, 3)] + '/r', 34, 220, 18, 500, '#0070bd');
    t(c, '今天 ' + R(8, 23) + ':' + R(10, 59), 150, 320, 14, 400, MUTE, F, 'center');
  },
  // 電信帳單
  (c) => {
    base(c, PAPER, 4);
    t(c, '電信帳單', 22, 50, 26, 900);
    t(c, '本期應繳金額', 22, 112, 16, 400, MUTE);
    const p = [399, 499, 599, 999][R(0, 4)];
    t(c, fmt(p), 22, 196, 84, 800, INK, N);
    line(c, 232); t(c, '繳費期限', 22, 268, 16, 400, MUTE); t(c, `12 / ${R(10, 28)}`, 278, 270, 28, 700, INK, N, 'right');
    line(c, 296); t(c, '流量吃到飽', 22, 332, 16, 400, MUTE); t(c, p >= 599 ? '是' : '否', 278, 332, 18, 700, INK, F, 'right');
  },
  // 0050 走勢
  (c) => {
    base(c, '#ffffff', 10);
    t(c, '0050', 22, 52, 40, 800, INK, N); t(c, '元大台灣50', 110, 50, 16, 400, MUTE);
    let v = 140, pts = []; for (let i = 0; i < 60; i++) { v += (Math.random() - 0.46) * 6; pts.push(v); }
    const mn = Math.min(...pts), mx = Math.max(...pts);
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); pts.forEach((p, i) => { const x = 22 + i * 4.3, y = 300 - (p - mn) / (mx - mn) * 190; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    const d = ((pts[59] - pts[0]) / pts[0] * 100).toFixed(1);
    t(c, (d > 0 ? '+' : '') + d + '%', 278, 362, 38, 800, INK, N, 'right'); t(c, '一年', 22, 360, 16, 400, MUTE);
  },
  // 零用錢轉入
  (c) => {
    base(c, AMBER, 10);
    t(c, '轉帳通知', 22, 48, 16, 700);
    t(c, '轉入', 22, 140, 22, 700);
    t(c, '+' + fmt([3000, 2000, 1500, 5000][R(0, 4)]), 22, 230, 90, 800, INK, N);
    t(c, '備註：' + ['零用錢', '紅包', '打工薪水', '獎學金'][R(0, 4)], 22, 300, 20, 500);
    t(c, '帳戶餘額 ' + fmt(R(1200, 18000)), 22, 360, 16, 400);
  },
  // 房租收據
  (c) => {
    base(c, PAPER, 4);
    t(c, '租金收據', 22, 50, 26, 900); t(c, '雅房 · 共用衛浴', 22, 84, 16, 400, MUTE);
    const r = [5500, 6500, 7800, 8500][R(0, 4)];
    [['月租', fmt(r)], ['押金', '兩個月'], ['水費', '含'], ['電費', '一度 5 元']].forEach(([a, b], i) => { line(c, 112 + i * 56); t(c, a, 22, 148 + i * 56, 18); t(c, b, 278, 150 + i * 56, i ? 18 : 30, 700, INK, i ? F : N, 'right'); });
    c.save(); c.translate(220, 360); c.rotate(-0.1); c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.stroke(); t(c, '收訖', 0, 7, 18, 900, RED, F, 'center'); c.restore();
  },
  // 分期廣告
  (c) => {
    base(c, INK, 10);
    t(c, '新手機', 22, 60, 22, 700, '#c9d3db');
    t(c, '0 元', 22, 160, 90, 900, '#ffffff');
    t(c, '帶回家', 22, 210, 34, 900, '#ffffff');
    t(c, `分 ${[12, 24, 30][R(0, 3)]} 期，每月只要 ${fmt(R(990, 2290))}`, 22, 290, 18, 500, AMBER);
    t(c, '＊需搭配 36 個月資費方案', 22, 360, 13, 400, '#8a949c');
  },
  // 手搖杯貼紙
  (c) => {
    base(c, '#ffffff', 8);
    t(c, '#' + R(100, 999), 22, 60, 48, 800, INK, N);
    t(c, ['珍珠奶茶', '四季春', '多多綠', '紅茶拿鐵'][R(0, 4)], 22, 130, 32, 900);
    t(c, ['半糖少冰', '微糖去冰', '無糖正常冰'][R(0, 3)], 22, 176, 22, 500);
    line(c, 210, INK, false);
    t(c, 'NT$' + [55, 60, 65, 75][R(0, 4)], 22, 280, 54, 800, INK, N);
    t(c, '這週第 ' + R(3, 9) + ' 杯', 22, 350, 18, 500, MUTE);
  },
  // 學貸
  (c) => {
    base(c, '#ffffff', 4);
    t(c, '就學貸款', 22, 50, 26, 900); t(c, '還款通知', 22, 82, 18, 500, MUTE);
    t(c, '剩餘本金', 22, 150, 16, 400, MUTE);
    t(c, fmt(R(120, 420) * 1000), 22, 226, 72, 800, INK, N);
    line(c, 262); t(c, '本期應繳', 22, 300, 16, 400, MUTE); t(c, fmt(R(2200, 5200)), 278, 304, 32, 700, INK, N, 'right');
    line(c, 326); t(c, '畢業後一年開始還', 22, 364, 16, 400, MUTE);
  },
];

export function buildAtlas(list, scale = 2) {
  // list: design indices, one tile each. Tiles drawn at `scale` for sharp text.
  const cols = Math.min(4, list.length), rows = Math.ceil(list.length / cols);
  const cv = document.createElement('canvas'); cv.width = cols * TW * scale; cv.height = rows * TH * scale;
  const c = cv.getContext('2d');
  const tiles = list.map((d, i) => {
    const x = (i % cols) * TW, y = Math.floor(i / cols) * TH;
    c.save(); c.scale(scale, scale); c.translate(x, y); designs[d](c); c.restore();
    return [x / (cols * TW), 1 - (y + TH) / (rows * TH), TW / (cols * TW), TH / (rows * TH)];
  });
  return { canvas: cv, tiles };
}
