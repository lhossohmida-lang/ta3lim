export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'ta3lim.theme';

class Theme {
	pref = $state<ThemePref>('system');
	resolved = $state<'light' | 'dark'>('light');
	private media: MediaQueryList | null = null;

	init() {
		const stored = localStorage.getItem(KEY);
		this.pref = stored === 'light' || stored === 'dark' ? stored : 'system';
		this.media = window.matchMedia('(prefers-color-scheme: dark)');
		this.media.addEventListener('change', () => this.apply());
		this.apply();
	}

	set(pref: ThemePref) {
		this.pref = pref;
		localStorage.setItem(KEY, pref);
		this.apply();
	}

	private apply() {
		this.resolved = this.pref === 'system' ? (this.media?.matches ? 'dark' : 'light') : this.pref;
		document.documentElement.dataset.theme = this.resolved;
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute('content', this.resolved === 'dark' ? '#0c0c0b' : '#fafaf9');
	}
}

export const theme = new Theme();
