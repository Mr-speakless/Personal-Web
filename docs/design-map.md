# Figma 设计映射

设计文件：`FueBrub7aXMt8Jl0pnoF6Q`（个人网站设计2）。本次按用户提供的当前节点读取了 design context、annotation 和截图；CAPE 总 frame 过大，继续读取封面、介绍、规格、设计展示、草图、研究、测量、测试和致谢的子节点。忽略评论区。画板以 1512px 为参考宽度。

| 当前 frame | 路由 | 代码 | 目前状态 |
| --- | --- | --- | --- |
| Work / Desktop `35:3836` | `/` | `WorkPage`、`ProjectCard`、`LogoScene`、`DotField` | 已实现、技术检查通过、待用户视觉验收 |
| About / Desktop `35:4033` | `/about/` | `AboutPage` | 已实现、技术检查通过、待用户视觉验收 |
| Noe `35:4055` | `/work/noe/` | `projects.ts`（blocks）、`ProjectBlocks` | 2026-09-19 按 Figma 裁切框/分栏重排，headless 截图核对 |
| CUE `71:8057` | `/work/cue/` | 同上 | 同上 |
| JingDong `71:8172` | `/work/jingdong/` | 同上（`columns` 组合块） | 同上 |
| COVID19 `71:8287` | `/work/covid19/` | 同上 | 同上 |
| Eureka `71:8402` | `/work/eureka/` | 同上（双列 `columns`） | 同上；补齐 R5/R6 素材 |
| CAPE `71:8517` | `/work/cape/` | `CapeStory` | 2026-09-19 按 Figma 复核：标题/背景带/28px 节奏/奖项行；研究图为分区导出 |
| ErosTrilogy `80:8779` | `/work/eros-trilogy/` | `ErosStory` | 2026-09-19 按 Figma 重建（分区读取 139:8795、133:7567、133:7775、133:7934、133:8428） |
| JG / Components & States `12:8` | 共用 | Navigation、Footer、ProjectCard 等 | 已读取并应用，待用户视觉验收 |

## annotation 与实现

| 要求 | 实现位置 | 状态 |
| --- | --- | --- |
| Hero 点阵，约 75px 半径，按距离渐弱 | `DotField`、`motion.dots` | 已实现 |
| OBJ 持续旋转、光滑高反光 PBR、三四个基础面光和指针强光 | `LogoScene`、`motion.logo` | 已实现，材质观感待审 |
| Work 介绍区离屏后固定导航，顶部 24px，Logo 滑入并挤动链接 | `WorkPage`、Navigation CSS | 已实现 |
| 按钮 hover 前景背景反转，350ms | `.pill-link` | 已实现 |
| 卡片 default/hover 图片上移渐隐与封面渐显、标签上下滑动、144px 元信息 | `ProjectCard` CSS | 已实现 |
| 四角标记随容器边界伸缩 | `BorderCorners` | 已实现 |
| Work 介绍及 About 文本占容器可用宽度的 75% | `.disciplines__intro`、`.about-intro h1` | 已实现 |
| Noe 正式视频 `hNUpk2jYVL4`（用户要求从头播放） | `projects.ts` | 已实现（2026-09-20） |
| Noe 新增段落 + LinkedIn 嵌入（159:1647、159:1650，annotation 给出 iframe） | `projects.ts` `embed` block | 已实现（2026-09-19） |
| COVID19 三张图片链接指定 dashboard | `projects.ts`、`CovidStory` | 2026-12-28 由可操作的 dashboard 取代，链接保留在标题与按钮 |
| Eureka 视频 `_Y6XSFS4PVM` | `projects.ts` | 已实现 |
| Eros 两个视频 `gqkByELFMBA`、`3lSUb1UaHg4` | `projects.ts` | 已实现 |

动画配置：`transitionMs` 毫秒、`navigationTopPx` 像素、点阵距离/大小/透明度像素与单位区间、Logo 旋转弧度每秒、材质 0–1 参数、灯光强度及位置场景单位，均在 `src/config/motion.ts` 附注释。75px 和 24px、350ms 来自设计；其他数值为可调实现默认值。

## 详情页内容模型（2026-09-19）

