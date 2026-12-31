import type { Locale } from "@/lib/i18n-dict";

// 首屏与产品分镜里的演示文案。界面结构照着真实的 /issues、/issues/new、
// /issues/[id]、/admin/webhooks 来做；内容是产品演示用的示例，不是线上真实数据。

export type DemoRowStatus = "progress" | "open" | "done";
export type DemoRowTone = "green" | "blue" | "amber" | "violet";

export type HeroDemoCopy = {
  demoTag: string;
  steps: { list: string; detail: string; ai: string; done: string };
  controls: { pause: string; play: string; replay: string; progress: string };
  ariaSummary: string;
  list: {
    title: string;
    subtitle: string;
    newIssue: string;
    filters: { all: string; mine: string; assigned: string; category: string; priority: string; search: string };
    totalPrefix: string;
    totalSuffix: string;
    statuses: Record<"open" | "progress" | "waiting" | "done" | "closed", string>;
    priorityHigh: string;
    rows: {
      id: number;
      title: string;
      status: DemoRowStatus;
      category: string;
      body: string;
      author: string;
      time: string;
      avatar: string;
      tone: DemoRowTone;
      priority?: "high";
      attachments: number;
      comments: number;
    }[];
  };
  detail: {
    back: string;
    statusProgress: string;
    statusDone: string;
    title: string;
    body: string;
    author: string;
    submitted: string;
    discussion: string;
    comment1Author: string;
    comment1: string;
    file: string;
    newCommentAuthor: string;
    newCommentText: string;
    composerPlaceholder: string;
    attach: string;
    internal: string;
    send: string;
    propsTitle: string;
    priorityLabel: string;
    priorityValue: string;
    categoryLabel: string;
    categoryValue: string;
    assigneeLabel: string;
    assigneeValue: string;
    pin: string;
    remove: string;
  };
  ai: {
    title: string;
    via: string;
    event: string;
    delivered: string;
    loading: string;
    resultTitle: string;
    resultLead: string;
    quote: string;
    chips: string[];
    footnote: string;
  };
  push: { toastTitle: string; toastDesc: string; toastCode: string };
};

