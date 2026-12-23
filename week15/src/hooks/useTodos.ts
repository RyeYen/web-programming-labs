import { useCallback, useEffect, useRef, useState } from 'react';
import type { Todo, TodoFilter } from '../todo';
import {
  createTodo,
  deleteTodo,
  describeApiError,
  fetchTodos,
  isAbortError,
  updateTodo,
} from '../api/todos';

export interface UseTodosResult {
  todos: Todo[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  pendingIds: ReadonlySet<number>;
  retry: () => void;
  addTodo: (text: string) => Promise<boolean>;
  toggleTodo: (id: number) => Promise<boolean>;
  removeTodo: (id: number) => Promise<boolean>;
}

function isVisible(todo: Todo, filter: TodoFilter): boolean {
  return filter === 'all' || (filter === 'done' ? todo.completed : !todo.completed);
}

// W15：useTodos 从「操作内存数组」改为「管理一组远程请求」。
// GET 由 filter 变化触发，用 AbortController 取消过期请求；
// POST / PUT / DELETE 各自用锁防重复提交，失败时保留当前列表并展示错误。
export function useTodos(filter: TodoFilter = 'all'): UseTodosResult {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(() => new Set<number>());

  const todosRef = useRef<Todo[]>([]);
  const postingRef = useRef(false);
  const busyRef = useRef<Set<number>>(new Set<number>());

  useEffect(() => {
    todosRef.current = todos;
  }, [todos]);

  useEffect(() => {
    const controller = new AbortController();

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      setTodos([]);
      todosRef.current = [];
      try {
        const data = await fetchTodos(filter, { signal: controller.signal });
        if (controller.signal.aborted) return;
        todosRef.current = data;
        setTodos(data);
      } catch (err: unknown) {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(describeApiError(err));
      } finally {
        // 被取消的旧请求不能把新请求的 loading 关掉。
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [filter, retryCount]);

  const retry = useCallback((): void => {
    setRetryCount((count) => count + 1);
  }, []);

  const addTodo = useCallback(async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      setError('业务错误：任务内容不能为空');
      return false;
    }
    // 同步锁而不是只依赖 submitting state：同一 tick 内连点两次也能拦住。
    if (postingRef.current) return false;
    postingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createTodo(trimmed);
      if (isVisible(created, filter)) {
        const next = [...todosRef.current, created];
        todosRef.current = next;
        setTodos(next);
      }
      return true;
    } catch (err: unknown) {
      setError(describeApiError(err));
      return false;
    } finally {
      postingRef.current = false;
      setSubmitting(false);
    }
  }, [filter]);

  const toggleTodo = useCallback(async (id: number): Promise<boolean> => {
    const target = todosRef.current.find((todo) => todo.id === id);
    if (!target) return false;
    if (busyRef.current.has(id)) return false;
    busyRef.current.add(id);
    setPendingIds(new Set(busyRef.current));
    setError(null);
    try {
      const updated = await updateTodo({ ...target, completed: !target.completed });
      const next = todosRef.current
        .map((todo) => (todo.id === id ? updated : todo))
        .filter((todo) => isVisible(todo, filter));
      todosRef.current = next;
      setTodos(next);
      return true;
    } catch (err: unknown) {
      setError(describeApiError(err));
      return false;
    } finally {
      busyRef.current.delete(id);
      setPendingIds(new Set(busyRef.current));
    }
  }, [filter]);

  const removeTodo = useCallback(async (id: number): Promise<boolean> => {
    if (busyRef.current.has(id)) return false;
    busyRef.current.add(id);
    setPendingIds(new Set(busyRef.current));
    setError(null);
    try {
      await deleteTodo(id);
      const next = todosRef.current.filter((todo) => todo.id !== id);
      todosRef.current = next;
      setTodos(next);
      return true;
    } catch (err: unknown) {
      setError(describeApiError(err));
      return false;
    } finally {
      busyRef.current.delete(id);
      setPendingIds(new Set(busyRef.current));
    }
  }, []);

  return {
    todos,
    loading,
    error,
    submitting,
    pendingIds,
    retry,
    addTodo,
    toggleTodo,
    removeTodo,
  };
}
