# Phase 1: Navbar & Mobile Menu Interactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `xir-blog`'s mobile navigation menu and desktop navbar transitions with Open UI-inspired motion, persistent Swup-aware active route pill, Grid accordion, hamburger-to-X icon morph, and unified accessibility/focus management.

**Architecture:** Extract pure route-matching logic into `src/utils/navbar-active.ts` (TDD with `node:test`), consolidate duplicated dropdown/mobile-menu CSS out of `src/styles/main.css` into `src/styles/navbar.css`, and coordinate desktop active-pill positioning + mobile menu open/close/focus state from a single controller in `src/components/layout/Navbar.astro` wired to Swup lifecycle hooks (`visit:start`, `content:replace`, `page:view`).

**Tech Stack:** Astro 6, Tailwind CSS v4, TypeScript (explicit exported signatures for `--isolatedDeclarations`), `@swup/astro`, Node 24 native `node:test`, Biome.

---

### Task 1: Pure Route Matching Utility (TDD)

**Files:**
- Create: `tests/navbar-active.test.ts`
- Create: `src/utils/navbar-active.ts`

- [ ] **Step 1: Write the failing unit tests in `tests/navbar-active.test.ts`**

```ts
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
		children: [
			{ url: "/gallery/" },
			{ url: "/videos/" },
			{ url: "/bangumi/" },
		],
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

test("normalizeNavPath cleans origin, query, hash, and trailing slashes", () => {
	assert.equal(normalizeNavPath("/"), "/");
	assert.equal(normalizeNavPath("/videos/?tab=all#top"), "/videos");
	assert.equal(normalizeNavPath("https://www.xiri.it.com/posts/demo/"), "/posts/demo");
	assert.equal(normalizeNavPath("//gallery///2026//"), "/gallery/2026");
	assert.equal(normalizeNavPath("/blog/archive/", "/blog/"), "/archive");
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
	assert.deepEqual(resolveActiveNavState("/videos/", NAV_ITEMS), {
		activeTopIndex: 4,
		activeChildUrl: "/videos",
	});
	assert.deepEqual(resolveActiveNavState("/about/", NAV_ITEMS), {
		activeTopIndex: 5,
		activeChildUrl: "/about",
	});
});

test("resolveActiveNavState matches direct top-level links and handles unknown/external paths", () => {
	assert.deepEqual(resolveActiveNavState("/friends/", NAV_ITEMS), {
		activeTopIndex: 2,
		activeChildUrl: null,
	});
	assert.deepEqual(resolveActiveNavState("/unknown-404/", NAV_ITEMS), {
		activeTopIndex: -1,
		activeChildUrl: null,
	});
});
```

- [ ] **Step 2: Run test to verify RED failure**

Run: `node --test tests/navbar-active.test.ts` (cwd: `d:\project\xiri-blog\xir-blog`)
Expected: FAIL with module not found for `../src/utils/navbar-active.ts`.

- [ ] **Step 3: Implement minimal `src/utils/navbar-active.ts`**