export const HERO_DEMO_COPY: Record<Locale, HeroDemoCopy> = {
  zh: {
    demoTag: "演示",
    steps: { list: "打开列表", detail: "追加评论", ai: "AI 读到新评论", done: "状态更新并推送" },
    controls: { pause: "暂停演示", play: "继续演示", replay: "重播演示", progress: "演示进度" },
    ariaSummary:
      "产品演示：在反馈列表中点开一条反馈，在讨论区追加一条评论；AI 助手通过 Webhook 读到这条新评论；状态更新为已完成后，issue.updated 事件推送给 AI 助手。",
    list: {
      title: "反馈",
      subtitle: "发现问题就在这里提，我们会跟进每一条。",
      newIssue: "新建反馈",
      filters: { all: "全部", mine: "我提交的", assigned: "指派给我", category: "分类", priority: "优先级", search: "搜索" },
      totalPrefix: "共 ",
      totalSuffix: " 条",
      statuses: { open: "未处理", progress: "处理中", waiting: "等待反馈", done: "已完成", closed: "关闭" },
      priorityHigh: "高",
      rows: [
        {
          id: 102,
          title: "拖拽排序后，列表顺序会恢复原样",
          status: "progress",
          category: "界面",
          body: "在项目列表里把第二项拖到第五项，松手后顺序又跳回原来的位置。",
          author: "Mika",
          time: "6 天前",
          avatar: "M",
          tone: "green",
          attachments: 1,
          comments: 3,
        },
        {
          id: 101,
          title: "导出报告时偶尔会超时",
          status: "open",
          category: "Bug",
          body: "导出超过 50 页的报告时，进度会停在 90% 左右，重试一次就正常了。",
          author: "Kai",
          time: "2026-12-26",
          avatar: "K",
          tone: "blue",
          priority: "high",
          attachments: 0,
          comments: 1,
        },
        {
          id: 100,
          title: "希望支持按截止日期筛选",
          status: "done",
          category: "新功能",
          body: "已经加上截止日期筛选，也可以按最近到期排序了。",
          author: "Alex",
          time: "2026-12-24",
          avatar: "A",
          tone: "amber",
          attachments: 0,
          comments: 2,
        },
        {
          id: 99,
          title: "暗色模式下的按钮看不清",
          status: "open",
          category: "界面",
          body: "在深色主题下，次要按钮的边框和背景几乎融在一起。",
          author: "Lin",
          time: "2026-12-23",
          avatar: "L",
          tone: "violet",
          attachments: 1,
          comments: 0,
        },
      ],
    },
    detail: {
      back: "返回列表",
      statusProgress: "处理中",
      statusDone: "已完成",
      title: "拖拽排序后，列表顺序会恢复原样",
      body: "在项目列表里把第二项拖到第五项，松手后顺序又跳回原来的位置。",
      author: "Mika",
      submitted: "提交于 6 天前",
      discussion: "讨论",
      comment1Author: "Mika",
      comment1: "补充：列表超过 20 项时更容易出现，刷新页面后就会恢复。",
      file: "before.png",
      newCommentAuthor: "Alex",
      newCommentText: "补充：打开筛选后更容易复现，清空筛选会好一些。",
      composerPlaceholder: "补充信息、回复…",
      attach: "添加附件",
      internal: "内部备注",
      send: "发送",
      propsTitle: "属性",
      priorityLabel: "优先级",
      priorityValue: "普通",
      categoryLabel: "分类",
      categoryValue: "界面",
      assigneeLabel: "指派给",
      assigneeValue: "未指派",
      pin: "置顶",
      remove: "删除",
    },
    ai: {
      title: "AI 助手",
      via: "通过 Webhook 接入",
      event: "comment.created",
      delivered: "已送达",
      loading: "正在读取评论线程…",
      resultTitle: "读到了一条新评论",
      resultLead: "最新评论：打开筛选后更容易复现，清空筛选会好一些。",
      quote: "补充：打开筛选后更容易复现，清空筛选会好一些。",
      chips: ["lastComment", "comments[]", "timeline[]"],
      footnote: "完整上下文已同步",
    },
    push: {
      toastTitle: "issue.updated 已推送",
      toastDesc: "AI 助手已收到状态变更",
      toastCode: "200",
    },
  },
  en: {
    demoTag: "Demo",
    steps: { list: "Open the list", detail: "Add a follow-up", ai: "AI reads the comment", done: "Status update pushed" },
    controls: { pause: "Pause demo", play: "Resume demo", replay: "Replay demo", progress: "Demo progress" },
    ariaSummary:
      "Product demo: open a feedback item from the list and add a follow-up comment in the discussion; an AI assistant receives the new comment through a webhook; after the status changes to Done, an issue.updated event is pushed to the AI assistant.",
    list: {
      title: "Feedback",
      subtitle: "Found a problem? Report it here. We follow up on every item.",
      newIssue: "New feedback",
      filters: { all: "All", mine: "Mine", assigned: "Assigned to me", category: "Category", priority: "Priority", search: "Search" },
      totalPrefix: "",
      totalSuffix: " total",
      statuses: { open: "Open", progress: "In progress", waiting: "Waiting", done: "Done", closed: "Closed" },
      priorityHigh: "High",
      rows: [
        {
          id: 102,
          title: "List order resets after drag-and-drop",
          status: "progress",
          category: "UI",
          body: "Drag the second item to the fifth position in a project list, and it snaps back as soon as you let go.",
          author: "Mika",
          time: "6 days ago",
          avatar: "M",
          tone: "green",
          attachments: 1,
          comments: 3,
        },
        {
          id: 101,
          title: "Report exports sometimes time out",
          status: "open",
          category: "Bug",
          body: "When exporting a report longer than 50 pages, progress stalls around 90%. Retrying usually fixes it.",
          author: "Kai",
          time: "2026-12-26",
          avatar: "K",
          tone: "blue",
          priority: "high",
          attachments: 0,
          comments: 1,
        },
        {
          id: 100,
          title: "Filter by due date",
          status: "done",
          category: "Feature",
          body: "Due-date filtering is now available, and you can sort by what's due soonest.",
          author: "Alex",
          time: "2026-12-24",
          avatar: "A",
          tone: "amber",
          attachments: 0,
          comments: 2,
        },
        {
          id: 99,
          title: "Low-contrast buttons in dark mode",
          status: "open",
          category: "UI",
          body: "In the dark theme, the border and background of secondary buttons almost blend together.",
          author: "Lin",
          time: "2026-12-23",
          avatar: "L",
          tone: "violet",
          attachments: 1,
          comments: 0,
        },
      ],
    },
    detail: {
      back: "Back to list",
      statusProgress: "In progress",
      statusDone: "Done",
      title: "List order resets after drag-and-drop",
      body: "Drag the second item to the fifth position in a project list, and it snaps back as soon as you let go.",
      author: "Mika",
      submitted: "submitted 6 days ago",
      discussion: "Discussion",
      comment1Author: "Mika",
      comment1: "More: it's more likely with lists over 20 items, and reloading the page fixes it.",
      file: "before.png",
      newCommentAuthor: "Alex",
      newCommentText: "More: I can reproduce it more easily with a filter applied; clearing the filter helps.",
      composerPlaceholder: "Add details or reply…",
      attach: "Add attachment",
      internal: "Internal note",
      send: "Send",
      propsTitle: "Properties",
      priorityLabel: "Priority",
      priorityValue: "Normal",
      categoryLabel: "Category",
      categoryValue: "UI",
      assigneeLabel: "Assignee",
      assigneeValue: "Unassigned",
      pin: "Pin",
      remove: "Delete",
    },
    ai: {
      title: "AI assistant",
      via: "Connected via webhook",
      event: "comment.created",
      delivered: "Delivered",
      loading: "Reading the comment thread…",
      resultTitle: "Read a new comment",
      resultLead: "Latest comment: I can reproduce it more easily with a filter applied; clearing the filter helps.",
      quote: "More: I can reproduce it more easily with a filter applied; clearing the filter helps.",
      chips: ["lastComment", "comments[]", "timeline[]"],
      footnote: "Full context synced",
    },
    push: {
      toastTitle: "issue.updated delivered",
      toastDesc: "The AI assistant received the status change",
      toastCode: "200",
    },
  },
};

