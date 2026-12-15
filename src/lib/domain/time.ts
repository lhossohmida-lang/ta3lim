/** Time helpers. The server clock is the reference; `offsetMs` = server − device. */
let offsetMs = 0;

export function setServerOffset(serverIso: string, receivedAt = Date.now()): void {
	const s = new Date(serverIso).getTime();
	if (!Number.isNaN(s)) offsetMs = s - receivedAt;
}

export function serverNow(): number {
	return Date.now() + offsetMs;
}

export function daysUntil(iso: string, now = serverNow()): number {
	const t = new Date(iso).getTime();
	return Math.ceil((t - now) / 86_400_000);
}

export function msUntil(iso: string, now = serverNow()): number {
	return new Date(iso).getTime() - now;
}

/** "02:15:09" style countdown text. */
export function countdownText(ms: number): string {
	const s = Math.max(0, Math.floor(ms / 1000));
	const d = Math.floor(s / 86400);
	const h = Math.floor((s % 86400) / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	const hh = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
	return d > 0 ? `${d}d ${hh}` : hh;
}

/**
 * Continuous monthly series, oldest first, from the earliest month in `rows` up to `until`
 * (both `YYYY-MM`). The server returns only months that have an amount, so a missing month is a
 * real zero. Keeps the latest `cap` months.
 */
export function monthSeries(
	rows: readonly { month: string; amount: number | string }[],
	until: string,
	cap = 24
): { month: string; value: number }[] {
	if (!rows.length) return [];
	const amount = new Map(rows.map((r) => [r.month, Number(r.amount)]));
	const first = rows.reduce((a, r) => (r.month < a ? r.month : a), rows[0].month);
	const last = rows.reduce((a, r) => (r.month > a ? r.month : a), until);
	let [y, m] = first.split('-').map(Number);
	if (!Number.isInteger(y) || !(m >= 1 && m <= 12)) return [];
	const out: { month: string; value: number }[] = [];
	for (let i = 0; i < 1200; i++) {
		const key = `${y}-${String(m).padStart(2, '0')}`;
		out.push({ month: key, value: amount.get(key) ?? 0 });
		if (key >= last) break;
		[y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
	}
	return out.slice(-cap);
}