```ts
export interface NavMatchChild {
	url: string;
	external?: boolean;
}

export interface NavMatchItem {
	url: string;
	external?: boolean;
	children?: NavMatchChild[];
}

export interface ActiveNavMatch {
	activeTopIndex: number;
	activeChildUrl: string | null;
}

export function normalizeNavPath(input: string, base = "/"): string {
	let raw = input.trim();
	if (!raw) return "/";

	try {
		if (/^https?:\/\//i.test(raw)) {
			raw = new URL(raw).pathname;
		}
	} catch {
		// fall back to string cleanup
	}

	const withoutHash = raw.split("#")[0] ?? "";
	const withoutQuery = withoutHash.split("?")[0] ?? "";
	let normalized = `/${withoutQuery}`.replace(/\/{2,}/g, "/");

	const cleanBase = `/${base.trim()}`.replace(/\/{2,}/g, "/").replace(/\/$/, "");
	if (cleanBase && cleanBase !== "/" && normalized.startsWith(cleanBase)) {
		const stripped = normalized.slice(cleanBase.length);
		if (!stripped || stripped.startsWith("/")) {
			normalized = stripped || "/";
		}
	}

	if (normalized.length > 1 && normalized.endsWith("/")) {
		normalized = normalized.slice(0, -1);
	}
	return normalized || "/";
}

function isPrefixMatch(path: string, candidate: string): boolean {
	if (candidate === "/") return path === "/";
	return path === candidate || path.startsWith(`${candidate}/`);
}

export function resolveActiveNavState(
	pathname: string,
	items: NavMatchItem[],
	base = "/",
): ActiveNavMatch {
	const target = normalizeNavPath(pathname, base);

	// 1. Exact match on child links or direct top-level links
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item || item.external) continue;

		if (item.children && item.children.length > 0) {
			for (const child of item.children) {
				if (child.external) continue;
				const childPath = normalizeNavPath(child.url, base);
				if (target === childPath) {
					return { activeTopIndex: i, activeChildUrl: childPath };
				}
			}
		} else {
			const topPath = normalizeNavPath(item.url, base);
			if (target === topPath) {
				return { activeTopIndex: i, activeChildUrl: null };
			}
		}
	}

	// 2. Pagination routes (/2, /3, ...) map to home link (/)
	if (/^\/\d+$/.test(target)) {
		const homeIndex = items.findIndex(
			(item) => !item.external && normalizeNavPath(item.url, base) === "/",
		);
		if (homeIndex !== -1) {
			return { activeTopIndex: homeIndex, activeChildUrl: null };
		}
	}

	// 3. Longest prefix match across child links and non-root top-level links
	let bestMatch: ActiveNavMatch = { activeTopIndex: -1, activeChildUrl: null };
	let bestLen = -1;

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item || item.external) continue;

		if (item.children && item.children.length > 0) {
			for (const child of item.children) {
				if (child.external) continue;
				const childPath = normalizeNavPath(child.url, base);
				if (childPath !== "/" && isPrefixMatch(target, childPath)) {
					if (childPath.length > bestLen) {
						bestLen = childPath.length;
						bestMatch = { activeTopIndex: i, activeChildUrl: childPath };
					}
				}
			}
		}

		const topPath = normalizeNavPath(item.url, base);
		if (topPath !== "/" && isPrefixMatch(target, topPath)) {
			if (topPath.length > bestLen) {
				bestLen = topPath.length;
				bestMatch = { activeTopIndex: i, activeChildUrl: null };
			}
		}
	}

	if (bestMatch.activeTopIndex !== -1) {
		return bestMatch;
	}

	// 4. Individual post detail routes (/posts/...) map to the Posts group
	if (target.startsWith("/posts/")) {
		const postGroupIndex = items.findIndex((item) => {
			if (item.external) return false;
			const topPath = normalizeNavPath(item.url, base);
			if (topPath === "/post" || topPath === "/posts") return true;
			return (item.children ?? []).some(
				(c) => !c.external && normalizeNavPath(c.url, base) === "/archive",
			);
		});
		if (postGroupIndex !== -1) {
			return { activeTopIndex: postGroupIndex, activeChildUrl: null };
		}
	}

	return { activeTopIndex: -1, activeChildUrl: null };
}
```

- [ ] **Step 4: Run test to verify GREEN**

Run: `node --test tests/navbar-active.test.ts`
Expected: All 4 tests PASS with 0 failures.

- [ ] **Step 5: Lint & commit Task 1**

Run: `pnpm exec biome check tests/navbar-active.test.ts src/utils/navbar-active.ts`
Commit: `git add tests/navbar-active.test.ts src/utils/navbar-active.ts && git commit -m "feat(nav): add tested navbar active route resolver"`

---