`src/content/projects.ts` 的 `blocks` 按 Figma 画板顺序列出：`heading`（Heading 71:7908：上方 40px、通栏细线、56px）、`paragraphs`（Paragraph 71:7873：1200px 列、28px/29.4、段间 28px）、`note`（44px）、`video`（列内 16:9）、`media`（一行图片：1 张=通栏、2 张=对开，间距 28px）、`columns`（并排的图片堆叠，可指定各列宽度比例与居中）。每张图带 `ratio = Figma 裁切框宽/高`，用 `aspect-ratio + object-fit: cover` 复现 Figma 的自动裁切；`full(src, h)`/`half(src, h)` 辅助函数直接填 Figma 中 1200/586 宽框的高度。CoverImage 为 1068:601 裁切、40px 上下留白、右下 27×60px 黑底标题；/INTRO 为内联 12px 标签 + 44px；/SPECIFICATIONS 为 160px 标签列 + 分隔线行 + 188px 符号。

Eros 与 CAPE 为定制页面：Eros 的三处研究拼贴（Group 2239、Group 2240、SmokingPics）与气泡遮罩为 Figma 导出，位于 `public/assets/figma/eros/exports/`；Metaphor 两组拼贴按 Figma 返回的百分比定位。CAPE 的研究信息图沿用分区导出（`public/assets/figma/capeexports/`），标题、粉色结论框、奖项行（133:5303）为 HTML。

## Work 卡片与 Hero（2026-09-19）

- JG / Project Card：Default 状态（15:32、16:33）= 图片满铺整张卡片（485px @1512，无圆角）+ 标签；Hover（14:18、16:42）= 图片收为 16px 圆角 + 144px 元信息（TYPE/Sector/DATE + SkillVI）。代码中 `.project-card__details` 高度 0→144px 过渡，图片交叉淡入并位移，标签文字上滑/下入。
- 用户 2026-09-19 提供的卡片图（`/Users/lucas/Documents/Temp/PersonalWeb/Cover|Hover`，含后补的 CUE）已转为 WebP 放在 `public/assets/cards/`：Default 用 `cardImage`，Hover 用 `cardHover`（未提供时回退到详情页 `cover`）。
- Hero（35:3846）：4px `--jg-subtle` 方点，间距由 `motion.dots.spacingPx`（50px，约为 Figma 15×9 的两倍密度，用户要求）推导；静态渲染图 `image 1` 左右各内缩 13.6%（Figma 200/1472）并 cover；3D 模型高度 = 舞台高度 × `motion.logo.fitHeight`，首帧后静态图淡出。
- JG / Navigation（13:18）：Logo 容器 `h-full + 8px padding`，随 54px 行高填充；姓名/邮箱列 368px、28px 字号；四角标记 `--jg-subtle`。

## 方框角块规则（2026-09-19 用户指定，覆盖 Figma 中不精确的位置）

- 每个方框四角各一个角块，角块中心落在描边中线的交点上。
- 方框与方框相邻处（导航的姓名/邮箱格、首页介绍格、卡片元信息行与符号格、页脚四格、About 四栏）描边重叠为一条线，交界角块只出现一次。
- 过密的行组（About C.V. 行）只在外框四角显示角块，行之间只用分隔线。
- 参数：`src/config/frame.ts`（描边 0.5px、角块 3px，按用户指示调整；1x 屏幕上浏览器会将 0.5px 描边显示为 1px），角块颜色 `--jg-surface`（默认）/ `--jg-subtle`（页脚）。

## 素材与弹性解释

`src/content/media.ts` 把当前页面 Figma context 中的素材映射到 `public/assets/figma/<页面>/`。2026-09-19 起全部位图重新从 Figma 原图导出为 WebP（长边 ≤3072、保留透明），CAPE 研究图按 2.5× 重新导出；见 README「图片质量与素材流程」。CAPE 的复杂信息图从已读取的子节点导出成局部媒体，标题与页段为 HTML。未使用 Assests 的 Archived 历史设计。根目录用户文件 `LOGO3D.obj` 原样保留，副本用于运行。

