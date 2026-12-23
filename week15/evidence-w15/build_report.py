# -*- coding: utf-8 -*-
"""根据第 15 周模板结构生成干净的实验报告，并嵌入真实代码与运行证据。"""
import re
import zipfile
import shutil
from pathlib import Path

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BASE = Path(__file__).resolve().parent.parent          # week15
EVID = BASE / "evidence-w15"
ROOT = Path("C:/Users/甄文校/Desktop/14week")
TEMPLATE = ROOT / "第15周AI协作记录.docx"
OUTPUT = ROOT / "甄文校2024156001AI协作日志W15.docx"


def read_lines(rel_path, ranges):
    lines = (BASE / rel_path).read_text(encoding="utf-8").splitlines()
    chunks = []
    started = False
    prev_end = -1
    for start, end in ranges:
        if started and start > prev_end + 1:
            chunks.append("// ……")
        chunks.extend(lines[start - 1:end])
        started = True
        prev_end = end
    return "\n".join(chunks)


# ---------------------------------------------------------------------------
# 读取真实代码作为报告中的核心代码片段
# ---------------------------------------------------------------------------
API_TS = read_lines("src/api/todos.ts", [
    (22, 24), (26, 28), (30, 45), (56, 64), (66, 96), (98, 109),
])
GET_TSX = read_lines("src/hooks/useTodos.ts", [(47, 71)])
LIFECYCLE_TSX = read_lines("src/hooks/useTodos.ts", [(31, 71)])
CRUD_TSX = read_lines("src/hooks/useTodos.ts", [(77, 127)])

# ---------------------------------------------------------------------------
# 文档与排版工具
# ---------------------------------------------------------------------------
doc = Document(str(TEMPLATE))

body = doc.element.body
for child in list(body):
    if child.tag == qn("w:sectPr"):
        continue
    body.remove(child)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Calibri"
normal.font.size = Pt(10.5)
normal.element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "宋体")

cp = doc.core_properties
cp.title = "AI协作日志W15"
cp.subject = "Web 编程第 15 周实验报告（V5.0 Mock API 接入与部署上线）"
cp.author = "甄文校"
cp.last_modified_by = "甄文校"
cp.comments = ""
cp.keywords = ""
cp.category = ""
cp.revision = 1


def style_run(run, name="Calibri", east="宋体", size=10.5, bold=False, color=None):
    run.font.name = name
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), name)
    rfonts.set(qn("w:hAnsi"), name)
    rfonts.set(qn("w:eastAsia"), east)


def shade_run(run, fill="F1F3F9"):
    rpr = run._element.get_or_add_rPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    rpr.append(shd)


def add_rich_text(p, text, size=10.5, color=None, base_bold=False):
    """支持 **加粗** 与 `行内代码` 的简易富文本。"""
    tokens = re.split(r"(\*\*.*?\*\*|`.*?`)", text)
    for token in tokens:
        if not token:
            continue
        if token.startswith("**") and token.endswith("**"):
            run = p.add_run(token[2:-2])
            style_run(run, size=size, bold=True, color=color)
        elif token.startswith("`") and token.endswith("`"):
            run = p.add_run(token[1:-1])
            style_run(run, name="Consolas", east="宋体", size=size - 1, color="B3261E")
            shade_run(run)
        else:
            run = p.add_run(token)
            style_run(run, size=size, bold=base_bold, color=color)


def add_para(text="", size=10.5, color=None, space_before=0, space_after=4,
             left_indent=0.0, line_spacing=1.35, align=None, bold=False, keep_next=False):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    if left_indent:
        pf.left_indent = Cm(left_indent)
    if align is not None:
        p.alignment = align
    if keep_next:
        pf.keep_with_next = True
    if text:
        add_rich_text(p, text, size=size, color=color, base_bold=bold)
    return p


def add_bottom_border(p, color="B8C7EE", sz="8"):
    ppr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), sz)
    bottom.set(qn("w:space"), "3")
    bottom.set(qn("w:color"), color)
    pbdr.append(bottom)
    ppr.append(pbdr)


def add_title(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(2)
    run = p.add_run(text)
    style_run(run, name="Microsoft YaHei", east="Microsoft YaHei", size=18, bold=True, color="1F3864")
    return p


def add_section(text):
    p = add_para(text, size=13.5, bold=True, color="1F3864",
                 space_before=14, space_after=6, keep_next=True, line_spacing=1.2)
    add_bottom_border(p)
    return p


def add_subheading(text):
    return add_para(text, size=11, bold=True, color="1D2433",
                    space_before=8, space_after=3, keep_next=True, line_spacing=1.25)


def add_requirement(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(1)
    pf.space_after = Pt(6)
    pf.line_spacing = 1.3
    pf.left_indent = Cm(0.2)
    ppr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), "12")
    left.set(qn("w:space"), "6")
    left.set(qn("w:color"), "7FA4F0")
    pbdr.append(left)
    ppr.append(pbdr)
    add_rich_text(p, text, size=9.5, color="4A5365")
    return p


