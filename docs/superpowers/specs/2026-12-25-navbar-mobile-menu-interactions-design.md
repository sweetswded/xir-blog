# Phase 1 设计规格：移动端菜单与导航栏切换交互升级

- **日期**：2026-12-25
- **范围**：`xir-blog`（Astro 6 + Svelte 5 + Tailwind CSS v4 + `@swup/astro`）一期交互升级——移动端菜单（`NavMenuPanel`）与桌面端导航栏切换（`Navbar` + `DropdownMenu`）
- **参考 Open UI 案例**：
  - `1462222377`（Apple Calculator · Switch Modes Menu Interaction）
  - `1505338957`（Whistle · Plus Menu Interaction）
  - `3474951791`（Skiper UI · Accordion Interaction）
  - `1317709420`（Amie · List Accordion and Menu Sheet）
  - `1975833472`（Family · Bottom Navigation Interaction）
  - `1487118317`（Circle · Menu Dropdown Morph Interaction）

---

## 1. 目标与非目标

### 目标
1. 升级移动端菜单弹出层次、汉堡按钮图标形变、手风琴展开平滑度与关闭/焦点闭环。
2. 为桌面导航栏加入跨 Swup 无刷新切页持久化的**滑动激活胶囊指示器**与二级子路由高亮。
3. 升级桌面下拉菜单的锚点弹性展开、子项错峰淡入，修复点击子项跳转后下拉菜单悬停残留问题。
4. 消除 `main.css` 与组件局部 `<style>` 的重复样式冲突；零新增 npm 依赖；完整支持键盘操作、`prefers-reduced-motion` 降级与 `.is-theme-transitioning` 防闪烁保护。

### 非目标
- 本期不修改文章卡片（`PostCard.astro`）、画廊（`gallery/`）、视频页（`videos.astro`）或文章页滚动替换顶栏标题。
- 不改动 `src/constants/lqips.json` 和 `src/pages/videos.astro` 中已有未提交改动。

---

## 2. 架构与模块划分

| 模块 | 职责 | 涉及文件 |
| --- | --- | --- |
| 路由归属纯函数 | 将任意 `pathname` 匹配到顶栏一级项索引与具体激活子项 URL，不依赖 DOM，便于单测 | 新增 `src/utils/navbar-active.ts` |
| 桌面导航与滑动胶囊 | 渲染 `#navbar-desktop-nav` + `#navbar-active-pill`、汉堡形变按钮 `#nav-menu-switch`，统一管理导航浮层互斥与 Swup/Resize 联动 | 修改 `src/components/layout/Navbar.astro`、`src/styles/navbar.css` |
| 桌面下拉菜单 | 统一语义开关态、锚点弹性展开、子项 stagger 进场、点击子链接即收起、保留键盘方向键导航 | 修改 `src/components/layout/DropdownMenu.astro` |
| 移动端菜单与遮罩 | 渲染 `#nav-menu-backdrop` 与 `#nav-menu-panel`、CSS Grid 真实高度互斥手风琴、当前路由高亮、统一关闭回调与焦点归还 | 修改 `src/components/layout/NavMenuPanel.astro` |
| 样式去重与清理 | 移除 `main.css` 中与 `DropdownMenu`/`NavMenuPanel` 重复的旧下拉/手风琴规则，避免样式覆盖冲突 | 修改 `src/styles/main.css` |
| 切页同步保护 | 确保 `Layout.astro` 既有外部点击关闭不与新菜单控制器产生状态失同步 | 按需最小调整 `src/layouts/Layout.astro`（仅移除重复的 `nav-menu-panel` 裸操作，由统一控制器接管） |

---

## 3. 详细交互设计

### 3.1 路由匹配纯函数（`src/utils/navbar-active.ts`）

导出纯函数：
- `normalizeNavPath(input: string, base?: string): string`：剔除 origin/query/hash，统一前导 `/`、合并重复斜杠、非根路径移除尾斜杠（根路径保持 `"/"`）。
- `resolveActiveNavState(pathname: string, items: NavMatchItem[], base?: string): ActiveNavMatch`：
  - 返回 `{ activeTopIndex: number; activeChildUrl: string | null }`（未命中时 `activeTopIndex = -1`）。
  - 匹配优先级：
    1. 忽略外链项（`external === true`）。
    2. 精确匹配一级链接或子链接 URL。
    3. 特殊博客路由归属：
       - 分页路径 `/^\d+$/`（如 `/2/`、`/3/`）归属根路径 `/`（「主页」）。
       - 文章详情 `/posts/...` 归属包含 `/archive` 或 url 为 `/post` 的一级项（「文章」）。
       - 前缀匹配子链接或非根一级链接（如 `/gallery/album-1/` 归属 `/gallery` -> 「我的」，`/categories/algo/` 归属 `/categories` -> 「文章」，`/tags/dp/` 归属 `/tags` -> 「文章」），按最长路径前缀优先。

