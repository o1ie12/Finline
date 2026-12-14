import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createFloor, MOMENTS } from './scene.js';
gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 760;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
let autoTo = null;
const go = (sel) => {
  const el = $(sel); if (!el) return;
  autoTo = sel;
  const done = () => { autoTo = null; if (sel === '#demo') enterDemo(); if (sel === '#games') window.__enterRing && window.__enterRing(); };
  const host = el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
  const y = host.getBoundingClientRect().top + scrollY + (sel === '#demo' ? 2 : 0);
  if (lenis) { unlock(); lenis.scrollTo(y, { duration: 1.8, onComplete: done }); } else { scrollTo(0, y); done(); }
};
$$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.go); }));
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => gsap.set('#bar', { scaleX: s.progress }) });

/* ---------- cursor ---------- */
const cur = $('#cur');
if (matchMedia('(pointer:fine)').matches) {
  const xs = gsap.quickTo(cur, 'x', { duration: 0.18, ease: 'power3' }), ys = gsap.quickTo(cur, 'y', { duration: 0.18, ease: 'power3' });
  addEventListener('pointermove', (e) => { xs(e.clientX); ys(e.clientY); });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('big', !!e.target.closest('a,button,input,[data-cur]')));
}


/* ---------- scroll lock used by the playtests ---------- */
const lock = { on: false, handler: null, until: 0 };
function lockScroll(handler) { if (!lenis) return; lock.on = true; lock.handler = handler; lenis.scrollTo(scrollY, { immediate: true, force: true }); lenis.stop(); }
function unlock() { lock.on = false; lock.handler = null; lock.raw = null; lock.owner = null; if (lenis) lenis.start(); }
const pushLock = (d) => { if (!lock.on || performance.now() < lock.until) return; lock.until = performance.now() + 750; lock.handler && lock.handler(d); };
addEventListener('wheel', (e) => { if (!lock.on) return; if (lock.raw && e.deltaY > 0) { lock.raw(e.deltaY); return; } if (Math.abs(e.deltaY) > 6) pushLock(Math.sign(e.deltaY)); }, { passive: true });
let ty = null;
addEventListener('touchstart', (e) => (ty = e.touches[0].clientY), { passive: true });
addEventListener('touchend', (e) => { if (ty === null || !lock.on) return; const dy = ty - e.changedTouches[0].clientY; ty = null; if (Math.abs(dy) > 50 && !e.target.closest('.qm,input,.picks,.lease,.month')) pushLock(Math.sign(dy)); }, { passive: true });
addEventListener('keydown', (e) => { if (!lock.on) return; if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); pushLock(1); } if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); pushLock(-1); } if (e.key === 'Escape') lock.skip && lock.skip(); });
const unlockUp = () => { unlock(); lenis && lenis.scrollTo(scrollY - innerHeight * 0.5); };

/* ---------- 1 · a walk from 16 to 22 ---------- */
const fontsReady = Promise.race([
  Promise.all([document.fonts.load("900 40px 'Noto Sans TC'"), document.fonts.load("800 40px 'Barlow Condensed'")]),
  new Promise((r) => setTimeout(r, 2500)),
]);
const LINE_OF = ['存錢線', '消費線', '詐騙線', '職涯線', '消費線', '消費線', '學貸線', '投資線', '詐騙線', '詐騙線', '租屋線', '消費線'];
let floor = null, heroP = 0;
const ageBars = $$('#agebar b');
function setMoment(i) {
  const cap = $('#mcap');
  if (i < 0) { gsap.to(cap, { autoAlpha: 0, duration: 0.3 }); return; }
  const m = MOMENTS[i];
  gsap.to('#tkCol', { yPercent: -(m.age - 16) * (100 / 7), duration: 0.7, ease: 'expo.out' });
  ageBars.forEach((b) => b.classList.toggle('on', +b.textContent === m.age));
  gsap.to(cap, { autoAlpha: 0, y: -10, duration: 0.18, onComplete: () => {
    $('#mcapT').textContent = m.t; $('#mcapS').textContent = `錢途「${LINE_OF[i]}」會遇到`;
    gsap.fromTo(cap, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' });
  } });
}
fontsReady.then(() => {
  floor = createFloor($('#gl'), { reduce, onActive: (i) => heroP > 0.03 && heroP < 0.975 ? setMoment(i) : setMoment(-1) });
  floor.progress = heroP;
  addEventListener('pointermove', (e) => floor.pointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));
});
if (!reduce) {
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#hero', start: 'top top', end: () => '+=' + (small ? 900 : 1040) + '%', pin: true, scrub: 0.5,
    onUpdate: (s) => { heroP = s.progress; if (floor) floor.progress = Math.min(1, s.progress / 0.97); },
    onToggle: (s) => floor && floor.run(s.isActive || s.progress < 1) } });
  tl.to('.hhead', { autoAlpha: 0, y: -40, duration: 0.016, ease: 'power2.in' }, 0.014)
    .to('#cue', { autoAlpha: 0, duration: 0.01 }, 0.008)
    .fromTo('#ticker, #agebar', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.012 }, 0.032)
    .to('#ticker, #agebar, #mcap', { autoAlpha: 0, duration: 0.012 }, 0.975)
    .to('#gl', { autoAlpha: 0, duration: 0.015 }, 0.98)
    .to({}, { duration: 0.001 }, 0.999);
  gsap.from('.hhead h1 em', { yPercent: 110, stagger: 0.1, duration: 1.2, ease: 'expo.out', delay: 0.15 });
  gsap.from('.hhead p, .hhead .cta', { autoAlpha: 0, y: 16, duration: 0.8, delay: 0.6, stagger: 0.08 });
} else { $('#ticker').style.display = $('#agebar').style.display = 'none'; }