def add_code(code, size=8.0):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(3)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.0
    pf.left_indent = Cm(0.15)
    pf.right_indent = Cm(0.1)
    ppr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F5F7FB")
    ppr.append(shd)
    pbdr = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), "18")
    left.set(qn("w:space"), "4")
    left.set(qn("w:color"), "4C7CF3")
    pbdr.append(left)
    ppr.append(pbdr)
    lines = code.rstrip("\n").split("\n")
    for idx, line in enumerate(lines):
        run = p.add_run(line if line else " ")
        style_run(run, name="Consolas", east="宋体", size=size, color="1F2430")
        if idx < len(lines) - 1:
            run.add_break()
    return p


def add_image(filename, caption, width_cm=12.4):
    img_path = EVID / filename
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(6)
    pf.space_after = Pt(2)
    pf.keep_with_next = True
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(img_path), width=Cm(width_cm))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cpf = cap.paragraph_format
    cpf.space_before = Pt(0)
    cpf.space_after = Pt(10)
    cpf.line_spacing = 1.15
    cpf.keep_together = True
    run = cap.add_run(caption)
    style_run(run, size=9, color="595959")


# ---------------------------------------------------------------------------
# 封面信息
# ---------------------------------------------------------------------------
add_title("AI协作日志W15")
add_para("文件命名：[姓名][学号]AI协作日志W15.docx（本文件：甄文校2024156001AI协作日志W15.docx）",
         size=9, color="6B7280", space_after=10)

info = [
    ("姓名：", "甄文校"),
    ("学号：", "2024156001"),
    ("使用的AI工具及方式：", "WorkBuddy（AI 编程助手 / DeepSeek-V4.1-Flash）。在对话中给 AI 下达带约束的指令，由它产出 API 层、Hook、Mock 服务器与验证脚本；我在本地执行 npm run lint / typecheck / test / build，用 Edge + playwright-core 在真实浏览器里逐项核对错误提示、竞态取消、防重复提交与独立 stats 区域，再部署到公网并用 curl 与 Lighthouse 复测，依据结果决定接受、修改还是拒绝。"),
    ("Git 仓库链接：", "https://github.com/RyeYen/web-programming-labs"),
]
for label, value in info:
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(4)
    pf.line_spacing = 1.35
    r1 = p.add_run(label)
    style_run(r1, size=10.5, bold=True)
    if label.startswith("Git") or "AI工具" in label:
        run = p.add_run(value)
        style_run(run, size=10.5, color="1F3864" if label.startswith("Git") else None)
    else:
        run = p.add_run(value)
        style_run(run, size=10.5)

add_para("任务：完成 V5.0 —— 在 V4.0 项目上对接 Mock API 并部署上线，不重新开发 Todo。包括：",
         space_before=6, space_after=2)
for item in [
    "用 Fetch 从 /api/todos 拉取任务并处理错误，替换 useTodos 的本地假数据；至少完成 GET 与 POST。",
    "管理完整请求生命周期：三态、清理与取消、竞态、重试、防重复提交、多请求各自独立。",
    "审查 AI 生成的请求代码与部署配置，做出独立技术判断；最后部署上线获取一个可访问的 URL。",
]:
    add_para("• " + item, size=10, left_indent=0.3, space_after=2)

# ---------------------------------------------------------------------------
# 一、任务 1
# ---------------------------------------------------------------------------
add_section("一、任务 1：Mock API 接入与错误处理")
add_requirement("任务要求：使用课程 Mock API（/api/todos、/api/stats）替换本地假数据，至少实现 GET 与 POST。封装 fetchTodos 并正确处理错误（检查 response.ok、校验返回结构、catch 中收窄错误类型），能区分网络、HTTP、业务、解析四类问题。")