### Task 2: Consolidate CSS & Add Navbar / Mobile Menu Motion System

**Files:**
- Modify: `src/styles/main.css` (remove duplicated `.dropdown-menu` / `.mobile-submenu` rules around lines 352-415; add `#navbar-active-pill` & `#nav-menu-backdrop` to `.is-theme-transitioning` guard)
- Modify: `src/styles/navbar.css` (add unified styles for `#navbar-active-pill`, `#nav-menu-switch` 3-line morph, `#nav-menu-backdrop`, `#nav-menu-panel` top-right anchor spring & stagger, Grid `.mobile-submenu`, desktop `.dropdown-menu` anchor spring + item stagger + `[data-force-closed]`, active item styling, and `@media (prefers-reduced-motion: reduce)`)

- [ ] **Step 1: Remove duplicated dropdown & mobile submenu blocks from `src/styles/main.css`**

Remove lines 352-414 (`/* 下拉菜单样式 */` through `.mobile-dropdown button:focus`) in `src/styles/main.css` so `src/styles/navbar.css` is the single source of truth, and add `#navbar-active-pill` and `#nav-menu-backdrop` into the `.is-theme-transitioning` block at lines 183-193.

- [ ] **Step 2: Add Phase 1 motion & state styles to `src/styles/navbar.css`**

Add clearly sectioned CSS rules at the end of `src/styles/navbar.css`:
- **Desktop active pill (`#navbar-desktop-nav`, `#navbar-active-pill`)**:
  - `#navbar-active-pill`: `position: absolute; top: 0; left: 0; border-radius: 0.5rem; pointer-events: none; z-index: 0; opacity: 0;`
  - Light: `background: color-mix(in oklch, var(--primary) 12%, transparent);`
  - Dark: `background: color-mix(in oklch, var(--primary) 18%, transparent); box-shadow: inset 0 0 0 1px color-mix(in oklch, var(--primary) 22%, transparent);`
  - Animated state (`[data-ready="true"]:not([data-instant="true"])`): `transition: transform 320ms cubic-bezier(0.22, 1.08, 0.36, 1), width 320ms cubic-bezier(0.22, 1.08, 0.36, 1), height 320ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 180ms ease;`
  - `[data-visible="true"]`: `opacity: 1;`
  - Active top nav link/button (`[data-nav-active="true"]`): `color: var(--primary);`
- **Desktop dropdown (`.dropdown-container`, `.dropdown-menu`, `.dropdown-item`)**:
  - `.dropdown-menu`: `position: absolute; top: 100%; left: 50%; padding-top: 0.5rem; z-index: 50; opacity: 0; visibility: hidden; pointer-events: none; transform-origin: top center; transform: translateX(-50%) translateY(-6px) scale(0.95); transition: opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1), visibility 0ms linear 150ms;`
  - Open rule (`.dropdown-container:not([data-force-closed="true"]):hover .dropdown-menu`, `:focus-within`, `[data-open="true"]`): `opacity: 1; visibility: visible; pointer-events: auto; transform: translateX(-50%) translateY(0) scale(1); transition: opacity 200ms ease-out, transform 220ms cubic-bezier(0.22, 1.08, 0.36, 1), visibility 0ms linear 0ms;`
  - `.dropdown-item`: closed `opacity: 0; transform: translateY(-4px); transition: opacity 120ms ease, transform 120ms ease, color 150ms ease, background-color 150ms ease; transition-delay: 0ms;`; open `opacity: 1; transform: translateY(0); transition-delay: calc(min(var(--item-index, 0), 6) * 18ms);`
  - Active child item (`.dropdown-item[data-active="true"]`): `background-color: var(--btn-plain-bg-hover); color: var(--primary);`
- **Hamburger-to-X morph (`#nav-menu-switch .hamburger-line`)**:
  - 3 horizontal rounded bars (`18px × 2px`), `transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;`
  - `[data-open="true"]`: top `translateY(5px) rotate(45deg)`, middle `opacity: 0; transform: scaleX(0.2)`, bottom `translateY(-5px) rotate(-45deg)`.
