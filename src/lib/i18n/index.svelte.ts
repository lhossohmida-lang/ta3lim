/* eslint-disable svelte/prefer-svelte-reactivity -- Date objects here are short-lived formatting inputs, never state */
import { ar, type Dict } from './ar';
import { fr } from './fr';

export type Locale = 'ar' | 'fr';

type Leaves<T, P extends string = ''> = {
	[K in keyof T & string]: T[K] extends string
		? `${P}${K}`
		: T[K] extends readonly string[]
			? `${P}${K}`
			: Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dict>;

const dicts: Record<Locale, unknown> = { ar, fr };
const STORAGE_KEY = 'ta3lim.locale';

function readStored(): Locale {
	try {
		const v = globalThis.localStorage?.getItem(STORAGE_KEY);
		return v === 'fr' ? 'fr' : 'ar';
	} catch {
		return 'ar';
	}
}

class I18n {
	locale = $state<Locale>(readStored());
	get dir(): 'rtl' | 'ltr' {
		return this.locale === 'ar' ? 'rtl' : 'ltr';
	}
	get intl(): string {
		return this.locale === 'ar' ? 'ar-DZ-u-nu-latn' : 'fr-DZ';
	}
	set(locale: Locale) {
		this.locale = locale;
		try {
			localStorage.setItem(STORAGE_KEY, locale);
		} catch {
			/* storage unavailable */
		}
		apply(locale);
	}
}

export const i18n = new I18n();

export function apply(locale: Locale = i18n.locale): void {
	if (typeof document === 'undefined') return;
	document.documentElement.lang = locale;
	document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

function lookup(dict: unknown, key: string): unknown {
	let cur: unknown = dict;
	for (const part of key.split('.')) {
		if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>))
			cur = (cur as Record<string, unknown>)[part];
		else return undefined;
	}
	return cur;
}

/** Translate a key; `{name}` placeholders are replaced from `vars`. Reactive on locale. */
export function t(key: TKey | string, vars?: Record<string, string | number>): string {
	const v = lookup(dicts[i18n.locale], key) ?? lookup(ar, key);
	let s = typeof v === 'string' ? v : key;
	if (vars) for (const [k, val] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(val));
	return s;
}

export function tList(key: string): string[] {
	const v = lookup(dicts[i18n.locale], key) ?? lookup(ar, key);
	return Array.isArray(v) ? (v as string[]) : [];
}

/** Error code (from the server or the client) to a human message. */
export function errorMessage(code: string | undefined | null): string {
	if (!code) return t('errors.UNKNOWN');
	const v = lookup(dicts[i18n.locale], `errors.${code}`) ?? lookup(ar, `errors.${code}`);
	return typeof v === 'string' ? v : t('errors.UNKNOWN');
}

const TZ = 'Africa/Algiers';

export function fmtDate(
	d: string | Date | null | undefined,
	opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }
): string {
	if (!d) return '—';
	return new Intl.DateTimeFormat(i18n.intl, { timeZone: TZ, ...opts }).format(new Date(d));
}

export function fmtDateTime(d: string | Date | null | undefined): string {
	return fmtDate(d, { dateStyle: 'medium', timeStyle: 'short' });
}

export function fmtTime(d: string | Date | null | undefined): string {
	return fmtDate(d, { timeStyle: 'short' });
}

/** Calendar day in the platform time zone, as `YYYY-MM-DD` (for grouping, not for display). */
export function dayKey(d: string | Date): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d));
}

/** «اليوم - 12:59» for today in the platform time zone, the full date and time otherwise. */
export function fmtWhen(d: string | Date | null | undefined, now: Date = new Date()): string {
	if (!d) return '—';
	return dayKey(d) === dayKey(now) ? `${t('common.today')} - ${fmtTime(d)}` : fmtDateTime(d);
}

export function fmtNumber(
	n: number | string | null | undefined,
	opts: Intl.NumberFormatOptions = {}
): string {
	if (n === null || n === undefined || n === '') return '—';
	return new Intl.NumberFormat(i18n.intl, opts).format(Number(n));
}

export function fmtMoney(n: number | string | null | undefined): string {
	if (n === null || n === undefined) return '—';
	return `${fmtNumber(n)} ${t('common.dzd')}`;
}

export function fmtDuration(seconds: number | null | undefined): string {
	const s = Math.max(0, Math.round(Number(seconds) || 0));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	if (h) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
	return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtBytes(bytes: number | null | undefined): string {
	const b = Number(bytes) || 0;
	if (b < 1024) return `${b} B`;
	if (b < 1024 ** 2) return `${(b / 1024).toFixed(0)} KB`;
	if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1)} MB`;
	return `${(b / 1024 ** 3).toFixed(2)} GB`;
}

/** "منذ 5 د" / "بعد 3 سا" style relative time. */
export function fmtRelative(d: string | Date | null | undefined, now = Date.now()): string {
	if (!d) return '—';
	const diff = (new Date(d).getTime() - now) / 1000;
	const rtf = new Intl.RelativeTimeFormat(i18n.intl, { numeric: 'auto' });
	const abs = Math.abs(diff);
	if (abs < 60) return rtf.format(Math.round(diff), 'second');
	if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
	if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
	if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
	return fmtDate(d);
}