add_subheading("1. 我让 AI 做了（API 层与错误处理中 AI 做了什么）")
add_para("**① 我给 AI 的指令原文：**在 week14（V4.0 RC：HomePage / TodoPage / NotFoundPage / ArchivePage + React Router）基础上新建 week15 完成 V5.0，不重写 Todo。新增 `src/api/todos.ts`、`src/api/stats.ts`，用 fetch 调 `/api/todos`、`/api/stats`（开发走 Vite proxy，生产支持 `VITE_API_URL`）；封装 `fetchTodos(filter, { signal })`、`createTodo`、`updateTodo`、`deleteTodo`、`fetchStats`。必须检查 `response.ok`、做运行时结构校验、`catch` 按 `unknown` 收窄，并用 `ApiError.kind` 区分网络 / HTTP / 业务 / 解析四类错误。新建 `useTodos(filter)` 管理 loading / error / data 三态、可重试、用 AbortController 取消旧请求，POST / PUT / DELETE 各自防重复提交；`useStats` 独立管理统计请求。写 `server.mjs` 提供内存 Mock API 与 SPA History Fallback（缺失静态资源返回 404），保留 ArchivePage 的纯内存演示，补齐 lint / typecheck / build 脚本。")
add_para("**② AI 生成了什么：**一次给出 `api/todos.ts`、`api/stats.ts`、`hooks/useTodos.ts`、`hooks/useStats.ts`、`server.mjs`，以及 TodoPage / TodoForm / TodoList / TodoItem 的改动；同时把 W14 的纯内存 Hook 改名为 `useLocalTodos` 留给 ArchivePage。")
add_para("**③ 我改了哪里、为什么：**① AI 初稿在 `fetchTodos` 里只写了 `Array.isArray(data)` 就 `return data as Todo[]`，我改成 `isTodoArray`（`Array.isArray` + `every(isTodo)`）并加单测：顶层是数组不代表每一项都有合法的 id / text / completed，`[{ id: 1 }]` 也必须被拒绝。② 初稿的 GET effect 只在 catch 里判断取消，`finally { setLoading(false) }` 没加保护；筛选快速切换时旧请求的 finally 会把新请求的 loading 提前关掉，我改成 `if (!controller.signal.aborted) setLoading(false)`，并在每次 load 开始时清空旧列表，避免切换筛选失败后仍显示上一个筛选的数据。③ 初稿只用 `submitting` state 禁用按钮，同一 tick 内双击时 state 还没更新，第二次提交仍会发出；我在 Hook 里加了 `postingRef` / `busyRef` 同步锁，按钮 disabled 只作为界面提示。④ 初稿保留了 TodoPage 的 localStorage 读写并「先读本地再发请求」；我删掉持久化，否则刷新时会先闪一下旧的本地假数据，而且数据来源不再是后端。")

add_subheading("2. 我做了（我自己完成了什么）")
add_para("① 把任务约束逐条落到文件：API 层只负责 HTTP 与校验，Hook 管请求生命周期，页面只负责渲染；TodoPage 不再 import `storage`，ArchivePage 改用 `useLocalTodos` 保留 W14 行为。")
add_para("② 跑 `npm run lint`（0 error）、`npm run typecheck`（无输出，退出码 0）、`npm test`（7 个测试文件、47 个用例全部通过，其中新增 `tests/api.test.ts` 10 个用例覆盖四类错误、500 HTML 先查 ok、204 不解析 JSON、AbortError 原样抛出）、`npm run build`（49 modules transformed，JS 产物 176.74 kB / gzip 58.13 kB）。")
add_para("③ 写 `server.mjs` 内存 Mock API：GET / POST / PUT / DELETE `/api/todos`、GET `/api/stats`；用 curl 验证 `/api/todos` 返回 3 条种子任务、`/api/stats` 返回 `{ total: 3, active: 2, completed: 1 }`、`/todos` 回退 `index.html`、`/assets/missing.js` 返回 404 而不是 HTML。")
add_para("④ 用 Edge + playwright-core 在真实浏览器逐项验证（脚本 `evidence-w15/collect-w15.mjs`，结果 `results-w15.json`）：在 localStorage 预置 id=999 的假任务后刷新，页面仍只显示 API 的 3 条任务；500、业务错误、加载中、竞态、双击、stats 失败均有截图，`pageErrors` 为空。")

add_subheading("3. 核心代码片段")
add_para("**① src/api/todos.ts（含基址、signal、response.ok、Array.isArray）：ts**", space_after=2, keep_next=True)
add_code(API_TS)
add_para("**② useTodos 中 GET 拉取与 catch 收窄：tsx**", space_after=2, keep_next=True)
add_code(GET_TSX)

add_subheading("4. 运行截图")
add_para("在真实浏览器（构建产物由 server.mjs 提供，`:4174`）中采集。图 1 证明列表来自 `/api/todos`：localStorage 里预置的「本地假数据（不应出现）」没有被渲染，页面只显示 API 返回的 3 条任务，统计区与 `/api/stats` 一致。")
add_image("w15-1-api-list-crop.png", "图 1　列表来自 GET /api/todos（3 条种子任务）；localStorage 里的 id=999 假数据未出现")
add_para("用 Playwright 把 GET `/api/todos` 改为返回 HTTP 500 后刷新，页面显示「HTTP 错误：服务器返回 HTTP 500（Internal Server Error）」和重试按钮，不是空白页；去掉故障注入后点「重试」，3 条任务恢复。")
add_image("w15-2-http-500-crop.png", "图 2　GET /api/todos 返回 HTTP 500 时给出明确错误与重试按钮")
add_para("把 POST 返回改成 HTTP 200 + `{ ok: false, error: '已存在同名任务' }` 时，页面把它识别为业务错误（不是 HTTP 错误），在列表上方显示横幅，输入框保留原文不清空。")
add_image("w15-6-business-error-crop.png", "图 3　HTTP 200 的业务错误被单独识别为「业务错误」，输入内容保留")

