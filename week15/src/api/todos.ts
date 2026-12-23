import type { Todo, TodoFilter } from '../todo';

// 四类请求问题分开标记，UI 才能给出不同的提示，而不是一律「请求失败」。
export type ApiErrorKind = 'network' | 'http' | 'business' | 'parse';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
}

// 开发环境走 Vite proxy（/api -> 127.0.0.1:3000），生产环境由 server.mjs 同源提供 /api；
// 若前后端分域部署，用 VITE_API_URL 在构建时注入完整的后端地址。
const API_BASE_URL: string = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '');

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

function isBusinessErrorBody(value: unknown): value is { ok: false; error?: string } {
  return typeof value === 'object' && value !== null &&
    'ok' in value && (value as { ok: unknown }).ok === false;
}

export function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === 'number' && Number.isSafeInteger(record.id) && record.id > 0 &&
    typeof record.text === 'string' &&
    typeof record.completed === 'boolean';
}

export function isTodoArray(value: unknown): value is Todo[] {
  return Array.isArray(value) && value.every(isTodo);
}

function withSignal(options: RequestOptions, init: RequestInit): RequestInit {
  return options.signal ? { ...init, signal: options.signal } : init;
}

function toNetworkError(err: unknown): unknown {
  if (isAbortError(err)) return err;
  return new ApiError('network', '网络连接失败，请检查网络或稍后重试');
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch (err: unknown) {
    if (isAbortError(err)) throw err;
    if (err instanceof SyntaxError) throw new ApiError('parse', '响应内容不是合法 JSON');
    throw new ApiError('parse', '读取响应内容失败');
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit,
  options: RequestOptions,
  validate: (value: unknown) => value is T,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, withSignal(options, init));
  } catch (err: unknown) {
    throw toNetworkError(err);
  }
  // fetch 只在网络层 reject：404 / 500 是 fulfilled，必须自己检查 response.ok。
  if (!res.ok) {
    throw new ApiError('http', `服务器返回 HTTP ${res.status}（${res.statusText || '请求失败'}）`, res.status);
  }
  const payload: unknown = await readJson(res);
  // 业务约定：HTTP 200 但 { ok: false, error } 表示业务处理失败，不是 HTTP 标准。
  if (isBusinessErrorBody(payload)) {
    throw new ApiError('business', payload.error ?? '业务处理失败');
  }
  if (!validate(payload)) {
    throw new ApiError('parse', '返回数据结构不符合预期');
  }
  return payload;
}

export async function fetchTodos(filter: TodoFilter = 'all', options: RequestOptions = {}): Promise<Todo[]> {
  const query = filter === 'all' ? '' : `?filter=${encodeURIComponent(filter)}`;
  return apiRequest(`/todos${query}`, { method: 'GET' }, options, isTodoArray);
}

export async function createTodo(text: string, options: RequestOptions = {}): Promise<Todo> {
  return apiRequest(
    '/todos',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    },
    options,
    isTodo,
  );
}

export async function updateTodo(todo: Todo, options: RequestOptions = {}): Promise<Todo> {
  return apiRequest(
    `/todos/${todo.id}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: todo.text, completed: todo.completed }),
    },
    options,
    isTodo,
  );
}

export async function deleteTodo(id: number, options: RequestOptions = {}): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/todos/${id}`, withSignal(options, { method: 'DELETE' }));
  } catch (err: unknown) {
    throw toNetworkError(err);
  }
  if (!res.ok) {
    throw new ApiError('http', `服务器返回 HTTP ${res.status}（${res.statusText || '请求失败'}）`, res.status);
  }
  // DELETE 成功返回 204 No Content，没有响应体，不能调用 res.json()。
  if (res.status === 204) return;
  const payload: unknown = await readJson(res);
  if (isBusinessErrorBody(payload)) {
    throw new ApiError('business', payload.error ?? '业务处理失败');
  }
}

export function describeApiError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.kind) {
      case 'network':
        return `网络错误：${err.message}`;
      case 'http':
        return `HTTP 错误：${err.message}`;
      case 'business':
        return `业务错误：${err.message}`;
      case 'parse':
        return `解析错误：${err.message}`;
    }
  }
  if (isAbortError(err)) return '请求已取消';
  if (err instanceof Error) return err.message;
  return '请求失败，请稍后重试';
}
