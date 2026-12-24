# Marathon 视觉调研记录

> 调研日期：2026-12-24。对象：Bungie《Marathon》（中文名《失落星船：马拉松》，2026 年 3 月发售）。
> 用途：给"方案（Schema）拥有情况查询"网页应用定 UI 语言。只借用设计语言和配色气质，**不使用**官方 logo、字体文件、贴花或任何美术素材。

可信度标记：
- **【官方·实测】**：直接从 Bungie 官方站点代码或官方文件里读到
- **【官方·言论】**：Bungie 员工公开说过的话（经媒体转述）
- **【媒体】**：第三方媒体或攻略站的描述
- **【推断】**：我自己的归纳，没有官方确认

---

## 1. 核心发现（太长不看）

| 维度 | 结论 | 可信度 |
|---|---|---|
| 风格命名 | "Graphic Realism"（图形化写实）：简化/解构的通用设计语言 + 强烈的平面设计与色彩表达 + 有限材质，同时保留写实比例和"看得出功能"的细节 | 官方·言论 |
| 影响源 | The Designers Republic、Wipeout、Mirror's Edge、Ghost in the Shell、Aeon Flux、大友克洋、F1/MotoGP、高端时装、90 年代 PlayStation 广告、半透明 DualShock | 官方·言论 |
| 官网主色 | `--primary: #c0fe04`（荧光酸性绿） | 官方·实测 |
| 官网背景/表面 | `--background: #000`、`--surface: #1c1c1c` | 官方·实测 |
| 官网文字 | `--foreground: #fff`、`--foreground-muted: #717171`，另有 `#555555` | 官方·实测 |
| 官网错误色 | `--error: #f24723`（橙红） | 官方·实测 |
| 官网强调主题 | CMS 主题 "Theme: Coral Red"，`primary_color: #F30041`（用在 Symbiosis 赛季区块，以 `style="--primary:#F30041"` 覆盖主色） | 官方·实测 |
| 官方 Logo 文件名 | `Marathon_Logo_WordMark_Green_TRANSPARENT.png`：官方字标的标准色是绿色 | 官方·实测 |
| 官网字体 | 展示标题：**Marathon Shapiro Wide 65**（定制版 Shapiro）；副展示：Shapiro 55 Middle；装饰：**KH Interference**；等宽：**PP Fraktion Mono**；正文：**TT Interphases Pro** | 官方·实测 |
| 圆角 | 官网 CSS 里只出现 `border-radius:0`：直角 | 官方·实测 |
| 大小写/字距 | `text-transform: uppercase`；字距 `.025em` / `.1em`（宽），大标题 `-.02em` | 官方·实测 |
| 动效 | Tailwind 默认 150ms `cubic-bezier(.4,0,.2,1)`，另有 .2/.3/.35s；`clip-path: inset(0 100% 0 0)` 用来做横向擦除揭示 | 官方·实测 |
| 稀有度 | 标准 Standard（灰）→ 强化 Enhanced（绿）→ 豪华 Deluxe（蓝）→ 卓越 Superior（紫）→ 尊享 Prestige（金）；具体 hex 未公开（中文名已据游戏中英文本对更正） | 媒体（PlayStation 官方攻略页） |
| 游戏内 UI 争议 | 玩家吐槽"fontslop"：同屏字体组合太多、信息太密、背包难扫读；UI 设计师 Elliott Gray 表示会改背包/导航/信息密度，但"不会去掉 SAUCE" | 媒体 + 官方·言论 |
| 方案（Schema） | 1.3.0 / Symbiosis（2026-12-08）之后：首次携带 Schema 撤离，永久解锁该物品在军械库（Armory）中每日补货的购买权限；赛季结束时清空 | 媒体（未找到官方补丁说明原文） |

---

## 2. 来源列表与要点

### 2.1 官方一手资料

