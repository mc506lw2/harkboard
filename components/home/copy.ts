import type { Locale } from "@/lib/i18n-dict";

// 首页全部新增文案集中在这里，中英各一份，不影响后台的 i18n 词典。
// 首页原有可配置文案（标题、副标题、按钮、特性、页脚、统计开关）仍然来自站点设置。

export type HomeBoardCopy = {
  title: string;
  badge: string;
  newIssue: string;
  path: string;
  filters: { all: string; active: string; done: string };
  empty: string;
  latestComment: string;
  lockedTitle: string;
  lockedDesc: string;
  lockedCta: string;
};

export type HomeTourTab = {
  key: string;
  tab: string;
  lead: string;
  rest: string;
  highlights: { title: string; desc: string }[];
};

export type HomeMockCopy = {
  submit: {
    windowTitle: string;
    titleLabel: string;
    titleValue: string;
    bodyLabel: string;
    bodyValue: string;
    attachmentsLabel: string;
    dropText: string;
    file1Name: string;
    file1Size: string;
    file2Name: string;
    file2Size: string;
    cancel: string;
    send: string;
  };
  discuss: {
    windowTitle: string;
    status: string;
    category: string;
    timeline: string;
    comment1Author: string;
    comment1: string;
    file: string;
    comment2Author: string;
    comment2: string;
    internalLabel: string;
    internalText: string;
    inputPlaceholder: string;
    send: string;
  };
  ai: {
    windowTitle: string;
    badge: string;
    all: string;
    active: string;
    done: string;
    row1Title: string;
    row1Status: string;
    lastCommentPrefix: string;
    lastComment: string;
    row2Title: string;
    row2Status: string;
    row2Comment: string;
    codeGet: string;
    codeText: string;
  };
  push: {
    windowTitle: string;
    hookName: string;
    hookUrl: string;
    enabled: string;
    events: string[];
    heads: { event: string; status: string; response: string; attempts: string };
    deliveries: { event: string; id: string; code: string; attempts: string; note: string; ok: boolean }[];
    sig: string;
    okBadge: string;
    sigBadge: string;
  };
};

export type HomeCopy = {
  announceTag: string;
  announceText: string;
  board: HomeBoardCopy;
  capabilitiesTitle: string;
  capabilities: { title: string; desc: string }[];
  tour: { srTitle: string; navLabel: string; docsLink: string; tabs: HomeTourTab[] };
  mock: HomeMockCopy;
  dark: {
    title: string;
    desc: string;
    stats: {
      total: { label: string; hint: string };
      done: { label: string; hint: string };
      comments: { label: string; hint: string };
      active: { label: string; hint: string };
    };
  };
  recent: {
    title: string;
    desc: string;
    viewAll: string;
    empty: string;
    commentsLabel: string;
    pinned: string;
  };
  cta: { title: string; desc: string };
  footer: {
    exploreTitle: string;
    accountTitle: string;
    issues: string;
    newIssue: string;
    docs: string;
    webhookDocs: string;
    openapi: string;
    admin: string;
    login: string;
    register: string;
    rights: string;
  };
};

