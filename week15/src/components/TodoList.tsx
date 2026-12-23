import type { Todo } from '../todo';
import { useTheme } from '../theme';
import TodoItem from './TodoItem';

// 渲染列表：只读 todos，点击时把 id 抛给父组件的回调。
// W15：pendingIds 可选，用来禁用正在 PUT / DELETE 的条目。
export interface TodoListProps {
  todos: readonly Todo[];
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
  pendingIds?: ReadonlySet<number>;
}

export default function TodoList({ todos, onToggle, onDelete, pendingIds }: TodoListProps) {
  const { theme } = useTheme();

  if (todos.length === 0) {
    return <p className={`empty empty--${theme}`}>暂无任务</p>;
  }

  return (
    <ul className={`list list--${theme}`}>
      {todos.map((todo: Todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          pending={pendingIds?.has(todo.id) ?? false}
        />
      ))}
    </ul>
  );
}
