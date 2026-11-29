class Connectivity {
	online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
	pending = $state(0);
	syncing = $state(false);
	private listeners = new Set<() => void>();

	init() {
		window.addEventListener('online', () => {
			this.online = true;
			for (const l of this.listeners) l();
		});
		window.addEventListener('offline', () => (this.online = false));
	}

	onReconnect(cb: () => void) {
		this.listeners.add(cb);
		return () => this.listeners.delete(cb);
	}
}

export const connectivity = new Connectivity();
