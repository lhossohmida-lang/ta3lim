/** Resize + re-encode photos (exam pages, receipts, chat) so uploads stay small on Algerian mobile data. */
export async function compressImage(
	file: Blob,
	maxSide = 1600,
	quality = 0.82
): Promise<{ blob: Blob; width: number; height: number }> {
	const bitmap = await createImageBitmap(file).catch(() => null);
	if (!bitmap) return { blob: file, width: 0, height: 0 };
	const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
	const width = Math.round(bitmap.width * scale);
	const height = Math.round(bitmap.height * scale);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) return { blob: file, width: bitmap.width, height: bitmap.height };
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, width, height);
	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();
	const blob = await new Promise<Blob>((resolve) =>
		canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', quality)
	);
	return { blob, width, height };
}
