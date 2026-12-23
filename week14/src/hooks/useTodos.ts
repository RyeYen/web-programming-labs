import { useCallback, useState } from 'react';
import type { Todo } from '../todo';
import {
  addTodo as insertTodo,
  deleteTodo as removeTodoFromList,
  toggleTodo as flipTodo,
} from '../todo';

// V4.0：把「一份 todos 的增删改」封装成一个自定义 Hook。
// 只封装状态逻辑，不封装持久化：要不要写 localStorage 由调用方决定，
// ArchivePage 是纯内存演示页，本来就不该被写进存储。

export interface UseTodosResult {
  todos: Todo[];
  addTodo: (text: string) => void;
  toggleTodo: (id: number) => void;
  removeTodo: (id: number) => void;
}

export function useTodos(initialTodos: readonly Todo[] = []): UseTodosResult {
  // 惰性初始化：initialTodos 只在首次挂载时拷一份进 State。
  // 拷一份而不是直接用引用，是为了不把「调用方传进来的数组」当成可变数据。
  const [todos, setTodos] = useState<Todo[]>(() => [...initialTodos]);

  // 三个操作都包 useCallback：它们的引用要在多次渲染之间保持不变。
  // 页面拿不到 setTodos，所以 useCallback 只能写在这里 —— 这也正是
  // memo(TodoItem) 能生效的前提：onToggle / onDelete 不再是每次渲染的新函数。
  // 依赖写 [] 成立的条件：只用函数式更新，不读闭包里的 todos；setTodos 引用稳定。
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
