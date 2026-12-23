import { useLocalTodos } from '../hooks/useLocalTodos';
import TodoForm from '../components/TodoForm';
import TodoList from '../components/TodoList';
import { countActive } from '../todo';

// 最小演示页：保持 W14 的纯内存行为，不请求 API、不读写 localStorage。
export default function ArchivePage() {
  const { todos, addTodo, toggleTodo, removeTodo } = useLocalTodos();

  return (
    <main className="app">
      <header className="head">
        <div className="head-row">
          <h1>Archive · 演示页</h1>
        </div>
        <p className="sub">纯内存 · 不请求 API · 第 14 周遗留演示</p>
      </header>

      <TodoForm onAdd={addTodo} />

      <TodoList todos={todos} onToggle={toggleTodo} onDelete={removeTodo} />

      <footer className="stats">
        共 {todos.length} 项 · 未完成 {countActive(todos)} 项
      </footer>
    </main>
  );
}
