import { ok, requireApiUser } from "@/lib/api";
import { listTokensForUser } from "@/lib/tokens";

export const dynamic = "force-dynamic";

// GET /api/v1/me — 当前 Token 对应的账号
export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const tokens = listTokensForUser(user.id).filter((t) => !t.revokedAt && !t.isExpired);

  return ok({
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    kind: user.kind,
    role: { key: user.roleKey, name: user.roleName },
    permissions: Array.from(user.permissions),
    token: {
      scopes: Array.from(user.tokenScopes ?? []),
      activeTokens: tokens.map((t) => ({ id: t.id, name: t.name, prefix: t.prefix, scopes: t.scopes })),
    },
  });
}
