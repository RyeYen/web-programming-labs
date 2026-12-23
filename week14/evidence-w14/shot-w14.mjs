import { chromium } from 'playwright-core';

// W14 证据脚本：验证 (1) 两页各自独立的 todos；(2) 打字与新增时 TodoItem 的执行次数。
// 先 build 再 preview（4173），用法同 evidence-w13/shot-w13.mjs。
const URL = 'http://127.0.0.1:4173';
const OUT = 'evidence-w14';

const browser = await chromium.launch({
  executablePath: 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });

const problems = [];
const renders = [];
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.text().startsWith('[render] TodoItem')) renders.push(m.text());
});

// 干净起点
await page.goto(`${URL}/todos`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'light';
});
await page.reload({ waitUntil: 'networkidle' });

// ① TodoPage 加任务A：新增一条时列表里只应该重新执行「新条目」这一次
renders.length = 0;
await page.fill('.input', '任务A');
await page.press('.input', 'Enter');
const renderOnAdd = renders.length;
const renderOnAddDetail = [...renders];

// ② 输入框打字（不提交）：当前结构下 text 挂在 TodoForm 自己身上，列表不该重新执行
renders.length = 0;
await page.locator('.input').click();
await page.locator('.input').type('打字观察', { delay: 60 });
const renderOnType = renders.length;
await page.fill('.input', '');
await page.screenshot({ path: `${OUT}/w14-1-todos-a.png` });
const todoTexts = await page.locator('.item .text').allInnerTexts();

// ③ 切到 ArchivePage 加任务B
await page.locator('.nav-link', { hasText: '归档' }).click();
await page.waitForURL('**/archive');
renders.length = 0;
await page.fill('.input', '任务B');
await page.press('.input', 'Enter');
const renderOnArchiveAdd = renders.length;
await page.screenshot({ path: `${OUT}/w14-2-archive-b.png` });
const archiveTexts = await page.locator('.item .text').allInnerTexts();

// ④ 回到 TodoPage：只应看到任务A，任务B 不应出现
await page.locator('.nav-link', { hasText: 'Todo' }).click();
await page.waitForURL('**/todos');
const todoTextsBack = await page.locator('.item .text').allInnerTexts();
await page.screenshot({ path: `${OUT}/w14-3-todos-back.png` });

console.log(JSON.stringify({
  renderOnAdd, renderOnAddDetail,
  renderOnType,
  renderOnArchiveAdd,
  todoTexts, archiveTexts, todoTextsBack,
  problems,
}, null, 2));

await page.evaluate(() => localStorage.clear());
await browser.close();
