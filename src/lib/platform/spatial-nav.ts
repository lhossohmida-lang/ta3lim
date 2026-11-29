/**
 * D-pad navigation for Android TV (and keyboard users who enable it with ?tv=1).
 * Arrow keys move focus to the nearest focusable element in that direction; Back closes/navigates back.
 */
const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), video[controls]';

type Dir = 'up' | 'down' | 'left' | 'right';

function visible(el: Element): boolean {
	const r = el.getBoundingClientRect();
	if (r.width === 0 || r.height === 0) return false;
	const style = getComputedStyle(el);
	return style.visibility !== 'hidden' && style.display !== 'none';
}

function candidates(): HTMLElement[] {
	const scope = (document.querySelector('dialog[open]') as HTMLElement | null) ?? document.body;
	return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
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
			.map((el) => ({ el, rect: el.getBoundingClientRect() }));
		const from =
			active && active !== document.body ? active.getBoundingClientRect() : new DOMRect(0, 0, 0, 0);
		const next = nextInDirection(from, items, dir);
		if (next) {
			e.preventDefault();
			next.focus({ preventScroll: false });
			next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
		}
	};
	window.addEventListener('keydown', onKey);
	// start with something focused so the remote works immediately
	setTimeout(() => {
		if (document.activeElement === document.body) candidates()[0]?.focus();
	}, 300);
	return () => window.removeEventListener('keydown', onKey);
}
