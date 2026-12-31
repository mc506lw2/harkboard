export function normalizeLink(
  raw: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: true, value: null };
  if (text.length > 2048) return { ok: false, error: "链接太长了" };
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: "链接格式不对，请检查一下" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "只能填 http 或 https 链接" };
  }
  if (!url.hostname) return { ok: false, error: "链接格式不对" };
  return { ok: true, value: url.toString() };
}

export function toText(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}
