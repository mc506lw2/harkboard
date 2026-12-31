<div align="center">

<img src="./docs/logo.svg" width="96" height="96" alt="Harkboard logo">

# Harkboard

**开源的用户反馈与讨论平台**

<p align="center">
  <strong>简体中文</strong> |
  <a href="./README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/mc506lw2/harkboard/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/mc506lw2/harkboard?color=brightgreen" alt="license">
  </a><!--
  --><a href="https://github.com/mc506lw2/harkboard/releases/latest">
    <img src="https://img.shields.io/github/v/release/mc506lw2/harkboard?color=brightgreen&include_prereleases" alt="release">
  </a><!--
  --><a href="./compose.yml">
    <img src="https://img.shields.io/badge/docker-compose-blue" alt="docker compose">
  </a><!--
  --><a href="https://nextjs.org">
    <img src="https://img.shields.io/badge/Next.js-15-black" alt="Next.js 15">
  </a>
</p>

<p align="center">
  <a href="#screenshots">项目截图</a> •
  <a href="#capabilities">核心能力</a> •
  <a href="#quick-start">快速开始</a> •
  <a href="#deployment">部署运维</a> •
  <a href="#development">开发扩展</a> •
  <a href="#documentation">文档社区</a>
</p>

</div>

---

## 📝 项目说明

Harkboard 是一个可以自己部署、自己掌控数据的用户反馈与讨论平台。把散落在群聊、邮件和表单里的反馈收进同一个地方，让用户看到进展，让团队留住上下文。

它适合产品团队、开源项目和社区：用户提交 Bug 和新想法，在公开讨论里补充信息，管理员用状态、优先级、负责人和内部备注推进处理。所有数据都保存在你自己的服务器上，一个容器加一个 SQLite 文件就能跑起来。

> [!NOTE]
> 截图中的反馈、用户与讨论均为演示数据。

---

<a id="screenshots"></a>

## 项目截图

点击图片可查看原图。

| 首页 | 反馈列表 |
| --- | --- |
| [![首页：自动演示、产品分镜与最近讨论](docs/screenshots/home.jpg)](docs/screenshots/home.jpg) | [![反馈列表：状态、分类、优先级与最新评论预览](docs/screenshots/issues.jpg)](docs/screenshots/issues.jpg) |
| **反馈详情** | **站点设置** |
| [![反馈详情：正文、讨论、内部备注与属性栏](docs/screenshots/issue-detail.jpg)](docs/screenshots/issue-detail.jpg) | [![站点设置：站点、外观与分组的可视化配置](docs/screenshots/settings.jpg)](docs/screenshots/settings.jpg) |

---

<a id="capabilities"></a>

## 核心能力

| 方向 | 可以做什么 |
| --- | --- |
| 反馈与讨论 | 标题与说明合一，支持链接、图片、视频、音频和文件附件；分类、优先级、指派、置顶；状态流为未处理 → 处理中 → 等待反馈 → 完成 / 关闭，每次变更都有记录；公开讨论之外还能写仅管理员可见的内部备注 |
| 访问与账号 | 自由注册、密令注册或管理员建号；OAuth2 登录（授权码 + PKCE）；4 个系统角色与自定义角色，26 个细粒度权限点；登录限流、会话管理和审计日志 |
| AI 账号与 API | 为 AI 助手创建独立的 bot 账号和 Bearer Token，按 scope 授权；REST API 可读写反馈与评论、上传附件；列表自带最新评论预览和评论数，支持 `updatedSince` 增量同步；提供 OpenAPI 3.1 与站内文档页 |
| Webhook 推送 | 新反馈、字段变更、删除、公开评论、内部备注都会主动推送；HMAC-SHA256 签名，失败按退避间隔重试，服务重启后继续投递；后台可以查看投递记录并手动重试 |
| 界面与体验 | 首页自动演示与滚动分镜；中英双语，后台可覆盖任意文案；浅色 / 深色 / 跟随系统；⌘K / Ctrl+K 命令面板与 `/` 快速搜索；适配桌面与手机，尊重 `prefers-reduced-motion` |
| 站点管理 | 可视化站点设置：分组卡片、宽屏双列、折叠高级项、贴底保存栏、未保存提示与撤销；后台还包括概览、用户、角色、AI 账号、Webhook、翻译与审计日志 |

### 接口与事件

