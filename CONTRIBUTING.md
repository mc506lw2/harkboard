# 参与贡献

感谢你愿意改进 Harkboard！无论是报告问题、补充文档、翻译，还是提交代码，都很有帮助。

## 开始之前

- 提 Bug 或功能建议前，先在 [GitHub Issues](https://github.com/mc506lw2/harkboard/issues) 搜一下有没有相同主题；有的话补充到已有讨论里。
- 安全漏洞请不要公开提交 Issue，按 [SECURITY.md](./SECURITY.md) 私下报告。
- 比较大的改动（新模块、数据结构变更、权限模型调整）建议先开 Issue 聊一下方向，再动手。

## 本地开发

需要 Node.js 22+ 和 pnpm。

```bash
corepack enable
pnpm install
pnpm dev        # http://localhost:4320
pnpm typecheck  # TypeScript 检查
pnpm build      # 生产构建
```

首次运行会自动创建 `data/` 并建库。想自定义初始管理员，可以在 `.env` 里设置 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD`。

## 提交 Pull Request

1. 从 `main` 拉一个分支，例如 `feat/due-date-filter` 或 `fix/palette-scroll-shift`。
2. 一个 PR 尽量只做一件事；改了界面请在描述里附上修改前后的截图，桌面和手机都看一下。
3. 提交前运行 `pnpm typecheck` 和 `pnpm build`，并手动走一遍改动涉及的页面。
4. 新增或修改界面文案时，请同时更新中文和英文（见 `lib/i18n-dict.ts` 与组件内的 `copy.ts` / `demo-copy.ts`）。
5. 不要把 `data/`、`.env`、日志、构建产物或部署压缩包提交进仓库。

提交信息建议使用 [Conventional Commits](https://www.conventionalcommits.org/)：`feat:`、`fix:`、`docs:`、`refactor:`、`chore:`。

## 可以贡献什么

- **报告问题**：附上版本或提交、部署方式、复现步骤和脱敏日志。
- **改进文档**：README、内置 API 文档（`app/api/docs/route.ts`）、OpenAPI 描述（`app/api/v1/openapi.json/route.ts`）。
- **翻译**：中英文文案校对与补充。
- **界面与体验**：欢迎提出能让反馈、讨论和跟进更顺手的小改动。
- **测试**：针对关键流程的回归测试。

## 行为准则

请保持友善和尊重。讨论问题时对事不对人，尊重不同背景和经验的贡献者。
