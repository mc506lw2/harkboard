# 安全政策

## 报告漏洞

请不要通过公开 Issue 报告安全漏洞。请使用 GitHub 的[私密漏洞报告](https://github.com/mc506lw2/harkboard/security/advisories/new)（仓库 **Security → Report a vulnerability**），或直接联系维护者 [@mc506lw2](https://github.com/mc506lw2)。

报告里尽量包含：

- 受影响的版本或提交；
- 复现步骤或概念验证；
- 影响范围（例如未授权访问、权限提升、注入、数据泄露）；
- 如果方便，附上可能的修复建议。

我们会尽快确认收到，并在修复发布后致谢（如果你愿意）。

## 支持的版本

安全修复会合入 `main` 并随最新版本发布。请优先使用最新的发布版本或 `main` 分支。

## 部署安全建议

- 首次启动后立即确认管理员密码是强密码；不要把 `ADMIN_PASSWORD` 留成容易猜到的值。
- 生产环境显式设置固定的随机 `SESSION_SECRET`（例如 `openssl rand -hex 32`）。
- 把服务放在 HTTPS 反向代理之后，并让代理传递 `X-Forwarded-Proto: https`。
- 不要公开 `data/` 目录：里面有 SQLite 数据库、用户上传的附件和自动生成的 `.secret`。
- 定期备份 `data/` 并更新依赖。
- Webhook 接收端务必验证 `X-Harkboard-Signature`，并用恒定时间比较（例如 Node.js 的 `timingSafeEqual`）。
- 内置 AI Token 以 `nxs_` 开头，明文只显示一次；请按最小权限勾选 scope，怀疑泄露时及时吊销。
