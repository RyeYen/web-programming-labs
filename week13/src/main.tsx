import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme';
import './styles.css';

// 非空断言 !：告诉 TypeScript 这个元素一定存在（index.html 里写死了 #root）。
const root = document.getElementById('root')!;

// ThemeProvider 留在最外层、BrowserRouter 之内（App 里）：
// 切路由只卸载 Route 的 element，Provider 不重挂载，主题与 todos 才不会闪回初始值。
createRoot(root).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>,
);
