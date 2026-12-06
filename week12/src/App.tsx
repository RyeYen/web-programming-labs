import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import TodoPage from './pages/TodoPage';
import NotFoundPage from './pages/NotFoundPage';

// 路由表只有三条，直接写在 App.tsx 里，不抽成独立文件：
// 只有一处消费方时，抽离只是多一个文件和一层间接。
function App() {
  return (
    <BrowserRouter>
      <div className="shell">
        {/* 导航放在 Routes 之外：切页时它不卸载，NavLink 的高亮状态由路由自己算。 */}
        <nav className="nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            首页
          </NavLink>
          <NavLink
            to="/todos"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Todo
          </NavLink>
        </nav>

        <main className="shell-main">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/todos" element={<TodoPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
