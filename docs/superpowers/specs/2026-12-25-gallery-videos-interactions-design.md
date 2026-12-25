# Phase 3 设计规格：图片画廊灯箱与视频页交互升级

- **日期**：2026-12-25
- **范围**：`xir-blog`（Astro 6 + Tailwind CSS v4 + `@swup/astro` + `@fancyapps/ui` v6）三期交互升级——Fancybox v6 配置修复与毛玻璃灯箱、相册列表/照片墙密度切换、视频页滑动筛选与影院聚焦弹窗
- **参考 Open UI 案例**：
  - `1312027121`（Airbnb · Media Morph Preview Scale）
  - `1211154797`（Grok · Pull Down to Go Back）
  - `1934107458`（Zomato · Image Preview Slider）
  - `1157047073`（Apple Photos · Pinch to Zoom）
  - `1242079948`（Creme · Recipe Preview Minimise）
  - `1060482617`（JioHotstar · Bottom Filter Tab）
  - `1471171147`（Detail · Tab Switch Morph）

---

## 1. 目标与边界

1. 修正 `FancyboxManager.astro` 中 v5 顶层配置在 `@fancyapps/ui` v6 被静默忽略的问题，正确启用 `zoomEffect`、`dragToClose`、`backdropClick: "close"`、`placeFocusBack`、`wheel: "slide"` 与 `Carousel.{Thumbs, Toolbar, Zoomable}`，并全面重写 `fancybox-custom.css` 适配 v6 类名与青绿高光毛玻璃视觉。
2. 抽离 `src/utils/media-filter.ts` 纯函数（TDD 覆盖）统一画廊与视频的标签/关键词匹配与相册三档密度列宽计算。
3. 升级 `AlbumCard.astro`、`PhotoCard.astro`、`gallery/index.astro` 与 `gallery/[album].astro`：悬停微抬青绿高光、滑动激活胶囊标签筛选、照片卡片柔光放大角标、相册详情页「紧凑 / 标准 / 大图」三档分段密度切换器（持久化到 `localStorage`）。
4. 升级 `videos.astro`：滑动激活胶囊标签筛选 + 平滑过滤过渡、多 MP4 自动互斥暂停、居中毛玻璃「聚焦影院模式」弹窗（无缝双向同步 MP4 播放进度、`Esc` 与遮罩关闭并归还焦点）。
5. 完整兼容 Swup 切页与 `prefers-reduced-motion: reduce` 降级；零新增 npm 依赖；不动 `src/constants/lqips.json`。

---

## 2. 模块划分

| 模块 | 文件 |
| --- | --- |
| 筛选与密度纯函数（TDD） | 新增 `src/utils/media-filter.ts`、`tests/media-filter.test.ts` |
| Fancybox v6 修复与灯箱样式 | 修改 `src/components/features/FancyboxManager.astro`、`src/styles/fancybox-custom.css` |
| 画廊卡片与照片墙升级 | 修改 `src/components/pages/gallery/AlbumCard.astro`、`src/components/pages/gallery/PhotoCard.astro`、`src/pages/gallery/index.astro`、`src/pages/gallery/[album].astro` |
| 视频页筛选、互斥播放与影院弹窗 | 修改 `src/pages/videos.astro` |

---

## 3. 验收标准

1. `node --test tests/navbar-active.test.ts tests/post-card-flip.test.ts tests/media-filter.test.ts` 全部通过。
2. `biome check` 与 `pnpm check`（`astro check`）零错误零警告。
3. 浏览器实测：
   - `/gallery/`：滑动标签胶囊对齐、卡片搜索/标签过滤正常、`AlbumCard` 悬停层次自然。
   - `/gallery/chuxueying/`：「紧凑 / 标准 / 大图」三档切换胶囊滑移并更新 `--col-width` 持久化；点击照片打开 Fancybox v6 毛玻璃灯箱，验证 `Carousel.Thumbs` modern 缩略图条、`counter` 计数器、`zoomEffect` 与 `Esc` 关闭还焦点。
   - `/videos/`：滑动标签胶囊与过滤过渡正常；MP4 互斥暂停生效；点击「聚焦播放」平滑打开居中毛玻璃影院弹窗并继承/回写播放时间，`Esc` 或遮罩点击关闭并归还焦点；`prefers-reduced-motion: reduce` 降级有效。
