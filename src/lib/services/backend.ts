import {
	PUBLIC_BACKEND,
	PUBLIC_SUPABASE_PUBLISHABLE_KEY,
	PUBLIC_SUPABASE_URL
} from '$app/env/public';
import type { Backend } from './driver/types';

let instance: Promise<Backend> | null = null;

/** The active backend driver. `PUBLIC_BACKEND` is static, so the unused driver is tree-shaken from builds. */
export function backend(): Promise<Backend> {
	instance ??=
		PUBLIC_BACKEND === 'supabase'
			? import('./driver/supabase/index.ts').then((m) =>
					m.createSupabaseBackend(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY)
				)
			: import('./driver/local/index.ts').then((m) => m.localBackend);
	return instance;
}

export const isLocalBackend = PUBLIC_BACKEND !== 'supabase';
