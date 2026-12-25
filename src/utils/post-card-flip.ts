export interface FlipRect {
	left: number;
	top: number;
	width: number;
	height: number;
	bottom: number;
}

export interface CardFlipPlan {
	dx: number;
	dy: number;
	scale: number;
	delayMs: number;
}

const VIEWPORT_MARGIN = 160;
const STAGGER_STEP_MS = 22;
const MAX_STAGGER_MS = 132;
const MIN_SCALE = 0.97;
const MAX_SCALE = 1.03;

export function isRectNearViewport(
	rect: FlipRect,
	viewportHeight: number,
	margin = VIEWPORT_MARGIN,
): boolean {
	return rect.bottom >= -margin && rect.top <= viewportHeight + margin;
}

export function computeCardFlip(
	first: FlipRect,
	last: FlipRect,
	viewportHeight: number,
	visibleIndex: number,
): CardFlipPlan | null {
	if (
		first.width <= 0 ||
		first.height <= 0 ||
		last.width <= 0 ||
		last.height <= 0
	) {
		return null;
	}

	const firstVisible = isRectNearViewport(first, viewportHeight);
	const lastVisible = isRectNearViewport(last, viewportHeight);
	if (!firstVisible && !lastVisible) {
		return null;
	}

	const dx = first.left - last.left;
	const dy = first.top - last.top;

	const firstArea = first.width * first.height;
	const lastArea = last.width * last.height;
	const rawScale = Math.sqrt(firstArea / lastArea);
	const clampedScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, rawScale));
	const scale =
		Math.abs(clampedScale - 1) < 0.005 ? 1 : Number(clampedScale.toFixed(4));

	if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && scale === 1) {
		return null;
	}

	const safeIndex = Math.max(0, Math.trunc(visibleIndex));
	const delayMs = Math.min(safeIndex * STAGGER_STEP_MS, MAX_STAGGER_MS);

	return {
		dx,
		dy,
		scale,
		delayMs,
	};
}
