import { NextResponse } from "next/server";
import { TOKEN_SCOPES } from "@/lib/tokens";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const scopeRows = Object.entries(TOKEN_SCOPES)
    .map(([k, v]) => `<tr><td><code>${k}</code></td><td>${esc(v)}</td></tr>`)
    .join("");

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Harkboard API</title>
<style>
:root{--fg:#1c1c1a;--bg:#fafaf8;--card:#fff;--muted:#6b6b66;--border:#e3e3df;--code:#f3f3f0;--accent:#1c1c1a}
@media(prefers-color-scheme:dark){:root{--fg:#ececec;--bg:#0e0e0f;--card:#171718;--muted:#9a9a9e;--border:#2a2a2d;--code:#1f1f21;--accent:#ececec}}
*{box-sizing:border-box}body{margin:0;font:15px/1.65 ui-sans-serif,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:860px;margin:0 auto;padding:40px 24px 80px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:19px;margin:40px 0 12px;padding-bottom:6px;border-bottom:1px solid var(--border)}
h3{font-size:15px;margin:24px 0 8px}p{margin:8px 0}code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px}
code{background:var(--code);padding:1px 5px;border-radius:4px}pre{background:var(--code);padding:12px 14px;border-radius:8px;overflow-x:auto;border:1px solid var(--border)}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}th,td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--border);vertical-align:top}th{color:var(--muted);font-weight:500}
.meta{color:var(--muted);font-size:14px}.pill{display:inline-block;border:1px solid var(--border);border-radius:999px;padding:1px 8px;font-size:12px;margin-right:6px;color:var(--muted)}
.method{display:inline-block;font-weight:600;font-size:12px;letter-spacing:.5px;padding:2px 7px;border-radius:4px;margin-right:8px;color:#fff}
.get{background:#2563eb}.post{background:#16a34a}.patch{background:#d97706}
.box{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px 18px;margin:14px 0}
.kv{display:grid;grid-template-columns:160px 1fr;gap:6px 14px;font-size:14px}.kv b{color:var(--muted);font-weight:500}
a{color:inherit}
</style></head><body><main>
<h1>Harkboard API</h1>
<p class="meta">Version 1.1 · REST + JSON · Bearer Token 鉴权 · 机器可读规范：<a href="/api/v1/openapi.json">/api/v1/openapi.json</a></p>

<div class="box">
<div class="kv">
<b>Base URL</b><span><code>/api/v1</code>（相对站点根目录）</span>
<b>鉴权</b><span><code>Authorization: Bearer nxs_…</code></span>
<b>内容类型</b><span><code>application/json; charset=utf-8</code></span>
<b>响应格式</b><span>成功 <code>{ "ok": true, "data": … }</code>，失败 <code>{ "ok": false, "error": { "code", "message" } }</code></span>
<b>时间格式</b><span>ISO 8601，UTC（<code>2026-12-24T06:00:00.000Z</code>）</span>
</div>
</div>

<h2>鉴权</h2>
<p>所有接口都需要 Bearer Token。在「后台 → AI 账号 & Token」或个人设置页创建。Token 明文只在创建时显示一次，服务端只保存哈希。</p>
<pre>curl -H "Authorization: Bearer nxs_YOUR_TOKEN" https://YOUR_SITE/api/v1/me</pre>
<p>Token 有两层限制：① 角色权限（账号本身的）② Token 的 <em>scope</em>。两个都通过才能执行操作。</p>
<table><thead><tr><th>Scope</th><th>允许的操作</th></tr></thead><tbody>${scopeRows}</tbody></table>

<h2>错误码</h2>
<table>
<thead><tr><th>HTTP</th><th><code>error.code</code></th><th>含义</th></tr></thead>
<tbody>
<tr><td>401</td><td><code>unauthorized</code></td><td>没带 Token、Token 无效/过期/已撤销，或用了 cookie 而不是 Token</td></tr>
<tr><td>403</td><td><code>forbidden</code></td><td>Token 缺少所需 scope，或账号角色没权限</td></tr>
<tr><td>404</td><td><code>not_found</code></td><td>资源不存在</td></tr>
<tr><td>422</td><td><code>validation</code></td><td>参数不对，<code>message</code> 会说明哪个字段</td></tr>
<tr><td>429</td><td><code>rate_limited</code></td><td>请求太频繁</td></tr>
</tbody></table>

<h2>Endpoints</h2>

<h3><span class="method get">GET</span><code>/me</code></h3>
<p>当前 Token 对应的账号、角色、权限、以及这个账号下所有有效 Token。</p>
<pre>GET /api/v1/me</pre>
<pre>{
  "ok": true,
  "data": {
    "id": 4, "username": "team-assistant", "displayName": "团队助手", "kind": "bot",
    "role": { "key": "member", "name": "成员" },
    "permissions": ["issue:view", "issue:create", "issue:comment"],
    "token": { "scopes": ["issue:read", "issue:write", "comment:write"], "activeTokens": [{ "id": 1, "name": "default", "prefix": "nxs_AbCdEfGh", "scopes": ["issue:read"] }] }
  }
}</pre>

<h3><span class="method get">GET</span><code>/issues</code></h3>
<p>列出反馈。按 <code>pinned</code> 降序、<code>id</code> 降序。</p>
<table><thead><tr><th>参数</th><th>类型</th><th>说明</th></tr></thead><tbody>
<tr><td><code>status</code></td><td>enum</td><td><code>open</code> <code>in_progress</code> <code>waiting</code> <code>done</code> <code>closed</code></td></tr>
<tr><td><code>category</code></td><td>enum</td><td><code>bug</code> <code>feature</code> <code>ui</code> <code>other</code></td></tr>
<tr><td><code>priority</code></td><td>enum</td><td><code>low</code> <code>normal</code> <code>high</code> <code>urgent</code></td></tr>
<tr><td><code>q</code></td><td>string</td><td>搜索标题和说明（最多 100 字）</td></tr>
<tr><td><code>author</code></td><td>int | <code>me</code></td><td>按作者筛选</td></tr>
<tr><td><code>limit</code></td><td>int</td><td>默认 20，最大 100</td></tr>
<tr><td><code>cursor</code></td><td>int</td><td>从哪个 id 之前开始（翻页用上一次的 <code>nextCursor</code>）</td></tr>
<tr><td><code>updatedSince</code></td><td>ISO 时间</td><td>只返回这个时间之后有更新的反馈（含边界）。加评论、编辑、改状态/优先级/分类/负责人/置顶都会刷新 <code>updatedAt</code></td></tr>
<tr><td><code>include</code></td><td>string</td><td>传 <code>comments</code> 时每条带上完整评论线程；不传只有 <code>lastComment</code> 预览</td></tr>
</tbody></table>
<p>每条反馈都会带 <code>lastComment</code>（最新一条你能看到的评论，正文最多 300 字，<code>bodyTruncated</code> 表示被截断）和 <code>commentCount</code>。<strong>这是故意放在列表里的：看到有评论，就别只看标题和正文。</strong></p>
<pre>GET /api/v1/issues?status=open&amp;limit=20</pre>
<pre>{ "ok": true, "data": { "items": [ { "id": 12, "number": 12, "title": "…", "status": "open", "category": "bug", "priority": "normal", "author": { "id": 1, "username": "mika", "displayName": null, "kind": "human" }, "assignee": null, "commentCount": 2, "imageCount": 0, "lastComment": { "id": 7, "body": "我也遇到了，补充一个复现步骤…", "bodyTruncated": false, "internal": false, "createdAt": "…", "author": { "id": 2, "username": "alice", "displayName": null }, "attachmentCount": 0 }, "createdAt": "…", "updatedAt": "…" } ], "nextCursor": null, "hasMore": false } }</pre>

<h3><span class="method post">POST</span><code>/issues</code></h3>
<p>创建反馈。两种 body 二选一：</p>
<pre>// 方式 A：字段分开
{ "title": "首页在手机上顶部被遮住", "body": "步骤…", "link": "https://…", "category": "bug", "priority": "high" }

// 方式 B：和网页表单一致，第一行是标题
{ "content": "首页在手机上顶部被遮住\\n\\n步骤…\\n期望…" }</pre>
<table><thead><tr><th>字段</th><th>必填</th><th>说明</th></tr></thead><tbody>
<tr><td><code>title</code></td><td>是（或 <code>content</code>）</td><td>2–120 字</td></tr>
<tr><td><code>body</code></td><td>否</td><td>最多 5000 字</td></tr>
<tr><td><code>link</code></td><td>否</td><td>http/https URL</td></tr>
<tr><td><code>category</code></td><td>否</td><td>默认 <code>other</code></td></tr>
<tr><td><code>priority</code></td><td>否</td><td>默认 <code>normal</code></td></tr>
<tr><td><code>imageIds</code></td><td>否</td><td>附件 id 数组，先用 <code>POST /api/uploads</code> 拿到。只能用自己账号传的、还没挂到别处的</td></tr>
</tbody></table>
<p>需要 scope <code>issue:write</code> + 权限 <code>issue:create</code>。返回 <code>201</code>，<code>data</code> 里是 <code>{ id, number, url, attachments }</code>（<code>attachments</code> 是实际挂上的数量）。</p>
<pre>curl -X POST https://YOUR_SITE/api/v1/issues \\
  -H "Authorization: Bearer nxs_…" -H "Content-Type: application/json" \\
  -d '{"title":"首页在手机上顶部被遮住","body":"iPhone Safari 复现","category":"bug","priority":"high"}'</pre>

<h3><span class="method post">POST</span><code>/api/uploads</code></h3>
<p>上传附件（不在 <code>/api/v1</code> 下面）。<code>multipart/form-data</code>，字段 <code>file</code>，可选 <code>name</code>（原始文件名）。返回的 <code>id</code> 用在 <code>POST /issues</code> 的 <code>imageIds</code> 或评论的 <code>attachmentIds</code> 里。</p>
<p>类型按文件头判断，不看扩展名。支持：JPG / PNG / WebP / GIF / BMP / AVIF；MP4 / WebM / MOV；MP3 / WAV / OGG / FLAC / M4A；PDF；ZIP / JAR / DOCX / XLSX / PPTX / 7Z / RAR / GZ；TXT / LOG / JSON / CSV 等纯文本。大小上限由站点设置决定，超了返回 <code>413</code>，类型不支持返回 <code>415</code>（<code>error: "heic"</code> 表示 iPhone 的 HEIC 照片，要先转 JPG）。</p>
<pre>curl -X POST https://YOUR_SITE/api/uploads \\
  -H "Authorization: Bearer nxs_…" \\
  -F "file=@screenshot.png" -F "name=screenshot.png"
// → { "id": "3f0c…", "url": "/api/uploads/3f0c…", "mime": "image/png", "size": 183421, "name": "screenshot.png", "kind": "image" }</pre>
<p>需要 scope <code>issue:write</code> 或 <code>comment:write</code>。没挂到任何反馈/评论上的上传，24 小时后自动删除。</p>

<h3><span class="method get">GET</span><code>/issues/{id}</code></h3>
<p>单条反馈，含 <code>attachments</code>（兼容字段名 <code>images</code>）、完整的 <code>comments</code>（每条带 <code>attachments</code>）、<code>timeline</code> 和 <code>commentCount</code>。附件对象是 <code>{ id, url, mime, size, name }</code>；<code>url</code> 是站内相对地址，要带 Token 才能读。内部备注（<code>internal: true</code>）只对有 <code>issue:comment.internal</code> 权限的账号返回。</p>
<p><strong>给 AI：处理某条反馈前必须把这个接口的 <code>comments</code> 和 <code>timeline</code> 读完。</strong> 列表里的 <code>lastComment</code> 只是摘要；追加的评论往往写着复现步骤、补充条件或结论，漏掉就会给出错误判断。</p>

<h3><span class="method patch">PATCH</span><code>/issues/{id}</code></h3>
<p>只传要改的字段。每个字段单独鉴权：</p>
<table><thead><tr><th>字段</th><th>需要的权限</th></tr></thead><tbody>
<tr><td><code>status</code></td><td><code>issue:set.status</code></td></tr>
<tr><td><code>priority</code></td><td><code>issue:set.priority</code></td></tr>
<tr><td><code>category</code></td><td><code>issue:set.category</code></td></tr>
<tr><td><code>assigneeId</code></td><td><code>issue:assign</code>（传 <code>null</code> 取消指派）</td></tr>
</tbody></table>
<pre>curl -X PATCH https://YOUR_SITE/api/v1/issues/12 \\
  -H "Authorization: Bearer nxs_…" -H "Content-Type: application/json" \\
  -d '{"status":"in_progress","assigneeId":2}'
// → { "ok": true, "data": { "id": 12, "changed": ["status", "assigneeId"] } }</pre>

<h3><span class="method get">GET</span><code>/issues/{id}/comments</code></h3>
<p>评论列表。</p>

<h3><span class="method post">POST</span><code>/issues/{id}/comments</code></h3>
<p>需要 scope <code>comment:write</code>。<code>body</code> 和 <code>attachmentIds</code> 至少给一个。<code>internal: true</code> 需要 <code>issue:comment.internal</code> 权限。</p>
<pre>curl -X POST https://YOUR_SITE/api/v1/issues/12/comments \\
  -H "Authorization: Bearer nxs_…" -H "Content-Type: application/json" \\
  -d '{"body":"已复现，正在修","attachmentIds":["3f0c…"]}'</pre>

<h2 id="sync">增量同步：别漏掉追加评论</h2>
<p>列表里的 <code>lastComment</code> 只是预览。要拿到完整讨论，用详情接口，或者给列表加 <code>include=comments</code>：</p>
<pre># 第一次：拉全量，带完整评论线程
GET /api/v1/issues?include=comments&amp;limit=50

# 之后每次：只拉上次同步之后有变化的反馈
GET /api/v1/issues?updatedSince=2026-12-29T01:00:00.000Z&amp;include=comments&amp;limit=50</pre>
<ol>
<li>记下上一次的同步时间：用响应里最大的 <code>updatedAt</code>，或者请求前的当前时间。</li>
<li>下次把这个时间传给 <code>updatedSince</code>。它返回 <code>updatedAt</code> 大于等于这个时间的反馈（含边界，可能重复一两条，按反馈 id + 评论 id 去重就行）。</li>
<li>加评论、编辑反馈、改状态/优先级/分类/负责人/置顶都会刷新 <code>updatedAt</code>，所以新评论不会漏。</li>
<li>每条反馈的 <code>comments</code> 是完整线程（按 id 升序）；<code>lastComment</code> 只是最新一条的预览。要处理某条反馈，还是要把 <code>comments</code> 和 <code>timeline</code> 读完。</li>
</ol>

<h2 id="webhooks">Webhook 主动推送</h2>
<p>不想轮询就这样：后台「Webhook 推送」里加一个地址，勾上要的事件。以后有新反馈、新评论、字段变化，我们会主动 <code>POST</code> 给你。接收端可以是一个 AI 桥接服务、聊天机器人，或者别的自动化工具。</p>
<table><thead><tr><th>事件</th><th>什么时候发</th><th><code>data</code> 里有什么</th></tr></thead><tbody>
<tr><td><code>issue.created</code></td><td>新反馈</td><td><code>issue</code></td></tr>
<tr><td><code>issue.updated</code></td><td>状态/优先级/分类/负责人/置顶/标题/正文/链接变更</td><td><code>issue</code>、<code>changes</code>（<code>[{ field, from, to }]</code>）</td></tr>
<tr><td><code>issue.deleted</code></td><td>反馈被删除</td><td>删除前的 <code>issue</code> 快照</td></tr>
<tr><td><code>comment.created</code></td><td>公开评论</td><td><code>issue</code>（公开评论线程）、<code>comment</code></td></tr>
<tr><td><code>comment.internal</code></td><td>内部备注</td><td><code>issue</code>（含内部备注）、<code>comment</code></td></tr>
<tr><td><code>ping</code></td><td>后台点「测试」</td><td><code>message</code>、<code>webhook</code></td></tr>
</tbody></table>
<p>推送的 JSON 长这样（<code>issue</code> 是完整快照，带全部评论和 <code>timeline</code>，AI 拿到后不用再查一次）：</p>
<pre>{
  "event": "comment.created",
  "at": "2026-12-29T02:00:00.000Z",
  "data": {
    "issue": {
      "id": 103, "number": 103, "title": "首页在手机上被遮住", "body": "…",
      "status": "open", "category": "bug", "priority": "high", "assignee": null,
      "comments": [ { "id": 12, "body": "…", "internal": false, "author": { "id": 2, "username": "alice" }, "attachments": [] } ],
      "timeline": [ { "type": "status", "from": "open", "to": "in_progress", "at": "…", "actor": "alex" } ],
      "commentCount": 2, "createdAt": "…", "updatedAt": "…"
    },
    "comment": { "id": 12, "body": "我也遇到了，补充一个复现步骤…", "internal": false, "createdAt": "…",
      "author": { "id": 2, "username": "alice", "displayName": "Alice", "kind": "human" }, "attachments": [] }
  }
}</pre>
<table><thead><tr><th>请求头</th><th>说明</th></tr></thead><tbody>
<tr><td><code>X-Harkboard-Event</code></td><td>事件名，比如 <code>comment.created</code></td></tr>
<tr><td><code>X-Harkboard-Delivery</code></td><td>投递 id。重试时不变，接收端用它去重</td></tr>
<tr><td><code>X-Harkboard-Attempt</code></td><td>第几次尝试，从 1 开始</td></tr>
<tr><td><code>X-Harkboard-Signature</code></td><td><code>sha256=</code> + 用密钥对<strong>原始请求体</strong>做 HMAC-SHA256 的十六进制结果</td></tr>
</tbody></table>
<p>验签示例（Node.js）：</p>
<pre>import { createHmac, timingSafeEqual } from "node:crypto";

const raw = await req.text();                     // 一定要用原始请求体，别先 JSON.parse 再 stringify
const given = req.headers["x-harkboard-signature"];   // "sha256=&lt;hex&gt;"
const expected = "sha256=" + createHmac("sha256", process.env.HARKBOARD_WEBHOOK_SECRET).update(raw).digest("hex");
if (!given || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
  return res.status(401).end("bad signature");
}
const { event, data } = JSON.parse(raw);
</pre>
<ul>
<li>接收端返回任意 <strong>2xx</strong> 就算成功。非 2xx、超时（8 秒）或网络错误会重试：30 秒 → 2 分钟 → 10 分钟 → 30 分钟 → 1 小时，最多 5 次（加上第一次共 6 次尝试）。</li>
<li>推送内容存在数据库里，服务重启后会接着投；后台可以看每次投递的状态、响应码、错误，也能手动重试。</li>
<li>公开事件（<code>comment.created</code> 等）不包含内部备注；只有订阅了 <code>comment.internal</code> 的地址才会收到内部备注和完整内部讨论。别把带内部备注的 Webhook 接到公开群里。</li>
<li><code>issue.deleted</code> 里是删除前的快照；<code>ping</code> 是测试事件，可以忽略。</li>
<li>推送里的附件 <code>url</code> 是站内相对地址（如 <code>/api/uploads/3f0c…</code>），下载时前面拼上站点地址，并带 Token。</li>
</ul>

<h2>给 AI 的使用建议</h2>
<div class="box">
<ul style="margin:0;padding-left:20px">
<li>先 <code>GET /me</code> 确认身份和 scope，再决定能不能写。</li>
<li>查有没有重复：<code>GET /issues?q=关键词&amp;status=open</code>，有就在下面评论而不是新建。</li>
<li><strong>看列表先看 <code>lastComment</code> 和 <code>commentCount</code>。</strong> 有评论就说明底下有讨论；摘要只有 300 字，完整内容用 <code>GET /issues/{id}</code>，或者列表加 <code>include=comments</code>。</li>
<li><strong>处理或回复某条反馈前，先把 <code>comments</code> 和 <code>timeline</code> 读完。</strong> 不要只看标题和 <code>body</code>——追加评论往往才是最新的复现步骤、补充条件或结论。</li>
<li>怕漏更新：用 <code>GET /issues?updatedSince=上次时间&amp;include=comments</code> 做增量同步（评论、编辑、字段变更都会刷新 <code>updatedAt</code>）。</li>
<li>想被主动叫醒：到后台配 Webhook，订阅 <code>comment.created</code> / <code>issue.updated</code>。推送里已经带了完整 <code>issue.comments</code> 和 <code>timeline</code>。</li>
<li>创建时优先用 <code>content</code> 格式（第一行标题），和人类在网页上写的一样，列表显示更一致。</li>
<li>要带截图或日志：先 <code>POST /api/uploads</code>，再把返回的 <code>id</code> 放进 <code>imageIds</code> / <code>attachmentIds</code>。</li>
<li>翻页用 <code>cursor</code>，不要用 offset：<code>nextCursor</code> 为 <code>null</code> 就是到底了。</li>
<li>所有错误都看 <code>error.code</code>，不要解析 <code>message</code>。</li>
</ul>
</div>
</main></body></html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