| 接口 | 说明 |
| --- | --- |
| `GET /api/v1/me` | 当前 Token 对应的账号、角色、权限与有效 Token |
| `GET` / `POST /api/v1/issues` | 列出或创建反馈；列表支持状态、分类、优先级、关键词、作者、时间和游标分页 |
| `GET` / `PATCH /api/v1/issues/{id}` | 读取反馈详情（含评论与时间线），或修改状态、优先级、分类、负责人等字段 |
| `GET` / `POST /api/v1/issues/{id}/comments` | 读取或发表评论 |
| `POST /api/uploads` | 上传附件（multipart） |
| 鉴权 | `Authorization: Bearer nxs_…`；账号的角色权限和 Token 的 scope 需要同时满足 |
| Webhook 事件 | `issue.created`、`issue.updated`、`issue.deleted`、`comment.created`、`comment.internal`，以及测试用的 `ping` |
| Webhook 请求头 | `X-Harkboard-Event`、`X-Harkboard-Delivery`、`X-Harkboard-Attempt`、`X-Harkboard-Signature` |

Webhook 推送体统一为 `POST` JSON `{ event, at, data }`，其中 `issue` 是包含评论与时间线的完整快照。`X-Harkboard-Delivery` 在重试时保持不变，接收端可以用它去重；`X-Harkboard-Signature` 是用该地址的密钥对原始请求体计算的 `sha256=` + HMAC-SHA256。接收端返回 2xx 即成功，否则按 30 秒 → 2 分钟 → 10 分钟 → 30 分钟 → 1 小时重试，最多 5 次。

---

<a id="quick-start"></a>

## 快速开始

### 使用 Docker Compose 启动

```bash
git clone https://github.com/mc506lw2/harkboard.git
cd harkboard
cp .env.example .env
# 打开 .env，把 ADMIN_PASSWORD 改成自己的密码；留空会随机生成
docker compose up -d --build
```

