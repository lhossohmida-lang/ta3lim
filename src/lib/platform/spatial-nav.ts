/**
 * D-pad navigation for Android TV (and keyboard users who enable it with ?tv=1).
 * Arrow keys move focus to the nearest focusable element in that direction; Back closes/navigates back.
 */
const FOCUSABLE = [
	'a[href]',
	'button:not([disabled])',
	'input:not([disabled]):not([type="hidden"])',
	'select:not([disabled])',
	'textarea:not([disabled])',
	'[tabindex]',
	'video[controls]'
]
	// tabindex=-1 marks proxies (hidden file inputs opened by a visible button): never a D-pad stop
	.map((selector) => `${selector}:not([tabindex="-1"])`)
	.join(', ');

type Dir = 'up' | 'down' | 'left' | 'right';

/** The box the user sees for a control: a visually hidden input (switch, radio) is drawn by its <label>. */
function box(el: HTMLElement): DOMRect {
	const r = el.getBoundingClientRect();
	if (el.tagName === 'INPUT' && (r.width < 4 || r.height < 4)) {
		const label = el.closest('label');
		if (label) return label.getBoundingClientRect();
	}
	return r;
}

function visible(el: HTMLElement): boolean {
	const r = box(el);
	if (r.width < 4 || r.height < 4) return false;
	if (el.closest('[aria-hidden="true"], [inert]')) return false;
	const style = getComputedStyle(el);
	return style.visibility !== 'hidden' && style.display !== 'none';
}

function candidates(): HTMLElement[] {
	const scope = (document.querySelector('dialog[open]') as HTMLElement | null) ?? document.body;
	return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

/** Focuses the first control of the screen content (falls back to the whole page). */
function focusFirst(): boolean {
	const all = candidates();
	const first = all.find((el) => el.closest('main')) ?? all[0];
	if (!first) return false;
	first.focus({ preventScroll: true });
	return true;
}

/**
 * Gives the new screen a focused control so the remote works at once: after app start (the splash
 * can last seconds) and after every navigation (SvelteKit moves focus back to <body>). Waits up to
 * 10 s for the screen's controls to render; never steals focus the user already placed.
 */
export function focusScreen(): void {
	let tries = 0;
	const tick = () => {
		const active = document.activeElement;
		if (active && active !== document.body && document.contains(active)) return;
		if (focusFirst() || ++tries >= 40) return;
		setTimeout(tick, 250);
	};
	setTimeout(tick, 100);
}

export function nextInDirection(
	from: DOMRect,
	items: { el: HTMLElement; rect: DOMRect }[],
	dir: Dir
) {
	const cx = from.left + from.width / 2;
	const cy = from.top + from.height / 2;
	let best: HTMLElement | null = null;
	let bestScore = Infinity;
	for (const { el, rect } of items) {
		const x = rect.left + rect.width / 2;
		const y = rect.top + rect.height / 2;
		const dx = x - cx;
		const dy = y - cy;
		const forward = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
		if (forward <= 1) continue;
		const lateral = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
		const score = forward + lateral * 2.5;
		if (score < bestScore) {
			bestScore = score;
			best = el;
		}
	}
	return best;
}

export function installSpatialNav(): () => void {
	const onKey = (e: KeyboardEvent) => {
		const map: Record<string, Dir> = {
			ArrowUp: 'up',
			ArrowDown: 'down',
			ArrowLeft: 'left',
			ArrowRight: 'right'
		};
		const dir = map[e.key];
		const active = document.activeElement as HTMLElement | null;
		if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') {
			const dlg = document.querySelector('dialog[open]') as HTMLDialogElement | null;
			if (dlg) dlg.close();
			else history.back();
			e.preventDefault();
			return;
		}
		if (!dir) return;
		// nothing focused yet (e.g. right after a navigation): the first press lands on the content
		if (!active || active === document.body || !document.contains(active)) {
			if (focusFirst()) e.preventDefault();
			return;
		}
		// let text inputs and sliders keep their own arrow handling horizontally
		if (
			active &&
			(active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') &&
			(dir === 'left' || dir === 'right')
		)
			return;
		if (active?.tagName === 'VIDEO' && (dir === 'left' || dir === 'right')) return;
		const items = candidates()
			.filter((el) => el !== active)
			.map((el) => ({ el, rect: box(el) }));
		const from = box(active);
		const next = nextInDirection(from, items, dir);
		if (next) {
			e.preventDefault();
			next.focus({ preventScroll: false });
			next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
		}
	};
	window.addEventListener('keydown', onKey);
	focusScreen(); // start with something focused so the remote works immediately
	return () => window.removeEventListener('keydown', onKey);
}
