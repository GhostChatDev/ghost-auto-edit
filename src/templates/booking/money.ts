// Change the sign to your own money.
export const moneyOf = (cents: number) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
export const centsOf = (t: string) => { const m = t.trim().replace(",", ".").match(/^\D?(\d{1,6})(?:\.(\d{1,2}))?$/); return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null; };
