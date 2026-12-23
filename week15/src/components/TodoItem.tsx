import { memo } from 'react';
import type { Todo } from '../todo';
import { useTheme } from '../theme';

// 一行：只负责「展示 + 通知」，不持有任何状态，也不改传进来的对象。
// 消费者 ①：主题不再从 Props 一层层传下来，而是自己从 Context 取。
export interface TodoItemProps {
  todo: Todo;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
  pending?: boolean;
}

function TodoItem({ todo, onToggle, onDelete, pending = false }: TodoItemProps) {
  const { theme } = useTheme();

  // 观察用日志：只要这一行重新执行了，控制台就会多一条。
  console.log('[render] TodoItem', todo.id, todo.text);

  return (
    <li className={todo.completed ? 'item done' : 'item'} data-theme={theme}>
      <label className="label">
        <input
          type="checkbox"
          checked={todo.completed}
          disabled={pending}
          onChange={() => onToggle(todo.id)}
        />
        <span className="text">{todo.text}</span>
      </label>
      <button className="del" type="button" disabled={pending} onClick={() => onDelete(todo.id)}>
        {pending ? '处理中…' : '删除'}
      </button>
    </li>
  );
}

// memo 包在组件定义这里，不包在 TodoList 的调用处。
// 它比较的是 Props：todo 引用、onToggle、onDelete 三者都稳定才可能跳过渲染。
export default memo(TodoItem);
