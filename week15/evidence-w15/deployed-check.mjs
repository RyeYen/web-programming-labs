import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const LINK = 'https://todo-v5-labs.app.workbuddy.host/?sharecode=P2JISVMLWI';
const BASE = 'https://todo-v5-labs.app.workbuddy.host';
const OUT = 'evidence-w15';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
const pageErrors = [];
page.on('pageerror', (err) => pageErrors.push(err.message));

// 首次通过完整分享链接进入（写入访问 Cookie）
await page.goto(LINK, { waitUntil: 'networkidle' });
await page.locator('.nav-link', { hasText: 'Todo' }).click();
await page.waitForURL('**/todos');
await page.waitForSelector('.item');
const firstTexts = await page.locator('.item .text').allInnerTexts();
const stats = await page.locator('.stats-panel').innerText();
await page.screenshot({ path: `${OUT}/w15-8-deployed.png` });

// 直接刷新 /todos（History Fallback）
await page.goto(`${BASE}/todos`, { waitUntil: 'networkidle' });
const refreshedTexts = await page.locator('.item .text').allInnerTexts();
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.item');
const afterReloadTexts = await page.locator('.item .text').allInnerTexts();

// 在页面上下文直接访问 /api/todos
const apiJson = await page.evaluate(async () => {
  const res = await fetch('/api/todos');
  return { status: res.status, ok: res.ok, data: await res.json() };
});

const report = {
  firstTexts,
  stats,
  refreshedTexts,
  afterReloadTexts,
  apiStatus: apiJson.status,
  apiOk: apiJson.ok,
  apiCount: Array.isArray(apiJson.data) ? apiJson.data.length : null,
  pageErrors,
};
await writeFile(`${OUT}/deployed-check.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