/* ---------- 2 · the figure that gets taxed ---------- */
{
  const fig = $('#fig');
  const from = '8,200', to = '7,912';
  const digits = (s) => [...s].map((ch) => /\d/.test(ch) ? `<span class="dg"><span>${'0123456789'.split('').map((d) => `<i>${d}</i>`).join('')}</span></span>` : `<span>${ch}</span>`).join('');
  // edges of the horizontal bands, in % of the figure height
  const edges = [0, 20, 36, 48, 62, 64, 82, 84, 100];
  for (let b = 0; b < edges.length - 1; b++) {
    const d = document.createElement('div'); d.className = 'band'; d.setAttribute('aria-hidden', 'true');
    d.style.clipPath = `inset(${edges[b]}% -5% ${100 - edges[b + 1]}% -5%)`;
    d.innerHTML = digits(from); fig.appendChild(d);
  }
  const bands = $$('.band', fig), chips = $$('.chip');
  const setDigits = (str) => [...str].forEach((ch, i) => { if (/\d/.test(ch)) bands.forEach((bd) => gsap.set(bd.children[i].firstChild, { yPercent: -ch * 10 })); });
  setDigits(from);
  const roll = (tl, at) => [...to].forEach((ch, i) => { if (/\d/.test(ch)) tl.to(bands.map((bd) => bd.children[i].firstChild), { yPercent: -ch * 10, duration: 0.14, ease: 'power3.inOut' }, at + i * 0.02); });
  if (reduce) { gsap.set(bands[2], { autoAlpha: 0 }); gsap.set(bands.slice(3), { yPercent: -12 }); setDigits(to); gsap.set([chips, '#netlbl'], { autoAlpha: 1 }); }
  else {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#tax', start: 'top top', end: '+=260%', pin: true, scrub: 0.6 } });
    tl.to(bands[2], { x: '46vw', y: '34vh', rotate: 9, duration: 0.18, ease: 'power2.in' }, 0.08)
      .to(bands[2], { autoAlpha: 0, duration: 0.05 }, 0.22)
      .fromTo(chips[0], { autoAlpha: 0, y: -40, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.06, ease: 'back.out(2)' }, 0.22)
      .to(bands.slice(3), { yPercent: -12, duration: 0.1, ease: 'power3.inOut' }, 0.26)
      .to(bands[4], { x: '7vw', duration: 0.05, ease: 'power2.out' }, 0.38).to(bands[4], { x: 0, duration: 0.05, ease: 'back.in(3)' }, 0.43)
      .fromTo(chips[1], { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.42)
      .to(bands[6], { x: '-6vw', duration: 0.05, ease: 'power2.out' }, 0.5).to(bands[6], { x: 0, duration: 0.05, ease: 'back.in(3)' }, 0.55)
      .fromTo(chips[2], { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.54);
    roll(tl, 0.6);
    // heal: the cut closes up and the number becomes one clean figure again
    tl.set(bands[2], { x: 0, y: 0, rotate: 0 }, 0.76)
      .to(bands.slice(3), { yPercent: 0, duration: 0.07, ease: 'back.out(2.2)' }, 0.76)
      .to(bands[2], { autoAlpha: 1, duration: 0.04 }, 0.77)
      .fromTo(fig, { scale: 1 }, { scale: 1.03, duration: 0.03, yoyo: true, repeat: 1, ease: 'power2.out', transformOrigin: '0 100%' }, 0.8)
      .fromTo('#netlbl', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.06 }, 0.84).to({}, { duration: 0.01 }, 0.99);
  }
}


/* ---------- 3 · the offer that keeps going up ---------- */
{
  const steps = [
    { t: '時薪', n: 800, s: '在家就能做。只要借我們你的帳戶收款。', w: 300, sc: 1, push: null },
    { t: '時薪', n: 1000, s: '不用面試，今天就能開始。', w: 500, sc: 1.08, push: ['名額剩 3 個', 22, 30] },
    { t: '時薪', n: 1200, s: '我朋友都在做，很多學生。', w: 650, sc: 1.16, push: ['做一天就可以退出', 70, 26] },
    { t: '日領', n: 3000, s: '把提款卡寄過來就好，我們幫你保管。', w: 800, sc: 1.26, push: ['不用怕，很安全', 16, 70] },
    { t: '日領', n: 5000, s: '今天就能領。你還在想什麼？', w: 900, sc: 1.38, push: ['最後一個名額了', 74, 68] },
  ];
  const bid = $('#bid'), bidT = $('#bidT'), bidN = $('#bidN'), bidSub = $('#bidSub'), push = $('#push');
  steps.forEach((st) => { if (!st.push) return; const s = document.createElement('span'); s.textContent = st.push[0]; s.style.left = (small ? Math.min(st.push[1], 50) : st.push[1]) + '%'; s.style.top = st.push[2] + '%'; push.appendChild(s); st.el = s; });
  let cur = -1, answered = false, lockedOnce = false; const num = { v: 800 };
  const toast = (msg) => { const t = $('#oToast'); t.textContent = msg; gsap.fromTo(t, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 }); gsap.to(t, { autoAlpha: 0, delay: 2.4, duration: 0.4 }); };
  const nudge = () => { gsap.fromTo('#ans .btn', { y: 0 }, { y: -12, duration: 0.18, yoyo: true, repeat: 3, stagger: 0.08, ease: 'power2.out' }); gsap.fromTo(bid, { x: -10 }, { x: 0, duration: 0.6, ease: 'elastic.out(1,0.3)' }); };
  const show = (i) => {
    if (i === cur || answered) return; const st = steps[i];
    bidT.textContent = st.t; bidSub.textContent = st.s;
    gsap.to(num, { v: st.n, duration: 0.6, ease: 'power2.out', onUpdate: () => (bidN.textContent = fmt(num.v)) });
    gsap.to(bid, { fontWeight: st.w, scale: st.sc, color: i >= 3 ? '#f8b61c' : '#f2f3f4', duration: 0.6, ease: 'power3.out' });
    if (i > cur) gsap.fromTo(bid, { x: -6 }, { x: 0, duration: 0.4, ease: 'elastic.out(1,0.3)' });
    steps.forEach((s2, k) => s2.el && gsap.to(s2.el, { autoAlpha: k <= i ? 1 : 0, y: k <= i ? 0 : 20, scale: k <= i ? 1 : 0.8, duration: 0.35, ease: 'back.out(2)' }));
    cur = i;
    if (i === 4 && !lockedOnce && lenis && offerST) {
      lockedOnce = true;
      lockScroll((d) => { if (d < 0) { endLock(); unlockUp(); } else { nudge(); tapHint(); toast('先回他一句。這次不會真的出事。'); } });
      lenis.scrollTo(offerST.start + (offerST.end - offerST.start) * 0.84, { immediate: true, force: true });
      lock.skip = () => { endLock(); unlock(); };
      $('#offer .of').classList.add('locked');
      gsap.to('#oPrompt', { autoAlpha: 1, y: -6, duration: 0.4, delay: 0.3 });
      setTimeout(() => { nudge(); tapHint(); }, 700);
      hintTimer = setInterval(() => { if (!answered) tapHint(); }, 4500);
    }
  };
  let offerST = null, hintTimer = null;
  const endLock = () => { clearInterval(hintTimer); $('#offer .of').classList.remove('locked'); gsap.to('#oPrompt', { autoAlpha: 0, duration: 0.2 }); gsap.set('#oHand', { autoAlpha: 0 }); };
  const tapHint = () => { const no = $('#ans [data-a=no]'), of = $('#offer .of'); const a = no.getBoundingClientRect(), f = of.getBoundingClientRect(); const x = a.left - f.left + a.width / 2, y = a.top - f.top + a.height / 2;
    gsap.timeline().set('#oHand', { x: x + 60, y: y - 70, autoAlpha: 0, scale: 1 }).to('#oHand', { autoAlpha: 1, x, y, duration: 0.6, ease: 'power2.out' }).to('#oHand', { scale: 0.8, duration: 0.12, yoyo: true, repeat: 1 }).to(no, { scale: 0.94, duration: 0.12, yoyo: true, repeat: 1 }, '<').to('#oHand', { autoAlpha: 0, duration: 0.3, delay: 0.3 }); };
  gsap.set(bid, { fontWeight: 300 }); show(0);
  if (!reduce) offerST = ScrollTrigger.create({ trigger: '#offer', start: 'top top', end: '+=320%', pin: true, onUpdate: (s) => show(Math.min(4, Math.floor(s.progress * 5.6))) });
  $('#oSkip').addEventListener('click', () => { endLock(); unlock(); $('#ans').style.display = 'none'; });
  $$('#ans button[data-a]').forEach((b) => b.addEventListener('click', () => {
    if (answered) return; answered = true; const took = b.dataset.a === 'take'; const st = steps[Math.max(0, cur)];
    const out = $('#offerOut');
    const stat = `<div><span class="num" id="oStat">0</span></div><p>2025 年 1 到 8 月，警方查到 12 到 23 歲的詐欺嫌疑人有這麼多，大約 4 成 6 是車手。</p><small>資料：警政署 警政統計通報 114 年第 42 週</small>`;
    out.innerHTML = took
      ? `<div class="notice"><small>銀行通知 · 存款帳戶</small><p>你的帳戶已列為警示帳戶，暫停所有交易。</p><span class="stamp">警示帳戶</span></div><div class="big">你不是被騙的人。你是嫌疑人。</div>${stat}`
      : `<div class="big">你在${st.t} ${fmt(st.n)} 的時候說不。</div><p>一直加價的工作，就不是工作。借出帳戶收款，帳戶被警示、被查的是你。</p>${stat}`;
    out.style.display = 'flex';
    gsap.to(bid, { fontWeight: 100, scale: 0.9, color: '#5c6670', duration: 0.5 });
    gsap.from(out.children, { y: 40, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: 'power3.out' });
    if (took) gsap.from('.stamp', { scale: 3, autoAlpha: 0, rotate: -40, duration: 0.4, ease: 'power4.in', delay: 0.4 });
    const o = { v: 0 }; gsap.to(o, { v: 17942, duration: 1.6, delay: 0.4, ease: 'power2.out', onUpdate: () => ($('#oStat').textContent = fmt(o.v)) });
    $('#ans').style.display = 'none';
    endLock();
    if (lock.on) setTimeout(unlock, 1400);
  }));
}

