# Phase 2 设计规格：文章卡片悬停质感与列表/网格 FLIP 重排

- **日期**：2026-12-25
- **范围**：`xir-blog`（Astro 6 + Svelte 5 + Tailwind CSS v4 + `@swup/astro`）二期交互升级——文章卡片悬停/按压反馈、列表 ↔ 网格 FLIP 平滑重排、显示设置布局按钮 Bug 修复
- **参考 Open UI 案例**：
  - `1035001654`（Apple App Store · Featured Card Morph）
  - `1695851188`（Days · Event Card Morph）
  - `1502168449`（Snapseed · Grid Toggle Interaction）

---

## 1. 目标与非目标

### 目标
1. 解除 `.onload-animation` 的 `forwards` 对卡片 `transform` 的永久锁定，使文章卡片在首屏入场后可自由响应悬停、按压与 FLIP 位移。
2. 全面升级有封面与无封面两种 `PostCard` 的整卡悬停层次、青绿描边高光、按压回弹以及卡内元素（标题竖条、右侧进入箭头、封面图）协同动效。
3. 将列表 ↔ 网格切换从整块 200ms 淡出跳变升级为单卡 **FLIP 平滑滑移重排**，支持快速连点中断重算与 Swup 切页布局同步。
4. 修复 `DisplaySettingsIntegrated.svelte` 中点击已激活「列表/网格」按钮反而触发反向切换的 Bug。
5. 完整支持 `@media (prefers-reduced-motion: reduce)` 与 `.is-theme-transitioning` 防闪烁，零新增 npm 依赖。

### 非目标
- 本期不新增摘要展开按钮、不修改分类栏结构、不触碰画廊与视频页（留待第三期）。
- 不改动未暂存的 `src/constants/lqips.json` 和 `src/pages/videos.astro`。

---

## 2. 模块划分与文件边界

| 模块 | 职责 | 涉及文件 |
| --- | --- | --- |
| FLIP 几何纯函数 | 计算前后矩形位移、视口裁剪、离屏跳过、温和统一缩放系数与错峰延迟，零 DOM 依赖，可单测 | 新增 `src/utils/post-card-flip.ts`、新增 `tests/post-card-flip.test.ts` |
| 文章卡片交互样式 | 解除 `onload-animation` 锁定；整卡悬停上浮/青绿高光边框/分层阴影/安全按压；标题竖条、进入箭头、封面图协同微动效；Reduced Motion 降级 | 修改 `src/components/layout/PostCard.astro` |
| 列表/网格 FLIP 编排 | 替换整块淡出为单卡 FLIP（捕获→切布局/重算瀑布流→反向归位→弹性滑入）、支持连点中断清理、接入 Swup `content:replace`/`page:view` 生命周期 | 修改 `src/components/layout/PostPage.astro` |
| 显示设置按钮修复 | 将 `switchLayout()` 改为接收显式目标模式 `switchLayout("list" \| "grid")`，已处于目标模式时跳过 | 修改 `src/components/controls/DisplaySettingsIntegrated.svelte` |

---

## 3. 详细交互设计

### 3.1 FLIP 几何计算（`src/utils/post-card-flip.ts`）

导出纯函数：
- `computeCardFlip(first: FlipRect, last: FlipRect, viewportHeight: number, visibleIndex: number): CardFlipPlan | null`
  - **视口裁剪**：仅当 `first` 或 `last` 任一矩形与 `[-160, viewportHeight + 160]` 垂直区间相交时参与动画；完全离屏的卡片返回 `null`。
  - **位移向量**：`dx = first.left - last.left`，`dy = first.top - last.top`。
  - **温和等比缩放**：为避免文本卡片在宽列表与双列网格间切换时出现文字拉扁变形，不使用非等比 `scaleX/scaleY`，改为温和的轻微统一缩放 `scale`（围绕 `0.97`–`1.03` 区间按面积比夹紧；若尺寸几乎不变则取 `1`）。
  - **阈值跳过**：当 `|dx| < 1 && |dy| < 1 && |scale - 1| < 0.005` 时返回 `null`。
  - **错峰延迟**：`delayMs = Math.min(Math.max(0, visibleIndex) * 22, 132)`。

### 3.2 文章卡片悬停与按压（`PostCard.astro`）

