/**
 * 人生 Phase 5: first paint of a 人生 screen on a cheap phone over slow 4G.
 *
 *   NEXT_PUBLIC_LIFE_MAIN=1 next build && next start -p 3211, then
 *   PW_CHANNEL=chrome node scripts/life-perf.mjs [path ...]
 *
 * Throttling is Lighthouse's mobile profile: 150 ms round trip, 1.6 Mbps
 * down, 750 kbps up, CPU slowed 4×. Each path loads cold (new context, no
 * cache) three times; the median is reported with the JS and CSS it pulled.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3211";
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ["/life/start"];
const RUNS = 3;

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});

async function once(path) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const bytes = { script: 0, stylesheet: 0, font: 0, other: 0 };
  const types = new Map();
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
  cdp.on("Network.loadingFinished", (e) => {
    const t = (types.get(e.requestId) ?? "").toLowerCase();
    const k = t === "script" ? "script" : t === "stylesheet" ? "stylesheet" : t === "font" ? "font" : "other";
    bytes[k] += e.encodedDataLength;
  });
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120_000 });
  await page.waitForTimeout(1500);
  const paint = await page.evaluate(() => {
    const p = Object.fromEntries(performance.getEntriesByType("paint").map((e) => [e.name, Math.round(e.startTime)]));
    const nav = performance.getEntriesByType("navigation")[0];
    return { fcp: p["first-contentful-paint"] ?? null, ttfb: Math.round(nav.responseStart), load: Math.round(nav.loadEventEnd) };
  });
  await ctx.close();
  return { ...paint, bytes };
}

for (const path of paths) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await once(path));
  runs.sort((a, b) => a.fcp - b.fcp);
  const m = runs[Math.floor(RUNS / 2)];
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(
    `${path}  first paint ${m.fcp} ms (runs ${runs.map((r) => r.fcp).join(", ")}), TTFB ${m.ttfb} ms, load ${m.load} ms; ` +
      `JS ${kb(m.bytes.script)}, CSS ${kb(m.bytes.stylesheet)}, fonts ${kb(m.bytes.font)}, other ${kb(m.bytes.other)} (compressed, as sent)`,
  );
}
await browser.close();