1. **Marathon 官网** https://www.marathonthegame.com/
   - 页面结构：顶部导航（News / Creators / Store / Rewards / Account）、Hero "Available now"、新闻卡片、赛季轮播（Symbiosis）、特性区块（Tau Ceti IV / UESC Marathon / Death Dealers）。
   - 站点基于 Next.js + Tailwind v4，样式表 `/_next/static/chunks/0gtu6cc4cxdsl.css`（2026-12-24 抓取，文件名会随部署变化）。从里面直接读出的 token：
     ```css
     --background:#000; --foreground:#fff; --foreground-muted:#717171;
     --primary:#c0fe04; --surface:#1c1c1c; --error:#f24723;
     --font-display: var(--font-marathon-shapiro);   /* MarathonShapiro_Wide65 */
     --font-display-alt: var(--font-shapiro);        /* Shapiro_55Middle */
     --font-decorative: var(--font-kh-interference); /* KHInterference_Regular */
     --font-stylized-mono: var(--font-pp-fraktion-mono); /* PPFraktionMono Regular/Medium */
     --font-tt-interphases-pro: "ttInterphasesPro", Arial, sans-serif; /* 正文 */
     --tracking-wide:.025em; --tracking-widest:.1em;
     --text-body:.9375rem; --text-detail-sm:.75rem; --text-heading-3:1.5rem;
     --text-heading-1: 2.625rem → 3.5625rem（响应式）; --text-super-type: 3.1875rem → 8.8125rem
     ```
   - 中日韩语言回退到 `ShoraiSans` / `ArialUnicodeMS`，说明官方站点对 CJK 的做法是：西文用风格字体，CJK 用一款中性无衬线。
   - 页面 HTML 中 `#717171` 出现约 50 次，是最常用的辅助色（次要文字、分隔线）。
2. **Bungie 媒体站** https://press.bungie.com/Marathon
   - 官方素材：`MRTHN_MRKT_Crew1.jpg`（营销图）、`Marathon_Logo_WordMark_Green_TRANSPARENT.png`（绿色字标）。
   - 媒体站 https://press.bungie.com/Bungie-premieres-gameplay-and-news-of-Marathon-in-stacked-showcase
3. **Bungie.net 新闻**
   - Update 1.1.0：https://www.bungie.net/7/en/News/Article/marathon_update_1_1_0 （稀有度决定植入物属性总量）
   - Welcome to Season 2：https://www.bungie.net/7/en/News/article/welcome_season_2
4. **PlayStation 官方攻略页** "A Runner's guide to Tau Ceti IV" https://www.playstation.com/en-ca/games/marathon/runners-guide-marathon-tau-ceti-iv/
   - 稀有度顺序与颜色：standard（灰）、enhanced（绿）、deluxe（蓝）、superior（紫）、prestige（金）。
5. **PlayStation Blog 开发者访谈** https://blog.playstation.com/?p=403715 ；赛季内容 https://blog.playstation.com/2026/03/03/marathon-post-launch-content-includes-free-seasonal-updates-new-runner-shell-and-more
6. **ArtStation Magazine "Bungie Marathon Art Blast"** https://magazine.artstation.com/2026/06/bungie-marathon-art-blast/
   - （本次抓取被 403 拦截，要点来自搜索摘要）美术团队称"平面设计成了我们最强大的世界观构建工具之一"；列出调色板/美术团队（含 Pipeworks 外包）及概念美术 Ivan Rastrigin（West Studio）等。**推荐用户手动浏览**看大图。

### 2.2 美术总监与设计师言论（经媒体转述）

7. Creative Bloq：Bungie's art director explains Marathon's controversial new look
   https://www.creativebloq.com/3d/video-game-design/bungies-art-director-explains-marathons-controversial-art-style
   - Joseph Cross（2023 年 X 帖）："simplified/deconstructed universal design language, strong graphic design and color statements, and limited materials" + "realistic proportions & scale, implied functional & detail, and a generally grounded world"；目标是做一个科幻的视觉"品牌"。
8. 80.lv：Marathon Art Director Shares the Team's Creative Influences
   https://80.lv/articles/marathon-art-director-shares-the-team-s-creative-influences
   - 影响源：MGS2、原版 Marathon、Wipeout、Death Stranding、Mirror's Edge；Ghost in the Shell、Aeon Flux、蜘蛛侠：平行宇宙；Alberto Mielgo、大友克洋、森本晃司、Chris Cunningham；**The Designers Republic**；MotoGP、F1、科学、高端时装。
9. The Game Post / PSU：受 Mirror's Edge、Ghost in the Shell 启发
   https://thegamepost.com/marathon-art-style-mirrors-edge-ghost-in-the-shell/
   https://www.psu.com/news/marathon-takes-inspiration-from-mirrors-edge-ghost-in-the-shell-more-for-its-art-style/
10. Push Square：Marathon channelling Mirror's Edge, Wipeout, Formula One
    https://pushsquare.com/news/2023/05/marathon-channelling-mirrors-edge-wipeout-formula-one-with-striking-art-style