add_subheading("5. 踩的坑（选填）")
add_para("① **只写 try/catch 不查 response.ok：**我用 route 把 `/api/todos` 改成 500 JSON 时，若直接 `res.json()` 会把错误对象当数据；若 500 返回 HTML，则 `res.json()` 抛 SyntaxError 被误报成解析错误。`if (!res.ok) throw` 必须写在 `res.json()` 之前。")
add_para("② **`catch (err)` 在 strict 下是 unknown：**直接读 `err.message` 过不了 `tsc`，要先 `err instanceof DOMException && err.name === 'AbortError'`，再 `err instanceof Error` 收窄。")
add_para("③ **DELETE 204 没有响应体：**如果不管状态码就 `res.json()`，会抛 `SyntaxError: Unexpected end of JSON input`；`deleteTodo` 在 `res.status === 204` 时直接 return。")
add_para("④ **`Array.isArray` 只查顶层：**`[{ id: 1 }]` 也能通过，必须 `every(isTodo)` 逐项校验；否则错误数据会在渲染 `todo.text` 时才炸。")

# ---------------------------------------------------------------------------
# 二、任务 2
# ---------------------------------------------------------------------------
add_section("二、任务 2：请求生命周期、竞态与 CRUD")
add_requirement("任务要求：用 loading / error / data 三态管理请求；拉取可取消、可重试，不把 abort 当错误。POST/PUT/DELETE 各自防重复；todos 与 stats 用两个独立 Hook 管理，互不影响。")

add_subheading("1. 三态与清理函数的核心代码（含 signal、aborted 判断、finally）：tsx")
add_para("useTodos 用三个 state 管理三态，`submitting` 与 `pendingIds` 单独管理提交动作；GET 的 effect 依赖 `[filter, retryCount]`，cleanup 时 `controller.abort()`，重试只需把 `retryCount` 加一触发重新执行。")
add_code(LIFECYCLE_TSX)

add_subheading("2. CRUD 与防重复提交的核心代码（POST 与 PUT / DELETE 任选两处）：tsx")
add_para("POST 用 `postingRef` 同步锁 + `submitting` state，PUT 用 `busyRef` 按 id 加锁并把 id 集合暴露成 `pendingIds` 禁用对应行；两者都在 `finally` 释放锁。DELETE 的 `removeTodo` 复用同一套 `busyRef`，`deleteTodo` 对 204 直接返回。")
add_code(CRUD_TSX)

add_subheading("3. 运行截图与验证")
add_para("以下结果全部来自 `evidence-w15/results-w15.json`（真实浏览器，`pageErrors: []`）。")
add_para("**① 加载中与失败界面：**把 GET `/api/todos` 延迟 1.8 秒，列表区域显示「正在加载任务…」（图 4）；返回 500 时显示 HTTP 错误与重试按钮，去掉故障后点重试恢复 3 条任务（图 2）。")
add_image("w15-3-loading-crop.png", "图 4　GET 请求进行中：列表区域显示「正在加载任务…」")
add_para("**② 竞态：**给 `/api/todos?filter=active` 人为延迟 1200 ms，给 `filter=done` 延迟 100 ms；先点「未完成」，120 ms 后再点「已完成」。结果：active 请求被取消（`net::ERR_ABORTED`），URL 停在 `?filter=done`，300 ms 与 1.4 s 后列表都只有已完成的那 1 条任务，没有被晚到的 active 响应覆盖（图 5）。")
add_image("w15-4-race-done-crop.png", "图 5　快速切筛选：URL 为 ?filter=done，选中「已完成」，列表只剩已完成任务")
add_para("**③ 防重复提交：**让 POST `/api/todos` 延迟 600 ms，在同一个 tick 内连续触发两次「添加」按钮点击。API 中该文本只出现 1 条（任务总数 3 → 4），DOM 中也只有 1 条（图 6）。")
add_image("w15-5-dedup-crop.png", "图 6　同一 tick 连点两次「添加」，只创建 1 条「防重复提交验证」")
add_para("**④ stats 失败时 todos 仍显示：**只让 `/api/stats` 返回 500，页面顶部统计区显示「统计失败：HTTP 错误：服务器返回 HTTP 500…」，下方 4 条任务照常显示（图 7），说明两个 Hook 的 loading / error 互不影响。")
add_image("w15-7-stats-fail-crop.png", "图 7　/ api/stats 返回 500 时统计区报错，todos 列表与操作继续可用")

