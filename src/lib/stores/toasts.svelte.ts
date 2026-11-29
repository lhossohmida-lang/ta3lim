import { errorMessage } from '../i18n/index.svelte';
import { toApiError } from '../services/driver/types';

export interface Toast {
	id: number;
	text: string;
	tone: 'neutral' | 'success' | 'danger';
}

class Toasts {
	items = $state<Toast[]>([]);
	private seq = 0;
	show(text: string, tone: Toast['tone'] = 'neutral', ms = 4000) {
		const id = ++this.seq;
		this.items = [...this.items, { id, text, tone }];
		setTimeout(() => this.dismiss(id), ms);
	}
	success(text: string) {
		this.show(text, 'success');
	}
	error(e: unknown) {
		const err = toApiError(e);
		this.show(errorMessage(err.code), 'danger', 5000);
		if (err.code === 'UNKNOWN') console.error(e);
	}
	dismiss(id: number) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toasts = new Toasts();
