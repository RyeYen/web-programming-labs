import { useCallback, useState } from 'react';
import type { Todo } from '../todo';
import {
  addTodo as insertTodo,
  deleteTodo as removeTodoFromList,
  toggleTodo as flipTodo,
} from '../todo';

// W14 的纯内存 Hook：ArchivePage 的独立演示仍在使用，不写 localStorage。
// W15 的 TodoPage 已改用 src/hooks/useTodos.ts（对接 /api/todos）。
export interface UseLocalTodosResult {
  todos: Todo[];
  addTodo: (text: string) => void;
  toggleTodo: (id: number) => void;
  removeTodo: (id: number) => void;
}

export function useLocalTodos(initialTodos: readonly Todo[] = []): UseLocalTodosResult {
  const [todos, setTodos] = useState<Todo[]>(() => [...initialTodos]);

  const addTodo = useCallback((text: string): void => {
    setTodos((prev: Todo[]): Todo[] => insertTodo(prev, text));
  }, []);

  const toggleTodo = useCallback((id: number): void => {
    setTodos((prev: Todo[]): Todo[] => flipTodo(prev, id));
  }, []);

  const removeTodo = useCallback((id: number): void => {
    setTodos((prev: Todo[]): Todo[] => removeTodoFromList(prev, id));
  }, []);

  return { todos, addTodo, toggleTodo, removeTodo };
}
