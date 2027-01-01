import type { Letter } from "../web/letter.ts";

// Sends what a visitor wrote: to your form service, or into the "letters" table. "none": there is nowhere to send it yet.
export type Way = { form?: string; url?: string; key?: string };
export async function send(l: Letter, about: string, way: Way, web: typeof fetch = fetch): Promise<"sent" | "failed" | "none"> {
  const to = way.form || (way.url && way.key ? `${way.url}/rest/v1/letters` : "");
  if (!to) return "none";
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (!way.form) Object.assign(headers, { apikey: way.key, Prefer: "return=minimal" });
  try {
    const r = await web(to, { method: "POST", headers, body: JSON.stringify({ about, name: l.name.trim(), email: l.email.trim(), message: l.message.trim() }) });
    return r.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
