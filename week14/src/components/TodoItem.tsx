import { memo } from 'react';
import type { Todo } from '../todo';
import { useTheme } from '../theme';

// 一行：只负责「展示 + 通知」，不持有任何状态，也不改传进来的对象。
// 消费者 ①：主题不再从 Props 一层层传下来，而是自己从 Context 取。
export interface TodoItemProps {
  todo: Todo;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
}

function TodoItem({ todo, onToggle, onDelete }: TodoItemProps) {
  const { theme } = useTheme();

  // 观察用日志：只要这一行重新执行了，控制台就会多一条。
  // 优化前后数「同一份列表在一次交互里被执行了几次」，验证完可以删掉。
  console.log('[render] TodoItem', todo.id, todo.text);

  return (
    <li className={todo.completed ? 'item done' : 'item'} data-theme={theme}>
      <label className="label">
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id)}
        />
        <span className="text">{todo.text}</span>
      </label>
      <button className="del" type="button" onClick={() => onDelete(todo.id)}>
        删除
      </button>
    </li>
  );
}

// memo 包在组件定义这里，不包在 TodoList 的调用处：
// 放在调用处等于让父组件替子组件决定性能策略，同一个组件被两处使用就会出现两种行为。
// 它比较的是 Props：todo 引用、onToggle、onDelete 三者都稳定才可能跳过渲染。
// memo 不是 Hook，不在 Hook 链上；它自己的 State 或 Context 变了，照样渲染。
export default memo(TodoItem);
