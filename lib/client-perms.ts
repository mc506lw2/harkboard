import type { SessionUser } from "@/lib/auth";
import type { PermissionKey } from "@/lib/permissions";

// 客户端用的权限判断。只用于控制 UI 显隐，真正的校验在 Server Action 里。
export function can(user: Pick<SessionUser, "isOwner" | "permissions"> | null, perm: PermissionKey): boolean {
  if (!user) return false;
  return user.isOwner || user.permissions.has(perm);
}

// 传给客户端的精简版，避免序列化整个对象
export type ClientUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUploadId: string | null;
  avatarIcon: string | null;
  kind: "human" | "bot";
  roleKey: string;
  roleName: string;
  isOwner: boolean;
  permissions: string[];
};

export function toClientUser(user: SessionUser): ClientUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUploadId: user.avatarUploadId,
    avatarIcon: user.avatarIcon,
    kind: user.kind,
    roleKey: user.roleKey,
    roleName: user.roleName,
    isOwner: user.isOwner,
    permissions: Array.from(user.permissions),
  };
}

export function canFromClient(user: ClientUser | null, perm: PermissionKey): boolean {
  if (!user) return false;
  return user.isOwner || user.permissions.includes(perm);
}