// —— 产品分镜用的文案（提交、讨论、AI、推送） ——
export type TourMockExtra = {
  newIssueTitle: string;
  contentLabel: string;
  contentHelp: string;
  contentPlaceholder: string;
  contentValue: string;
  categoryLabel: string;
  priorityLabel: string;
  priorityValue: string;
  linkLabel: string;
  linkHelp: string;
  attachmentsLabel: string;
  attach: string;
  submit: string;
  cancel: string;
  submittedToast: string;
  discussionTitle: string;
  justNow: string;
  replyTyped: string;
  replyToast: string;
  internalNoteLabel: string;
  internalNoteText: string;
  webhookTitle: string;
  webhookSubtitle: string;
  webhookEmpty: string;
  deliveriesTitle: string;
  deliveryColumns: { event: string; status: string; response: string; attempts: string };
  deliveryRows: { event: string; status: string; response: string; attempts: string }[];
};

export const TOUR_MOCK_EXTRA: Record<Locale, TourMockExtra> = {
  zh: {
    newIssueTitle: "新建反馈",
    contentLabel: "内容（第一行是标题，下面是说明）",
    contentHelp: "第一行是标题，下面是说明",
    contentPlaceholder: "一句话说清楚问题\n\n怎么发现的、期望是什么样…",
    contentValue: "拖拽排序后，列表顺序会恢复原样\n\n在项目列表里把第二项拖到第五项，松手后顺序又跳回原来的位置。",
    categoryLabel: "分类",
    priorityLabel: "优先级",
    priorityValue: "普通",
    linkLabel: "链接（可选，问题页面的地址）",
    linkHelp: "可选",
    attachmentsLabel: "附件",
    attach: "添加附件",
    submit: "提交反馈",
    cancel: "取消",
    submittedToast: "反馈已提交",
    discussionTitle: "讨论",
    justNow: "刚刚",
    replyTyped: "补充：打开筛选后更容易复现，清空筛选会好一些。",
    replyToast: "回复已发送",
    internalNoteLabel: "内部备注",
    internalNoteText: "可能是保存时用了旧索引，顺手检查一下批量移动。",
    webhookTitle: "Webhook 推送",
    webhookSubtitle: "反馈有新动态时，自动 POST 一个 JSON 到你的地址。AI 助手或聊天机器人用它主动收通知，不用一直轮询。",
    webhookEmpty: "还没有 Webhook。添加一个，让 AI 或机器人主动收到新反馈、新评论和状态变化。",
    deliveriesTitle: "最近投递",
    deliveryColumns: { event: "事件", status: "状态", response: "响应", attempts: "尝试" },
    deliveryRows: [
      { event: "comment.created", status: "已送达", response: "200", attempts: "1 / 6" },
      { event: "issue.updated", status: "重试后成功", response: "200", attempts: "3 / 6" },
      { event: "issue.created", status: "已送达", response: "200", attempts: "1 / 6" },
    ],
  },
  en: {
    newIssueTitle: "New feedback",
    contentLabel: "Content (first line is the title, then the details)",
    contentHelp: "first line is the title, then the details",
    contentPlaceholder: "Describe the problem in one line\n\nHow did you find it? What did you expect?",
    contentValue: "List order resets after drag-and-drop\n\nDrag the second item to the fifth position in a project list, and it snaps back as soon as you let go.",
    categoryLabel: "Category",
    priorityLabel: "Priority",
    priorityValue: "Normal",
    linkLabel: "Link (optional, URL of the issue page)",
    linkHelp: "optional",
    attachmentsLabel: "Attachments",
    attach: "Add attachment",
    submit: "Submit feedback",
    cancel: "Cancel",
    submittedToast: "Feedback submitted",
    discussionTitle: "Discussion",
    justNow: "just now",
    replyTyped: "More: I can reproduce it more easily with a filter applied; clearing the filter helps.",
    replyToast: "Reply sent",
    internalNoteLabel: "Internal note",
    internalNoteText: "Might be using a stale index when saving. Check bulk moves while we are here.",
    webhookTitle: "Webhook pushes",
    webhookSubtitle: "When feedback changes, we POST a JSON payload to your URL. Let your AI assistant or chat bot receive events without polling.",
    webhookEmpty: "No webhooks yet. Add one so your AI or bot gets new feedback, comments, and status changes.",
    deliveriesTitle: "Recent deliveries",
    deliveryColumns: { event: "Event", status: "Status", response: "Code", attempts: "Tries" },
    deliveryRows: [
      { event: "comment.created", status: "Delivered", response: "200", attempts: "1 / 6" },
      { event: "issue.updated", status: "Succeeded after retry", response: "200", attempts: "3 / 6" },
      { event: "issue.created", status: "Delivered", response: "200", attempts: "1 / 6" },
    ],
  },
};
