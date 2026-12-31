<div align="center">

<img src="./docs/logo.svg" width="96" height="96" alt="Harkboard logo">

# Harkboard

**An open-source feedback and discussion platform**

<p align="center">
  <a href="./README.md">简体中文</a> |
  <strong>English</strong>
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
  <a href="#screenshots">Screenshots</a> •
  <a href="#capabilities">Capabilities</a> •
  <a href="#quick-start">Quick start</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#development">Development</a> •
  <a href="#documentation">Documentation</a>
</p>

</div>

---

## 📝 Project Description

Harkboard is a self-hosted feedback and discussion platform that keeps your data in your own hands. It brings feedback scattered across chat groups, emails, and forms into one place, so users can follow progress and your team keeps the full context.

It fits product teams, open-source projects, and communities: users report bugs and share ideas, add details in public threads, and admins move each item forward with statuses, priorities, assignees, and internal notes. Everything runs on your own server — one container and one SQLite file is enough.

> [!NOTE]
> All feedback, users, and discussions shown in the screenshots are demo data.

---

<a id="screenshots"></a>

## Screenshots

Click any image to view it at full size.

| Home | Feedback list |
| --- | --- |
| [![Home: auto-playing demo, product tour, and recent discussions](docs/screenshots/home.jpg)](docs/screenshots/home.jpg) | [![Feedback list: status, category, priority, and latest comment preview](docs/screenshots/issues.jpg)](docs/screenshots/issues.jpg) |
| **Feedback detail** | **Site settings** |
| [![Feedback detail: body, discussion, internal notes, and properties](docs/screenshots/issue-detail.jpg)](docs/screenshots/issue-detail.jpg) | [![Site settings: grouped visual configuration for site, appearance, and more](docs/screenshots/settings.jpg)](docs/screenshots/settings.jpg) |

---

<a id="capabilities"></a>

## Capabilities

| Area | What you can do |
| --- | --- |
| Feedback & discussion | Title and description in one place, with links and image, video, audio, or file attachments; categories, priorities, assignees, and pinning; a status flow of Open → In progress → Waiting → Done / Closed with a recorded history for every change; public threads plus admin-only internal notes |
| Access & accounts | Open registration, invite-code registration, or admin-created accounts; OAuth2 login (authorization code + PKCE); four system roles plus custom roles and 26 granular permissions; login rate limiting, session management, and an audit log |
| AI accounts & API | Give each AI assistant its own bot account and scoped Bearer token; create and update feedback and comments, and upload attachments through the REST API; list responses include a latest-comment preview and comment count, with `updatedSince` for incremental sync; OpenAPI 3.1 and an in-app docs page are included |
| Webhooks | Pushes for new feedback, field changes, deletions, public comments, and internal notes; HMAC-SHA256 signatures, exponential backoff retries, and delivery resumption after restarts; inspect deliveries and retry manually in the dashboard |
| Interface & experience | Animated auto demo and scroll-driven product tour on the home page; Chinese and English with per-string overrides in the dashboard; light, dark, and system themes; a ⌘K / Ctrl+K command palette and `/` quick search; responsive on desktop and mobile, respectful of `prefers-reduced-motion` |
| Site administration | Visual site settings with grouped cards, a two-column layout on wide screens, collapsible advanced fields, a sticky save bar, unsaved-change warnings, and undo; the dashboard also covers an overview, users, roles, AI accounts, webhooks, translations, and the audit log |

### Endpoints and events

| Endpoint | Description |
| --- | --- |
| `GET /api/v1/me` | Account, role, permissions, and active tokens for the current token |
| `GET` / `POST /api/v1/issues` | List or create feedback; filtering by status, category, priority, keyword, author, and time, with cursor pagination |
| `GET` / `PATCH /api/v1/issues/{id}` | Read an item with its comments and timeline, or update status, priority, category, assignee, and other fields |
| `GET` / `POST /api/v1/issues/{id}/comments` | Read or post comments |
| `POST /api/uploads` | Upload attachments (multipart) |
| Authentication | `Authorization: Bearer nxs_…`; both the account's role permissions and the token's scopes must allow the request |
| Webhook events | `issue.created`, `issue.updated`, `issue.deleted`, `comment.created`, `comment.internal`, plus `ping` for testing |
| Webhook headers | `X-Harkboard-Event`, `X-Harkboard-Delivery`, `X-Harkboard-Attempt`, `X-Harkboard-Signature` |

Every webhook is a `POST` with a JSON body of `{ event, at, data }`, where `issue` is a full snapshot including comments and timeline. `X-Harkboard-Delivery` stays stable across retries so receivers can deduplicate; `X-Harkboard-Signature` is `sha256=` followed by the HMAC-SHA256 of the raw request body using that endpoint's secret. Any 2xx response counts as success; otherwise deliveries retry after 30 seconds → 2 minutes → 10 minutes → 30 minutes → 1 hour, up to 5 times.

---

<a id="quick-start"></a>

## Quick Start

### Run with Docker Compose

```bash
git clone https://github.com/mc506lw2/harkboard.git
cd harkboard
cp .env.example .env
# Edit .env and set ADMIN_PASSWORD; leave it blank to have one generated
docker compose up -d --build
```

