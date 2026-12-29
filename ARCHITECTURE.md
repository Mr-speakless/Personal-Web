# 架构与实现决定

## 实际结构

| 路径 | 职责 |
| --- | --- |
| `src/main.tsx` | 根据 pathname 选择页面；清洁 URL 的目录索引由构建脚本提供 |
| `src/config/routes.json` | 公共路由、标题、description；构建脚本也读取 |
| `src/config/motion.ts` | 动画、点阵、金属材质、灯光和鼠标响应的有类型默认参数 |
| `src/config/frame.ts` | 方框描边宽度与角块尺寸（写入 `--stroke` / `--corner`） |
| `scripts/optimize-assets.mjs` | sharp 转 WebP 的素材脚本（长边 3072、保留透明） |
| `src/content/projects.ts` | 八个项目的 slug、卡片图/封面、文案、规格，以及按 Figma 顺序的 `blocks`（heading/sub/paragraphs/note/video/embed/loop/media/columns/flip/journey/sitemap，图片带裁切比例） |
| `src/content/media.ts` | Figma 导出素材的稳定本地路径 |
| `src/pages/` | Work、About、共用详情模板 `ProjectPage`，以及 `CapeStory`、`ErosStory` 两个定制正文 |
| `src/features/cape/` | CAPE 的交互模块，每个文件一个（自录、关键角度、坐姿墙、检测位置、洞察照片、交互步骤、原型测试、产品、弹窗、练习记录）。产品 `ProductFilm.tsx` 播放 Blender 预渲染帧，拖动、惯性与缓存参数在文件顶部 `FILM`；`productAnchors.ts` 由脚本生成，勿手改；素材表在 `src/content/capeAssets.ts` |
| `src/components/layout/` | Navigation、Footer（角块由 `.frame` CSS 绘制，不再有 BorderCorners 组件） |
| `src/components/projects/` | `ProjectCard`、`ProjectBlocks`（blocks 渲染器与 `Media` 裁切图片盒） |
| `src/features/hero/` | 点阵 canvas 与 Three.js OBJ 模型 |
| `src/styles/global.css` | 设计 tokens 和桌面布局 |
| `src/styles/mobile.css` | 手机端（≤640px）字号、行距、间距、底部导航栏和图片查看器样式 |
| `src/components/layout/{SiteHeader,Lightbox}.tsx` | 手机端底部导航栏（下滑隐藏）；触屏点开放大、左右滑动的图片查看器 |
| `src/hooks/useMediaQuery.ts` | 手机断点（与 mobile.css 保持一致） |
| `scripts/postbuild.mjs` | 静态页面目录、逐页 SEO 元数据、sitemap、404 |
| `public/assets/figma/` | 从当前 Figma 画板导出并压缩的本地媒体 |
| `public/assets/3d/` | 用户 OBJ 的运行副本 |
| `public/assets/cards/` | 用户提供的卡片 Default/Hover 图（压缩到 2000px 宽） |
| `Archive/` | 独立旧站，Vite base 为 `/old/` |

## 页面与内容

主页以卡片复用八个项目；卡片链接由项目的 `path` 字段确定。卡片 Default 状态整卡满铺图片，Hover 才展开 144px 元信息。共用详情页面渲染封面、介绍、规格，然后由 `ProjectBlocks` 按 `blocks` 顺序输出标题、段落、视频与裁切图片（`aspect-ratio` 来自 Figma 裁切框，`object-fit: cover`），图片列最大 1200px 居中。CAPE 与 Eros Trilogy 使用定制正文：CAPE 正文为 `CapeStory.tsx` + `CapeStory.css` 的 HTML 排版（素材清单 `src/content/capeAssets.ts`），Eros 正文为 `ErosStory.tsx` + `ErosStory.css`，可交互部分在 `src/features/eros/`：`Device`（电路图、流程图、代码，共用 `useDevice` 的模拟状态机）、`GumWall`、`Trilogy`、`Chapters`。

桌面以 Flexbox 表达 2:1:1 导航、卡片行、信息栏、研究区。主体按可用宽度伸缩，内容决定高度。手机端沿用桌面设计语言（细线框、四角标记），只调整排版和导航位置（手机端在底部），见 `mobile.css` 顶部的字号规范。75% 的介绍区以容器宽度计算。

方框系统：`.frame` 画描边，并用 `::after` 的四个背景渐变方块在描边中线的四角画角块（`inset: stroke/2 − corner/2`）。相邻方框通过 `-var(--stroke)` 负外边距重叠描边（`.cells` 横向、`.stack` 纵向、导航/首页介绍格的内嵌单元格），因此共享边只有一条线、共享角只显示一个角块。卡片元信息用 `clip-path: inset(-corner)` 而非 `overflow: hidden` 裁切高度动画，避免切掉角块。SkillVI 符号 SVG 自带的边框矩形已移除，由 `.frame` 统一描边。

## Three.js 与交互