/* ---------- 4 · five locked playtests ---------- */
const demo = { c: 0, done: false, played: [false, false, false, false, false], hintT: null };
const chs = $$('.ch'), tabBtns = $$('#tabs button'), frame = $('#frame'), hand = $('#hand');
const rel = (el) => { const a = el.getBoundingClientRect(), f = frame.getBoundingClientRect(); return { x: a.left - f.left, y: a.top - f.top, w: a.width, h: a.height }; };
function dToast(msg) { const t = $('#toast'); t.textContent = msg; gsap.killTweensOf(t); gsap.fromTo(t, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3 }); gsap.to(t, { autoAlpha: 0, delay: 2.6, duration: 0.4 }); }
function markPlayed(n) {
  if (demo.played[n]) return; demo.played[n] = true; tabBtns[n].classList.add('done'); gsap.killTweensOf('#toast'); gsap.set('#toast', { autoAlpha: 0 });
  if (n === demo.c) { $('#nextc').style.display = 'block'; gsap.fromTo('#nextc', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, delay: 0.6 }); }
}
// a ghost finger that shows what to do
function tap(tl, x, y, at) { tl.to(hand, { x, y, duration: 0.5, ease: 'power2.inOut' }, at).to(hand, { scale: 0.8, duration: 0.12, yoyo: true, repeat: 1 }).fromTo(hand, { boxShadow: '0 0 0 0 rgba(248,182,28,.7)' }, { boxShadow: '0 0 0 22px rgba(248,182,28,0)', duration: 0.6 }, '<'); }
const hints = [
  () => { const m = $('#qm'); if (!m) return; const r = rel(m); const tl = gsap.timeline(); tl.set(hand, { x: r.x + r.w / 2, y: r.y + r.h / 2, autoAlpha: 0, scale: 1 }).to(hand, { autoAlpha: 1, duration: 0.25 }).to(hand, { scale: 0.85, duration: 0.15 })
      .to(hand, { x: '-=130', duration: 0.6, ease: 'power2.inOut' }).to(m, { x: -110, rotate: -7, duration: 0.6, ease: 'power2.inOut' }, '<')
      .to([hand, m], { x: (i) => (i ? 0 : '+=130'), rotate: 0, duration: 0.5, ease: 'back.out(1.6)' }).to(hand, { autoAlpha: 0, scale: 1, duration: 0.2 }); return tl; },
  () => { const inp = $('#pr'), r = rel(inp); const tl = gsap.timeline(); const o = { v: +inp.value };
      const set = () => { inp.value = Math.round(o.v / 5) * 5; cupsUpd(); };
      const x0 = r.x + ((inp.value - 40) / 80) * r.w; tl.set(hand, { x: x0, y: r.y + r.h / 2, autoAlpha: 0, scale: 1 }).to(hand, { autoAlpha: 1, duration: 0.25 }).to(hand, { scale: 0.85, duration: 0.15 })
      .to(hand, { x: x0 + r.w * 0.3, duration: 0.8, ease: 'power2.inOut' }).to(o, { v: +inp.value + 25, duration: 0.8, ease: 'power2.inOut', onUpdate: set }, '<')
      .to(hand, { x: x0, duration: 0.6, ease: 'power2.inOut' }).to(o, { v: 65, duration: 0.6, ease: 'power2.inOut', onUpdate: set }, '<').to(hand, { autoAlpha: 0, scale: 1, duration: 0.2 }); return tl; },
  () => { const bs = $$('#picks .btn'); const r = rel(bs[1]); const tl = gsap.timeline(); tl.set(hand, { x: r.x + r.w * 0.7, y: r.y + r.h + 40, autoAlpha: 0, scale: 1 }).to(hand, { autoAlpha: 1, duration: 0.25 }); tap(tl, r.x + r.w * 0.7, r.y + r.h / 2); tl.to(bs, { x: 8, duration: 0.12, yoyo: true, repeat: 1, stagger: 0.07 }, '<').to(hand, { autoAlpha: 0, duration: 0.2 }); return tl; },
  () => { const cl = $$('#clauses .cl'); const tl = gsap.timeline(); const r0 = rel(cl[0]); tl.set(hand, { x: r0.x + r0.w - 40, y: r0.y + r0.h / 2, autoAlpha: 0, scale: 1 }).to(hand, { autoAlpha: 1, duration: 0.25 });
      cl.forEach((c) => { const r = rel(c); tl.to(hand, { y: r.y + r.h / 2, duration: 0.35, ease: 'power2.inOut' }).to(c, { backgroundColor: 'rgba(248,182,28,.25)', duration: 0.15, yoyo: true, repeat: 1 }, '<0.2'); });
      tl.to(hand, { autoAlpha: 0, duration: 0.2 }); return tl; },
  () => { const b = $('#month .btn'); if (!b) return; const r = rel(b); const tl = gsap.timeline(); tl.set(hand, { x: r.x + r.w * 0.8, y: r.y + r.h + 50, autoAlpha: 0, scale: 1 }).to(hand, { autoAlpha: 1, duration: 0.25 }); tap(tl, r.x + r.w * 0.8, r.y + r.h / 2); tl.to($$('#month .btn'), { y: -6, duration: 0.14, yoyo: true, repeat: 1, stagger: 0.07 }, '<').to(hand, { autoAlpha: 0, duration: 0.2 }); return tl; },
];
function hint(n) { if (reduce) return; gsap.killTweensOf(hand); const tl = hints[n] && hints[n](); return tl; }
function scheduleHint() { clearTimeout(demo.hintT); if (demo.played[demo.c] || demo.done) return; demo.hintT = setTimeout(() => { if (lock.on && !demo.played[demo.c]) { hint(demo.c); scheduleHint(); } }, 5200); }
function setCh(n, dir = 1) {
  if (n === demo.c) return; const a = chs[demo.c], b = chs[n];
  tabBtns.forEach((t, i) => t.classList.toggle('on', i === n));
  $('#nextc').style.display = demo.played[n] ? 'block' : 'none'; gsap.set('#nextc', { autoAlpha: demo.played[n] ? 1 : 0 });
  gsap.set(hand, { autoAlpha: 0 });
  if (reduce) { a.classList.remove('on'); b.classList.add('on'); demo.c = n; return; }
  gsap.to(a, { yPercent: -14 * dir, autoAlpha: 0, duration: 0.4, ease: 'power3.in', onComplete: () => a.classList.remove('on') });
  b.classList.add('on'); gsap.fromTo(b, { yPercent: 14 * dir, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, delay: 0.2, ease: 'power3.out' });
  demo.c = n;
  if (!demo.played[n]) setTimeout(() => lock.on && hint(n), 1100);
  scheduleHint();
}
function demoPush(d) {
  if (d > 0) {
    if (!demo.played[demo.c]) { hint(demo.c); dToast('先玩一下再往下。不想玩，按右上角「跳過試玩」。'); gsap.fromTo(frame, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1,0.3)' }); return; }
    if (demo.c < chs.length - 1) setCh(demo.c + 1, 1); else leaveDemo();
  } else { if (demo.c > 0) setCh(demo.c - 1, -1); else { frame.classList.remove('locked'); unlockUp(); } }
}
function enterDemo() {
  if (demo.done || reduce || !lenis) return;
  lockScroll(demoPush); lock.skip = leaveDemo; frame.classList.add('locked');
  if (!demo.played[demo.c]) setTimeout(() => lock.on && hint(demo.c), 900);
  scheduleHint();
}
function leaveDemo() { demo.done = true; clearTimeout(demo.hintT); frame.classList.remove('locked'); $('#nextc').style.display = 'none'; unlock(); go('#games'); }
tabBtns.forEach((t, i) => t.addEventListener('click', () => setCh(i, i > demo.c ? 1 : -1)));
$('#skip').addEventListener('click', leaveDemo);
$('#nextBtn').addEventListener('click', () => (demo.c < chs.length - 1 ? setCh(demo.c + 1, 1) : leaveDemo()));
if (!reduce) ScrollTrigger.create({ trigger: '#demo', start: 'top top', end: '+=1', pin: true, onEnter: () => { if (!autoTo) { lenis.scrollTo(demoTop(), { immediate: true, force: true }); enterDemo(); } } });
const demoTop = () => { const sp = $('#demo').parentElement; return sp.getBoundingClientRect().top + scrollY + 2; };

// 01 scam or not
{
  const qs = [
    { from: 'LINE 群組 · 飆股研究室', t: '老師今天又報中三檔，跟上車的都賺爛了！現在加入還來得及，名額有限～', scam: true, why: '假投資群組的老套路：一個「老師」報明牌，其他人曬獲利。那些人很可能都是同夥。' },
    { from: 'LINE · 同學', t: '欸你禮拜五有空嗎？想約你一起去看電影', scam: false, why: '單純的朋友邀約，沒要你轉帳，也沒有奇怪的連結。' },
    { from: '簡訊 · 不明號碼', t: '您已訂閱本平台月付方案，如需取消請至 ATM 依指示操作，客服專線 0800-000-000', scam: true, why: '真的客服不會叫你去 ATM「取消」任何東西。照著按，錢就是轉出去。' },
  ];
  let qi = 0, ok = 0;
  const wrap = $('#qwrap');
  const render = () => {
    if (qi >= qs.length) { wrap.innerHTML = `<div class="qm" style="cursor:default;justify-content:center"><small>結果</small><p style="font-size:44px;font-weight:900">${ok} / 3</p><p>完整版是 60 秒，能抓多少算多少。</p></div>`; $('#qL').disabled = $('#qR').disabled = true; return; }
    const q = qs[qi];
    wrap.innerHTML = `<div class="qm" id="qm"><small>${q.from}</small><p>${q.t}</p><span class="stamp2"></span></div>`;
    const m = $('#qm'); gsap.from(m, { y: 30, rotate: 3, autoAlpha: 0, duration: 0.5, ease: 'power3.out' });
    let sx = null;
    m.addEventListener('pointerdown', (e) => { sx = e.clientX; gsap.killTweensOf(m); m.setPointerCapture(e.pointerId); });
    m.addEventListener('pointermove', (e) => { if (sx === null) return; const dx = e.clientX - sx; gsap.set(m, { x: dx, rotate: dx / 16 }); const st = $('.stamp2', m); st.textContent = dx < 0 ? '詐騙' : '正常'; st.style.color = dx < 0 ? '#c8102e' : '#14171a'; st.style.opacity = Math.min(1, Math.abs(dx) / 120); });
    m.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 100) answer(dx < 0); else gsap.to(m, { x: 0, rotate: 0, duration: 0.5, ease: 'elastic.out(1,0.5)' }); });
  };
  const answer = (sayScam) => {
    if (qi >= qs.length) return;
    const q = qs[qi], right = sayScam === q.scam; if (right) ok++;
    $('#why').innerHTML = `<b>${right ? '對。' : '不對。'}這則${q.scam ? '是詐騙' : '是正常訊息'}。</b>${q.why}`;
    markPlayed(0);
    const m = $('#qm'); gsap.to(m, { x: sayScam ? -600 : 600, rotate: sayScam ? -25 : 25, autoAlpha: 0, duration: 0.45, ease: 'power2.in', onComplete: () => { qi++; render(); } });
  };
  $('#qL').onclick = () => answer(true); $('#qR').onclick = () => answer(false);
  render();
}
// 02 a cup a day
const cupsState = { a: 141960, b: 47320, c: 331240 };
function cupsUpd() {
  const p = +$('#pr').value, c = +$('#cu').value; $('#pO').textContent = 'NT$' + p; $('#cO').textContent = c + ' 杯';
  const v = (age) => p * c * 52 * (age - 16);
  gsap.to(cupsState, { a: v(22), b: v(18), c: v(30), duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => { $('#t22').textContent = 'NT$' + fmt(cupsState.a); $('#t18').textContent = fmt(cupsState.b); $('#t30').textContent = fmt(cupsState.c); } });
}
$('#pr').addEventListener('input', () => { cupsUpd(); markPlayed(1); }); $('#cu').addEventListener('input', () => { cupsUpd(); markPlayed(1); });
// 03 zero-dollar phone
{
  const total1 = 30000 + 999 * 36, total2 = 30000 + 399 * 36;
  $('#picks').addEventListener('click', (e) => {
    const b = e.target.closest('.btn'); if (!b || demo.played[2]) return;
    $$('#picks .btn').forEach((x) => x.classList.add(+x.dataset.v === 66000 ? 'right' : 'wrong'));
    $$('#bars .seg').forEach((s, i) => gsap.to(s, { scaleX: 1, duration: 0.9, delay: 0.15 * i, ease: 'power3.out' }));
    [['#b1', total1], ['#b2', total2]].forEach(([id, v], i) => { const o = { v: 0 }; gsap.to(o, { v, duration: 1.2, delay: 0.3 + i * 0.2, ease: 'power2.out', onUpdate: () => ($(id).textContent = 'NT$' + fmt(o.v)) }); });
    setTimeout(() => { $('#bars .hint').innerHTML = `<b style="color:var(--ink);font-size:16px">差了 NT$${fmt(total1 - total2)}。「0 元」是月租在付。</b><br>深色是手機，灰色是月租。數字是示意，真實方案每家不同。`; }, 1400);
    markPlayed(2);
  });
}
// 04 the lease
$('#clauses').addEventListener('click', (e) => {
  const c = e.target.closest('.cl'); if (!c) return;
  const bad = c.dataset.ok === '0';
  if (bad) { $$('#clauses .cl').forEach((x) => x.classList.add(x.dataset.ok === '0' ? 'bad' : 'ok')); $('#lwhy').innerHTML = '<b>抓到了。</b>押金最多兩個月租金，這是土地法第 99 條和租賃條例的規定。三個月就超收了。'; markPlayed(3); }
  else { gsap.fromTo(c, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(1,0.3)' }); $('#lwhy').innerHTML = '這條是正常的。再找找看。'; }
});
// 05 the first month
{
  const st = { cash: 2000, bank: 5000, bill: 0 }, w = { c: 2000, b: 5000, m: 0 };
  const wal = () => gsap.to(w, { c: st.cash, b: st.bank, m: st.bill, duration: 0.8, ease: 'power2.out', onUpdate: () => { $('#wC').textContent = fmt(w.c); $('#wB').textContent = fmt(w.b); $('#wM').textContent = fmt(w.m); } });
  const month = $('#month');
  const card = (html) => { month.innerHTML = html; gsap.from(month, { y: 24, autoAlpha: 0, duration: 0.5, ease: 'power3.out' }); };
  const c1 = () => card(`<div class="app"><span>銀行 · 存款帳戶</span><span>9 月 1 日</span></div><h4>零用錢 3,000 到了</h4><p style="color:var(--soft)">先存一部分再花，還是先放著？</p><div class="opts"><button class="btn" data-s="1800" type="button">先存六成 <span>1,800</span></button><button class="btn" data-s="900" type="button">先存三成 <span>900</span></button><button class="btn" data-s="0" type="button">先不存 <span>0</span></button></div>`);
  const c2 = (msg) => card(`<div class="app"><span>帳單</span><span>9 月 5 日</span></div><h4>手機要換方案了</h4><p style="color:var(--soft)">${msg} 爸媽說：月租從這個月起你自己付。399 的夠用，599 的流量多一倍。</p><div class="opts"><button class="btn" data-p="399" type="button">399 就好 <span>/ 月</span></button><button class="btn" data-p="599" type="button">599 比較爽 <span>/ 月</span></button></div>`);
  const c3 = (msg) => card(`<div class="app"><span>月底</span><span>9 月 30 日</span></div><h4>第一個月，過完了。</h4><p style="color:var(--soft)">${msg} 下個月，學姊會問你要不要去飲料店打工。</p><div class="opts"><button class="btn" id="endDemo" type="button" style="background:var(--ink);color:var(--page)">試玩結束，繼續往下 <span>→</span></button></div>`);
  month.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s !== undefined) { const s = +b.dataset.s; st.cash = 5000 - s; st.bank = 5000 + s; wal(); setTimeout(() => c2(s ? `存起來了，${fmt(s)} 從現金搬到存款。` : '先放著，現金多一點。'), 450); }
    else if (b.dataset.p) { const p = +b.dataset.p; st.bill = p; wal(); setTimeout(() => c3(p === 399 ? '每個月 399，流量省著用也夠。' : '每個月 599，一年多花 2,400。'), 450); markPlayed(4); }
    else if (b.id === 'endDemo') leaveDemo();
  });
  c1();
}