Open [http://localhost:4310](http://localhost:4310) and sign in with the admin account from `.env`. If the password is left blank, a random one is generated on first start and printed to the logs once:

```bash
docker compose logs feedback | grep "初始密码"
```

Site data lives in `./data` and survives container rebuilds.

### Complete your first feedback loop

1. Sign in, open **Feedback**, and choose **New feedback** to report a problem or share an idea.
2. Open an item: change its status, priority, category, and assignee on the right; reply in **Discussion**, or add an admin-only **Internal note**.
3. Admins can open **Dashboard → Site settings** to change the site name, logo, footer, brand color, default language, and registration mode.
4. Want an AI assistant in the loop? Create a bot account and token under **Dashboard → AI accounts & tokens**, then add a receiver under **Dashboard → Webhooks** and pick the events it should get.

Call the API with that token:

```bash
curl -H "Authorization: Bearer nxs_..." https://YOUR_SITE/api/v1/me
```

---

<a id="deployment"></a>

## Deployment

### Docker Compose

The repository's [compose.yml](./compose.yml) builds and runs a single instance: the SQLite database, uploaded attachments, and session secret all live in the mounted `./data` directory.

```bash
docker compose up -d --build     # build and start
docker compose logs -f feedback  # follow logs
docker compose ps                # check status
```

### Environment variables

| Variable | Description |
| --- | --- |
| `BIND_PORT` | Host port, default `4310` |
| `DATA_DIR` | Data directory; fixed to `/data` inside the Compose container |
| `SESSION_SECRET` | Session signing secret; auto-generated to `data/.secret` when unset. Set a fixed value in production |
| `ADMIN_USERNAME` | Initial admin username, default `admin` |
| `ADMIN_PASSWORD` | Initial admin password; when blank, a random password is generated on first start and printed once |
| `WEBHOOK_TIMEOUT_MS` | Optional. Timeout for a single webhook request, default `8000` |
| `WEBHOOK_RETRY_DELAYS_MS` | Optional. Comma-separated webhook retry delays in milliseconds, default `30000,120000,600000,1800000,3600000` |
| `SERVER_ACTION_ORIGINS` | Optional. Comma-separated origins allowed for Server Actions when a reverse proxy makes the Origin differ from the upstream Host |

Compose passes the variables above from `.env` into the container; when using `docker run`, pass them with `-e` yourself.

### Data and backups

`./data` holds the SQLite database (`harkboard.db`), uploaded attachments (`uploads/`), and the generated session secret (`.secret`). To back it up, stop the container and copy the whole directory:

```bash
docker compose stop
cp -a data ~/backups/harkboard-$(date +%Y%m%d-%H%M%S)
docker compose start
```

Back up before upgrading as well, then pull the new source and rebuild:

```bash
git pull
docker compose up -d --build
```

Database migrations run automatically at startup.

### HTTPS and OAuth2

When Harkboard runs behind an HTTPS reverse proxy, make the proxy pass `X-Forwarded-Proto: https`; session cookies will then be marked `Secure`.

Configure OAuth2 under **Dashboard → Site settings → OAuth2 login**: authorization URL, token URL, UserInfo URL, Client ID / Secret, and scopes. The callback URL is `{site URL}/api/auth/oauth/callback`; when left blank it is derived from the current host. The login mode can be switched between password only, password + OAuth2, and OAuth2 only.

On the first OAuth2 login, Harkboard looks up an account already linked by subject ID, then tries to match an existing account by username (which must not be linked yet), and finally creates a regular member account if that is enabled. UserInfo defaults to the OIDC fields `sub`, `preferred_username`, `name`, `email`, and `picture`; different field names (including nested paths like `a.b`) can be configured in the dashboard.

---

<a id="development"></a>

## Development

Harkboard uses Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, and Radix UI, with better-sqlite3 + Drizzle ORM for persistence and anime.js for the home page motion.

You need Node.js 22+ and pnpm (the repository pins a pnpm version; run `corepack enable` if needed).

```bash
pnpm install
pnpm dev        # http://localhost:4320
pnpm typecheck  # TypeScript checks
pnpm build      # production build (standalone)
pnpm start      # serve the build on port 4310
```

The first run creates `data/` and initializes the database. No environment variables are required locally; to choose the initial admin account, set `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env`. `next.config.ts` accepts `NEXT_DIST_DIR` to use a different build directory, which helps when running several dev servers side by side.

| Directory | Responsibility |
| --- | --- |
| `app/` | Pages, layouts, and API routes; `app/api/v1` is the public API and `app/api/docs` is the built-in docs page |
| `actions/` | Server Actions for auth, feedback, comments, users, roles, settings, and webhooks |
| `components/` | UI components, home page motion, and shared overlays such as the command palette and lightbox |
| `lib/` | Database schema and migrations, auth and rate limiting, site settings, webhook delivery, i18n, and API helpers |
| `docs/` | Logo and README screenshots |
| `public/` | Static assets |

---

<a id="documentation"></a>

## Documentation and Community

| Resource | Link |
| --- | --- |
| REST API docs | Available at `/api/docs` once deployed; includes fields, examples, and webhook verification code |
| OpenAPI 3.1 | `GET /api/v1/openapi.json` |
| Bugs and feature requests | [GitHub Issues](https://github.com/mc506lw2/harkboard/issues) |
| Contributing | [CONTRIBUTING.md](./CONTRIBUTING.md) |
| Security reports | Follow [SECURITY.md](./SECURITY.md) and report privately; please do not open a public issue |

When reporting a problem, include the version, deployment method, reproduction steps, and redacted logs. Contributions to docs, translations, interface improvements, and focused regression tests are welcome.

---

## 📜 License

Released under the [MIT License](./LICENSE).

---

## 🌟 Star History

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=mc506lw2/harkboard&type=Date)](https://star-history.com/#mc506lw2/harkboard&Date)

</div>

---

<div align="center">

### 💖 Thank you for using Harkboard

If this project helps you, please consider giving it a ⭐️ Star!

**[GitHub Issues](https://github.com/mc506lw2/harkboard/issues)** • **[Contributing](./CONTRIBUTING.md)** • **[Releases](https://github.com/mc506lw2/harkboard/releases)**

<sub>Built with ❤️ by Harkboard contributors</sub>

</div>
