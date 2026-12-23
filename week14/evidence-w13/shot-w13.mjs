import { chromium } from 'playwright-core';

const URL = 'http://127.0.0.1:4173';
const OUT = 'evidence-w13';

const browser = await chromium.launch({
  executablePath: 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const problems = [];
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));

// 干净起点
await page.goto(`${URL}/`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'light';
});
await page.reload({ waitUntil: 'networkidle' });

// ① 首页
await page.screenshot({ path: `${OUT}/w13-1-home.png` });

// ② /todos，加三条任务并勾掉一条
await page.locator('.cta').click();
await page.waitForURL('**/todos');
for (const t of ['完成第 13 周实验报告', '复现 React Router 三个路由', '验证生产构建与预览']) {
  await page.fill('.input', t);
  await page.press('.input', 'Enter');
}
await page.locator('.item').first().locator('input[type=checkbox]').check();
await page.screenshot({ path: `${OUT}/w13-2-todos.png` });
const countBefore = await page.locator('.item').count();

// ③ 切回首页再回 /todos：验证靠 localStorage 恢复
await page.locator('.nav-link', { hasText: '首页' }).click();
await page.waitForURL(`${URL}/`);
await page.locator('.nav-link', { hasText: 'Todo' }).click();
await page.waitForURL('**/todos');
const countAfter = await page.locator('.item').count();

// ④ 直接刷新 /todos
await page.reload({ waitUntil: 'networkidle' });
const status = page.url();
const countReload = await page.locator('.item').count();
await page.screenshot({ path: `${OUT}/w13-3-preview-reload.png` });

// ⑤ 前进后退
await page.goto(`${URL}/`, { waitUntil: 'networkidle' });
await page.goBack();
const backUrl = page.url();
await page.goForward();
const fwdUrl = page.url();

// ⑥ 深色主题跨页保持
await page.goto(`${URL}/todos`, { waitUntil: 'networkidle' });
await page.locator('.toggle').click();
const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
// 主题换色带 0.2s transition，截图前等它跑完，否则会拍到过渡中的颜色
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/w13-4-dark.png` });
await page.locator('.nav-link', { hasText: '首页' }).click();
const themeOnHome = await page.evaluate(() => document.documentElement.dataset.theme);

// ⑦ 未知路径（浅色）
// 主题是 Provider 从 localStorage 读的，只改 dataset 会被下一次挂载覆盖，
// 所以先清掉 storage 里的主题键，再整页加载一次。
await page.evaluate(() => localStorage.removeItem('week12.theme'));
await page.goto(`${URL}/abc`, { waitUntil: 'networkidle' });
const h404 = await page.locator('h1').first().innerText();
await page.screenshot({ path: `${OUT}/w13-5-404.png` });

console.log(JSON.stringify({
  countBefore, countAfter, countReload, status, backUrl, fwdUrl,
  themeAfter, themeOnHome, h404, problems,
}, null, 2));

// 深色切回浅色收尾，避免污染下次运行
await page.evaluate(() => localStorage.setItem('week12.theme', 'light'));
await browser.close();