### 3.2 移动端菜单（`NavMenuPanel.astro` + `#nav-menu-switch`）

1. **汉堡 `≡` ↔ 关闭 `×` 形变**：
   - `#nav-menu-switch` 内嵌 3 根 `<span>`（或轻量内联 `<svg>` 3 条 `<line>`），配置 `aria-expanded="false"` 与 `aria-controls="nav-menu-panel"`。
   - 打开态（`#nav-menu-switch[data-open="true"]`）：顶线 `translateY(5px) rotate(45deg)`，中线 `opacity: 0; scaleX(0.2)`，底线 `translateY(-5px) rotate(-45deg)`，时长 240ms `cubic-bezier(0.22, 1, 0.36, 1)`。
2. **背景遮罩 `#nav-menu-backdrop`**：
   - 作为 `#navbar` 的非 `div` 直接子元素（`<button id="nav-menu-backdrop" type="button" tabindex="-1" aria-hidden="true">`），避免命中 `navbar.css` 的 `#navbar > div` 选择器，同时规避 `#navbar > div` 开启 `backdrop-filter` 后创建 `fixed` 包含块的问题；`#navbar > div` 保持 `relative z-50` 位于 `z-40` 遮罩之上。
   - 仅 `< lg` 可见，`fixed inset-0 top-18 z-40`（不遮住顶栏本身，方便再次点击顶栏按钮或切换主题），关闭态 `opacity-0 pointer-events-none`，打开态 `opacity-100 pointer-events-auto bg-black/20 dark:bg-black/40 backdrop-blur-[2px]`，过渡 220ms。
3. **锚点弹性浮层 `#nav-menu-panel`**：
   - `transform-origin: top right`。
   - 关闭态：`float-panel-closed` 表现为 `opacity: 0; transform: translateY(-6px) scale(0.92); pointer-events: none`，退出过渡 `160ms cubic-bezier(0.4, 0, 1, 1)`。
   - 打开态：`opacity: 1; transform: translateY(0) scale(1); pointer-events: auto`，展开过渡 `260ms cubic-bezier(0.22, 1.12, 0.36, 1)`。
   - 一级菜单项 `.mobile-menu-item` 注入 `--item-index`：打开时 `transition-delay: calc(min(var(--item-index), 6) * 24ms)`，从 `opacity: 0; translateY(-4px)` 过渡到自然态；关闭时延迟为 `0ms`。
4. **CSS Grid 真实高度互斥手风琴**：
   - `.mobile-submenu` 使用 `display: grid; grid-template-rows: 0fr; transition: grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease`。
   - 内部包裹 `.mobile-submenu-inner { overflow: hidden; min-height: 0; }`。
   - `[data-expanded="true"]` 时 `grid-template-rows: 1fr; opacity: 1`，箭头旋转 `180deg`，互斥自动折叠其他已展开分组。
5. **单一状态控制器 & 关闭闭环**：
   - 在 `Navbar.astro` 统一提供 `setMobileMenuOpen(open: boolean, options?: { restoreFocus?: boolean })` 并挂到自定义事件或控制器引用上，避免多处直接操作 `float-panel-closed`。
   - 触发关闭的场景：再次点击 `#nav-menu-switch`、点击 `#nav-menu-backdrop`、点击面板外区域、点击菜单内任意链接、按 `Escape`（此时 `restoreFocus: true` 将焦点还给 `#nav-menu-switch`）、打开其他导航面板（显示设置/音乐/主题/搜索）、窗口宽度变为 `>= 1024px`、以及 Swup `visit:start`。
   - 同步渲染移动端当前路由高亮（`data-active="true"`、`aria-current="page"`）。

### 3.3 桌面端导航栏与滑动胶囊（`Navbar.astro` + `DropdownMenu.astro` + `navbar.css`）

