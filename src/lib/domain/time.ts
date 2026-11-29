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