- **Mobile backdrop (`#nav-menu-backdrop`) & top-right spring panel (`#nav-menu-panel`)**:
  - `#nav-menu-backdrop`: `position: fixed; inset: 4.5rem 0 0 0; z-index: 40; opacity: 0; pointer-events: none; background: rgba(0, 0, 0, 0.2); backdrop-filter: blur(2px); transition: opacity 220ms ease;` (dark: `rgba(0, 0, 0, 0.42)`), `[data-open="true"]`: `opacity: 1; pointer-events: auto;`
  - `#nav-menu-panel`: `transform-origin: top right; transition: opacity 220ms ease-out, transform 260ms cubic-bezier(0.22, 1.12, 0.36, 1);` and `&.float-panel-closed`: `opacity: 0; transform: translateY(-6px) scale(0.92); pointer-events: none; transition: opacity 160ms cubic-bezier(0.4, 0, 1, 1), transform 160ms cubic-bezier(0.4, 0, 1, 1);`
  - `.mobile-menu-item`: closed `opacity: 0; transform: translateY(-4px); transition: opacity 120ms ease, transform 120ms ease; transition-delay: 0ms;`; open (`#nav-menu-panel:not(.float-panel-closed) .mobile-menu-item`): `opacity: 1; transform: translateY(0); transition-delay: calc(min(var(--item-index, 0), 6) * 24ms);`
- **Mobile Grid accordion (`.mobile-submenu`, `.mobile-submenu-inner`)**:
  - `.mobile-submenu`: `display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;`
  - `.mobile-submenu-inner`: `overflow: hidden; min-height: 0;`
  - `.mobile-dropdown[data-expanded="true"] .mobile-submenu`: `grid-template-rows: 1fr; opacity: 1;`
  - `.mobile-dropdown[data-expanded="true"] .mobile-dropdown-arrow`: `transform: rotate(180deg);`
  - Active mobile link/trigger (`[data-active="true"]`): `background-color: color-mix(in oklch, var(--primary) 10%, transparent); color: var(--primary);`
- **Reduced motion (`@media (prefers-reduced-motion: reduce)`)**:
  - Override transition durations to `0.01ms` and delays to `0ms` on `#navbar-active-pill`, `.dropdown-menu`, `.dropdown-item`, `#nav-menu-panel`, `.mobile-menu-item`, `#nav-menu-backdrop`, `.mobile-submenu`, and `#nav-menu-switch .hamburger-line`.

- [ ] **Step 3: Verify build compiles CSS cleanly & commit Task 2**

Run: `pnpm check`
Commit: `git add src/styles/main.css src/styles/navbar.css && git commit -m "style(nav): consolidate dropdown/mobile menu styles and add motion tokens"`

---

### Task 3: Upgrade Desktop Dropdown Component (`DropdownMenu.astro`)

**Files:**
- Modify: `src/components/layout/DropdownMenu.astro`

- [ ] **Step 1: Update `DropdownMenu.astro` props, attributes, and script**

Changes:
1. Accept `index: number` prop (optional default `0`) and expose `data-nav-item`, `data-nav-index={index}`, `data-nav-url={processedLink.external ? "" : processedLink.url}` on `.dropdown-container` (with `relative z-10`).
2. Add `style={`--item-index: ${childIndex};`}` and `data-nav-child-url={child.external ? "" : child.url}` to each `<DropdownItem>`.
3. Remove the duplicated local `<style>` block (all dropdown styling now lives in `src/styles/navbar.css`).
4. Replace class-toggling JS with clean state attribute management (`data-open`, `data-force-closed`, `aria-expanded`):
   - Keyboard: `Enter` / `Space` toggles `data-open`; `ArrowDown` opens & focuses first item; `ArrowUp` / `ArrowDown` cycles items; `Escape` closes and restores focus to trigger.
   - Click on `.dropdown-item`: sets `data-force-closed="true"`, clears `data-open` and `aria-expanded="false"`, and blurs active element so `:focus-within` / `:hover` releases immediately on navigation; clears `data-force-closed` on `mouseleave` or next keyboard trigger.
   - Expose `window.closeAllNavDropdowns()` (called by `Navbar.astro` on Swup `visit:start`).