1. **持久化滑动激活胶囊 `#navbar-active-pill`**：
   - 放置于桌面导航容器 `#navbar-desktop-nav`（`position: relative`）内，绝对定位在所有链接底层（`z-index: 0; pointer-events: none; rounded-lg`），导航按钮层级 `relative z-10`。
   - 样式：亮色 `background: color-mix(in oklch, var(--primary) 12%, transparent)`，暗色 `background: color-mix(in oklch, var(--primary) 18%, transparent); box-shadow: inset 0 0 0 1px color-mix(in oklch, var(--primary) 22%, transparent)`；当前激活顶栏项文字保持 `text-(--primary)`。
   - 几何定位：读取当前激活项 `[data-nav-index="i"]` 的 `offsetLeft`、`offsetWidth`、`offsetTop`、`offsetHeight`，设置 `transform: translate3d(left, top, 0)` 与 `width`、`height`。
   - 首次定位加 `data-instant="true"` 关闭过渡避免首屏飞入；次帧移除后开启 `transform 320ms cubic-bezier(0.22, 1.08, 0.36, 1), width 320ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 180ms ease`。
   - 监听：`window.swup.hooks.on("visit:start", (visit) => updateActiveNav(visit.to.url))` 提前预滑，`content:replace` / `page:view` / `popstate` 校正对齐，`ResizeObserver` 监听 `#navbar-desktop-nav` 宽度变化（含 1280px 隐藏/显示 `.navbar-icon` 断点）。
2. **下拉菜单锚点弹性 + 子项 Stagger + 点击即收起（`DropdownMenu.astro`）**：
   - 面板设置 `transform-origin: top center`，关闭态 `opacity: 0; visibility: hidden; transform: translateY(-6px) scale(0.95)`（150ms 退出），打开态 `opacity: 1; visibility: visible; transform: translateY(0) scale(1)`（220ms `cubic-bezier(0.22, 1.08, 0.36, 1)`）。
   - 每个 `.dropdown-item` 注入 `--item-index`，打开时按 `calc(min(var(--item-index), 6) * 18ms)` 错峰淡入微上浮，关闭时 `0ms` 延迟。
   - 统一关闭保护：点击 `.dropdown-item`（或 Swup `visit:start`）时，给 `.dropdown-container` 设置 `data-force-closed="true"` 并立即移除 `data-open`，使其覆盖 `:hover` / `:focus-within` 瞬间收起；待 `mouseleave` 或下一次键盘交互后清除 `data-force-closed`，彻底消除鼠标悬停残留。
   - 保留 `Enter`、`Space`、`ArrowDown`、`ArrowUp`、`Escape` 完整键盘交互。

---

## 4. 无障碍、主题切换与性能约束

- **Reduced Motion**：在 `@media (prefers-reduced-motion: reduce)` 下，将胶囊滑动、下拉弹性缩放、菜单项错峰延迟、图标形变与 Grid 手风琴过渡统一降级为 `transition-duration: 0.01ms` / `transition-delay: 0ms`，保留清晰视觉状态变化。
- **主题切换防闪烁**：将 `#navbar-active-pill`、`#nav-menu-backdrop` 纳入 `.is-theme-transitioning` 保护规则，防止切换亮/暗色时色值滞后。
- **Swup 安全**：`#navbar` 不在 Swup 替换容器内，所有事件监听仅注册一次，通过 `window.swup.hooks`（兼容延迟加载 `swup:enable` 事件）订阅路由切换，杜绝重复绑定。

---

## 5. 验证标准

1. **自动化单元测试**：使用 `npx tsx --test` 覆盖 `src/utils/navbar-active.ts` 的 10+ 路由场景（根路径、分页 `/2/`、文章 `/posts/xxx/`、归档/分类/标签、相册列表与详情、视频、关于/赞助、外链忽略、未知 404、带 query/hash）。
2. **类型与构建校验**：运行 `pnpm check` 与 `pnpm build` 均零错误通过，且 `pnpm lint`（Biome）检查通过。
3. **浏览器多视口验收**：
   - 桌面端（1440px 与 1100px 隐藏图标断点）：验证胶囊首屏无飞入、Swup 切页平滑跟滑、下拉锚点弹性与子项错峰、点击子项即收起、键盘导航与 `Esc`。
   - 移动端（390px）：验证汉堡 ↔ `×` 形变、轻毛玻璃遮罩、Grid 互斥手风琴平滑展开、点击链接或遮罩自动收起、打开搜索/音乐/主题面板互斥收起、`Esc` 焦点归还。
   - 暗色模式与 `prefers-reduced-motion: reduce` 均无视觉错位或闪烁。