/* ---------- 5 · the ring of games ---------- */
{
  const G = [['職涯線', '#0F766E', '兩份工作，十年後差多少'], ['存錢線', '#1F8A4C', '先存再花，差在哪'], ['消費線', '#0070bd', '分期、手搖、訂閱'], ['信用線', '#C98A00', '第一張帳單'], ['投資線', '#8E44AD', '真實的 0050 走勢'], ['詐騙線', '#E8542A', '60 秒抓詐騙'], ['學貸線', '#6C5B7B', '四年後要還多少'], ['報稅線', '#2C3E50', '第一次自己報稅'], ['租屋線', '#C0392B', '看懂租約'], ['保險線', '#16A085', '保險買什麼'], ['創業線', '#B9770E', '擺一個攤子'], ['財務決策線', '#5B4B8A', '把全部串起來']];
  const ring = $('#ring');
  ring.innerHTML = G.map(([n, c, d], i) => `<div class="gcard" style="background:${c}"><span class="no">${String(i + 1).padStart(2, '0')}</span><div><h3>${n}</h3><p>${d}</p></div></div>`).join('');
  const cards = $$('.gcard', ring);
  const layout = () => { const wd = ring.offsetWidth, r = Math.round((wd / 2) / Math.tan(Math.PI / 12)) + 40; cards.forEach((c, i) => (c.style.transform = `rotateY(${i * 30}deg) translateZ(${r}px)`)); return r; };
  let R = layout(); addEventListener('resize', () => (R = layout()));
  const st = { rot: 0, vel: 0, drag: false, x: 0, spun: 0, done: false, front: -1 };
  const apply = () => {
    gsap.set(ring, { rotateX: -6, rotateY: st.rot, z: -R });
    const f = ((Math.round(-st.rot / 30) % 12) + 12) % 12;
    if (f !== st.front) { st.front = f; cards.forEach((c, i) => c.classList.toggle('dim', i !== f)); }
  };
  const addSpin = (d) => { st.spun += Math.abs(d); gsap.set('#spinFill', { scaleX: Math.min(1, st.spun / 330) }); if (!st.done && st.spun >= 330) finish(); };
  if (matchMedia('(pointer:coarse)').matches) $('#spinTxt').textContent = '左右拖曳，把它轉一圈';
  const stage = $('#ringStage');
  stage.addEventListener('pointerdown', (e) => { st.drag = true; st.x = e.clientX; st.vel = 0; stage.setPointerCapture(e.pointerId); gsap.killTweensOf('#rHand'); gsap.set('#rHand', { autoAlpha: 0 }); });
  stage.addEventListener('pointermove', (e) => { if (!st.drag) return; const dx = e.clientX - st.x; st.x = e.clientX; st.rot += dx * 0.3; st.vel = dx * 0.3; addSpin(dx * 0.3); });
  stage.addEventListener('pointerup', () => (st.drag = false));
  gsap.ticker.add(() => { if (!st.drag) { st.rot += st.vel; if (Math.abs(st.vel) > 0.05) addSpin(st.vel); st.vel *= 0.94; if (!reduce && Math.abs(st.vel) < 0.02) st.rot -= 0.04; } apply(); });
  let ringT = null;
  const rhint = () => { gsap.timeline().set('#rHand', { xPercent: 0, x: 90, autoAlpha: 0, scale: 1 }).to('#rHand', { autoAlpha: 1, duration: 0.25 }).to('#rHand', { scale: 0.85, duration: 0.12 })
    .to('#rHand', { x: -110, duration: 0.8, ease: 'power2.inOut' }).to(st, { rot: st.rot - 50, duration: 0.8, ease: 'power2.inOut' }, '<').to('#rHand', { autoAlpha: 0, scale: 1, duration: 0.25 }); };
  const finish = () => { st.done = true; clearInterval(ringT); $('#spinTxt').textContent = '12 個都看過了。往下滑。'; $('#games').classList.remove('locked'); gsap.set('#rHand', { autoAlpha: 0 }); if (lock.on && lock.owner === 'ring') setTimeout(unlock, 500); };
  const enterRing = () => {
    if (st.done || reduce || !lenis) return;
    lockScroll((d) => { if (d < 0) { clearInterval(ringT); $('#games').classList.remove('locked'); unlockUp(); } });
    lock.owner = 'ring'; lock.raw = (dy) => { st.vel += Math.sign(dy) * Math.min(6, Math.abs(dy) / 18); };
    lock.skip = () => { st.done = true; finish(); unlock(); };
    $('#games').classList.add('locked'); setTimeout(rhint, 700); ringT = setInterval(() => { if (!st.done && !st.drag) rhint(); }, 4200);
  };
  window.__enterRing = enterRing;
  $('#ringSkip').addEventListener('click', () => { st.done = true; finish(); unlock(); });
  if (!reduce) ScrollTrigger.create({ trigger: '#games', start: 'top top', end: '+=1', pin: true, onEnter: () => { if (!autoTo) enterRing(); } });
}


