import { defineEnvVars } from '@sveltejs/kit/env';

const str = (fallback: string) => (value: string | undefined) => (value ?? '').trim() || fallback;

/**
 * Public, build-time (static) configuration. Values come from `.env.local` (never committed).
 * Every value here is safe to ship to browsers; secrets never belong in this file.
 */
export const variables = defineEnvVars({
	PUBLIC_BACKEND: {
		public: true,
		static: true,
		schema: (value) => {
			const v = (value ?? 'local').trim() || 'local';
			if (v !== 'local' && v !== 'supabase')
				throw new Error('PUBLIC_BACKEND must be "local" or "supabase"');
			return v;
		}
	},
	PUBLIC_SUPABASE_URL: { public: true, static: true, schema: str('') },
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: { public: true, static: true, schema: str('') },
	PUBLIC_FIREBASE_API_KEY: { public: true, static: true, schema: str('') },
	PUBLIC_FIREBASE_PROJECT_ID: { public: true, static: true, schema: str('') },
	PUBLIC_FIREBASE_SENDER_ID: { public: true, static: true, schema: str('') },
	PUBLIC_FIREBASE_APP_ID: { public: true, static: true, schema: str('') },
	PUBLIC_FIREBASE_VAPID_KEY: { public: true, static: true, schema: str('') },
	PUBLIC_RELEASES_BASE_URL: { public: true, static: true, schema: str('') },
	PUBLIC_RELEASE_CHANNEL: { public: true, static: true, schema: str('stable') },
	PUBLIC_APP_URL: { public: true, static: true, schema: str('') }
});