Figma 某些 section 没有 Fill Container/Auto Layout 网页行为：代码用 Flexbox 的比例、换行和最小宽度补齐，页高由文字驱动；卡片的图像区域保持比例与裁切意图。手机端（≤640px）无 Figma 画板：按用户指示沿用桌面设计语言，只调整字号、行距、间距和导航位置（手机端固定在底部，用户确认；`src/styles/mobile.css`），待用户视觉验收。COVID19 在简介上方增加了线上网站按钮（用户要求，Figma 无此元素）。没有用 Grid。

## 待用户确认与视觉复核

- 用户审阅字体与换行、桌面间距、图片裁切、卡片 hover、导航出现时机、Logo 金属与光源观感（`motion.logo.material`、`environment.panels`、`pointerLight` 可手调）、CAPE 研究图在屏幕上的可读性。
- CUE 画板 2026-09-19 更新：B2B 段落新增首句、Consumer Product 两张竖图改为 978:1459 / 586:875 contain（首张白底）。COVID19 封面标题链接到 dashboard；Eureka 封面 contain。About 头像用 1280×1920 原图按 Figma 裁切（object-position 50% 17%）。
- 视频框按 16:9 实现；Figma 占位为 1200×620（Noe）/1200×675（Eureka、Eros）。
- Figma 文案可能含原稿笔误，例如 `NewYork`、`BoB`、`Transsion.lnc`、`studies.The`、`word`；现按画板保留，修改前请用户确认。
- 分享预览图尚未指定；已经有 title、description、canonical、Open Graph 文字元数据，`og:image` 待素材。
- 组件页出现的旧模板链接 `jackygrob.com` 未进入新站。没有确定目标的旧模板链接未发布。

## Scripty 与首页调整（2026-12-21）

- 根据用户指示，首页主区为 等宽两列，首行 Noë 与 Scripty，第二行 Eureka 与 Eros Trilogy。More works 为 JingDong 与 CUE、COVID19 与 CAPE。具体行序待视觉确认。
- `/work/scripty/` 沿用 Noë 详情模板。研究资料来自只读 AI PipeLine（KmqvmMg4kgEUyiUdw2iovP）的旅程图 1:453、竞品表 1:624、SiteMap V2 17:133，沿用已有精简数据，本轮未重新读取。竞品使用正文的 Dreamina，研究表的 Seedance Canvas 命名仍待核对。
- 用户提供的 新版 Scripty-Web/Cover.png 用于首页，悬停显示 Cover2.png 的镜头操作界面。两张均为 728×486，原尺寸无损转为 WebP。详情页独立使用旧版 1631×1003 的 detail-cover.webp。StoryBoard、HistoryMap、Screening、ImageEditing 四份 GIF 转为本地 MP4 和 WebP 首帧，1754×1080、30 fps 原比例居中完整显示在 16:10 框中。旧占位图不再展示，首页卡片和详情规格区共用 Product Design 叠方块图标 imgSkillVi2。
- 移除独立 Assets Library 展示段，保留产品结构中的该功能。Work with Your Agent 介绍 MCP，暂不放录屏。My Takeaway 末尾加入 Source Code 仓库链接。仅 Scripty 文案改用 agent，未改其他作品。

- 1512px 桌面实测双栏卡片宽 728px，默认图片区约 726×482，悬停约 726×339。首页封面建议 2160×1440，主体居中，另备 16:9 详情封面。手机端单列。

## Stjörnur（2026-12-22，无 Figma 画板）

