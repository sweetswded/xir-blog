import assert from "node:assert/strict";
import test from "node:test";
import {
	type NavMatchItem,
	normalizeNavPath,
	resolveActiveNavState,
} from "../src/utils/navbar-active.ts";

const NAV_ITEMS: NavMatchItem[] = [
	{ url: "/" },
	{
		url: "/post/",
		children: [
			{ url: "/archive/" },
			{ url: "/categories/" },
			{ url: "/tags/" },
		],
	},
	{ url: "/friends/" },
	{ url: "/guestbook/" },
	{
		url: "/my/",
		children: [{ url: "/gallery/" }, { url: "/videos/" }, { url: "/bangumi/" }],
	},
	{
		url: "/content/",
		children: [{ url: "/sponsor/" }, { url: "/about/" }],
	},
	{
		url: "/links/",
		children: [{ url: "https://github.com/sweetswded", external: true }],
	},
];

test("normalizeNavPath cleans origin, query, hash, base, and trailing slashes", () => {
	assert.equal(normalizeNavPath("/"), "/");
	assert.equal(normalizeNavPath("/videos/?tab=all#top"), "/videos");
	assert.equal(
		normalizeNavPath("https://www.xiri.it.com/posts/demo/"),
		"/posts/demo",
	);
	assert.equal(normalizeNavPath("//gallery///2026//"), "/gallery/2026");
	assert.equal(normalizeNavPath("/blog/archive/", "/blog/"), "/archive");
	assert.equal(normalizeNavPath("", "/"), "/");
});

test("resolveActiveNavState matches home and pagination pages to index 0", () => {
	assert.deepEqual(resolveActiveNavState("/", NAV_ITEMS), {
		activeTopIndex: 0,
		activeChildUrl: null,
	});
	assert.deepEqual(resolveActiveNavState("/2/", NAV_ITEMS), {
		activeTopIndex: 0,
		activeChildUrl: null,
	});
	assert.deepEqual(resolveActiveNavState("/12", NAV_ITEMS), {
		activeTopIndex: 0,
		activeChildUrl: null,
	});
});

test("resolveActiveNavState maps post detail pages to the Posts dropdown", () => {
	assert.deepEqual(resolveActiveNavState("/posts/bellman-ford/", NAV_ITEMS), {
		activeTopIndex: 1,
		activeChildUrl: null,
	});
});

test("resolveActiveNavState matches exact and nested child routes", () => {
	assert.deepEqual(resolveActiveNavState("/archive/", NAV_ITEMS), {
		activeTopIndex: 1,
		activeChildUrl: "/archive",
	});
	assert.deepEqual(resolveActiveNavState("/categories/algorithm/", NAV_ITEMS), {
		activeTopIndex: 1,
		activeChildUrl: "/categories",
	});
	assert.deepEqual(resolveActiveNavState("/tags/dp/", NAV_ITEMS), {
		activeTopIndex: 1,
		activeChildUrl: "/tags",
	});
	assert.deepEqual(resolveActiveNavState("/gallery/summer-2026/", NAV_ITEMS), {
		activeTopIndex: 4,
		activeChildUrl: "/gallery",
	});
	assert.deepEqual(resolveActiveNavState("/videos/?tag=all", NAV_ITEMS), {
		activeTopIndex: 4,
		activeChildUrl: "/videos",
	});
	assert.deepEqual(resolveActiveNavState("/about/", NAV_ITEMS), {
		activeTopIndex: 5,
		activeChildUrl: "/about",
	});
	assert.deepEqual(resolveActiveNavState("/sponsor/", NAV_ITEMS), {
		activeTopIndex: 5,
		activeChildUrl: "/sponsor",
	});
});

test("resolveActiveNavState matches direct top-level links and handles unknown/external paths", () => {
	assert.deepEqual(resolveActiveNavState("/friends/", NAV_ITEMS), {
		activeTopIndex: 2,
		activeChildUrl: null,
	});
	assert.deepEqual(resolveActiveNavState("/guestbook/", NAV_ITEMS), {
		activeTopIndex: 3,
		activeChildUrl: null,
	});
	assert.deepEqual(resolveActiveNavState("/unknown-404/", NAV_ITEMS), {
		activeTopIndex: -1,
		activeChildUrl: null,
	});
});
