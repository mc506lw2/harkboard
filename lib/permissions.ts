// 所有权限点。后台按这个列表显示勾选框。
export const PERMISSIONS = {
  "issue:view": "查看反馈",
  "issue:create": "提交反馈",
  "issue:comment": "发表评论",
  "issue:edit.own": "编辑自己的反馈",
  "issue:edit.any": "编辑任何反馈",
  "issue:delete.own": "删除自己的反馈",
  "issue:delete.any": "删除任何反馈",
  "issue:assign": "指派处理人",
  "issue:set.status": "修改状态",
  "issue:set.priority": "修改优先级",
  "issue:set.category": "修改分类",
  "issue:pin": "置顶反馈",
  "issue:comment.internal": "查看和发表内部备注",
  "user:view": "查看用户列表",
  "user:create": "创建用户",
  "user:edit": "编辑用户",
  "user:suspend": "停用账号",
  "invite:view": "查看注册密令",
  "invite:create": "生成注册密令",
  "invite:delete": "删除注册密令",
  "role:view": "查看角色",
  "role:edit": "编辑角色与权限",
  "settings:view": "查看站点设置",
  "settings:edit": "修改站点设置",
  "i18n:edit": "编辑翻译",
  "audit:view": "查看审计日志",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];

export const SYSTEM_ROLES = {
  owner: {
    key: "owner",
    name: "超级管理员",
    description: "拥有所有权限，不能被删除或降权",
    permissions: PERMISSION_KEYS,
  },
  admin: {
    key: "admin",
    name: "管理员",
    description: "处理反馈、管理用户和密令",
    permissions: [
      "issue:view", "issue:create", "issue:comment", "issue:edit.any", "issue:delete.any",
      "issue:assign", "issue:set.status", "issue:set.priority", "issue:set.category", "issue:pin",
      "issue:comment.internal",
      "user:view", "user:create", "user:edit", "user:suspend",
      "invite:view", "invite:create", "invite:delete",
      "role:view", "settings:view", "i18n:edit", "audit:view",
    ] as PermissionKey[],
  },
  member: {
    key: "member",
    name: "成员",
    description: "可以提交反馈、评论、编辑自己的内容",
    permissions: [
      "issue:view", "issue:create", "issue:comment", "issue:edit.own", "issue:delete.own",
    ] as PermissionKey[],
  },
  guest: {
    key: "guest",
    name: "访客",
    description: "只能查看反馈",
    permissions: ["issue:view"] as PermissionKey[],
  },
} as const;

export type SystemRoleKey = keyof typeof SYSTEM_ROLES;

export function parsePermissions(json: string): Set<PermissionKey> {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((k): k is PermissionKey => typeof k === "string" && k in PERMISSIONS));
  } catch {
    return new Set();
  }
}

export function serializePermissions(set: Set<PermissionKey> | PermissionKey[]): string {
  return JSON.stringify(Array.from(set));
}