11. Space.com：Bungie explains Marathon's "graphic retro futurism" aesthetic
    https://www.space.com/entertainment/space-games/bungie-explains-marathons-graphic-retro-futurism-aesthetic-and-the-live-narrative-lessons-it-learned-from-destiny-interview
    - （抓取 403，要点来自摘要）"graphic retro futurism"：复古根源 + 现代技术，视觉上包括**数字抖动（dithering）**。
12. GamesRadar：Marathon is a greatest hits of 90s futurism…（PlayStation 广告、半透明 DualShock）
    https://www.gamesradar.com/au/games/fps/marathon-is-a-greatest-hits-of-90s-futurism-according-to-bungie-lead-who-says-the-shooter-was-deeply-inspired-by-wild-playstation-ads-and-translucent-dualshocks/
13. Kotaku：alpha 与正式版画面对比
    https://kotaku.com/marathon-visuals-art-bungie-updated-director-2000655713
    - alpha："saturated pinks and neon yellows against cold steel blues and latex blacks"；正式版光照更暖。风格被形容为"早期 2000 年代运动品牌广告 + 动画风赛博朋克"。
14. Kotaku（2023 首曝）：https://kotaku.com/marathon-shooter-best-vibrant-colorful-bungie-trailer-1850481359
15. 设计师 Jeremy Skoog 将其概括为 "Y2K Cyberpunk mixed with Acid Graphic Design Posters"（见 Creative Bloq 粉丝争议文）
    https://www.creativebloq.com/3d/video-game-design/fans-are-torn-over-the-vibrant-colours-and-glitchy-ui-art-style-of-bungies-new-marathon-game

### 2.3 字体与 UI 争议

16. Fonts In Use：Marathon (2026 video game)
    https://fontsinuse.com/uses/67879/marathon-2026-video-game-1
    - （抓取 403，要点来自摘要）主字体 KH Interference（标题/展示），次标题 Shapiro Wide 65 定制版，第三款 IvyPresto Headline（仅游戏内）。
17. Kotaku：Marathon UI "fontslop"
    https://kotaku.com/marathon-ui-fontslop-menus-bungie-2000675332
    - 批评点：一页里"20 种字体组合"，粗细、字号、字距、大小写都在变；背包难扫读，两个绿色品质护盾外观一样但属性不同；玩家想要在图标上直接看到品质。
    - Elliott Gray："don't think for a second that we're gonna remove the SAUCE from the UI"。
18. PC Gamer："An absolute eyesore"… https://www.pcgamer.com/games/fps/an-absolute-eyesore-marathons-biggest-issue-seems-to-be-its-poor-ui-design-thats-confusing-players-i-have-no-idea-where-im-at-what-im-looking-at
19. GamesRadar：Bungie wants more feedback on Marathon's UI… https://www.gamesradar.com/games/fps/bungie-wants-more-feedback-on-marathons-controversial-ui-to-make-sure-players-can-read-whats-happening-mid-fight-which-seems-like-the-bare-minimum-for-an-fps

### 2.4 版权提醒（贴花事件）

20. 2025-05，Bungie 承认 alpha 中有贴花素材取自独立艺术家 Antireal 的作品，后已和解。
    https://www.videogameschronicle.com/news/bungie-confirms-that-an-artists-work-was-stolen-and-used-in-marathon-without-their-permission
    https://kotaku.com/marathon-bungie-art-alpha-gameplay-posters-antireal-1851780911
    - **启示**：本应用中所有"贴纸/条码/警示标"装饰都必须自己用 CSS/SVG 原创绘制，不能扒游戏贴图，也不要模仿 Antireal 的具体海报构图。

### 2.5 方案（Schema）机制

21. GamesRadar：Marathon Schemas https://www.gamesradar.com/games/fps/marathon-schemas/
22. Gamingcy：Schemas armory guide（1.3.0 新机制） https://gamingcy.com/blog/marathon-schemas-armory-guide
23. The Click：https://www.theclick.gg/marathon-schemas/
24. Escapist：https://www.escapistmagazine.com/news-schemas-marathon/
    - 早期：Schema 只能买有限次数；1.3.0 / Symbiosis 后：首次携带撤离即永久解锁每日补货。赛季重置清空。

---

## 3. 参考截图链接

> 仅供设计师浏览参考，**不要**下载进项目仓库。