- [ ] **Step 2: Run `pnpm check` and Biome check, then commit Task 3**

Run: `pnpm check` and `pnpm exec biome check src/components/layout/DropdownMenu.astro`
Commit: `git add src/components/layout/DropdownMenu.astro && git commit -m "feat(nav): upgrade desktop dropdown with anchor spring, stagger, and click-close"`

---

### Task 4: Upgrade Mobile Menu (`NavMenuPanel.astro`) & Remove Redundant Outside-Click Handler in `Layout.astro`

**Files:**
- Modify: `src/components/layout/NavMenuPanel.astro`
- Modify: `src/layouts/Layout.astro` (remove only `setClickOutsideToClose("nav-menu-panel", ...)` at lines 813-816 so `Navbar.astro`'s unified controller owns all open/close transitions)

- [ ] **Step 1: Update `NavMenuPanel.astro` markup and accordion script**

Changes:
1. Add `style={`--item-index: ${index};`}` on each `.mobile-menu-item`, add `role="navigation"` and `aria-label="Mobile Navigation"` on `#nav-menu-panel`, and set `min-w-52`.
2. Wrap submenu links inside `<div class="mobile-submenu" data-mobile-submenu><div class="mobile-submenu-inner">...</div></div>` for CSS Grid true-height transitions.
3. Add `data-mobile-nav-index={index}` on triggers/links and `data-mobile-nav-child-url={child.external ? "" : child.url}` on child links for active route highlighting.
4. Remove the duplicated `<style>` block (moved to `src/styles/navbar.css`).
5. Keep accordion mutex click handler cleanly scoped, and on click of any `a[href]` inside `#nav-menu-panel`, invoke `window.setMobileNavMenuOpen?.(false)` so the menu, icon morph, and backdrop all close together immediately.

- [ ] **Step 2: Remove duplicate `setClickOutsideToClose("nav-menu-panel", ...)` in `src/layouts/Layout.astro`**

Remove lines 813-816 in `src/layouts/Layout.astro` so clicking outside `#nav-menu-panel` goes exclusively through `Navbar.astro`'s synchronized `setMobileMenuOpen(false)`.

- [ ] **Step 3: Run `pnpm check` and Biome check, then commit Task 4**

Run: `pnpm check` and `pnpm exec biome check src/components/layout/NavMenuPanel.astro`
Commit: `git add src/components/layout/NavMenuPanel.astro src/layouts/Layout.astro && git commit -m "feat(nav): upgrade mobile menu to CSS Grid accordion and unified close state"`

---

### Task 5: Unified Navbar Controller & Persistent Sliding Active Pill (`Navbar.astro`) + Full Verification

**Files:**
- Modify: `src/components/layout/Navbar.astro`
- Modify: `src/global.d.ts` (declare optional `window.setMobileNavMenuOpen` and `window.closeAllNavDropdowns` if needed for strict TS)

- [ ] **Step 1: Update `Navbar.astro` markup**

Changes:
1. Add `<button id="nav-menu-backdrop" type="button" tabindex="-1" aria-hidden="true" class="lg:hidden"></button>` as a direct non-`div` child of `<div id="navbar" class="z-50 relative" ...>` BEFORE `<div class="... relative z-50 overflow-visible! h-18 px-4">`.
2. Add `id="navbar-desktop-nav"` and `relative` to the desktop link container, render `<span id="navbar-active-pill" aria-hidden="true"></span>` inside it, and pass `index={i}` to `<DropdownMenu link={l} index={i} />`.
3. Replace `#nav-menu-switch`'s static icon with 3 morphing `<span class="hamburger-line ...">` elements plus `aria-expanded="false"`, `aria-controls="nav-menu-panel"`, `data-open="false"`.
4. Embed serialized minimal route-match metadata (`data-nav-items={JSON.stringify(...)}` + `data-base-url={import.meta.env.BASE_URL}`) on `#navbar-desktop-nav` so client script can call `resolveActiveNavState` directly with zero hardcoded routes.

- [ ] **Step 2: Implement unified controller & sliding pill script in `Navbar.astro`**

In `<script>` inside `Navbar.astro`:
1. Import `normalizeNavPath` and `resolveActiveNavState` from `@/utils/navbar-active`.
2. **Mobile menu controller (`setMobileMenuOpen(open, { restoreFocus } = {})`)**:
   - Syncs `#nav-menu-panel` (`float-panel-closed`), `#nav-menu-switch` (`data-open`, `aria-expanded`), `#nav-menu-backdrop` (`data-open`).
   - When opening mobile menu, closes other navbar float panels (`display-setting`, `music-nav-panel`, `theme-mode-panel`).
   - When opening any other navbar float panel, calls `setMobileMenuOpen(false)`.
   - Handles backdrop click, outside document click, `Escape` key (`restoreFocus: true`), `matchMedia("(min-width: 1024px)")` change, and exposes `window.setMobileNavMenuOpen = setMobileMenuOpen`.
3. **Desktop active pill & route highlighting (`updateActiveNav(targetPath, { instant } = {})`)**:
   - Calls `resolveActiveNavState(targetPath, navItems, baseUrl)`.
   - Sets `[data-nav-active]` / `aria-current="page"` on matching desktop item + dropdown child + mobile menu link/group.
   - Positions `#navbar-active-pill` using target element's `offsetLeft`, `offsetTop`, `offsetWidth`, `offsetHeight`; hides pill (`data-visible="false"`) when `activeTopIndex === -1`.
   - First call runs with `instant: true`, then next animation frame sets `data-ready="true"` and removes `data-instant` so subsequent navigations glide smoothly.
   - Attaches `ResizeObserver` on `#navbar-desktop-nav` (re-aligns pill silently when crossing the 1280px `.navbar-icon` breakpoint).
   - Binds Swup hooks (supporting both immediate `window.swup` and `document.addEventListener("swup:enable", ...)`):
     - `visit:start`: calls `setMobileMenuOpen(false)`, `window.closeAllNavDropdowns?.()`, and `updateActiveNav(visit.to.url)` for immediate pre-glide.
     - `page:view` / `content:replace`: calls `updateActiveNav(window.location.pathname)`.
     - `window.addEventListener("popstate", ...)`: calls `updateActiveNav(window.location.pathname)`.

- [ ] **Step 3: Run full automated checks**

Run:
1. `node --test tests/navbar-active.test.ts` -> Expected: All tests PASS.
2. `pnpm exec biome check src/utils/navbar-active.ts src/components/layout/Navbar.astro src/components/layout/DropdownMenu.astro src/components/layout/NavMenuPanel.astro tests/navbar-active.test.ts` -> Expected: 0 errors.
3. `pnpm check` -> Expected: 0 errors.
4. `pnpm build` -> Expected: clean build, exit code 0.

- [ ] **Step 4: Live multi-viewport verification & final commit**

Start `pnpm preview` briefly (or `astro dev`), verify desktop (1440px & 1100px), mobile (390px), dark mode, keyboard navigation, Swup route transitions, and `prefers-reduced-motion: reduce`, then commit Task 5 (`git add src/components/layout/Navbar.astro src/global.d.ts && git commit -m "feat(nav): add persistent Swup sliding pill and unified mobile menu controller"`).