add_subheading("4. 我的判断（必填）")
add_para("**① 为什么 fetch 的 catch 接不住 404？**fetch 只在网络层失败（断网、DNS、CORS、abort）时 reject；404/500 已经收到服务器响应，Promise 仍是 fulfilled，不会进入 catch。必须显式 `if (!res.ok) throw`。如果 500 返回 HTML 还去 `res.json()`，抛出的是 SyntaxError，会被误分类为解析错误；如果返回 JSON，则会把错误对象当数据用。")
add_para("**② 为什么 abort 只影响客户端、不等于服务端没创建任务？**`AbortController.abort()` 取消的是浏览器这一次 fetch 以及后续响应处理，请求可能已经到达服务器并完成插入；取消不是事务回滚，服务端没有收到「撤销」指令。所以客户端应当忽略旧响应、不更新 State，但服务端状态可能已经变了。")
add_para("**③ POST 重试为什么要后端幂等？**客户端超时/失败时无法区分「服务端没收到」和「服务端已创建但响应丢了」；直接重试 POST 会再插入一条。GET / PUT / DELETE 语义上幂等（同参数重复结果一致），POST 不是，需要后端幂等键或唯一约束，或者前端先确认。")
add_para("**④ 为什么 loading 与 submitting 要分开？**loading 管的是 GET 列表的加载过程（初次、切筛选、重试），submitting 管一次 POST 的提交过程。合并会让新增时整张列表变成 loading、甚至把表单卸载，或者 GET 未完成时无法输入；分开后新增期间列表仍可读，只禁用「添加」按钮。同理 stats 的 loading / error 也独立于 useTodos，stats 500 时列表仍然显示（图 7 已实测）。")

add_subheading("5. 踩的坑（选填）")
add_para("① **取消后 finally 里仍 setLoading(false)：**旧请求被 abort 后 finally 依然执行，会把新请求的 loading 提前关掉；我加了 `if (!controller.signal.aborted)`，旧请求的 catch 也直接 return，不 setError。")
add_para("② **把 disabled 当成防重复：**disabled 依赖 state 更新，同一 tick 连点两次时第二次事件仍会触发，真正拦住的是 `postingRef` 同步锁；而且它只防客户端连点，不保证服务端幂等。")
add_para("③ **用一个 loading / error 管两个请求：**那样 stats 500 会让整页空白；拆成两个 Hook 后实测 stats 失败仍显示 4 条任务。")
add_para("④ **只靠后一个请求覆盖前一个：**active 被延迟 1.2 s 再回来时，如果没 abort 也没判断 aborted，会把 done 的列表覆盖回未完成；AbortController 解决可取消的竞态，不可取消的场景还要靠请求序号或结果有效性判断。")

# ---------------------------------------------------------------------------
# 三、任务 3
# ---------------------------------------------------------------------------
add_section("三、任务 3：AI 请求代码审查 + 部署配置审查")
add_requirement("任务要求：先独立判断下方 AI 代码的问题，再让 AI 审查；重点核对 response.ok、as Todo[] 断言、catch unknown 与竞态风险。审查为主，不改代码，但写出一条改进方案。完成 lint / typecheck / build、部署与 SPA History Fallback 配置，并用 Lighthouse 实测一次 LCP / INP / CLS。")

add_para("上下文代码（发给 AI 的原始代码）：", space_after=2, keep_next=True)
add_code('async function fetchTodos() {\n  const res = await fetch("/api/todos");\n  const data = await res.json();\n  return data as Todo[];\n}')

add_subheading("1. 我的独立判断与 Prompt（提问约束）")
add_para("**提问前我的判断：**这段 `fetchTodos` 没有 try/catch 也没有检查 `response.ok`；fetch 收到 404/500 仍然是 fulfilled，`res.json()` 在 500 返回 HTML 时会抛 SyntaxError；`return data as Todo[]` 只是编译期断言，运行时 JSON 可以是任意值（null、对象、缺字段数组），TypeScript 不会校验；函数没有 `signal` 参数，无法取消，快速切换筛选或路由时旧响应可能后到覆盖新数据；也没有超时；调用方 catch 里 `err` 是 unknown，需要 instanceof 收窄，AbortError 要单独处理，不能当失败提示。")
add_para("**发给 AI 的 Prompt 原文：**", space_after=2, keep_next=True)
add_code("下面是我项目里的 fetchTodos（见上下文代码）。请只做代码审查，不要修改我的代码，也不要重写整个文件。逐条回答：\n1) 不检查 response.ok 时，404 和 500 分别会发生什么？500 返回 HTML 与返回 JSON 两种响应体有什么区别？\n2) `as Todo[]` 与运行时校验有什么不同？Array.isArray 够不够？需要校验哪些字段，是否值得引入 Zod？\n3) catch 参数在 TS strict 下是 unknown，应该怎么收窄？AbortError 要不要提示给用户？\n4) 没有 signal 和超时，在快速切换筛选或路由时有什么竞态风险？\n5) 最后给出最小修改建议和验证方法；不要默认增加新依赖或复杂架构。")

