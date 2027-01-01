// Asks for what the admin saved. Plain web request, so visitors load nothing extra. null: keep the built version.
export async function fetchLive<T>(name: string, revive: (raw: unknown) => T | null, way: { url: string; key: string }, web: typeof fetch = fetch): Promise<T | null> {
  if (!way.url || !way.key) return null;
  try {
    const r = await web(`${way.url}/rest/v1/content?key=eq.${encodeURIComponent(name)}&select=data`, { headers: { apikey: way.key }, signal: AbortSignal.timeout(5000) });
    const rows: unknown = r.ok ? await r.json() : null;
    return Array.isArray(rows) && rows.length ? revive((rows[0] as { data: unknown }).data) : null;
  } catch {
    return null;
  }
}
