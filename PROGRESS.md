# 最新交接快照

> 2026-12-29 About 页 C.V.（用户要求上线）：新增 MIA（AI Short Film，AI Producer，导演 Daniel Castro，Google Flow Sessions 展映；片子未公开，网站不放任何画面或链接）；每行加类型标签 /Work、/Exhibition、/Education（`AboutPage.tsx`、`global.css`、`mobile.css`）。已验证：typecheck、lint、build；内置浏览器 1512 px 与 375 px。未验证：真机。

> 2026-12-29 Git 整理（用户同意）：各页面 session 原先共用一个文件夹，都提交到了 `claude/stjornur-world`。现主文件夹回到 `main`；旧分支的页面改动此前均已上线，新 Logo 单独存为 `archive/logo-metal`；已合并的旧分支删除。今后并行开发按 AGENTS.md 第 7 节“并行开发与 Git 流程”。

> 2026-12-29 Eros Trilogy 第四轮小改（用户要求）：Oral Activities 标签由纯灰块改为半透明磨砂（背景模糊 + 颗粒，中间较实、两端较透）；手机版 Reverse Rubbing 由竖排改为横向自动滚动，可用手指拖动、甩动（`Rubbing.tsx`、`src/hooks/useDrift.ts`，桌面仍为四列）；Trilogy 三个切换格补上角块。iPhone 18 Pro 模拟器 Safari 已试拖动、循环衔接与竖向滚动；真机、Android 未验证。

> 2026-12-29 首页顺序（用户要求，直接上线）：More works 中 JingDong 与 CUE 移到 COVID19 与 CAPE 下面。lint、build 通过；内置浏览器 1512 px 与 375 px 顺序正确、无横向溢出、无控制台报错；真机未验证。发布版本见 git log。

> 2026-12-29 Eros Trilogy 第三轮小改（用户要求）：Oral Activities 标签去掉红色，改为灰色块白字（用户明确不要加颜色）；手机版口香糖袋翻转为白色封口朝上，并与上方包装纸拉开距离；2D / 1D、三章切换与翻页箭头由胶囊改为带角块的方框（`.cells` + `.frame`）。规则：选项用方框，动作按钮（如 Chew）与导航才用胶囊。

> 2026-12-29 Eros Trilogy 第二轮小改（用户看过手机版后提出，要求改完上线）：Oral Activities 全部改为黑白颗粒图，标签改回画板 5 的深红渐变条、白字居中（电脑与手机相同）；“Reverse Topography” 改为 “Reverse Rubbing”（拓印）；手机版 3D → 2D → 1D 改为自上而下，沿竖放的粉红色带排列；手机版三章加回缩略图。用户已认可 Trilogy 与手机版整体。
> 已验证：typecheck、lint、build；内置浏览器 360 / 390 / 768 / 1024 / 1512 px 无横向溢出（顺带修掉 360 px 下原有的 2 px 溢出）。未验证：真机、Android、Firefox。

> 2026-12-29 Eros Trilogy 项目页重做，桌面版与手机版（用户当日要求测试后直接上线，推送到 main 由 Actions 发布；版本见 git log）。Inspiration & Research 以上不动，以下按网页纵向浏览重排；设计原文是 OpenPencil 文档 `Protfolio2025` 的画板 4–8。代码在 `src/pages/ErosStory.tsx`、`ErosStory.css` 与 `src/features/eros/`，素材在 `public/assets/eros/`，对应关系与手机版做法见 docs/design-map.md「Eros 正文」。
> 用户已认可：桌面版整体、Trilogy 三角靠左与右侧内容的排版、肌电阈值 7000。最后一轮修改：去掉连接线，改用明暗区分当前阶段；循环图标按真实圆心旋转、三角居中；Visual Practice 只留 2D / 1D 两档并可逆播放；Confront 首图转黑白。
> 已验证：typecheck、lint、build；内置浏览器 360 / 390 / 768 / 1024 / 1512 px 无横向溢出；390×664 下 Trilogy、口香糖袋、三章、硬件图、流程图各自一屏内完整；iPhone 18 Pro 模拟器 Safari 里 Trilogy 与三章的左右滑动、口香糖袋点按。未验证：真机、Android、Firefox、减少动态效果。
> 待用户确认：NRF24 原写作 Bluetooth，已改为 wireless。旧素材 `public/assets/figma/eros/exports/` 中有不再引用的文件，暂未删除。