- 官方 OG 图：https://images.contentstack.io/v3/assets/blt15f7b5c0d43ed112/blt8a17f36418f01d7c/698f05439546730008163284/1200x630_SEO.png
- 官方营销图：https://imguscdn.gamespress.com/cdn/files/Bungie/2025/03/312351-0cf19822/MRTHN_MRKT_Crew1.jpg
- 官方字标（**仅作颜色参考，禁止使用**）：https://imguscdn.gamespress.com/cdn/files/Bungie/2025/03/312353-b2edfee5/Marathon_Logo_WordMark_Green_TRANSPARENT.png
- Gematsu 官方截图画廊：
  - https://www.gematsu.com/gallery/marathon/may-24-2023/
  - https://www.gematsu.com/gallery/marathon/october-28-2024
  - https://www.gematsu.com/gallery/marathon/december-15-2025
- 4Gamer 截图集（2026-03）：https://www.4gamer.net/games/709/G070952/20260306049/screenshot.html
- Game*Spark alpha vs 正式版对比：https://www.gamespark.jp/article/2025/12/25/160999.html
- PC Gamer 文中游戏截图：https://cdn.mos.cms.futurecdn.net/VfnPAVEijPi9Th5ebP3dDF.jpg
- ArtStation Art Blast（大量官方美术）：https://magazine.artstation.com/2026/06/bungie-marathon-art-blast/
- Aftermath 概念美术（Dima Goryainov，部分付费墙）：https://aftermath.site/marathon-bungie-concept-art

---

## 4. 平面设计语言归纳

### 4.1 配色
- **官方·实测**：黑底 `#000` + 深灰面 `#1c1c1c` + 白字 `#fff` + 灰字 `#717171`/`#555555`，单一高饱和强调色 `#c0fe04`；赛季主题可整体换成 Coral Red `#F30041`；错误 `#f24723`。
- **推断**：官网采用"一屏只有一种强调色"的做法，强调色以 CSS 变量注入，可按赛季替换。这很适合我们的应用：已拥有状态用主强调色，赛季主题可切换。
- **媒体**：游戏内/营销图里还有饱和粉、霓虹黄、冷钢蓝、乳胶黑。

### 4.2 字体
- **官方·实测**：超宽几何无衬线做展示（Shapiro Wide 65），技术感装饰字（KH Interference），等宽做数据和标签（PP Fraktion Mono），干净的人文/几何无衬线做正文（TT Interphases Pro）。大写 + 宽字距。
- **免费替代（推断）**：
  | 官方 | 角色 | Google Fonts 替代 |
  |---|---|---|
  | Marathon Shapiro Wide 65 | 展示标题 | **Archivo**（`wdth` 轴调到 125，Expanded）、备选 Unbounded / Michroma |
  | KH Interference | 装饰/编号 | **Chakra Petch** 或 **Tomorrow**（方角技术感）；仅用于极少量装饰 |
  | PP Fraktion Mono | 标签/数据 | **JetBrains Mono** 或 **IBM Plex Mono**（覆盖面更好） |
  | TT Interphases Pro | 正文 | **Inter**（西文）+ **Noto Sans SC** / 系统 PingFang SC（中文） |

### 4.3 版式与图形元素
- **官方·实测**：直角（radius 0）、大写字母、宽字距、超大"super type"标题与小号 detail 文字形成强对比（官网 detail-sm 12px vs super-type 141px）。
- **官方·言论**：The Designers Republic 风格的影响 → 推断特征：编号系统、条码、警示条、技术说明文字、品牌化的"伪企业标识"、网格与对齐线、贴纸/标签感。
- **官方·言论**：数字抖动（dithering）、90 年代半透明塑料感。
- **媒体**：游戏 UI 有"glitchy"（故障风）元素。

### 4.4 动效
- **官方·实测**：短而利落（150–350ms），标准缓动曲线；横向 clip-path 擦除揭示。
- **推断**：硬切、扫描、擦除，而不是弹性或柔和的淡入。

### 4.5 要避免的教训
- **媒体**：游戏内 UI 因字体组合过多、信息过密、品质区分不明显被批评。我们的应用在局内第二屏使用，**可读性优先于"SAUCE"**：保留气质，字体只用 2–3 款，层级清晰，稀有度在图标上直接可见。

---

## 5. 未能核实 / 待补充

- ArtStation Art Blast、Fonts In Use、Space.com 正文被 403 拦截，只拿到搜索摘要；建议用户在浏览器里打开这三页看大图。
- 游戏内稀有度颜色的准确 hex 官方未公开；文档里给的是按"灰/绿/蓝/紫/金"自己调出来、通过对比度检查的值。如果用户能提供游戏内截图，可以用取色器校准。
- Schema 的中文官方译名是否就叫"方案"，需要用户确认（国服/简中本地化）。
