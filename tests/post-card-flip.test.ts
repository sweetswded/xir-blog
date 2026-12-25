import assert from "node:assert/strict";
import test from "node:test";
import {
	computeCardFlip,
	type FlipRect,
	isRectNearViewport,
} from "../src/utils/post-card-flip.ts";

function rect(
	left: number,
	top: number,
	width: number,
	height: number,
): FlipRect {
	return {
		left,
		top,
		width,
		height,
		bottom: top + height,
	};
}

test("isRectNearViewport detects visible, margin-adjacent, and offscreen rects", () => {
	assert.equal(isRectNearViewport(rect(0, 100, 300, 180), 900), true);
	assert.equal(isRectNearViewport(rect(0, -120, 300, 100), 900), true);
	assert.equal(isRectNearViewport(rect(0, 1020, 300, 100), 900), true);
	assert.equal(isRectNearViewport(rect(0, -400, 300, 100), 900), false);
	assert.equal(isRectNearViewport(rect(0, 1200, 300, 100), 900), false);
});

test("computeCardFlip calculates translation, subtle clamped scale, and capped stagger", () => {
	const first = rect(100, 200, 840, 180);
	const last = rect(530, 200, 410, 220);

	const plan = computeCardFlip(first, last, 900, 2);
	assert.ok(plan);
	assert.equal(plan.dx, -430);
	assert.equal(plan.dy, 0);
	assert.ok(plan.scale >= 0.97 && plan.scale <= 1.03);
	assert.equal(plan.delayMs, 44);

	const capped = computeCardFlip(first, last, 900, 20);
	assert.ok(capped);
	assert.equal(capped.delayMs, 132);
});

test("computeCardFlip skips cards completely outside viewport before and after", () => {
	const first = rect(100, 1500, 840, 180);
	const last = rect(530, 1300, 410, 220);

	assert.equal(computeCardFlip(first, last, 900, 0), null);
});

test("computeCardFlip animates cards entering or leaving the viewport", () => {
	const first = rect(100, 1400, 840, 180);
	const last = rect(530, 620, 410, 220);

	const plan = computeCardFlip(first, last, 900, 1);
	assert.ok(plan);
	assert.equal(plan.dx, -430);
	assert.equal(plan.dy, 780);
	assert.equal(plan.delayMs, 22);
});

test("computeCardFlip skips negligible deltas and zero-sized rects", () => {
	const r1 = rect(100, 200, 400, 200);
	const r2 = rect(100.4, 200.2, 400, 200);
	assert.equal(computeCardFlip(r1, r2, 900, 0), null);
	assert.equal(computeCardFlip(rect(0, 0, 0, 100), r1, 900, 0), null);
	assert.equal(computeCardFlip(r1, rect(0, 0, 100, 0), 900, 0), null);
});
