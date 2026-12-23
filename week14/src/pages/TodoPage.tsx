import { useEffect, useMemo, useState } from 'react';
import type { Todo, TodoFilter } from '../todo';
import { filterTodos, countActive, isTodoFilter } from '../todo';
import { loadTodos, saveTodos } from '../storage';
import { useTodos } from '../hooks/useTodos';
import TodoForm from '../components/TodoForm';
import TodoList from '../components/TodoList';
import ThemeToggle from '../components/ThemeToggle';

const FILTERS: readonly { value: TodoFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'active', label: '未完成' },
  { value: 'done', label: '已完成' },
];

export default function TodoPage() {
  // ① 惰性初始化：只在首次挂载读一次 localStorage（loadTodos 内部 try-catch + Array.isArray）。
  //    读出来的值只做 useTodos 的初始值，之后 State 归 Hook 管。
  //    注意别写成 useTodos(loadTodos(...))：那样每次渲染都会重新解析一遍存储。
  const [initialTodos] = useState<Todo[]>(() => loadTodos(window.localStorage));
  const { todos, addTodo, toggleTodo, removeTodo } = useTodos(initialTodos);
  const [filter, setFilter] = useState<TodoFilter>('all');

  // ② 写入只留这一个 Effect：依赖写全 [todos]，不做「读一个 Effect + 写一个 Effect」。
  //    持久化留在页面层，Hook 只负责内存里的增删改 —— 这样 ArchivePage 才能不落盘。
  useEffect(() => {
    saveTodos(window.localStorage, todos);
  }, [todos]);

  // 自检钩子：控制台输入 __todos 就能拿到与页面同源的 State。
  useEffect(() => {
    window.__todos = todos;
  }, [todos]);

  function handleFilter(next: TodoFilter): void {
    if (isTodoFilter(next)) setFilter(next);
  }

  // ③ 过滤是 todos 与 filter 的纯计算，用 useMemo 固定结果引用：
  //    打字、切主题引起的重渲染不必重新 filter 一遍；
  //    filterTodos 返回新数组，不缓存的话 TodoList 每次都收到新引用。
  //    但 countActive 只有一次 reduce、量级 O(n)，没必要套 useMemo —— 缓存本身也有成本。
  const visible: Todo[] = useMemo(() => filterTodos(todos, filter), [todos, filter]);

  return (
    <main className="app">
      <header className="head">
        <div className="head-row">
          <h1>Todo · V4.0 RC</h1>
          <ThemeToggle />
        </div>
        <p className="sub">UI = f(Props, State)　路由接入版 · 第 14 周</p>
      </header>

      <TodoForm onAdd={addTodo} />

      <nav className="filters">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={item.value === filter ? 'chip on' : 'chip'}
            onClick={() => handleFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <TodoList todos={visible} onToggle={toggleTodo} onDelete={removeTodo} />

      <footer className="stats">
        共 {todos.length} 项 · 未完成 {countActive(todos)} 项
      </footer>
    </main>
  );
}