export const HOME_COPY: Record<Locale, HomeCopy> = {
  zh: {
    announceTag: "新功能",
    announceText: "AI 已能读懂评论区，Webhook 可以主动推送",
    board: {
      title: "反馈列表",
      badge: "AI 可读",
      newIssue: "新建反馈",
      path: "反馈列表",
      filters: { all: "全部", active: "进行中", done: "已完成" },
      empty: "这里暂时没有反馈",
      latestComment: "最新评论",
      lockedTitle: "反馈内容仅对成员可见",
      lockedDesc: "登录后就能查看全部反馈、参与讨论，或者提交一条新的反馈。",
      lockedCta: "去登录",
    },
    capabilitiesTitle: "平台能力",
    capabilities: [
      { title: "提交反馈", desc: "标题、说明、链接" },
      { title: "截图与附件", desc: "图片、视频、日志" },
      { title: "公开讨论", desc: "回复留在同一条线程" },
      { title: "状态流转", desc: "进度实时可见" },
      { title: "内部备注", desc: "仅管理员可见" },
      { title: "AI 接口", desc: "读完整评论线程" },
      { title: "Webhook", desc: "有新动态主动推送" },
      { title: "角色与 Token", desc: "两层权限控制" },
    ],
    tour: {
      srTitle: "一条反馈的完整旅程",
      navLabel: "反馈闭环",
      docsLink: "查看接口文档",
      tabs: [
        {
          key: "submit",
          tab: "提交反馈",
          lead: "把问题一次说清。",
          rest: "一句话标题、详细说明、相关链接，再加上截图或文件。点选、拖拽、粘贴都行，上传有进度，失败能重试。",
          highlights: [
            { title: "三种上传方式", desc: "点选、拖进窗口，或者直接粘贴截图。" },
            { title: "大文件也能传", desc: "图片、视频、音频、PDF、压缩包和日志文本。" },
          ],
        },
        {
          key: "discuss",
          tab: "讨论跟进",
          lead: "每条补充，都留在同一条线程上。",
          rest: "公开讨论、内部备注、状态变化和附件沿同一条线索沉淀。下次打开，上下文还在。",
          highlights: [
            { title: "公开与内部分开", desc: "内部备注仅管理员可见，不会出现在公开事件里。" },
            { title: "每一步都有记录", desc: "状态、优先级、分类、负责人和置顶都会写入时间线。" },
          ],
        },
        {
          key: "ai",
          tab: "AI 感知",
          lead: "AI 不再只看标题和正文。",
          rest: "列表自带最新评论预览；详情返回完整评论线程和时间线。用 updatedSince 做增量同步，追加的评论也不会漏。",
          highlights: [
            { title: "评论就在列表里", desc: "每条反馈带 lastComment 和评论数，一眼看见新讨论。" },
            { title: "增量同步", desc: "updatedSince + include=comments，只取上次之后的变化。" },
          ],
        },
        {
          key: "push",
          tab: "主动推送",
          lead: "有新动静，主动叫醒 AI。",
          rest: "新反馈、字段变更、删除、公开评论和内部备注都会触发 Webhook。推送里带着完整快照，签名可验，失败会重试。",
          highlights: [
            { title: "HMAC-SHA256 签名", desc: "每次请求带 X-Harkboard-Signature，接收端可以验真。" },
            { title: "失败不会丢", desc: "按退避间隔重试；服务重启后，未发完的投递继续发。" },
          ],
        },
      ],
    },
    mock: {
      submit: {
        windowTitle: "新建反馈",
        titleLabel: "标题",
        titleValue: "导出报告时偶尔会超时",
        bodyLabel: "说明",
        bodyValue: "导出超过 50 页的报告时，进度会停在 90% 左右。等一会儿会恢复，重试一次也正常。",
        attachmentsLabel: "图片与附件",
        dropText: "点击选择、拖进来，或粘贴截图",
        file1Name: "screenshot.png",
        file1Size: "2.1 MB",
        file2Name: "client.log",
        file2Size: "84 KB",
        cancel: "取消",
        send: "提交反馈",
      },
      discuss: {
        windowTitle: "反馈 #102 · 拖拽排序后，列表顺序会恢复原样",
        status: "处理中",
        category: "界面",
        timeline: "Alex 把状态改为「处理中」",
        comment1Author: "Mika",
        comment1: "复现步骤：在项目列表里把第二项拖到第五项，松手后顺序会恢复原样。",
        file: "before.png",
        comment2Author: "Harkboard",
        comment2: "已复现，正在排查拖拽排序的保存逻辑。",
        internalLabel: "内部备注 · 仅管理员可见",
        internalText: "可能是保存时用了旧索引，顺手检查一下批量移动。",
        inputPlaceholder: "补充信息、回复…",
        send: "发送",
      },
      ai: {
        windowTitle: "反馈列表",
        badge: "AI 可读",
        all: "全部",
        active: "进行中",
        done: "已完成",
        row1Title: "拖拽排序后，列表顺序会恢复原样",
        row1Status: "处理中",
        lastCommentPrefix: "最新评论",
        lastComment: "已复现，正在排查拖拽排序的保存逻辑。",
        row2Title: "导出报告时偶尔会超时",
        row2Status: "未处理",
        row2Comment: "补充：只在报告超过 50 页时出现，和网络无关。",
        codeGet: "GET",
        codeText:
          '{\n  "lastComment": {\n    "body": "已复现，正在排查…",\n    "bodyTruncated": false\n  },\n  "comments": [ … ],\n  "commentCount": 3\n}',
      },
      push: {
        windowTitle: "Webhook 推送",
        hookName: "AI 助手桥接",
        hookUrl: "https://your-ai-bridge.example/hooks/harkboard",
        enabled: "启用",
        events: ["issue.created", "issue.updated", "comment.created", "comment.internal"],
        heads: { event: "事件", status: "状态", response: "响应", attempts: "尝试" },
        deliveries: [
          { event: "comment.created", id: "#1041", code: "200", attempts: "1 / 6", note: "已送达", ok: true },
          { event: "issue.updated", id: "#1040", code: "200", attempts: "3 / 6", note: "重试后成功", ok: true },
          { event: "issue.created", id: "#1039", code: "200", attempts: "1 / 6", note: "已送达", ok: true },
        ],
        sig: "X-Harkboard-Signature: sha256=…",
        okBadge: "200 OK",
        sigBadge: "HMAC-SHA256",
      },
    },
    dark: {
      title: "每一条反馈，都值得被认真处理。",
      desc: "从提交、讨论到解决，把上下文留在一起，把进展摆到明面上。",
      stats: {
        total: { label: "累计反馈", hint: "从第一条到最新一条" },
        done: { label: "已完成", hint: "从提交到解决的闭环" },
        comments: { label: "公开讨论", hint: "补充信息留在同一条线程" },
        active: { label: "正在处理", hint: "每条进展都有迹可循" },
      },
    },
    recent: {
      title: "最近在讨论",
      desc: "来自 Harkboard 的最新反馈与讨论。",
      viewAll: "查看全部反馈",
      empty: "还没有反馈。第一条，可以从你开始。",
      commentsLabel: "条讨论",
      pinned: "置顶",
    },
    cta: {
      title: "有想法，就说出来。",
      desc: "让每一条反馈都被看见、被跟进，也成为下一次改进的开始。",
    },
    footer: {
      exploreTitle: "反馈中心",
      accountTitle: "集成与账户",
      issues: "查看反馈",
      newIssue: "提交反馈",
      docs: "接口文档",
      webhookDocs: "Webhook 推送",
      openapi: "OpenAPI 规范",
      admin: "后台管理",
      login: "登录",
      register: "注册账号",
      rights: "保留所有权利",
    },
  },
  en: {
    announceTag: "New",
    announceText: "AI now reads full comment threads. Webhooks push updates.",
    board: {
      title: "Feedback",
      badge: "AI-readable",
      newIssue: "New feedback",
      path: "Feedback",
      filters: { all: "All", active: "Active", done: "Done" },
      empty: "No feedback here yet",
      latestComment: "Latest comment",
      lockedTitle: "Feedback is visible to members only",
      lockedDesc: "Sign in to read all feedback, join the discussion, or submit a new issue.",
      lockedCta: "Sign in",
    },
    capabilitiesTitle: "Platform capabilities",
    capabilities: [
      { title: "Submit feedback", desc: "Title, details, links" },
      { title: "Screenshots & files", desc: "Images, video, logs" },
      { title: "Public discussion", desc: "Replies stay in the thread" },
      { title: "Status flow", desc: "Progress at a glance" },
      { title: "Internal notes", desc: "Visible to admins only" },
      { title: "AI API", desc: "Reads the whole thread" },
      { title: "Webhooks", desc: "Push updates proactively" },
      { title: "Roles & tokens", desc: "Two layers of access control" },
    ],
    tour: {
      srTitle: "The full journey of a feedback item",
      navLabel: "The loop",
      docsLink: "Read the API docs",
      tabs: [
        {
          key: "submit",
          tab: "Submit",
          lead: "Explain the problem once.",
          rest: "A one-line title, clear details, a relevant link, and screenshots or files. Pick, drag, or paste them in. Uploads show progress and can be retried.",
          highlights: [
            { title: "Three ways to attach", desc: "Pick a file, drop it into the window, or paste a screenshot." },
            { title: "Large files welcome", desc: "Images, video, audio, PDFs, archives, and log files." },
          ],
        },
        {
          key: "discuss",
          tab: "Discuss",
          lead: "Every follow-up stays in the same thread.",
          rest: "Public replies, internal notes, status changes, and attachments all live on one timeline. The whole context is still there next time.",
          highlights: [
            { title: "Public and internal apart", desc: "Internal notes are admin-only and never appear in public events." },
            { title: "Every step is recorded", desc: "Status, priority, category, assignee, and pinning all enter the timeline." },
          ],
        },
        {
          key: "ai",
          tab: "AI-aware",
          lead: "AI no longer sees just the title and body.",
          rest: "List items include a preview of the newest comment; details return the full comment thread and timeline. Use updatedSince to sync incrementally so follow-ups are never missed.",
          highlights: [
            { title: "Comments in the list", desc: "Every issue carries lastComment and a comment count." },
            { title: "Incremental sync", desc: "updatedSince + include=comments returns only what changed." },
          ],
        },
        {
          key: "push",
          tab: "Push",
          lead: "New activity wakes your AI up.",
          rest: "New issues, field changes, deletions, public comments, and internal notes all trigger a webhook. Each push carries a full snapshot, is signed, and retries on failure.",
          highlights: [
            { title: "HMAC-SHA256 signatures", desc: "Every request carries X-Harkboard-Signature so receivers can verify it." },
            { title: "No lost deliveries", desc: "Failed pushes back off and retry; unfinished deliveries resume after a restart." },
          ],
        },
      ],
    },
    mock: {
      submit: {
        windowTitle: "New feedback",
        titleLabel: "Title",
        titleValue: "Report exports sometimes time out",
        bodyLabel: "Details",
        bodyValue: "When exporting a report longer than 50 pages, progress stalls around 90%. Waiting a bit or retrying fixes it. The network is fine.",
        attachmentsLabel: "Images & files",
        dropText: "Pick a file, drop it here, or paste a screenshot",
        file1Name: "screenshot.png",
        file1Size: "2.1 MB",
        file2Name: "client.log",
        file2Size: "84 KB",
        cancel: "Cancel",
        send: "Submit feedback",
      },
      discuss: {
        windowTitle: "Feedback #102 · List order resets after drag-and-drop",
        status: "In progress",
        category: "UI",
        timeline: "Alex changed status to In progress",
        comment1Author: "Mika",
        comment1: "Steps: drag the second item to the fifth position in a project list. After releasing, the order snaps back.",
        file: "before.png",
        comment2Author: "Harkboard",
        comment2: "Reproduced. Looking into how drag order is persisted.",
        internalLabel: "Internal note · admins only",
        internalText: "Might be using a stale index when saving. Check bulk moves while we are here.",
        inputPlaceholder: "Add details or reply…",
        send: "Send",
      },
      ai: {
        windowTitle: "Feedback",
        badge: "AI-readable",
        all: "All",
        active: "Active",
        done: "Done",
        row1Title: "List order resets after drag-and-drop",
        row1Status: "In progress",
        lastCommentPrefix: "Latest comment",
        lastComment: "Reproduced. Looking into how drag order is persisted.",
        row2Title: "Report exports sometimes time out",
        row2Status: "Open",
        row2Comment: "More: only happens with reports over 50 pages, and it's not the network.",
        codeGet: "GET",
        codeText:
          '{\n  "lastComment": {\n    "body": "Reproduced. Looking\u2026",\n    "bodyTruncated": false\n  },\n  "comments": [ \u2026 ],\n  "commentCount": 3\n}',
      },
      push: {
        windowTitle: "Webhook pushes",
        hookName: "AI assistant bridge",
        hookUrl: "https://your-ai-bridge.example/hooks/harkboard",
        enabled: "Enabled",
        events: ["issue.created", "issue.updated", "comment.created", "comment.internal"],
        heads: { event: "Event", status: "Status", response: "Code", attempts: "Tries" },
        deliveries: [
          { event: "comment.created", id: "#1041", code: "200", attempts: "1 / 6", note: "Delivered", ok: true },
          { event: "issue.updated", id: "#1040", code: "200", attempts: "3 / 6", note: "Succeeded after retry", ok: true },
          { event: "issue.created", id: "#1039", code: "200", attempts: "1 / 6", note: "Delivered", ok: true },
        ],
        sig: "X-Harkboard-Signature: sha256=\u2026",
        okBadge: "200 OK",
        sigBadge: "HMAC-SHA256",
      },
    },
    dark: {
      title: "Every piece of feedback deserves a real look.",
      desc: "From submission to discussion to resolution, keep the context together and the progress out in the open.",
      stats: {
        total: { label: "Feedback received", hint: "From the first issue to the latest" },
        done: { label: "Completed", hint: "A full loop from submission to fix" },
        comments: { label: "Public comments", hint: "Details stay in the same thread" },
        active: { label: "In progress", hint: "Every step leaves a trace" },
      },
    },
    recent: {
      title: "Recently discussed",
      desc: "The latest feedback and discussion from Harkboard.",
      viewAll: "View all feedback",
      empty: "No feedback yet. The first one could be yours.",
      commentsLabel: "comments",
      pinned: "Pinned",
    },
    cta: {
      title: "Got an idea? Speak up.",
      desc: "Let every piece of feedback be seen and followed up. It might just be the start of the next improvement.",
    },
    footer: {
      exploreTitle: "Feedback center",
      accountTitle: "Developers & account",
      issues: "View feedback",
      newIssue: "Submit feedback",
      docs: "API docs",
      webhookDocs: "Webhook pushes",
      openapi: "OpenAPI spec",
      admin: "Admin",
      login: "Sign in",
      register: "Create account",
      rights: "All rights reserved",
    },
  },
};
