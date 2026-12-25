import assert from "node:assert/strict";
import test from "node:test";
import {
	type FilterableMediaItem,
	matchesMediaFilter,
	resolveGalleryColumnWidth,
} from "../src/utils/media-filter.ts";

const SAMPLE_VIDEO: FilterableMediaItem = {
	title: "【P1】リリカル・マジック～素敵な魔法～",
	description: "星翼字幕版精选片段",
	tags: ["OP", "字幕"],
};

const SAMPLE_ALBUM: FilterableMediaItem = {
	title: "初雪樱",
	description: "雪景纪念相册",
	location: "北海道",
	tags: ["Gal"],
};

test("matchesMediaFilter handles 'all' tag and exact tag selection", () => {
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "all", ""), true);
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "OP", ""), true);
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "字幕", ""), true);
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "Gal", ""), false);
});

test("matchesMediaFilter performs case-insensitive search across title, description, location, and tags", () => {
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "all", "  星翼  "), true);
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "all", "op"), true);
	assert.equal(matchesMediaFilter(SAMPLE_ALBUM, "all", "北海道"), true);
	assert.equal(matchesMediaFilter(SAMPLE_ALBUM, "Gal", "gal"), true);
	assert.equal(matchesMediaFilter(SAMPLE_ALBUM, "Gal", "东京"), false);
	assert.equal(matchesMediaFilter(SAMPLE_VIDEO, "OP", "不存在"), false);
});

test("resolveGalleryColumnWidth maps compact, standard, and large presets cleanly", () => {
	assert.equal(resolveGalleryColumnWidth("compact", 240), 180);
	assert.equal(resolveGalleryColumnWidth("standard", 240), 240);
	assert.equal(resolveGalleryColumnWidth("large", 240), 340);
	assert.equal(resolveGalleryColumnWidth("standard", 260), 260);
	assert.equal(resolveGalleryColumnWidth("compact", 150), 150);
	assert.equal(resolveGalleryColumnWidth("unknown", 240), 240);
});
