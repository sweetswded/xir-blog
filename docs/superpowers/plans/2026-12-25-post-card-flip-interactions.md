# Phase 2: Post Card Hover & FLIP Layout Transition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `PostCard` hover/press motion, replace `PostPage`'s fade-out layout switch with true per-card FLIP transitions, wire Swup layout sync, and fix the `DisplaySettingsIntegrated` list/grid button toggle bug.

**Architecture:** Extract pure FLIP geometry calculations into `src/utils/post-card-flip.ts` (TDD via Node 24 `node:test`), unlock `PostCard` transforms from `onload-animation`'s `forwards` fill-mode and add cohesive hover/press styling in `src/components/layout/PostCard.astro`, orchestrate interrupt-safe FLIP + Swup hooks in `src/components/layout/PostPage.astro`, and pass explicit target layout modes in `src/components/controls/DisplaySettingsIntegrated.svelte`.

**Tech Stack:** Astro 6, Svelte 5, Tailwind CSS v4, TypeScript (`--isolatedDeclarations`), `@swup/astro`, Node 24 `node:test`, Biome.

---

### Task 1: Pure FLIP Geometry Helper (TDD)

**Files:**
- Create: `tests/post-card-flip.test.ts`
- Create: `src/utils/post-card-flip.ts`

- [ ] **Step 1: Write failing unit tests in `tests/post-card-flip.test.ts`**
  Cover:
  1. `computeCardFlip` computes `dx = first.left - last.left`, `dy = first.top - last.top`, subtle clamped `scale` within `[0.97, 1.03]`, and staggered `delayMs` capped at `132ms`.
  2. Offscreen cards (both `first` and `last` outside `[-160, viewportHeight + 160]`) return `null`.
  3. Entering/leaving cards (only one of `first` or `last` intersects viewport margin) still return a valid plan.
  4. Negligible movement (`|dx| < 1 && |dy| < 1 && |scale - 1| < 0.005`) returns `null`.
  5. Zero-width / zero-height rects safely return `null`.

- [ ] **Step 2: Run `node --test tests/post-card-flip.test.ts` and verify RED failure**

- [ ] **Step 3: Implement `src/utils/post-card-flip.ts` with explicit exported signatures**
  Export `FlipRect`, `CardFlipPlan`, `isRectNearViewport`, and `computeCardFlip`.

- [ ] **Step 4: Run `node --test tests/post-card-flip.test.ts` and `biome check --write`, verify GREEN, commit**

---

### Task 2: PostCard Hover, Press, & Animation Unlock (`PostCard.astro`)

**Files:**
- Modify: `src/components/layout/PostCard.astro`
- Modify: `src/styles/main.css` (add `.post-card-wrapper` to `.is-theme-transitioning:not(.use-view-transition)` transition guard if needed)

- [ ] **Step 1: Upgrade `PostCard.astro` styles & cover/enter-btn micro-interactions**
  - Override `.post-card-wrapper.onload-animation` to use `opacity: 1; animation: post-card-enter 220ms cubic-bezier(0.22, 1, 0.36, 1) backwards;` so resting `transform` is completely unlocked once entered.
  - Add resting transition (`transform`, `box-shadow`, `border-color`, `background-color`) with hover lift (`translateY(-3px)`), cyan-tinted border highlight (`color-mix(in oklch, var(--primary) 38%, transparent)`), calibrated light/dark shadow, and safe active press (`scale(0.992)` via `:has(.post-card-title:active, .post-card-image:active, .post-card-enter-btn:active)`).
  - Add coordinated hover responses on `.post-card-title::before` (`scaleY(1.18)`), `.post-card-enter-btn` & its chevron (`translateX(3px)`), and `.post-card-image` (`420ms cubic-bezier(0.22, 1, 0.36, 1)` smooth scale `1.06` + crisp overlay chevron).
  - Disable hover lift when `[data-flip-state]` is active so FLIP owns `transform` cleanly.
  - Add `@media (prefers-reduced-motion: reduce)` degradation (disables `post-card-enter` animation, lift, scale, and chevron slide).

- [ ] **Step 2: Run `biome check` and commit Task 2**

---

### Task 3: FLIP Layout Transition & Swup Sync (`PostPage.astro`) + Layout Button Fix (`DisplaySettingsIntegrated.svelte`)

**Files:**
- Modify: `src/components/layout/PostPage.astro`
- Modify: `src/components/controls/DisplaySettingsIntegrated.svelte`

- [ ] **Step 1: Upgrade `PostPage.astro` to interrupt-safe FLIP + Swup lifecycle**
  - Import `computeCardFlip` from `@/utils/post-card-flip`.
  - Remove the old `.layout-switching` 200ms whole-container fade-out and the blanket `#post-list-container > :global(*)` transition.
  - In `updatePostListLayout(layout)`:
    - Clean up any active FLIP inline styles/timers first (`clearCardFlipStyles`).
    - If `prefers-reduced-motion: reduce`, apply layout classes immediately without FLIP.
    - Otherwise: capture `first` rects -> apply layout classes & masonry -> capture `last` rects -> compute plans with `computeCardFlip` -> apply inverted transforms (`transition: none; animation: none`) -> force single reflow -> transition smoothly to identity (`360ms cubic-bezier(0.22, 1.04, 0.36, 1)` + stagger) -> clear inline styles on `transitionend` / 560ms fallback.
  - Bind Swup hooks (`content:replace` & `page:view`, guarded once via `window` or module flag) so paginated routes (`/2/`, `/3/`) and Swup returns to `/` always apply the active layout cleanly.

- [ ] **Step 2: Fix `DisplaySettingsIntegrated.svelte` list/grid buttons**
  - Update `switchLayout(targetLayout?: "list" | "grid")`: resolve `nextLayout = targetLayout ?? (currentLayout === "list" ? "grid" : "list")`; return early if `nextLayout === currentLayout`; set lock duration to `320ms`.
  - Wire List button to `onclick={() => switchLayout("list")}` and Grid button to `onclick={() => switchLayout("grid")}`.

- [ ] **Step 3: Run `node --test`, `biome check`, `pnpm check`, and commit Task 3**

---

### Task 4: Live Multi-Viewport Verification

- [ ] **Step 1: Verify live in browser against `http://localhost:4321/`**
  - Verify `PostCard` resting hover lift, cyan highlight border, enter-button chevron slide, and press state on both light and dark modes.
  - Open Display Settings -> click already-active "列表" button (confirm NO unwanted toggle!) -> click "网格" (verify FLIP transition runs cleanly, cards glide into 2-column grid, inline styles clear afterward, hover still works) -> rapid-click "列表" <-> "网格" (confirm zero stuck transforms or opacity glitches).
  - Verify Swup navigation to `/2/` preserves layout mode and card hover polish.
  - Verify mobile (390px) & `prefers-reduced-motion: reduce`.
