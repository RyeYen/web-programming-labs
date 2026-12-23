import { useTodos } from '../hooks/useTodos';
import TodoForm from '../components/TodoForm';
import TodoList from '../components/TodoList';
import { countActive } from '../todo';

// 最小演示页：只证明「同一个 useTodos 在不同页面各拿一份独立 State」。
// 不做归档流程、不读也不写 localStorage —— 刷新即清空，这是刻意的：
// 一旦这里也接上 storage，就看不出「状态本来就是独立的」还是「被存储串起来了」。
export default function ArchivePage() {
  const { todos, addTodo, toggleTodo, removeTodo } = useTodos();

  return (
    <main className="app">
      <header className="head">
        <div className="head-row">
          <h1>Archive · 演示页</h1>
        </div>
        <p className="sub">纯内存 · 与 TodoPage 各自独立 · 第 14 周</p>
      </header>

      <TodoForm onAdd={addTodo} />

      <TodoList todos={todos} onToggle={toggleTodo} onDelete={removeTodo} />

      <footer className="stats">
        共 {todos.length} 项 · 未完成 {countActive(todos)} 项
      </footer>
    </main>
  );
}