Hero 直接使用 Three.js 和 OBJLoader 加载用户提供的 `LOGO3D.obj`，用 `MeshPhysicalMaterial`（金属/清漆/虹彩）、一个由发光面板组成的工作室环境（PMREM 烘焙，`motion.logo.environment`）、四个矩形面光源（需 `RectAreaLightUniformsLib.init()`）和一个跟随指针的 SpotLight 手电筒呈现金属。模型只绕竖直轴旋转，外层 pivot 提供固定俯仰；静态 Figma 渲染图在首帧后淡出，模型高度按 `fitHeight` 与静态图对齐。开发模式下 `window.__logoDebug` 暴露 scene/material/step 供调参。点阵为 Figma 的 15×9 方点，独立 canvas 绘制；指针 75px 范围内放大变亮并递减。页面不可见或 Hero 离屏时暂停渲染，卸载时释放监听、几何、材质、环境图和 WebGL renderer。减少动画偏好时停止持续旋转；WebGL 不可用或模型失败时展示 Figma 静态图。参数见 `src/config/motion.ts`；材质与灯光观感仍待用户视觉确认。

Work 介绍区离屏后显示距顶部 24px 的固定导航，Logo 从左侧滑入并改变链接占位。按钮与卡片采用 350ms 初值；卡片图片同时移动和渐变，标签文字上下滑动。链接都是语义化锚点，触屏仍能点开项目。

## 路由与发布

Vite base 为 `/`。运行时用 pathname 匹配页面；构建后每个已知路径都有实体 `index.html`，支持 GitHub Pages 直接请求和刷新。`postbuild.mjs` 根据同一份路由表写每页 title、description、canonical、Open Graph 基本标签及 sitemap。分享图未在设计中确定，故尚无 `og:image`。

GitHub Actions 使用 Node 22，并分别以根目录和 `Archive/` 的 lockfile 做 npm 缓存及 `npm ci`。组合产物时新站放根路径，旧站放 `/old/`；不改旧站源码或既有路由。

## Scripty

`WorkPage` 按路径查找项目，首页排序独立于数据数组。Scripty 复用 `ProjectPage` 和 `ProjectBlocks`。翻转卡两面用 Flex 重叠，由内容较长的一面决定最小高度。旅程图与可折叠站点地图位于 `src/features/scripty/`，数据位于 `src/content/scriptyResearch.ts`。本地录屏由 `LoopVideo` 通过 IntersectionObserver 控制播放，减少动画模式下改为手动播放。

## Stjörnur 3D 世界

`ProjectPage` 在 `/work/stjornur/` 的封面、简介、规格区之后渲染 `src/features/stjornur/StjornurWorld.tsx`。它是一条长滚动轨道里的一屏 sticky 画布，滚动位置就是时间：它推动机位，也推动生态系统逐步形成（撞击 → 碎石 → 造物 → 吞噬 → 星环 → 保护区 → 地面 → 壁画 → 全貌），倒着滚会退回。 3D 区之后用通用的 `ProjectBlocks` 渲染 `projects.ts` 里该项目的 `blocks`（影片、分镜、视觉研究、地形模型、动画）。

