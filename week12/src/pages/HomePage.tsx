import { Link } from 'react-router-dom';

// 首页只做「入口 + 说明」，不承载任何 Todo 业务：
// 页面级组件一旦开始读 todos，就会和 TodoPage 争同一份 State。
export default function HomePage() {
  return (
    <section className="page">
      <h1>Todo · V4.0 RC</h1>
      <p className="sub">第 13 周 · 在 W12 的单页应用上接入路由，业务逻辑与持久化保持原样。</p>
      <ul className="home-list">
        <li>三个路由：/ 首页、/todos 任务页、* 兜底页</li>
        <li>导航用 Link / NavLink，切换不整页刷新</li>
        <li>任务数据仍在 localStorage（key 未改），切页回来能恢复</li>
      </ul>
      <Link className="cta" to="/todos">
        进入 Todo 页 →
      </Link>
    </section>
  );
}
