import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

// 收输入：只持有「输入框文本」这一个局部 State，提交时把字符串向上抛。
// W15：提交是异步的——只有返回 true（或旧用法返回 undefined）才清空输入框；
// 提交期间按钮 disabled，避免重复 POST。
export interface TodoFormProps {
  onAdd: (text: string) => void | boolean | Promise<void | boolean>;
  submitting?: boolean;
}

export default function TodoForm({ onAdd, submitting = false }: TodoFormProps) {
  const [text, setText] = useState('');

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.target.value);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    const result = await onAdd(text);
    if (result !== false) setText('');
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <input
        className="input"
        value={text}
        onChange={handleChange}
        placeholder="输入任务，回车添加"
        aria-label="新任务"
      />
      <button className="add" type="submit" disabled={submitting}>
        {submitting ? '添加中…' : '添加'}
      </button>
    </form>
  );
}
