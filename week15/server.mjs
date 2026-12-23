import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Week 15 Mock API + 静态站点服务器（单端口）：
//   /api/todos、/api/stats 为内存数据接口；
//   其余请求按 SPA History Fallback 规则处理：有扩展名的缺失资源返回 404，
//   无扩展名的前端路由回退到 index.html。
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), 'dist');
// 部署平台通过 PORT 注入端口；本地默认同样用 3000，避免环境变量缺失时监听到别的端口。
const PORT = Number(process.env.PORT ?? 3000) || 3000;
const HOST = '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

let nextId = 4;
const todos = [
  { id: 1, text: '阅读第 15 周 PPT：Fetch 与 Promise', completed: true },
  { id: 2, text: '对接 /api/todos 并处理四类错误', completed: false },
  { id: 3, text: '部署上线并完成 Lighthouse 实测', completed: false },
];

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        rejectBody(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const value = raw.length === 0 ? {} : JSON.parse(raw);
        resolveBody(value);
      } catch {
        rejectBody(new Error('invalid json'));
      }
    });
    req.on('error', rejectBody);
  });
}

function parseId(raw) {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function handleApi(req, res, pathname, searchParams) {
  const method = req.method ?? 'GET';

  if (pathname === '/api/health' && method === 'GET') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/todos') {
    if (method === 'GET') {
      const filter = searchParams.get('filter') ?? 'all';
      const list = todos.filter((todo) => {
        if (filter === 'done') return todo.completed;
        if (filter === 'active') return !todo.completed;
        return true;
      });
      sendJson(res, 200, list);
      return;
    }
    if (method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        return;
      }
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length === 0) {
        sendJson(res, 400, { error: '任务内容不能为空' });
        return;
      }
      if (text.length > 60) {
        sendJson(res, 400, { error: '任务内容不能超过 60 个字符' });
        return;
      }
      // 业务错误约定：HTTP 200 + { ok: false, error }，不是 HTTP 状态码。
      if (todos.some((todo) => todo.text === text)) {
        sendJson(res, 200, { ok: false, error: '已存在同名任务' });
        return;
      }
      const created = { id: nextId, text, completed: false };
      nextId += 1;
      todos.push(created);
      sendJson(res, 201, created);
      return;
    }
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const todoMatch = /^\/api\/todos\/([^/]+)$/.exec(pathname);
  if (todoMatch !== null) {
    const id = parseId(todoMatch[1]);
    if (id === null) {
      sendJson(res, 400, { error: '任务 ID 不合法' });
      return;
    }
    const index = todos.findIndex((todo) => todo.id === id);
    if (method === 'PUT') {
      if (index < 0) {
        sendJson(res, 404, { error: '任务不存在' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        return;
      }
      if (typeof body.completed !== 'boolean') {
        sendJson(res, 400, { error: 'completed 必须是布尔值' });
        return;
      }
      const current = todos[index];
      const nextText = typeof body.text === 'string' && body.text.trim().length > 0
        ? body.text.trim()
        : current.text;
      if (nextText.length > 60) {
        sendJson(res, 400, { error: '任务内容不能超过 60 个字符' });
        return;
      }
      const updated = { id, text: nextText, completed: body.completed };
      todos[index] = updated;
      sendJson(res, 200, updated);
      return;
    }
    if (method === 'DELETE') {
      if (index >= 0) todos.splice(index, 1);
      // 幂等：无论此前是否存在，统一返回 204 No Content。
      res.writeHead(204);
      res.end();
      return;
    }
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (pathname === '/api/stats' && method === 'GET') {
    const completed = todos.filter((todo) => todo.completed).length;
    sendJson(res, 200, { total: todos.length, active: todos.length - completed, completed });
    return;
  }

  sendJson(res, 404, { error: '接口不存在' });
}

async function serveFile(res, filePath, cacheControl) {
  const info = await stat(filePath);
  const type = MIME[extname(filePath)] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': info.size,
    'Cache-Control': cacheControl,
  });
  createReadStream(filePath).pipe(res);
}

async function handleStatic(req, res, pathname) {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, 'Method Not Allowed');
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendText(res, 400, 'Bad Request');
    return;
  }
  if (decoded.includes('..')) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  const target = resolve(ROOT, `.${decoded}`);
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  if (decoded !== '/') {
    try {
      const info = await stat(target);
      if (info.isFile()) {
        const isAsset = decoded.startsWith('/assets/');
        await serveFile(res, target, isAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
        return;
      }
    } catch {
      // 文件不存在，继续按下面的规则决定是否回退到 index.html。
    }
  }

  // 缺失的静态资源必须返回 404，不能回退成 HTML，否则浏览器会把 HTML 当 JS 解析。
  if (extname(decoded) !== '') {
    sendText(res, 404, 'Not Found');
    return;
  }

  // SPA History Fallback：/todos、/archive 等前端路由交给 index.html。
  try {
    await serveFile(res, resolve(ROOT, 'index.html'), 'no-cache');
  } catch {
    sendText(res, 503, 'dist/index.html 不存在，请先执行 npm run build');
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const pathname = url.pathname;

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    handleApi(req, res, pathname, url.searchParams).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { error: '服务器内部错误' });
      else res.end();
    });
    return;
  }

  handleStatic(req, res, pathname).catch(() => {
    if (!res.headersSent) sendText(res, 500, 'Internal Server Error');
    else res.end();
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Week15 server listening on http://${HOST}:${PORT}`);
});
