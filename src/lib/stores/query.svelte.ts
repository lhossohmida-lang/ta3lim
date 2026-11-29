import { backend } from '../services/backend';
import { toApiError, type ApiError } from '../services/driver/types';

interface Watch {
	table: string;
	filter?: string | null;
}

/**
 * Component-scoped async data with loading/error state and realtime refetch.
 * Must be called during component initialisation (uses $effect for cleanup).
 */
export function query<T>(
	fn: () => Promise<T>,
	opts: { watch?: Watch[] | (() => Watch[]); poll?: number; enabled?: () => boolean } = {}
) {
	let data = $state<T | undefined>(undefined);
	let error = $state<ApiError | null>(null);
	let loading = $state(true);
	let seq = 0;

	async function load(silent = false) {
		if (opts.enabled && !opts.enabled()) return;
		const my = ++seq;
		if (!silent) loading = true;
		try {
			const result = await fn();
			if (my === seq) {
				data = result;
				error = null;
			}
		} catch (e) {
			if (my === seq) error = toApiError(e);
		} finally {
			if (my === seq) loading = false;
		}
	}

	$effect(() => {
		void load();
		const stops: (() => void)[] = [];
		let timer: ReturnType<typeof setInterval> | undefined;
		let alive = true;
		// evaluated inside the effect: watch lists that read route params re-subscribe when they change
		const watches = typeof opts.watch === 'function' ? opts.watch() : (opts.watch ?? []);
		if (watches.length) {
			void backend().then((b) => {
				if (!alive) return;
				for (const w of watches)
					stops.push(b.realtime.watch(w.table, w.filter ?? null, () => void load(true)));
			});
		}
		if (opts.poll) timer = setInterval(() => void load(true), opts.poll);
		return () => {
			alive = false;
			for (const s of stops) s();
			if (timer) clearInterval(timer);
		};
	});

	return {
		get data() {
			return data;
		},
		set data(v: T | undefined) {
			data = v;
		},
		get error() {
			return error;
		},
		get loading() {
			return loading;
		},
		reload: () => load(true)
	};
}

/** Run an async action with a busy flag and toast on failure. */
export function action<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
	let busy = $state(false);
	return {
		get busy() {
			return busy;
		},
		async run(...args: A): Promise<R | undefined> {
			if (busy) return undefined;
			busy = true;
			try {
				return await fn(...args);
			} catch (e) {
				const { toasts } = await import('./toasts.svelte');
				toasts.error(e);
				return undefined;
			} finally {
				busy = false;
			}
		}
	};
}