打开 [http://localhost:4310](http://localhost:4310)，用 `.env` 里的管理员账号登录。密码留空时，首次启动会随机生成并在日志里打印一次：

```bash
docker compose logs feedback | grep "初始密码"
```

站点数据保存在 `./data`，容器重建也不会丢。

### 完成第一轮反馈闭环

1. 登录后进入「反馈」，点「新建反馈」，写下遇到的问题或想法。
2. 打开一条反馈：在右侧修改状态、优先级、分类和负责人；在「讨论」里回复，或添加仅管理员可见的「内部备注」。
3. 管理员进入「后台 → 站点设置」，修改站点名称、Logo、页脚、主题色、默认语言和注册方式。
4. 想让 AI 助手参与？在「后台 → AI 账号 & Token」创建一个 bot 账号并生成 Token，再到「后台 → Webhook 推送」添加接收地址并勾选事件。

用 Token 调用一次接口：

```bash
curl -H "Authorization: Bearer nxs_..." https://YOUR_SITE/api/v1/me
```

---

<a id="deployment"></a>

## 部署与运维

### Docker Compose

仓库里的 [compose.yml](./compose.yml) 会构建并启动一个单实例：SQLite 数据库、上传的附件和会话密钥都放在挂载的 `./data` 目录。

```bash
docker compose up -d --build     # 构建并启动
docker compose logs -f feedback  # 查看日志
docker compose ps                # 查看状态
```

### 环境变量

| 变量 | 说明 |
| --- | --- |
| `BIND_PORT` | 宿主机端口，默认 `4310` |
| `DATA_DIR` | 数据目录；Compose 容器内固定为 `/data` |
| `SESSION_SECRET` | 会话签名密钥；不设置会自动生成到 `data/.secret`，生产环境建议固定 |
| `ADMIN_USERNAME` | 初始管理员用户名，默认 `admin` |
| `ADMIN_PASSWORD` | 初始管理员密码；留空时首次启动随机生成并打印一次 |
| `WEBHOOK_TIMEOUT_MS` | 可选。单次 Webhook 请求超时，默认 `8000` |
| `WEBHOOK_RETRY_DELAYS_MS` | 可选。Webhook 重试间隔（毫秒，逗号分隔），默认 `30000,120000,600000,1800000,3600000` |
| `SERVER_ACTION_ORIGINS` | 可选。反向代理后 Origin 与回源 Host 不同时，放行给 Server Action 的域名（逗号分隔） |

Compose 会把 `.env` 中的上述变量注入容器；直接 `docker run` 时请自行通过 `-e` 传入。

### 数据与备份

`./data` 目录包含 SQLite 数据库（`harkboard.db`）、上传的附件（`uploads/`）和自动生成的会话密钥（`.secret`）。备份时先停止容器，再复制整个目录：

```bash
docker compose stop
cp -a data ~/backups/harkboard-$(date +%Y%m%d-%H%M%S)
docker compose start
```

升级前也建议先备份，然后拉取新代码重新构建：

```bash
git pull
docker compose up -d --build
```

数据库结构会在启动时自动迁移。

### HTTPS 与 OAuth2

把 Harkboard 放在 HTTPS 反向代理之后时，请让代理传递 `X-Forwarded-Proto: https`，会话 Cookie 会自动带上 `Secure`。

OAuth2 登录在「后台 → 站点设置 → OAuth2 登录」配置：授权地址、Token 地址、UserInfo 地址、Client ID / Secret 和 Scope。回调地址是 `{站点地址}/api/auth/oauth/callback`，留空时按当前访问域名自动生成。登录方式可切换为「仅账号密码 / 账号密码 + OAuth2 / 仅 OAuth2」。

首次 OAuth2 登录会先按身份 ID 查找已绑定账号，再尝试按用户名匹配已有账号（该账号必须尚未绑定），最后按设置自动创建普通成员账号。UserInfo 默认读取 OIDC 字段：`sub`、`preferred_username`、`name`、`email`、`picture`；字段不一样可以在后台修改，支持 `a.b` 这种嵌套路径。

---

<a id="development"></a>

## 开发与扩展

项目使用 Next.js 15（App Router）、React 19、TypeScript、Tailwind CSS 4、Radix UI，数据层是 better-sqlite3 + Drizzle ORM，首页动效使用 anime.js。

需要 Node.js 22+ 和 pnpm（仓库已声明 pnpm 版本，可用 `corepack enable` 启用）。

```bash
pnpm install
pnpm dev        # http://localhost:4320
pnpm typecheck  # TypeScript 检查
pnpm build      # 生产构建（standalone）
pnpm start      # 启动构建产物，端口 4310
```

首次运行会自动创建 `data/` 并建库。本地默认不需要配置任何环境变量；要改初始管理员，可在 `.env` 里设置 `ADMIN_USERNAME` / `ADMIN_PASSWORD`。`next.config.ts` 支持用 `NEXT_DIST_DIR` 指定别的构建目录，方便并行起多个开发服务器。

| 目录 | 职责 |
| --- | --- |
| `app/` | 页面、布局与 API 路由；`app/api/v1` 为开放 API，`app/api/docs` 为内置文档页 |
| `actions/` | Server Actions：登录注册、反馈、评论、用户、角色、设置和 Webhook 等写操作 |
| `components/` | UI 组件、首页动效，以及命令面板、图片 Lightbox 等共享弹层 |
| `lib/` | 数据库结构与迁移、鉴权限流、站点设置、Webhook 投递、i18n 和开放 API 辅助 |
| `docs/` | Logo 与 README 截图 |
| `public/` | 静态资源 |

---

<a id="documentation"></a>

## 文档与社区

| 资源 | 入口 |
| --- | --- |
| REST API 文档 | 部署后访问 `/api/docs`，包含字段说明、示例和 Webhook 验签代码 |
| OpenAPI 3.1 | `GET /api/v1/openapi.json` |
| 问题与功能建议 | [GitHub Issues](https://github.com/mc506lw2/harkboard/issues) |
| 参与贡献 | [CONTRIBUTING.md](./CONTRIBUTING.md) |
| 安全漏洞 | 按 [SECURITY.md](./SECURITY.md) 私下报告，请不要公开提交 Issue |

反馈问题时请附上版本、部署方式、复现步骤和脱敏日志。欢迎贡献文档、翻译、界面改进和针对性的回归测试。

---

## 📜 许可证

本项目采用 [MIT License](./LICENSE) 开源。

---

## 🌟 Star History

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=mc506lw2/harkboard&type=Date)](https://star-history.com/#mc506lw2/harkboard&Date)

</div>

---

<div align="center">

### 💖 感谢使用 Harkboard

如果这个项目对你有帮助，欢迎给一个 ⭐️ Star！

**[GitHub Issues](https://github.com/mc506lw2/harkboard/issues)** • **[参与贡献](./CONTRIBUTING.md)** • **[最新发布](https://github.com/mc506lw2/harkboard/releases)**

<sub>Built with ❤️ by Harkboard contributors</sub>

</div>