- 依据是用户的口头说明与旧项目资料（Blender 模型、贴图、prologue 渲染图、世界观设定板、OldIntro PDF、沙盘照片）。
- 沿用详情页的封面、简介、规格区，之后为 3D 交互区。按用户要求不涉及故事和剧本。
- 来自原作：造物各层模型、小行星模型、相关贴图、沙盘地表。程序生成：行星表面、云、星环、星空、植被、帐篷与人物。外溢能量用了原作的 gas_texture。
- 整体色调以 prologueRendering1 为准；首页卡片默认图与详情封面用它，悬停图用手绘分镜 Chap3-3。
- 壁画只用 FrescoStart。FrescoEnd 涉及剧透，不得使用。
- 第三轮参考的真实现象：土星 B 环边缘的竖直结构（环的高低起伏与投影）、苏梅克-列维 9 号撞击木星（云层被推开、尘柱、暗斑）、潮汐拉伸。环厚和造物尺寸是为画面取的艺术值，不是按真实比例。
- 用户要求（第三轮）：空间畸变只要轻微一点，造物不是黑洞；星环只保护赤道附近；天上的造物极度模糊且不旋转；壁画蓝色发荧光；文字要有网格、靠近主体。
- 第四轮：新增碎石飞出大气的特写与 Humans 一章；引线改为直连，指向不清的不画线；岩石整块被吸入后才磨碎；吞噬文字分列左右；地面视角降到人眼高度，加极光。壁画三段文案取自剧本字幕（灵石下坠 → 众神的应许与环形圣山 → 无尽的蓝色汪洋），不写后面的“毁灭”结局。
- 第五轮：星环不能有规律的年轮感，要更厚、内亮外暗；赤道带更窄、海更少、火光只剩零散部落；地面引线全部去掉，极光保持不变，天环加厚并带蓝色荧光；人物只留 5 个祭司，造型依据设定图 MainCharactor-Chacha 与 Chacha2（钟形斗篷、兽角面具、羽冠、法杖）；新增篝火、牛头柱、兽骨、长帐篷；最后一章标签直接贴在目标旁。
- 第六轮：星环要看得出一环一环，但环纹不能规则，也不能像一团云；赤道带再窄；去掉祭司（取代第五轮的人物要求），营地更密并有低矮树丛；火光早点出现；主角陨石要属于那次爆炸，部分镜头可以自动播放。
- 第七轮：用户给出设定图（土星式薄环，标有 Protected Region），要求回到体积尘雾之前的薄环；环纹可以密、可以疏，但不能均匀、不能有规律。用户随后要求结合上一版的镜头感：前景雾化、中段清晰，同时保留环纹。
- 第八轮：用户给出土星照片，要求俯视更整、絮状更弱、外圈颜色更亮更干净；最终参数由用户在 `/work/stjornur/?tune` 里调定，2026-12-23 已写入配置。
- 第九轮：3D 区下的素材版面按用户五页排版（本地 `OldIntro/P1–P5`）的叙事顺序简化，复用 `ProjectBlocks`。分镜、壁画、角色、模型来自原始大图；沙盘步骤、3D 软件截图裁自 P4、P5（分辨率偏低，待 Figma 原图替换）；循环片段取自先行版影片 0:39–0:44，已去声。未使用：结局相关画面、第三方纪录照片。YouTube `3k7AbJDKz3k` 现为 Stjörnur 先行版。
- 第十轮：用户要求 Fresco 去边框、可左右滑动、旁白随画面移动，并移除全部 AR 内容。旁白取自影片字幕，只到“无尽的蓝色汪洋”，不含结局；图为 FrescoStart，裁掉原图 2px 白边。参数在 `src/config/stjornur.ts` 的 `fresco`。手机横屏（高 ≤500px）单独一套文字排版，不画引线。
- 树木模型来自 Poly Haven（CC0）：quiver_tree_01、quiver_tree_02、shrub_04，减面并压缩后合成 `public/assets/stjornur/plants.glb`。
- 用户要求：不展示造物的身体拆解；不放操作按钮；说明文字分布在主体对侧并逐条出现。
- 首页放在 More works 第一行，占整行宽度，用户已认可。

## COVID19 正文（2026-12-28，用户指示，覆盖 Figma 的三张图片）

- 用户要求把截图换成与原 dashboard 相同的交互系统，说明按本站风格排版。封面、简介、规格区、线上链接按钮保留；原三张图的链接改由标题和按钮承担。
- dashboard 宽 1472 px，其余图沿用 1200 px 栏；全部用 Flexbox。手机端顺序为地图、时间轴、地区列表。
- 控制区分两级：图表类型（Map / Lines）是框外的大胶囊，沿用导航按钮样式；Cases / Deaths、To date / On day、Per 100k / Total 在框内，每组共用一个外框，表示二选一。
- 路径栏：上级为链接，当前地区可下拉切换同级，末尾可打开下级；均为原生 select，键盘可用。
- 颜色：黑底单色蓝六级，暗为低、亮为高；折线八色为固定顺序，已用色觉缺陷与对比度脚本检查。
- 新增英文文案（各图说明与 How It Is Built）由 AI 撰写，数字取自数据，待用户审阅。