/* ---------- 5b · groups ---------- */
{
  const teams = [['高二 3 班', ['宇', '晴', '哲'], 21, true], ['熬夜存錢社', ['安', '佑'], 17], ['週末打工仔', ['睿', '芸', '彥', '萱'], 14], ['不買限量鞋', ['柏', '妤'], 9]];
  const cols = ['#0070bd', '#E8542A', '#1F8A4C', '#8E44AD'];
  $('#race').innerHTML = teams.map(([n, ppl, v, me], i) => `<div class="rrow${me ? ' me' : ''}"><div class="who"><i>${ppl.map((p) => `<em style="background:${cols[i]}">${p}</em>`).join('')}</i><span style="margin-left:12px">${n}</span></div><div class="tr"><s style="width:${v / 25 * 100}%"></s><u></u></div><b class="num" data-v="${v}">0</b></div>`).join('');
  const rows = $$('#race .rrow');
  if (reduce) rows.forEach((r) => { gsap.set($('s', r), { scaleX: 1 }); gsap.set($('u', r), { left: $('s', r).style.width }); $('.num', r).textContent = $('.num', r).dataset.v; });
  else {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#groups', start: () => ($('#groups').offsetHeight > innerHeight ? 'bottom bottom' : 'top top'), end: '+=110%', pin: true, scrub: 0.5 } });
    tl.from('#groupsH', { yPercent: 30, autoAlpha: 0, duration: 0.15 }, 0).from('.join', { x: 60, autoAlpha: 0, duration: 0.15 }, 0.05);
    rows.forEach((r, i) => { const n = $('.num', r), v = +n.dataset.v, o = { v: 0 };
      tl.to($('s', r), { scaleX: 1, ease: 'power1.inOut', duration: 0.6 }, 0.2 + i * 0.04).to($('u', r), { left: $('s', r).style.width, ease: 'power1.inOut', duration: 0.6 }, 0.2 + i * 0.04).to(o, { v, ease: 'power1.inOut', duration: 0.6, onUpdate: () => (n.textContent = Math.round(o.v)) }, 0.2 + i * 0.04); });
  }
  const code = 'K7Q2', chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const flap = () => $$('#flap b').forEach((b, i) => { let k = 0; const n = 10 + i * 5; const id = setInterval(() => { b.textContent = k >= n ? code[i] : chars[Math.floor(Math.random() * chars.length)]; gsap.fromTo(b, { rotateX: -70 }, { rotateX: 0, duration: 0.08 }); if (k++ >= n) clearInterval(id); }, 55); });
  ScrollTrigger.create({ trigger: '#groups', start: 'top 40%', once: true, onEnter: flap });
}

