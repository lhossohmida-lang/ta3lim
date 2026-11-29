// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	/** Injected by vite.config.ts from package.json. */
	const __APP_VERSION__: string;
	namespace App {
		interface Error {
			code?: string;
		}
	}
}

export {};