> 2026-12-29 COVID19 手机端交互重做（用户要求优化后上线）：原则是“操作和它的反馈在同一屏”。地区列表改成下半屏面板（横屏在右侧），打开、收起键盘、转屏后图都会回到另一半屏；地图先点看数值，再选 Select 或 Open；折线图数值列在图下跟随手指；下钻图地图在上、地点在下。iPhone 18 Pro 模拟器 Safari 竖屏实测，另查 320px、844×390、1512px；真机、Android 未验证，待用户手机验收。

> 2026-12-29 COVID19 手机端修复（用户要求测试后上线，推送到 main）：触屏读数在抬手后保留、点别处关闭（`hooks.ts` 的 `useReadout`）；手机地图高度随轮廓；触屏点按区域加大；iOS 日期左对齐。iPhone 18 Pro 模拟器 Safari 实测，320/402/844/1512px 无溢出；真机、Android 未验证。

> 2026-12-28 COVID19 项目页重做（用户 2026-12-28 确认上线，推送到 main 由 Actions 发布；版本见 git log）：三张截图换成可操作的 dashboard（`src/features/covid/`、`src/pages/CovidStory.tsx`），下方新增空间不平等、时间不平等两组联动图和构建说明。数据源与原 dashboard 相同（线上 JSON）。地图分级、地区选择器、On day 口径都已重新设计，理由见 ARCHITECTURE.md。
> 已验证：typecheck、lint、build；12 个地区层级 × 8 种选项 × 5 个日期共 480 种组合（456 种有数据）的分级均无空级、重色；1512 px 与 390 px 浏览器检查了下钻与返回、选区保留、日期范围、播放、断网重试。未验证：真机、Safari、Firefox、减少动态效果。
> 同日第二轮：按用户反馈调整控制区层级，Map / Lines 移到框外做成大胶囊，三组口径各自成框。原 dashboard 仓库保留原有视觉，只修 bug、理顺地区筛选并更换地图分级（该仓库 `main` 已推送并发布到 gh-pages），两个版本从此各自演进。
> 同日第三轮：用 Natural Earth（公有领域）补了中国、加拿大、比利时、英国的地图，两个版本都已接入；个人网站的路径栏可直接切换同级地区、打开下级地区。
> 已知：法国本土只有一行数据，丹麦、新西兰只列海外领地，这三国仍用条形排名（原 dashboard 同）；旧截图 `public/assets/figma/covid19/` 中的三张已不再引用，暂未删除。

> 首页旋转 Logo（已定，无待办，不要再问是否上线）：用户 2026-12-29 对比后决定 `main` 和线上继续用原版。金属打光新版 `ff581aa` 只留在本地存档分支 `archive/logo-metal`，未推送，不要合并。规则见 AGENTS.md 第 6 节。若以后重新启用新版并改外观，需重新导出 `public/assets/3d/logo-still.webp`。
> 已验证：typecheck、lint、build；桌面与窄屏宽度下的首页。未验证：真机、Safari、Firefox。