/* ---------- 5c · teachers ---------- */
{
  const names = ['小宇', '阿哲', '晴晴', '佑佑', '芸', '睿睿', '萱', '柏'];
  const heat = $('#heat');
  heat.innerHTML = names.map((n) => `<span>${n}</span>` + Array.from({ length: 12 }, () => '<i></i>').join('')).join('');
  const cells = $$('i', heat);
  const lvl = cells.map((_, k) => { const col = k % 12, row = Math.floor(k / 12); const v = Math.max(0, Math.min(1, 1.15 - col * 0.085 - (row % 3) * 0.08 + ((k * 37) % 10) / 40)); return v; });
  const color = (v) => (v > 0.85 ? '#f8b61c' : v > 0.6 ? '#c4922a' : v > 0.35 ? '#6b5a33' : '#30363c');
  const fill = (p) => cells.forEach((c, k) => { const col = k % 12; c.style.background = p * 14 > col ? color(lvl[k]) : '#30363c'; });
  const pp = $$('.pp');
  if (reduce) { fill(1); pp.forEach((x) => { gsap.set($('i', x), { scaleX: +$('i', x).dataset.s }); $('.num', x).textContent = $('.num', x).dataset.v + ($('.num', x).dataset.v === '21' ? ' / 32' : ' 分'); }); }
  else {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#teach', start: () => ($('#teach').offsetHeight > innerHeight ? 'bottom bottom' : 'top top'), end: '+=130%', pin: true, scrub: 0.5, onUpdate: (s) => fill(Math.min(1, Math.max(0, (s.progress - 0.15) / 0.5))) } });
    tl.from('#teachH', { yPercent: 30, autoAlpha: 0, duration: 0.12 }, 0).from('#dash', { rotateX: 16, y: 60, autoAlpha: 0, transformPerspective: 1400, duration: 0.18, ease: 'power3.out' }, 0.04);
    pp.forEach((x, i) => {
      const bar = $('i', x), n = $('.num', x), v = +n.dataset.v, o = { v: 0 }, suf = v === 21 ? ' / 32' : ' 分';
      tl.to(bar, { scaleX: +bar.dataset.s, duration: 0.25, ease: 'power2.out' }, 0.45 + i * 0.1).to(o, { v, duration: 0.25, ease: 'power2.out', onUpdate: () => (n.textContent = Math.round(o.v) + suf) }, 0.45 + i * 0.1);
    });
    tl.to({}, { duration: 0.01 }, 0.99);
  }
}

