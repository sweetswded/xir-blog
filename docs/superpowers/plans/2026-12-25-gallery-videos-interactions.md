# Phase 3: Gallery Lightbox & Video Page Interactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix Fancybox v6 lightbox options/styling, add sliding pill tag filters & 3-tier density switcher to the gallery, and add sliding pill filters, mutually-exclusive MP4 playback, and a theater focus modal to the videos page.

**Architecture:** Extract pure media filtering and gallery density width calculation into `src/utils/media-filter.ts` (TDD via `node:test`), migrate `FancyboxManager.astro` and `fancybox-custom.css` to authentic `@fancyapps/ui` v6 APIs/selectors with Swup hook support, upgrade gallery cards/pages (`AlbumCard`, `PhotoCard`, `gallery/index`, `gallery/[album]`), and upgrade `videos.astro` with a lightweight accessible theater `<dialog>` / modal overlay that syncs MP4 playback timestamps cleanly.

**Tech Stack:** Astro 6, Tailwind CSS v4, TypeScript (`--isolatedDeclarations`), `@fancyapps/ui` v6, `@swup/astro`, Node 24 `node:test`, Biome.

---

### Task 1: Pure Media Filter & Gallery Density Utility (TDD)

**Files:**
- Create: `tests/media-filter.test.ts`
- Create: `src/utils/media-filter.ts`

- [ ] **Step 1: Write failing tests in `tests/media-filter.test.ts`**
  Test `matchesMediaFilter` (all tags, exact tag match, case-insensitive query across title/description/location/tags, whitespace trimming, empty fields) and `resolveGalleryColumnWidth` (`compact` -> `180`, `standard` -> `baseWidth`, `large` -> `340`, unknown/clamped fallback).
- [ ] **Step 2: Run `node --test tests/media-filter.test.ts` to verify RED**
- [ ] **Step 3: Implement `src/utils/media-filter.ts` with explicit exported signatures**
- [ ] **Step 4: Run tests + Biome check, verify GREEN, commit**

---

### Task 2: Fancybox v6 API Migration & Frosted Lightbox CSS

**Files:**
- Modify: `src/components/features/FancyboxManager.astro`
- Modify: `src/styles/fancybox-custom.css`

- [ ] **Step 1: Migrate `FancyboxManager.astro` to valid Fancybox v6 options**
  Move `Thumbs` (`type: "modern"`, `showOnStart: true`), `Toolbar` (`counter`, `zoomIn`, `zoomOut`, `toggle1to1`, `rotateCCW`, `rotateCW`, `flipX`, `flipY`, `autoplay`, `thumbs`, `close`), `Zoomable.Panzoom` (`maxScale: 3`), `transition: "slide"`, `infinite: true`, `preload: 3` under `Carousel: { ... }`; set top-level `zoomEffect: !prefersReduced`, `fadeEffect: !prefersReduced`, `dragToClose: true`, `backdropClick: "close"`, `placeFocusBack: true`, `wheel: "slide"`; wire Swup `window.swup.hooks` (`content:replace` / `visit:start`) with single-bind guard.
- [ ] **Step 2: Rewrite `src/styles/fancybox-custom.css` for Fancybox v6 selectors**
  Style `.fancybox__backdrop` (frosted dark blur), `.fancybox__container` v6 tokens (`--f-button-*`, `--f-arrow-*`, `--f-thumb-*`, cyan-accented selected thumb shadow), mobile sizes, and `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 3: Biome check & commit Task 2**

---

### Task 3: Gallery Cards, Sliding Filter Pill & 3-Tier Density Switcher

**Files:**
- Modify: `src/components/pages/gallery/AlbumCard.astro`
- Modify: `src/components/pages/gallery/PhotoCard.astro`
- Modify: `src/pages/gallery/index.astro`
- Modify: `src/pages/gallery/[album].astro`

- [ ] **Step 1: Upgrade `AlbumCard.astro` and `PhotoCard.astro`**
  Add subtle lift, primary-tinted border glow, smooth cover zoom (`420ms cubic-bezier(0.22, 1, 0.36, 1)`), soft hover overlay & bottom-right zoom-in badge on `PhotoCard`, plus reduced-motion fallback.
- [ ] **Step 2: Upgrade `gallery/index.astro` with sliding active pill & smooth filter transitions**
  Add sliding pill inside `<gallery-filter>`, use clean tag/query filtering with staggered fade-in on shown cards, and ResizeObserver pill alignment.
- [ ] **Step 3: Upgrade `gallery/[album].astro` with 3-tier density segmented control**
  Add compact/standard/large segmented control (`紧凑` / `标准` / `大图`) with sliding indicator pill, updating `--col-width` (`180px` / `columnWidth` / `340px`) and persisting to `localStorage` (`galleryDensity`), compatible with Swup navigations.
- [ ] **Step 4: Biome check & commit Task 3**

---

### Task 4: Videos Page Sliding Filter, Mutual Exclusion & Theater Focus Modal

**Files:**
- Modify: `src/pages/videos.astro`

- [ ] **Step 1: Upgrade `videos.astro` cards, sliding tag filter, mutually-exclusive playback & theater modal**
  - Add sliding active pill on tag bar + smooth card filter reveal + card hover lift & cyan border glow.
  - Add play-mutex handler: playing any `<video>` pauses all other card `<video>` elements.
  - Add a clean "聚焦播放" button on each card opening a frosted centered theater modal (supporting both local MP4 with bidirectional `currentTime` + playback state sync and iframe embeds), closing cleanly on `Escape`, backdrop click, close button, or Swup `visit:start`, with focus restored to the opener button.
  - Full `prefers-reduced-motion` support.
- [ ] **Step 2: Run all unit tests, `biome check`, `pnpm check`, commit Task 4**

---

### Task 5: Live Multi-Viewport Browser Verification

- [ ] Verify `/gallery/`, `/gallery/chuxueying/` (3-tier density + Fancybox v6 lightbox + `Esc` close), and `/videos/` (sliding pill filter + MP4 mutex + theater modal timestamp sync + `Esc` focus restore + reduced motion) in headless Chrome and reload the user's open preview tab.
