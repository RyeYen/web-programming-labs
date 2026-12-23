import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TodoFilter } from '../todo';
import { isTodoFilter } from '../todo';
import { useTodos } from '../hooks/useTodos';
import { useStats } from '../hooks/useStats';
import TodoForm from '../components/TodoForm';
import TodoList from '../components/TodoList';
import ThemeToggle from '../components/ThemeToggle';

const FILTERS: readonly { value: TodoFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'active', label: '未完成' },
  { value: 'done', label: '已完成' },
];

export default function TodoPage() {
  // 筛选条件放进 URL：刷新后保留，也让它成为 GET 请求的依赖，便于验证竞态取消。
  const [searchParams, setSearchParams] = useSearchParams();
  const rawFilter: string | null = searchParams.get('filter');
  const filter: TodoFilter = isTodoFilter(rawFilter) ? rawFilter : 'all';

  const {
    todos,
    loading,
    error,
    submitting,
    pendingIds,
    retry,
    addTodo,
    toggleTodo,
    removeTodo,
  } = useTodos(filter);

  // 第二条独立请求线：todos 与 stats 各有自己的 loading / error / data。
  const { stats, loading: statsLoading, error: statsError, reload: reloadStats } = useStats();

  const handleAdd = useCallback(async (text: string): Promise<boolean> => {
    const ok = await addTodo(text);
    if (ok) reloadStats();
    return ok;
  }, [addTodo, reloadStats]);

  const handleToggle = useCallback(async (id: number): Promise<void> => {
    if (await toggleTodo(id)) reloadStats();
  }, [toggleTodo, reloadStats]);

  const handleRemove = useCallback(async (id: number): Promise<void> => {
    if (await removeTodo(id)) reloadStats();
  }, [removeTodo, reloadStats]);

  function handleFilter(next: TodoFilter): void {
    if (!isTodoFilter(next)) return;
    const params = new URLSearchParams(searchParams);
    if (next === 'all') params.delete('filter');
    else params.set('filter', next);
    setSearchParams(params);
  }

  return (
    <main className="app">
      <header className="head">
        <div className="head-row">
          <h1>Todo · V5.0</h1>
          <ThemeToggle />
        </div>
        <p className="sub">Mock API 接入版 · 第 15 周</p>
      </header>

      <section className="stats-panel" aria-live="polite">
        {statsLoading ? (
          <span className="muted">统计加载中…</span>
        ) : statsError ? (
          <span className="stats-error" role="status">统计失败：{statsError}</span>
        ) : stats ? (
          <span>共 {stats.total} 项 · 未完成 {stats.active} 项 · 已完成 {stats.completed} 项</span>
        ) : null}
      </section>

      <TodoForm onAdd={handleAdd} submitting={submitting} />

      <nav className="filters" aria-label="任务筛选">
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

      {loading ? (
        <p className="state" role="status">正在加载任务…</p>
      ) : error && todos.length === 0 ? (
        <div className="state state-error" role="alert">
          <p>{error}</p>
          <button type="button" className="retry" onClick={retry}>重试</button>
        </div>
      ) : (
        <>
          {error ? <p className="banner" role="alert">{error}</p> : null}
          <TodoList
            todos={todos}
            onToggle={handleToggle}
            onDelete={handleRemove}
            pendingIds={pendingIds}
          />
        </>
      )}
    </main>
  );
}
