"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { webhooks } from "@/lib/db/schema";
import { requirePerm } from "@/lib/auth";
import { toText } from "@/lib/validation";
import { logAudit, clientIp } from "@/lib/audit";
import { WEBHOOK_EVENT_KEYS, type WebhookEvent } from "@/lib/webhook-events";
import { enqueueTestWebhook, generateWebhookSecret, getWebhook, retryWebhookDelivery } from "@/lib/webhooks";

export type WebhookFormState = {
  error?: "name" | "url" | "events" | "notfound" | "forbidden";
  ok?: boolean;
  created?: { id: number; name: string; secret: string };
};

function readForm(formData: FormData): { error?: "name" | "url" | "events"; name?: string; url?: string; events?: WebhookEvent[] } {
  const name = toText(formData.get("name")).trim().slice(0, 40);
  const url = toText(formData.get("url")).trim().slice(0, 500);
  const events = [
    ...new Set(
      formData
        .getAll("events")
        .map((v) => toText(v))
        .filter((v): v is WebhookEvent => (WEBHOOK_EVENT_KEYS as string[]).includes(v)),
    ),
  ];

  if (!name) return { error: "name" };
  if (!url) return { error: "url" };
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return { error: "url" };
  } catch {
    return { error: "url" };
  }
  if (!events.length) return { error: "events" };
  return { name, url, events };
}

export async function createWebhookAction(_prev: WebhookFormState | undefined, formData: FormData): Promise<WebhookFormState> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };

  const v = readForm(formData);
  if (v.error || !v.name || !v.url || !v.events) return { error: v.error ?? "events" };

  const now = new Date().toISOString();
  const secret = generateWebhookSecret();
  const inserted = db
    .insert(webhooks)
    .values({
      name: v.name,
      url: v.url,
      secret,
      events: JSON.stringify(v.events),
      enabled: true,
      createdBy: admin.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: webhooks.id })
    .get();

  logAudit({ actorId: admin.id, action: "webhook.create", target: v.name, meta: { events: v.events }, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { created: { id: inserted.id, name: v.name, secret } };
}

export async function updateWebhookAction(
  id: number,
  _prev: WebhookFormState | undefined,
  formData: FormData,
): Promise<WebhookFormState> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const hook = getWebhook(id);
  if (!hook) return { error: "notfound" };

  const v = readForm(formData);
  if (v.error || !v.name || !v.url || !v.events) return { error: v.error ?? "events" };

  db.update(webhooks)
    .set({ name: v.name, url: v.url, events: JSON.stringify(v.events), updatedAt: new Date().toISOString() })
    .where(eq(webhooks.id, id))
    .run();

  logAudit({ actorId: admin.id, action: "webhook.update", target: v.name, meta: { events: v.events }, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { ok: true };
}

export async function setWebhookEnabledAction(id: number, enabled: boolean): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const hook = getWebhook(id);
  if (!hook) return { error: "notfound" };
  db.update(webhooks).set({ enabled, updatedAt: new Date().toISOString() }).where(eq(webhooks.id, id)).run();
  logAudit({ actorId: admin.id, action: "webhook.update", target: hook.name, meta: { enabled }, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { ok: true };
}

export async function deleteWebhookAction(id: number): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const hook = getWebhook(id);
  if (!hook) return { error: "notfound" };
  db.delete(webhooks).where(eq(webhooks.id, id)).run();
  logAudit({ actorId: admin.id, action: "webhook.delete", target: hook.name, meta: { events: hook.events }, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { ok: true };
}

export async function rotateWebhookSecretAction(id: number): Promise<{ secret?: string; error?: string }> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const hook = getWebhook(id);
  if (!hook) return { error: "notfound" };
  const secret = generateWebhookSecret();
  db.update(webhooks).set({ secret, updatedAt: new Date().toISOString() }).where(eq(webhooks.id, id)).run();
  logAudit({ actorId: admin.id, action: "webhook.rotate", target: hook.name, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { secret };
}

export async function testWebhookAction(id: number): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const res = enqueueTestWebhook(id);
  if (!res.ok) return { error: res.error ?? "notfound" };
  const hook = getWebhook(id);
  logAudit({ actorId: admin.id, action: "webhook.test", target: hook?.name ?? `#${id}`, ip: await clientIp() });
  revalidatePath("/admin/webhooks");
  return { ok: true };
}

export async function retryWebhookDeliveryAction(id: number): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requirePerm("settings:edit");
  if (admin.viaToken) return { error: "forbidden" };
  const res = retryWebhookDelivery(id);
  if (!res.ok) return { error: res.error ?? "notfound" };
  revalidatePath("/admin/webhooks");
  return { ok: true };
}