add_subheading("2. AI 的建议（核心结论摘录，原文）")
for quote in [
    "「① 必须检查 response.ok。fetch 只在网络层（断网、DNS、CORS、abort）reject；404/500 仍是 fulfilled，不会进 catch。404 若返回 JSON，当前代码会把错误对象当成 Todo[] 返回；500 若返回 HTML，res.json() 会抛 SyntaxError，调用方只看到解析失败而看不到 HTTP 500。」",
    "「② `as Todo[]` 只是编译期断言，不产生任何运行时校验；Array.isArray 只保护顶层。JSON 可以是 `[{\"id\":\"x\"}]` 甚至 `null`，断言都拦不住。建议在 API 层逐项校验 id 为安全正整数、text 为 string、completed 为 boolean；生产可考虑 Zod，但字段少时手写 type guard 也够。」",
    "「③ strict 下 catch 变量是 unknown，不能直接读 err.message；先 `err instanceof DOMException && err.name === 'AbortError'` 单独 return，再 `err instanceof Error` 取 message。」",
    "「④ 建议每个请求带 signal，在 useEffect 的 cleanup 里 controller.abort()；旧请求被取消后 catch/finally 不要再更新 State。超时用 setTimeout 置 timedOut 再 abort，与组件卸载或依赖变化引起的取消分开处理。」",
    "「⑤ 修改顺序：先 `if (!res.ok) throw new Error('HTTP ' + res.status)` 再 await res.json()；解析失败与结构不符分别归类；不要用一个 catch 把所有错误都显示成同一句话。」",
]:
    add_para(quote, left_indent=0.25, size=10)

add_subheading("3. 审查报告")
add_para("**① AI 是否指出必须检查 response.ok？404 / 500 时这段代码会怎样？写出 AI 答错或没提到的一处。**AI 明确指出了必须检查 response.ok，也正确解释了 404/500 两种响应体的区别（404 JSON 被当成数据、500 HTML 抛 SyntaxError）。它答错或没提到的一处：它在错误处理示例里建议在 `if (!res.ok)` 分支直接 `await res.json()` 取 `error` 字段，但 500 可能返回 HTML 或空响应体，这时 `res.json()` 会二次抛出 SyntaxError，把 HTTP 500 掩盖成解析错误。我在实现里改成先按 `res.status` 抛 `ApiError('http', ...)`，不依赖错误响应体一定是 JSON。")
add_para("**② AI 是否指出 as Todo[] 只是断言、Array.isArray 只查顶层？有没有给出运行时校验建议？**它两条都指出了：`as Todo[]` 只是编译期断言、`Array.isArray` 只保护顶层；并给出运行时校验建议——逐项检查 id 为安全正整数、text 为 string、completed 为 boolean，字段少时手写 type guard，生产或接口复杂再用 Zod。我按这个建议实现了 `isTodo` / `isTodoArray`，并在 `tests/api.test.ts` 里加了缺字段、字段类型错误、非数组三类用例。")
add_para("**③ AI 的建议里我认为不必要或有风险的一条（写出具体内容）：**有风险的一条是它建议「两个请求用 `Promise.all([fetchTodos(), fetchStats()])` 并行、loading / error 合并成一个，代码更短、状态更少」。这样 stats 接口 500 会让整个 Promise reject，todos 列表也不显示，正好违背「独立区域、部分失败不影响另一块」。我拒绝了这个方案，拆成 useTodos / useStats 两个 Hook，并用 stats 500 实测验证列表仍显示（图 7）。另外它建议马上引入 Zod，我认为现阶段不必要：Todo 只有 3 个字段，手写 15 行守卫加 10 个单测已覆盖，Zod 会增加依赖和包体，等接口嵌套复杂再上。")

