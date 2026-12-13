// Keep the public landing content in the initial HTML for fast first paint.
// The rest of the product remains client-rendered for local PGlite and native WebView support.
export const ssr = true;
export const prerender = true;
