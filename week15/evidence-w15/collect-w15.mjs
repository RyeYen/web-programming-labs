import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

// W15 证据脚本：在真实浏览器里验证请求三态、竞态取消、防重复提交、业务错误与独立 stats 区域。
const URL = 'http://127.0.0.1:4174';
const OUT = 'evidence-w15';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = {};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 1000, height: 760 } });
const page = await context.newPage();

const pageErrors = [];
const failedRequests = [];
page.on('pageerror', (err) => pageErrors.push(err.message));
page.on('requestfailed', (req) => {
  failedRequests.push({ url: req.url(), error: req.failure()?.errorText ?? 'unknown' });
});

async function visibleTexts() {
  return page.locator('.item .text').allInnerTexts();
}

// ① 列表来自 API，而不是 localStorage 的旧本地数据
await page.goto(`${URL}/todos`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.setItem('week9.todos', JSON.stringify([
    { id: 999, text: '本地假数据（不应出现）', completed: false },
  ]));
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.item');
const apiTexts = await visibleTexts();
const localStorageRaw = await page.evaluate(() => localStorage.getItem('week9.todos'));
const statsText = await page.locator('.stats-panel').innerText();
await page.screenshot({ path: `${OUT}/w15-1-api-list.png` });
results.apiList = { apiTexts, localStorageRaw, statsText, hasFakeLocal: apiTexts.some((t) => t.includes('本地假数据')) };

// ② HTTP 500：页面给出明确错误提示与重试按钮，而不是空白
await page.route('**/api/todos*', async (route) => {
  if (route.request().method() === 'GET') {
    await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'internal' }) });
  } else {
    await route.continue();
  }
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.state-error');
const error500Text = (await page.locator('.state-error').innerText()).replace(/\s+/g, ' ');
await page.screenshot({ path: `${OUT}/w15-2-http-500.png` });
// 去掉故障注入后点重试，列表应恢复
await page.unroute('**/api/todos*');
await page.locator('.retry').click();
await page.waitForSelector('.item');
const recoveredTexts = await visibleTexts();
results.http500 = { error500Text, recoveredTexts };

// ③ 加载中状态（延迟 1.8s 再放行）
await page.route('**/api/todos*', async (route) => {
  if (route.request().method() === 'GET') {
    await sleep(1800);
    await route.continue();
  } else {
    await route.continue();
  }
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.state');
const loadingText = (await page.locator('.state').innerText()).trim();
await page.screenshot({ path: `${OUT}/w15-3-loading.png` });
await page.waitForSelector('.item');
results.loading = { loadingText };
await page.unroute('**/api/todos*');

// ④ 竞态：active 响应延迟 1200ms，done 响应延迟 100ms；先点未完成，再快速点已完成
await page.goto(`${URL}/todos`, { waitUntil: 'networkidle' });
await page.waitForSelector('.item');
await page.route('**/api/todos*', async (route) => {
  const reqUrl = route.request().url();
  if (reqUrl.includes('filter=active')) await sleep(1200);
  else if (reqUrl.includes('filter=done')) await sleep(100);
  try {
    await route.continue();
  } catch {
    // 请求被页面 abort 后 continue 可能失败，属于预期。
  }
});
failedRequests.length = 0;
await page.locator('.chip', { hasText: '未完成' }).click();
await sleep(120);
await page.locator('.chip', { hasText: '已完成' }).click();
await page.waitForURL('**/todos?filter=done');
await sleep(300);
const raceMidTexts = await visibleTexts();
const raceMidUrl = page.url();
await page.screenshot({ path: `${OUT}/w15-4-race-done.png` });
await sleep(1400);
const raceFinalTexts = await visibleTexts();
const raceFinalUrl = page.url();
const raceActiveChip = await page.locator('.chip.on').innerText();
results.race = {
  raceMidUrl, raceMidTexts, raceFinalUrl, raceFinalTexts, raceActiveChip,
  aborted: failedRequests.filter((r) => r.url.includes('filter=active')),
};
await page.unroute('**/api/todos*');

// ⑤ 防重复提交：同一 tick 连点两次「添加」，POST 延迟 600ms
await page.goto(`${URL}/todos`, { waitUntil: 'networkidle' });
await page.waitForSelector('.item');
const beforeAdd = await page.evaluate(async () => (await fetch('/api/todos')).json());
await page.route('**/api/todos', async (route) => {
  if (route.request().method() === 'POST') await sleep(600);
  await route.continue();
});
const addText = '防重复提交验证';
await page.fill('.input', addText);
await page.evaluate(() => {
  const button = document.querySelector('.add');
  button.click();
  button.click();
});
await page.waitForSelector(`.item .text:has-text("${addText}")`);
await sleep(900);
const afterAdd = await page.evaluate(async () => (await fetch('/api/todos')).json());
const dedupTexts = await visibleTexts();
const buttonDisabled = await page.locator('.add').isDisabled();
await page.screenshot({ path: `${OUT}/w15-5-dedup.png` });
results.dedup = {
  addText,
  beforeCount: beforeAdd.length,
  afterCount: afterAdd.length,
  matchedInApi: afterAdd.filter((t) => t.text === addText).length,
  matchedInDom: dedupTexts.filter((t) => t === addText).length,
  buttonDisabled,
};
await page.unroute('**/api/todos');

// ⑥ 业务错误：HTTP 200 + { ok:false, error }，页面提示业务错误并保留输入
await page.fill('.input', addText);
await page.locator('.add').click();
await page.waitForSelector('.banner');
const businessErrorText = (await page.locator('.banner').innerText()).trim();
const inputAfterBusinessError = await page.inputValue('.input');
await page.screenshot({ path: `${OUT}/w15-6-business-error.png` });
results.business = { businessErrorText, inputAfterBusinessError };
await page.fill('.input', '');

// ⑦ stats 失败：统计区报错，任务列表仍正常显示
await page.route('**/api/stats', (route) => route.fulfill({
  status: 500,
  contentType: 'application/json',
  body: JSON.stringify({ error: 'stats down' }),
}));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.stats-error');
await page.waitForSelector('.item');
const statsErrorText = (await page.locator('.stats-error').innerText()).trim();
const statsFailList = await visibleTexts();
await page.screenshot({ path: `${OUT}/w15-7-stats-fail.png` });
results.statsFail = { statsErrorText, listCount: statsFailList.length, listTexts: statsFailList };
await page.unroute('**/api/stats');

results.pageErrors = pageErrors;
await writeFile(`${OUT}/results-w15.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));

await browser.close();
