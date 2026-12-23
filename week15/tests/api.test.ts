import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createTodo,
  deleteTodo,
  fetchTodos,
  isTodoArray,
} from '../src/api/todos';

function fakeResponse(status: number, body: unknown, statusText = 'Error'): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: async (): Promise<unknown> => body,
  } as unknown as Response;
}

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (err: unknown) {
    expect(err).toBeInstanceOf(ApiError);
    return err as ApiError;
  }
  throw new Error('预期请求失败，但 Promise fulfilled');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api/todos 的响应校验与四类错误', () => {
  it('合法数组通过校验；缺字段或类型不符被拒绝', () => {
    expect(isTodoArray([{ id: 1, text: 'A', completed: false }])).toBe(true);
    expect(isTodoArray([{ id: 1, text: 'A' }])).toBe(false);
    expect(isTodoArray([{ id: '1', text: 'A', completed: false }])).toBe(false);
    expect(isTodoArray({ ok: true })).toBe(false);
  });

  it('GET 成功返回 Todo 数组', async () => {
    const rows = [{ id: 1, text: 'A', completed: false }];
    const fetchMock = vi.fn(async () => fakeResponse(200, rows));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchTodos()).resolves.toEqual(rows);
    expect(fetchMock).toHaveBeenCalledWith('/api/todos', { method: 'GET' });
  });

  it('HTTP 404 被识别为 http 错误，不会当成成功', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(404, { error: 'not found' }, 'Not Found')));
    const err = await captureError(fetchTodos());
    expect(err.kind).toBe('http');
    expect(err.status).toBe(404);
  });

  it('HTTP 500 返回 HTML 时先查 response.ok，报 http 而不是 JSON 解析错误', async () => {
    const htmlResponse = {
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async (): Promise<unknown> => {
        throw new SyntaxError('Unexpected token <');
      },
    } as unknown as Response;
    vi.stubGlobal('fetch', vi.fn(async () => htmlResponse));
    const err = await captureError(fetchTodos());
    expect(err.kind).toBe('http');
    expect(err.status).toBe(500);
  });

  it('HTTP 200 但业务 ok:false 被识别为 business 错误', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(200, { ok: false, error: '已存在同名任务' })));
    const err = await captureError(createTodo('重复任务'));
    expect(err.kind).toBe('business');
    expect(err.message).toBe('已存在同名任务');
  });

  it('HTTP 200 但响应不是合法 JSON 被识别为 parse 错误', async () => {
    const broken = {
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async (): Promise<unknown> => {
        throw new SyntaxError('Unexpected end of JSON input');
      },
    } as unknown as Response;
    vi.stubGlobal('fetch', vi.fn(async () => broken));
    const err = await captureError(fetchTodos());
    expect(err.kind).toBe('parse');
  });

  it('HTTP 200 但结构不符被识别为 parse 错误', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(200, [{ id: 1 }])));
    const err = await captureError(fetchTodos());
    expect(err.kind).toBe('parse');
  });

  it('fetch 网络层 reject 被识别为 network 错误', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    const err = await captureError(fetchTodos());
    expect(err.kind).toBe('network');
  });

  it('DELETE 204 不解析 JSON，直接成功返回', async () => {
    const noContent = {
      ok: true,
      status: 204,
      statusText: 'No Content',
      json: async (): Promise<unknown> => {
        throw new SyntaxError('Unexpected end of JSON input');
      },
    } as unknown as Response;
    vi.stubGlobal('fetch', vi.fn(async () => noContent));
    await expect(deleteTodo(1)).resolves.toBeUndefined();
  });

  it('AbortError 原样抛出，不被包装成 network 错误', async () => {
    const abort = () => {
      throw new DOMException('The operation was aborted', 'AbortError');
    };
    vi.stubGlobal('fetch', vi.fn(async () => abort()));
    try {
      await fetchTodos();
      throw new Error('预期被取消');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(DOMException);
      expect((err as DOMException).name).toBe('AbortError');
    }
  });
});