1. **解除入场动画锁定**：
   - 在 `PostCard.astro` 中将 `.post-card-wrapper.onload-animation` 改为 `opacity: 1; animation: post-card-enter 220ms cubic-bezier(0.22, 1, 0.36, 1) backwards;`（`from { opacity: 0; transform: translateY(1.25rem); }`），播完即释放 `transform`，且 FLIP 播放时设置 `animation: none`。
2. **整卡悬停与安全按压**：
   - 仅支持 `@media (hover: hover)` 下的悬停微抬：`transform: translateY(-3px)`；边框过渡到 `color-mix(in oklch, var(--primary) 38%, transparent)`；亮色阴影 `0 10px 26px -12px color-mix(in oklch, var(--primary) 26%, rgba(15, 23, 42, 0.16))`，暗色阴影 `0 12px 28px -12px rgba(0, 0, 0, 0.48)`。
   - 按压反馈：仅当用户按下标题、封面或右侧进入按钮时（`.post-card-wrapper:has(.post-card-title:active, .post-card-image:active, .post-card-enter-btn:active)`）触发 `transform: translateY(-1px) scale(0.992)`，避免点选标签 `#tag` 时误压整卡。
3. **卡内多元素协同**：
   - 桌面标题左侧竖条（`.post-card-title::before`）：整卡悬停时高度微扩（`transform: scaleY(1.18)`）、亮度微提。
   - 无封面右侧按钮（`.post-card-enter-btn`）：整卡悬停时背景切换至 `var(--enter-btn-bg-hover)`，内部右箭头平移 `translateX(3px)`。
   - 有封面图片（`.post-card-image`）：图片缩放改为 `420ms cubic-bezier(0.22, 1, 0.36, 1)`、`scale(1.06)`；悬停遮罩与居中箭头弹性淡入；整卡悬停时封面轻微响应。

### 3.3 列表 ↔ 网格 FLIP 编排（`PostPage.astro`）与按钮修复（`DisplaySettingsIntegrated.svelte`）

1. **FLIP 流程**：
   - 接收 `layoutChange` 事件后，若 `prefers-reduced-motion: reduce` 生效，则直接同步切换类名并重算瀑布流（无位移）。
   - 正常模式下：
     1. 清理上一轮尚未结束的 FLIP 内联样式与定时器（保障快速连点不闪烁）。
     2. 读取每张 `.post-card-item` 的 `first = el.getBoundingClientRect()`。
     3. 同步切换 `.list-mode` / `.grid-mode` 与瀑布流定位，读取每张卡的 `last = el.getBoundingClientRect()`。
     4. 对每个 `computeCardFlip(...)` 非空的卡片：设置 `data-flip-state="inverting"`、`transition: none`、`animation: none`、`transform: translate3d(dx, dy, 0) scale(scale)`、`opacity: 0.92`。
     5. 强制单次 reflow 后，切到 `data-flip-state="playing"`，应用 `transition: transform 360ms cubic-bezier(0.22, 1.04, 0.36, 1) ${delay}ms, opacity 240ms ease-out ${delay}ms`，恢复 `transform: translate3d(0, 0, 0) scale(1)` 与 `opacity: 1`。
     6. 监听 `transitionend`（并设 560ms 兜底定时器）清理内联 `transform`、`opacity`、`transition` 与 `data-flip-state`，归还悬停控制权。
2. **Swup 生命周期同步**：
   - 绑定 `window.swup.hooks.on("content:replace", initLayout)` 与 `page:view`（单次守卫），确保翻页 `/2/`、`/3/` 或从其他页面返回首页时布局模式一致。
3. **显示设置按钮修复**：
   - `DisplaySettingsIntegrated.svelte` 中 `switchLayout(target?: "list" | "grid")` 若 `target === currentLayout` 直接返回；同时按钮禁用时间从 500ms 调整为 320ms 以匹配更干脆的 FLIP 节奏。

---

## 4. 验证标准

1. `node --test tests/post-card-flip.test.ts`：覆盖坐标位移、视口裁剪、离屏跳过、微差阈值跳过、温和缩放夹紧与错峰上限。
2. `pnpm exec biome check`、`pnpm check`（`astro check`）零错误零警告。
3. 浏览器实测：
   - 桌面端列表 ↔ 网格连续切换（含快速连点与点击已选中按钮不误切换），确认卡片真实触发 FLIP 位移且结束后内联样式清零、悬停微抬正常生效。
   - 暗色模式与移动端（390px）卡片无布局错位。
   - `prefers-reduced-motion: reduce` 下切换布局无位移残留。