> 2026-12-22 新增 Stjörnur 项目页（分支 `claude/stjornur-world`，用户 2026-12-23 确认上线，合并到 main；发布版本见 git log）。封面、简介、规格区之后是 14 章 3D 交互区；首页 More works 首行为整行卡片。
> 第二轮按用户反馈重做：行星贴图与能量外溢、逐步演化的时间线、吞噬与引力透镜、有厚度的星环、地面与夜空、壁画两章、文字排版、封面与悬停图。
> 第四轮：修复撞击后的圆形暗罩；新增碎石飞出大气的特写和 Humans 一章；引线直连；岩石整块吸入后磨碎，排出碎石；星环加厚、更亮并带能量光；族群 13 → 20；赤道云层与地貌重塑；地面低机位、极光、更宽的天环；壁画文案按剧本改写。
> 第五轮：星环改为体积渲染并重排环带；赤道带收窄、少海、少量部落火光；镜头跟随一块陨石从地面到轨道；地面换成祭司、篝火、牛头柱、兽骨，去掉引线；最后一章标签贴在画面上。
> 第六轮：星环试过三维尘雾，后弃用；赤道带再收窄；火光提前到进入 Humans 时点亮；去掉祭司，营地加密并种上树丛；主角陨石并入爆炸，前半段镜头自动播放；夜空柔和部分改为半分辨率。
> 第七轮：按用户要求，星环恢复到第四轮的薄片版本，细环改为随机宽度、疏密分区，参考用户给的土星式设定图。随后按用户要求结合上一版的景深：薄环上叠淡尘雾，前景失焦，内圈蓝光，外圈暖灰。
> 第八轮（2026-12-23）：用户嫌俯视太花、外圈颜色脏。星环按土星重新分区（半透明内环、亮的宽环、主暗缝、外环、细缝、最外细环），压低絮状感，提亮并改为冰蓝灰，碎石减少；新增调参面板 `/work/stjornur/?tune`。用户已用面板调好参数，已逐项写入 `src/config/stjornur.ts`（星环外观以此为准，不要自行改动）。
>
> 第九轮（2026-12-23）：3D 区下面新增素材版面（Film → Storyboard → Visual Research → Terrain Model → Animation，几乎无文字），**版式用户已认可**；素材在 `public/assets/stjornur/process/`。
> 第十轮（当前，2026-12-23）：用户改定的文案（`docs/stjornur-copy.md`，含用户批注，只留本地不提交）已全部写回，Intro 前半为 B 版，后半按用户 2026-12-23 的说法改为“以后人类主义为核心，探索去人类中心化的世界与叙事”；AR 内容全部移除；`/Fresco` 改为无边框长卷，可左右滑动，下方旁白跟着走；角色画裁掉原图自带的白边。
> 2026-12-25 修正遮挡：星环背后的半圈原来画在星球蓝光之上，现在分前后两半绘制，蓝光夹在中间（`scene/ring.ts`）。typecheck、lint、build 与桌面三章、iPhone 模拟器末章通过；用户同日确认单独上线。
> 手机修正：封面裁切露出造物；进入页面时预先画一遍每一章，消除造物首次出现时数秒的停顿；换章文字先退后进，不再重叠；章节点离开屏幕边缘；新增手机横屏排版（原来标题被导航压住、底部留黑边）；触屏点章节后名称列表不再停住；Fresco 不进图片查看器。
> 已技术验证：typecheck、lint、build、`git diff --check`；iPhone 18 Pro 模拟器 Safari（iOS 27.3）竖屏看过 14 章与下方版面，横屏看过 3 章；750×380 浏览器里量过 14 章，文字都不被导航压住、不超出屏幕；390 px 下减少动态效果与 WebGL 失败回退可用；1512×860 桌面首章与 Fresco 正常。
> 未验证：真机的流畅度与发热、Android、平板、Firefox、桌面 Safari。用户已认可视觉与文案。待用户：真机试用；Figma 文件链接（换更清晰的沙盘步骤图和 3D 软件截图）。

> 2026-12-22 追加（用户确认上线）：手机首页在最顶部时导航在上方，滑过后固定在底部常显；子页面不变（底部、下滑隐藏）。lint、build 通过；375px 浏览器检查首页与 Noe 页；真机未验证。

> 2026-12-22：手机端（≤640px）导航栏移到底部（下滑隐藏、上滑出现，页脚留出导航栏高度）。用户在 iOS 模拟器试用后同意上线。typecheck、lint、build 通过；375px 与 iPhone 18 Pro 模拟器检查；真机未验证。发布版本见 git log。