/* ---------- 6 · voices fly past ---------- */
{
  const Q = [
    ['我以為詐騙只會騙阿嬤。玩到第三個月，我差點把帳戶借出去。', '高二，台北', ''], ['第一次知道勞保會從薪水扣。我打工半年都沒看過薪資單。', '高三，新北', 'am'],
    ['比上課的投影片好玩，因為選錯了真的會少錢。', '高二，台中', 'ik'], ['我們班用組隊在比，誰先走完信用線。', '高二，桃園', ''],
    ['住雅房那段很真實，房租扣完真的剩很少。', '高三，台北', ''], ['老師說可以當作業，結果大家下課還在玩。', '高職老師，新北', 'am'],
    ['599 方案我真的選了，然後一年多花 2,400。', '高二，高雄', ''], ['手搖那個算完我安靜了很久。', '高一，台南', 'ik'],
  ];
  const world = $('#vworld');
  world.innerHTML = Q.map(([t, w, c]) => `<div class="vq ${c}"><p>${t}</p><div class="who"><span>${w}</span><span class="ph">[placeholder]</span></div></div>`).join('');
  const els = $$('.vq', world);
  // one card at a time: it comes from deep behind, stops in the middle so you can read it, then passes you
  const N = els.length;
  const plat = (f) => { let g = Math.min(1, Math.max(0, f)); return g * g * (3 - 2 * g); };
  const place = (p) => {
    const u = p * (N + 0.6) - 0.3;
    els.forEach((el, i) => {
      const t = u - i; // -1..0 arriving, 0..0.55 reading, 0.55..1.1 leaving
      let z, op, x = (i % 2 ? 1 : -1) * 3, y = 0, rot = (i % 2 ? 1 : -1) * 2;
      if (t < -1) { z = -2600; op = 0; }
      else if (t < 0) { const g = plat(t + 1); z = -2600 + 2600 * g; op = g; x *= 1 - g; rot *= 1 - g; }
      else if (t < 0.55) { z = 0; op = 1; x = 0; rot = 0; }
      else { const g = plat((t - 0.55) / 0.55); z = 900 * g; op = 1 - g; y = -g * 6; }
      el.style.transform = `translate(-50%,-50%) translate3d(${x}vw,${y}vh,${z}px) rotate(${rot}deg)`; el.style.opacity = op; el.style.zIndex = Math.round(1000 + z);
    });
  };
  if (reduce) { world.style.cssText = 'position:static;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;padding:140px var(--pad) 60px'; els.forEach((e) => (e.style.cssText = 'position:static;transform:none;width:auto')); $('#voices').style.height = 'auto'; $('.vs').style.height = 'auto'; $('#voicesH').style.cssText = 'position:absolute;top:60px;left:var(--pad);transform:none;font-size:40px'; }
  else { place(0); ScrollTrigger.create({ trigger: '#voices', start: 'top top', end: '+=' + N * 70 + '%', pin: true, scrub: 0.4, onUpdate: (s) => place(s.progress) }); }
}