add_subheading("4. 部署验证（必填）")
add_para("**① lint / typecheck / build 三项实际终端输出（含测试）：**", space_after=2, keep_next=True)
add_code("$ npm run lint\n> eslint src/\n（退出码 0，0 error 0 warning）\n\n$ npm run typecheck\n> tsc --noEmit\n（退出码 0，无输出）\n\n$ npm test\n✓ tests/api.test.ts (10 tests)\n Test Files  7 passed (7)\n      Tests  47 passed (47)\n\n$ npm run build\n> tsc --noEmit && vite build\nvite v5.4.21 building for production...\n✓ 49 modules transformed.\ndist/index.html                   0.40 kB │ gzip:  0.28 kB\ndist/assets/index-D-wRTI2c.css    4.22 kB │ gzip:  1.34 kB\ndist/assets/index-DaZshQ0N.js   176.74 kB │ gzip: 58.13 kB\n✓ built in 4.57s")
add_para("**② 部署成功的 URL：**https://todo-v5-labs.app.workbuddy.host/?sharecode=P2JISVMLWI 。部署方式为 WorkBuddy 应用发布（Node 单端口 HTTP 服务，`server.mjs` 监听 `process.env.PORT`，默认 3000）。说明：第一次部署失败，原因是服务器默认端口写成 8787 而平台检查 3000 端口 60 秒不可达；把默认端口改为 3000（仍优先读 `PORT`）后重新部署成功。")
add_para("**③ 刷新 /todos 与访问 /api/todos 的结果（真实终端输出）：**", space_after=2, keep_next=True)
add_code("$ BASE=https://todo-v5-labs.app.workbuddy.host\n\n$ curl -sS -c cj -b cj -o /dev/null -w \"%{http_code} %{content_type}\\n\" \\\n    \"$BASE/?sharecode=P2JISVMLWI\"\n200 text/html; charset=utf-8\n\n$ curl -sS -b cj -o /dev/null -w \"%{http_code} %{content_type}\\n\" \\\n    \"$BASE/todos\"\n200 text/html; charset=utf-8\n\n$ curl -sS -b cj \"$BASE/api/todos\"\n[{\"id\":1,\"text\":\"阅读第 15 周 PPT：Fetch 与 Promise\",\"completed\":true},\n {\"id\":2,\"text\":\"对接 /api/todos 并处理四类错误\",\"completed\":false},\n {\"id\":3,\"text\":\"部署上线并完成 Lighthouse 实测\",\"completed\":false}]\n\n$ curl -sS -b cj \"$BASE/api/stats\"\n{\"total\":3,\"active\":2,\"completed\":1}\n\n$ curl -sS -b cj -o /dev/null -w \"%{http_code} %{content_type}\\n\" \\\n    \"$BASE/assets/missing.js\"\n404 text/plain; charset=utf-8\n\n$ curl -sS -b cj -o /dev/null -w \"%{http_code} %{content_type}\\n\" \\\n    \"$BASE/api/missing\"\n404 application/json; charset=utf-8")
add_para("真实浏览器验证（`evidence-w15/deployed-check.mjs`）：通过完整分享链接进入并切到 Todo 页后，看到 3 条任务、统计「共 3 项 · 未完成 2 项 · 已完成 1 项」；直接访问 `/todos` 并刷新仍显示 3 条任务；页面内 `fetch('/api/todos')` 返回 200 和 3 条数据，`pageErrors` 为空。")
add_para("**④ Lighthouse 一次实测：**Lighthouse 13.8.0 对线上 `/todos` 页做移动端模拟实测（`evidence-w15/lighthouse-report.report.html` / `.json`）：Performance 76、Accessibility 95、Best Practices 96、SEO 90；FCP 2.5 s、**LCP 3.5 s**、**CLS 0**、TBT 160 ms、Speed Index 18.5 s（图 8）。Lighthouse 是实验室测量、不产生真实交互，报告中的 INP breakdown 为 notApplicable，因此 INP 另用 Event Timing API（`PerformanceObserver`，`type: 'event'`）在线上页面实测：点击筛选「未完成」→「全部」、在输入框输入 abc 共 3 次交互，按 interactionId 归并的 duration 为 40 / 32 / 16 ms，**INP 最大 40 ms**（`evidence-w15/inp-result.json`）。新站点没有 CrUX 28 天现场数据，以上是 lab 值，正式评价仍看 CrUX 的 P75。")
add_image("w15-9-lighthouse-crop.png", "图 8　线上 /todos 页 Lighthouse 实测：Performance 76，LCP 3.5 s，CLS 0，TBT 160 ms", width_cm=11.8)
add_para("**⑤ VITE_API_URL 在开发与生产环境的区别：**开发环境 `.env.development` 的 `VITE_API_URL=/api` 由 Vite dev server 的 `server.proxy` 转发到 `http://127.0.0.1:3000`；`npm run build` 后没有 Vite dev server，proxy 失效，生产环境 `.env.production` 的 `/api` 是同源路径，由 `server.mjs` 直接提供 API（等价于 Nginx 反代）。如果前后端不在同一域名，则要把 `VITE_API_URL` 设成后端完整地址并让后端配置 CORS。`VITE_` 变量在构建时被替换进客户端代码，改动后必须重新构建；产物人人可见，不能放密钥、密码或 Secret。")

