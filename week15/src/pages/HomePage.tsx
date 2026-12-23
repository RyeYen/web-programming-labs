import { Link } from 'react-router-dom';

// 首页只做「入口 + 说明」，不承载任何 Todo 业务：
// 页面级组件一旦开始读 todos，就会和 TodoPage 争同一份 State。
export default function HomePage() {
  return (
    <section className="page">
      <h1>Todo · V5.0</h1>
      <p className="sub">第 15 周 · 在 V4.0 上对接 Mock API、管理请求生命周期并部署上线。</p>
      <ul className="home-list">
        <li>任务与统计分别来自 /api/todos、/api/stats</li>
        <li>loading / error / data 三态；取消、重试、竞态与防重复提交</li>
        <li>生产环境由 server.mjs 提供同源 API 与 SPA History Fallback</li>
      </ul>
      <Link className="cta" to="/todos">
        进入 Todo 页 →
      </Link>
    </section>
  );
}