/* ---------- 7 · partners ---------- */
if (!reduce) $$('.pr').forEach((r, k) => {
  const sp = $('.nm span', r); sp.innerHTML = [...sp.textContent].map((c) => `<em style="display:inline-block;font-style:normal">${c}</em>`).join('');
  const tl = gsap.timeline({ scrollTrigger: { trigger: r, start: 'top 80%', end: 'top 40%', scrub: 0.6 } });
  tl.fromTo($$('em', sp), { yPercent: 115, rotate: 8 }, { yPercent: 0, rotate: 0, stagger: 0.04, duration: 0.5, ease: 'power3.out' })
    .fromTo($('p', r), { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.4 }, 0.25)
    .fromTo(r, { borderTopColor: 'rgba(20,23,26,0)' }, { borderTopColor: 'rgba(20,23,26,.14)', duration: 0.3 }, 0);
});

/* ---------- 8 · the card ---------- */
{
  const c = $('#c3d'), stage = $('#cstage'), st = { ry: reduce ? -12 : 540, rx: 8, vel: 0, drag: false, x: 0, intro: 0 };
  if (!reduce) gsap.to(st, { ry: -14, ease: 'power3.out', scrollTrigger: { trigger: '#card', start: 'top 85%', end: 'top 20%', scrub: 1 } });
  stage.addEventListener('pointerdown', (e) => { st.drag = true; st.x = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    const r = c.getBoundingClientRect(); const gx = (e.clientX - r.left) / r.width * 100, gy = (e.clientY - r.top) / r.height * 100;
    $$('.gl', c).forEach((g) => { g.style.setProperty('--gx', gx + '%'); g.style.setProperty('--gy', gy + '%'); });
    st.rx = 8 - (gy / 100 - 0.5) * 16;
    if (!st.drag) return; const dx = e.clientX - st.x; st.x = e.clientX; st.ry += dx * 0.5; st.vel = dx * 0.5;
  });
  stage.addEventListener('pointerup', () => (st.drag = false));
  gsap.ticker.add(() => { if (!st.drag) { st.ry += st.vel; st.vel *= 0.93; } gsap.set(c, { rotateY: st.ry, rotateX: st.rx }); });
  $('#nick').addEventListener('input', (e) => { $('#cardNick').textContent = e.target.value.trim() || '你的暱稱'; st.vel += 6; });
  $('#signF').addEventListener('submit', (e) => { e.preventDefault(); $('#signMsg').textContent = '這是草稿。真的網站會在這裡帶你登入。'; });
}

addEventListener('load', () => ScrollTrigger.refresh());