更新时间（含时区）：2026-12-21 EST

当前分支：main（手机端分支 `codex/mobile-redesign` 已快进合并）。用户已同意上线，并自行做真机测试。

本轮内容：手机端（≤640px）重做排版。沿用桌面设计语言；单行带框顶栏（下滑隐藏、上滑出现）；项目卡片常显元信息；Specs、技能卡、About、C.V.、页脚、旅程图、竞品两栏；触屏图片查看器（左右滑动、点按放大、Back 关闭）；COVID19 简介上方增加线上网站按钮。

已执行检查：typecheck、lint、build 通过；无头 Chrome 390px 与 320px 下 10 个页面无横向溢出；390px 实测查看器打开/滑动/放大/关闭；1440px 抽查首页、COVID19、About 版式。

未验证：真机 iOS Safari / Android；横屏与 641–900px 平板宽度。手机视觉待用户验收。

---

# 上一轮快照（已上线）

更新时间（含时区）：2026-12-21 16:13 EST

当前分支 / 已核实的提交：main，发布版本 `ae53037`（前一线上版本 `f36c50e`）。

当前目标与阶段：用户已确认本轮首页和 Scripty 更新，授权推送上线。部署及正式域名验证完成。

已完成且已验证：Work 主区与 More works 各四项，桌面主区第一行 Noë、Scripty，第二行 Eureka、Eros Trilogy，Scripty 封面、四段 1754×1080、30 fps 录屏及首帧、MCP 文案、仓库链接、翻转卡及研究图。相关文件见 `src/pages/WorkPage.tsx`、`src/content/{projects,scriptyResearch}.ts`、`src/config/routes.json`、`src/features/scripty/scripty.css`、`src/styles/global.css` 和 `public/assets/scripty/`。

已实现但待验证：About、Noë、CUE、JingDong、COVID19、Eureka、CAPE、Eros Trilogy 详情、共用导航和页脚均保留，本轮未逐页复验。小屏仅技术检查。

进行中：无。未提交改动与用户原有文件：原素材未修改，Folio、Figma 未写入。

已执行检查：Chrome 实测首页 1512px 双列各 728px，390px 单列 366px，八项顺序正确，无横向溢出。Scripty 首页保留两张 728×486 新图，点击进入详情加载 1631×1003 的 detail-cover.webp，构建文件与旧版哈希一致。npm run typecheck、npm run lint、npm run build 通过，WorkPage 分包仍有体积警告。构建输出 `dist/work/scripty/index.html`。上轮 Chrome 本机预览 1512×900、390×900 验证首页顺序、点击及刷新、四段静音循环配置、桌面播放、窄屏减少动画暂停、键盘翻卡、旅程切换、树节点点击和 GitHub href。无页面横向溢出、脚本异常或本地资源 HTTP 错误。外部仓库可访问性未测。

已知问题 / 待用户确认：Dreamina 命名待核对，agent 段按要求仅文字。