- `chapters.ts`：14 个章节的文案、文字位置（视口百分比）、引线说明和相机。说明的 `from` 是它在章节内出现的时刻，`at` 是引线指向的位置。`*文字*` 显示为能量蓝。`phoneReach`、`phoneShift` 只影响手机构图。
- `scene/createWorld.ts`：渲染循环、相机、生长时间线（`during`）、点击与拖拽、后期（`lensShader`：弱场空间弯曲 + 按场景深度计算的背景景深，造物在其上单独再画一遍）、引线投影、释放资源。接近视口时才动态加载。
- `scene/planet.ts` 行星、大气、星空；`corona.ts` 外溢能量（磁力线、气体、火花）；`ring.ts` 薄片叠成的星环，`haze.ts` 环上的淡尘雾；`rocks.ts` 碎石群、近景岩石、陨石；`creature.ts` 造物、吞噬特效、族群；`ground.ts` 地面营地与夜空；`mural.ts` 火光下的壁画。`impact.ts` 撞击后穿过云层升起的体积尘柱（光线步进）。`glsl.ts` 放共用噪声。
- 文字排版：12 栏网格，正文从第 2 栏或第 8 栏开始，宽 4 栏；`layout: 'split'` 为主体左右两侧各一组，`'end'` 为落在底线。只有写了 `at` 的注释才有引线，引线从文字边缘直接连到目标。
- 碎石飞出大气的特写：`scene/escape.ts`。进入这一章时喷发一次，撞击由 `meteors.strike` 触发。镜头跟随的是同一次喷发里的 0 号碎石，其余碎石按 `follow` 比例陪它飞一段。
- 星环：`ring.ts` 用 `ring.layers` 张薄片叠出薄环，每张有自己的团块、起伏和自阴影。`ringTexture` 按 `ring.look.zones`（位置、细环典型宽度、密度、亮度）逐条排布细环，每条宽度随机；不要改回等间隔采样或正弦，那会变成规则的年轮。营地天空里的环用另一张 `skyRingTexture`。薄环之上由 `haze.ts` 叠一层淡尘雾（低分辨率光线步进，画在 `stage` 之后、`LATE` 层的光点之前）：远处很薄，靠近镜头变浓，内圈带能量光，外圈是暖灰粉尘；环缝处尘雾变薄。镜头越近尘雾总量越少，避免盖住环纹。环纹本身也随距离失焦（`ring.ts` 的 `blur`）。用户不接受只有厚雾、看不清环纹的版本。参数在 `ring.haze`。
- `Fresco.tsx` 是 `ProjectBlocks` 的 `{ kind: 'fresco' }`：原生横向滚动加鼠标拖动，旁白的位置和明暗由滚动位置决定。图片带 `data-no-zoom`，`Lightbox` 会跳过它。
- 预热：`createWorld` 编译完着色器后把每一章各画一帧再显示，否则 iPhone Safari 会在造物首次出现时停顿数秒。新增章节会自动包含在内。
- 星环调参：`world.ring` 的外观参数由 `scene/ringLook.ts` 转成 uniform，`WorldApi.refreshRing()` 可在运行中重新读取。开发服务器打开 `/work/stjornur/?tune` 会加载 `tuner/`（中文面板，仅 DEV，不进构建产物），改动存在浏览器 localStorage 的 `stjornur-ring`，只在带 `?tune` 时生效；“复制全部参数”得到的 JSON 对应 `src/config/stjornur.ts` 的 `ring`。
- Escape → Debris 是一个连续镜头：`createWorld.ts` 的 `followRock` 依次抬头、追上、同行、拉远，前半段在撞击后自动播放（`flight.auto`：延迟、时长、占比），滚动可以提前推进并接上后半段，也可以倒着滚；参数在 `flight`。
- 地面夜空：柔和部分（大气、银河、天环、极光）先以一半分辨率画进 `half`，星星和流星以全分辨率叠加。每帧由 `ground.prepare` 更新。
- 最后一章带 `to` 的注释是钉在画面上的标签（`world__note--pin`），没有引线；手机上仍是列表。
- 赤道保护区：`uLife` 控制地貌与云带重塑，`uCity` 控制夜面火光，在进入 Humans 一章的途中点亮。
- 壁画行走路线：`createWorld.ts` 的 `WALK`（章节位置 → 画面横向位置）。
- 尺度：行星半径 10，造物半径 0.3，族群 0.13–0.28；地面以人高 0.056 为基准，帐篷约三倍，远山约两百倍以上。
- 吞噬：岩石每个顶点沿同一条下落路径错开时间（`PATH`），靠近洞口的一侧落得更快，因此自然拉长、沿裂缝断开；JS 端 `pathPoint` 与 GLSL 端公式须同步。
- `src/config/stjornur.ts`：可手调的光照、辉光、数量、速度。
- 离屏或页面隐藏时停止渲染；帧率不足时自动降低分辨率；减少动画模式只在滚动时更新；WebGL 不可用时改为静态图文。
- 开发环境有 `window.__stjornur.jump(章节序号)`，便于调机位；生产构建不包含。

## COVID19 dashboard

`src/pages/CovidStory.tsx` 组合正文，按需加载；`src/features/covid/`：`data.ts`（取数、缓存、换算）、`scale.ts`（分级）、`Dashboard.tsx`（状态）、`RegionMap.tsx`、`TrendChart.tsx`、`RegionPicker.tsx`、`Timeline.tsx`、`figures.tsx`（下方三组图）、`covid.css`。播放速度、默认选中数等在 `src/config/covid.ts`。

- 数据：运行时读取 `EP-Visual-Design/COVID-19-parsed-data` 的静态 JSON，与原 dashboard 相同，无后端。纽约市在县级由五个区合成一项，进入后改用 `c_data/nyc` 自己的数据。
- 地图：`scripts/build-covid-maps.mjs <dashboard 仓库路径>` 离线把原 SVG 压缩成 `public/assets/covid/maps/*.json`，并预先绑定地区名；同时生成 `src/features/covid/maps.json`。中国、加拿大、比利时、英国的 SVG 由 dashboard 仓库的 `scripts/build-country-maps.mjs` 从 Natural Earth 1:10m（公有领域）生成。改了原地图或对应关系后重跑。
- 分级：原版固定五档，在州、县、zip 层级常常只剩一种颜色。现在按当前地区、口径和日期取分位数，断点取整；级数与用色范围随真实离散度增减，数值接近时只用相近的两三档。0 与无数据不进色阶。播放时改为按整个时间段定色阶，保证前后可比。
- On day：取 7 日平均。数据末日 71% 的国家单日新增为 0，直接用单日值大多是空图。负数修正按 0 计。
- 选区：以地区的完整路径为键，每一级各存一份，进出层级不会丢失，也不会因同名县互相影响。每次只显示一级，用面包屑返回。
