export interface FilterableMediaItem {
	title: string;
	description?: string;
	location?: string;
	tags: string[];
}

export type GalleryDensityPreset = "compact" | "standard" | "large";

export function matchesMediaFilter(
	item: FilterableMediaItem,
	selectedTag: string,
	query: string,
): boolean {
	const tagMatch =
		selectedTag === "all" || !selectedTag || item.tags.includes(selectedTag);
	if (!tagMatch) return false;

	const needle = query.trim().toLowerCase();
	if (!needle) return true;

	const fields = [
		item.title,
		item.description ?? "",
		item.location ?? "",
		...item.tags,
	];
	return fields.some((field) => field.toLowerCase().includes(needle));
}

export function resolveGalleryColumnWidth(
	preset: string,
	baseWidth = 240,
): number {
	const safeBase =
		Number.isFinite(baseWidth) && baseWidth > 0 ? baseWidth : 240;
	if (preset === "compact") {
		return Math.min(180, safeBase);
	}
	if (preset === "large") {
		return Math.max(340, Math.round(safeBase * 1.4));
	}
	return safeBase;
}