本地与发布状态：`ae53037` 已提交并推送 main，[Pages 50899945492](https://github.com/Mr-speakless/Personal-Web/actions/runs/50899945492) 构建部署成功。正式域名跳至 www，10 个新站页面和 /old/、/old/CN/、/old/ENG/、/old/ENG/blackhole/ 均返回 200。线上 Chrome 1512px 确认主区 2×2 顺序，点击并刷新 Scripty 后高清封面和四段 1754px 宽视频均加载成功。

下一位 agent 应先核对 Git 状态，后续维护可升级工作流中提示 Node 20 弃用的 Actions。本次授权仅适用于本轮发布。

## CAPE 正文第六版与手机端（2026-12-29，Claude）

- 状态：桌面已获用户确认；手机端已实现、已技术检查，待用户真机验收。用户 2026-12-29 要求上线，推送到 main 由 Actions 发布；版本见 git log。首页 Logo 新打光（ff581aa）未随本次发布。
- 内容：第五版基础上，自录两图同轴对齐并联动；测试区线条统一为 1px；产品改为按住拖动、可上下左右转，重渲并修正过曝与卡顿；角色卡片动效加强，左侧窗口随角色换主题色；练习时长改成可选日期的交互图，单独一行。
- 文件：`src/pages/CapeStory.{tsx,css}`、`src/features/cape/`、`src/content/capeAssets.ts`、`public/assets/figma/cape/`（`film/s`、`film/l` 为产品画面）、`scripts/render-cape-film.py`、`scripts/encode-cape-film.mjs`、`scripts/render-cape-rings.py`。说明见 `docs/design-map.md`「CAPE 正文」。
- 检查：typecheck、lint、build 通过；1512/1024/1920/390 宽度无页面横向溢出、无坏图。iPhone 17 模拟器（iOS 27.3 Safari）里换色、横向拖动产品正常。桌面 Safari、Firefox、减少动画模式未验证。
- 待用户确认：练习记录里除第 4 天外的三项百分比是示例数据。
- 手机端：按竖屏重新设计，操作与结果同屏（说明见 design-map）。iPhone 17 模拟器里试过产品拖动与切换、草图滑动、自录拖动、姿势标签、角色换色；真机未验证。
- 下一步：用户在线上用手机和电脑验收后给反馈。

## 最新快照：手机端反馈修复（2026-12-21，用户确认上线）

- 按用户对线上版的反馈修改：手机上不再填充当前页按钮；卡片只留图片和名称、点击直达；项目页隐藏分类图标；页脚与 About 标题统一大写、邮箱一行改黑色；手机端线宽改为 1px；修正角标定位公式（桌面同样生效）；About 重排为连续边框网格；顶栏不再漏出滚动文字；箭头不再显示为 emoji。
- 验证：typecheck、lint、build 通过；iPhone 18 Pro（iOS 27.3）模拟器看过首页部分、About、页脚、COVID19 顶部、Scripty 参数区；未逐页看完，未在真机验证。
- 同轮追加：COVID19 链接框移到 Specifications 下方（桌面居中）；手机版 Journey Map 去掉打分行。用户要求直接上线。

## 简短交接记录

- 2026-09-19：读取根文件和 Git 基线；创建 `codex/portfolio-implementation`；从 Figma 当前九页与共用组件读取上下文。CAPE 因超大 frame 分区读取。
- 2026-09-19：下载并压缩当前 Figma 素材，建立根目录应用、七个详情、OBJ Hero、路由静态输出、部署组装和文档。
- 2026-09-19：本地构建与浏览器冒烟检查；发现无斜杠卡片 URL 的 HTML 元数据不正确，已统一站内链接为目录页路径并复测。
- 2026-09-19（Claude）：Figma MCP 重新读取组件与画板；修导航 Logo/Hero/卡片 Default；详情页改为 blocks 内容模型并重排五页。
- 2026-09-19（Claude，续）：重建 ErosStory、复核 CapeStory、接入用户卡片图；build/lint 通过；更新 README/ARCHITECTURE/design-map。
- 2026-09-19（Claude，第三轮）：方框角块系统、全站 WebP 高清素材、点阵密度、CUE 封面、CUE/COVID19/Eureka 画板更新。
- 2026-09-19（Claude）：Noe 按 Figma 新增段落与 LinkedIn 视频嵌入（新 `embed` 内容块）。
- 2026-09-20（Claude）：Noe 换正式视频；合并 main 并部署；线上路由与旧站验证通过。
- 2026-09-20（Claude）：Hero 材质改为镜面铬金属 + 渐变面板/黑旗环境（`motion.logo.environment`）；新增按住拖拽绕竖轴旋转（`motion.logo.drag`，松手带惯性）。仅推到开发分支，未合并 main。
- 2026-09-21（Claude）：修复 Eros 相册 17 张照片不显示（`.story-column` 缺默认 `flex: 1 1 0`，列宽为 0）；合并 main 部署。
