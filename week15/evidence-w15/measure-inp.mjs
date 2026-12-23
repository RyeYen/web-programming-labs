import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

// Lighthouse 是实验室测量、不产生真实交互，因而没有 INP；这里用 Event Timing API 在线上页面
// 实际点击筛选 / 输入文字，按 interactionId 取每次交互的最大 duration，得到实测 INP 候选值。
const LINK = 'https://todo-v5-labs.app.workbuddy.host/todos?sharecode=P2JISVMLWI';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
await page.addInitScript(() => {
  window.__eventTiming = [];
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__eventTiming.push({
          name: entry.name,
          startTime: entry.startTime,
          duration: entry.duration,
          interactionId: entry.interactionId ?? 0,
        });
      }
    });
    observer.observe({ type: 'event', buffered: true, durationThreshold: 16 });
  } catch (err) {
    window.__eventTimingError = String(err);
  }
});

await page.goto(LINK, { waitUntil: 'networkidle' });
await page.waitForSelector('.item');

// 真实交互序列：切筛选、切回、在输入框打字（不提交）
await page.locator('.chip', { hasText: '未完成' }).click();
await sleep(300);
await page.locator('.chip', { hasText: '全部' }).click();
await sleep(300);
await page.locator('.input').click();
await page.locator('.input').type('abc', { delay: 40 });
await sleep(400);

const rawEntries = await page.evaluate(() => window.__eventTiming ?? []);
const byInteraction = new Map();
for (const entry of rawEntries) {
  if (!entry.interactionId) continue;
  const prev = byInteraction.get(entry.interactionId) ?? 0;
  if (entry.duration > prev) byInteraction.set(entry.interactionId, entry.duration);
}
const interactionDurations = [...byInteraction.values()];
const inp = interactionDurations.length > 0 ? Math.max(...interactionDurations) : null;
const result = {
  url: LINK,
  entries: rawEntries,
  interactionCount: interactionDurations.length,
  interactionDurations,
  inpMs: inp,
  note: inp === null ? '未捕获到 >=16ms 的交互事件' : '按 interactionId 归并后取最大 duration',
};
await writeFile('evidence-w15/inp-result.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
