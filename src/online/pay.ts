// Asks your server for the payment page (PAY.md). Card details are only ever typed on Stripe's own page.
export async function checkout(items: Record<string, number>, total: number, to: string, web: typeof fetch = fetch): Promise<{ url?: string; wrong?: string }> {
  try {
    const r = await web(to, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, total }) });
    if (r.status === 409) return { wrong: "A price changed since you opened this page. Load the page again to see it. You have not paid anything." };
    const { url } = r.ok ? ((await r.json()) as { url?: string }) : {};
    if (url?.startsWith("https://")) return { url };
  } catch { /* said below */ }
  return { wrong: "The payment page didn't open, and you have not paid. Try again, or order by email." };
}
// What the address says after coming back from paying. Only your Stripe dashboard knows for sure that the money came.
export const paidNow = (search: string) => { const p = new URLSearchParams(search).get("paid"); return p === "yes" || p === "no" ? p : ""; };