add_subheading("5. 我的处置：接受、修改还是拒绝？")
add_para("**我的处置：修改。**不是原样接受，也不是整体拒绝：AI 的审查结论大多成立，但其中几处具体写法有风险，我在实测后改写，再按改写后的方案落地。")
add_para("**① 采纳并落地的结论：**必须先检查 `response.ok`；把网络失败 / HTTP 错误 / 解析失败 / 结构不符分成四类 `ApiError`；用 `isTodo` / `isTodoArray` 逐项校验；`useEffect` 的 cleanup 里 `abort()`，且 catch 与 finally 在 `signal.aborted` 时不再写 State；todos 与 stats 拆成两个独立 Hook；Mock 服务器按 SPA 回退规则处理路由请求（带扩展名的缺失资源返回 404，无扩展名的前端路由回退 `index.html`）。")
add_para("**② 我修改的地方：**AI 建议 `!res.ok` 分支直接 `await res.json()` 取 `error` 字段，但 500 可能返回 HTML 或空响应体，会二次抛 SyntaxError 把 HTTP 500 掩盖成解析错误，我改成先按 `response.status` 抛 `ApiError('http')`；AI 示例只在 catch 里判断取消，我给 `finally` 也加了 `controller.signal.aborted` 判断，否则旧请求会把新请求的 loading 提前关掉；防重复除了 `submitting` state 和 `disabled`，再加 `postingRef` 同步锁，并用双击截图验证只创建 1 条；不引入 Zod，用 15 行手写守卫加 10 个 API 单测覆盖。")
add_para("**③ 未照原方案采用的部分：**AI 提议用 `Promise.all` 合并 todos 与 stats 的请求及 loading / error，但 stats 一旦 500 会让整个 Promise reject、列表也空白，我改成 `useTodos` / `useStats` 两个 Hook 后做了 stats 500 实测，4 条任务仍正常显示（图 7）；POST 失败也不自动重试，客户端无法判断服务端是否已经创建，应该先确认或由后端保证幂等。")
add_para("**理由：**这些取舍都以实测为准——`npm run lint` / `typecheck` / `build` 通过，47 个单测全过；真实浏览器验证了竞态取消（`net::ERR_ABORTED`）、双击去重、业务错误、加载中、stats 500 等场景，`pageErrors` 为空；线上 curl、Lighthouse（LCP 3.5 s、CLS 0）与 INP 40 ms 的结果见第 4 节。")

add_subheading("6. 协作复盘：从「接受 AI 生成结果」到「主动审查 AI 技术判断」，举一个本学期你自己的具体例子。")
add_para("W14 的时候我基本是「AI 给代码，我跑通就接受」。印象最深的一次是 PPT 说「输入框打字会让列表重渲染」，AI 也顺着这个前提建议用 memo / useCallback 优化打字场景；我先在 TodoItem 里加 `console.log` 实测，发现优化前打字时 TodoItem 的执行次数本来就是 0——因为输入框的 text 挂在 TodoForm 自己身上，TodoPage 根本没参与。后来做了对照实验：把 text 提升到页面级，3 条任务 × 3 个字符，优化前 9 次、加 memo 后 0 次，才看清真正值得优化的是「父级因别的 State 重渲染」时的浪费。本周也一样：AI 建议用 Promise.all 合并两个请求、统一 loading，看起来更短，但我先按「独立区域三问」判断，再用 stats 500 的场景实测，确认合并会让整页空白，于是拒绝。变化是从接受生成结果，变成先有独立判断、再让 AI 给依据，最后用测量和边界用例验证它的结论。")

# ---------------------------------------------------------------------------
# 四、一句话总结
# ---------------------------------------------------------------------------
add_section("四、一句话总结")
add_para("本周从「能跑」走到「接上后端、发出去」，你在请求错误处理、生命周期与部署上最大的收获是什么？", size=10, color="4A5365", space_after=3)
add_para("最大的收获是：请求不是一次 fetch 调用，而是一个有 loading / error / data 三态、可取消也会有竞态的生命周期——写 catch 之前先查 `response.ok`，取消只是客户端不再处理而不等于服务端回滚，POST 重试要靠后端幂等；上线也不是 build 完就结束，还要处理环境变量、同源 API 与 SPA History Fallback。把请求当过程来管，才算真正把应用交出去。")

# 保存并清理模板遗留缩略图（避免模板预览残留）
doc.save(str(OUTPUT))

tmp = OUTPUT.with_suffix(".tmp.docx")
with zipfile.ZipFile(OUTPUT, "r") as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        if item.filename in ("docProps/thumbnail.jpeg", "docProps/thumbnail.wmf"):
            continue
        data = zin.read(item.filename)
        if item.filename == "_rels/.rels":
            text = data.decode("utf-8")
            text = re.sub(r'<Relationship[^>]*thumbnail[^>]*/>', '', text)
            data = text.encode("utf-8")
        if item.filename == "[Content_Types].xml":
            text = data.decode("utf-8")
            text = re.sub(r'<Default Extension="(?:jpeg|jpg|wmf)"[^>]*/>', '', text)
            data = text.encode("utf-8")
        zout.writestr(item, data)
shutil.move(str(tmp), str(OUTPUT))
print("saved", OUTPUT, OUTPUT.stat().st_size)
