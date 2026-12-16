/**
 * The brand artwork in the app (D-051). `scripts/gen-icons.mjs` writes
 * `static/brand/logo-<height>.webp` from `docs/brand/logo-source.png` and prints the aspect ratio;
 * `tests/unit/brand.test.ts` checks that the files and these numbers agree.
 */
export const LOGO_HEIGHTS = [128, 256, 512] as const;

/** Width ÷ height of the artwork's visible part. */
export const LOGO_ASPECT = 1136 / 976;

export const logoWidth = (height: number): number => Math.round(height * LOGO_ASPECT);

export const logoSrc = (height: (typeof LOGO_HEIGHTS)[number]): string =>
	`/brand/logo-${height}.webp`;

/** Every file with its width, for `srcset`: the browser picks the smallest one sharp enough. */
export const LOGO_SRCSET = LOGO_HEIGHTS.map((h) => `${logoSrc(h)} ${logoWidth(h)}w`).join(', ');
