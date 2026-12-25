# UI 调研 v2："更 Marathon 一点"

> 调研日期：2026-12-25 · 只做调研，不改代码和现有文档
> 现状基线：`docs/UI_DESIGN_LANGUAGE.md`（v0.1：黑底、单一荧光绿 `#c0fe04`、Archivo / Inter / JetBrains Mono）
> 目标：大面积色块、Marathon 风格字体、Marathon 设计语言里常见的"图标堆砌"场景
> 标记：**【已验证】** = 读过源码、文件或页面原文；**【推断】** = 根据证据推理，没有直接证据

---

## 0. 结论速览

| 问题 | 结论 |
|---|---|
| uesc 站用的"马拉松字体" | **Maratype 1.000**（作者 Artyom Galinov / imago），自托管在 `/fonts/Maratype.otf`，CSS 里叫 `"Archive Display"`，**只用于西文大字标**（MARATHON 字标、页脚字标）【已验证】 |
| Maratype 能不能用 | **不建议用**。随包说明写"允许免费使用和再分发"，但 Behance 发布页标的是 `Personal License`，两者冲突；随包说明还自称"compiled using extracted visual fragments from BUNGIE protocol archives [unauthorized…]"，也就是"从 Bungie 素材中提取"，可能涉及 Bungie 的字标或商业字体，有侵权风险【已验证原文 / 风险判断为推断】 |
| 两站是否自托管官方商业字体（Shapiro / KH Interference / PP Fraktion Mono / TT Interphases Pro） | **都没有**。uesc 只用了 Maratype + Noto Sans SC + 系统字体；maratone 用的是作者自制的 3 款字体（GRID / SIGNAL / Relay Tall）+ 系统字体【已验证】 |
| maratone 是什么 | **一个音乐播放器（Electron），不是 Marathon 工具**。它的视觉语言"RELAY"是参考 Marathon 实机画面提炼出来的**原创**语言，最值得借鉴的是"酸绿纸大色块 + 黑色动作块"的版式【已验证】 |
| 像素风分类图标（全部 / 武器 / 背包 …） | **线上页面没找到这一列侧栏**。但其中 11 个图标和 uesc 仓库 `source/factions/data/svgs/` 里的 SVG 是同一套（同一网格、同一灰色 `#898C99`）。这批 SVG 放在游戏解包数据目录下，坐标落在 2.7 单位的阶梯网格上，**很可能是游戏 UI 图标的矢量描摹**，属于 Bungie 素材；uesc 的第三方声明也把"图标"列为不在开源授权范围内。**不能复用**【对应关系已验证 / 来源为推断】 |
| 许可证 | uesc：代码 **MPL-2.0**，原创文字 **CC BY-NC-SA 4.0**，游戏素材和字体另算。maratone：**仓库没有 LICENSE 文件**（GitHub API 返回 `license: null`），只在 `src/fonts/SOURCE.md` 里口头写了"按 MIT License 提供"，**默认按"保留所有权利"对待**【已验证】 |
| 武器配件叫什么 | uesc 的分类名用 **"武器配件"**（装备图鉴、方案速查都是），游戏物品说明文本里写的是"……的**定制模组**"；用户截图侧栏里写的是"模组"。本项目 PRD 暂定的"武器配件"和 uesc 一致【已验证】 |
| 本项目建议 | 字体：**Archivo Expanded / Black 继续当展示字体 + Departure Mono（OFL）当像素等宽装饰字**，中文标题可选"阿里妈妈数黑体"（需先核实授权）；色块：引入 **"酸绿纸"整块色面** + **钴蓝 `#3519ec` 分区色带**；图标堆砌：用**真实数据生成**的"机读标记行"（条码 + 编号 + 计数 + 稀有度格子 + 自绘像素图标）。详见第 7 节 |

---

## 1. 来源

| 对象 | 链接 | 本地副本（只读，未执行） |
|---|---|---|
| maratone 仓库 | https://github.com/yasneg616/maratone （commit `2703dc4`，2026-12-24，v0.8.4） | `C:/Users/Jam/AppData/Local/Temp/claude/s/130353426916/scratchpad/research_v2/maratone/repo/` |
| maratone 设计规范 | `design/RELAY.md` | 同上 |
| maratone 字体说明 | `src/fonts/SOURCE.md` | 同上 |
| uesc 站 | https://marathon.uesc.top/ （首页、`/equipment/`、`/schemas/`、`/about/`、`/store/`、`/offline/`、`/flash-boosts/`） | `…/research_v2/uesc/`（HTML / CSS / JS） |
| uesc 仓库 | https://github.com/Captain-Bridge/Captain-Bridge.github.io （commit `5d16d50`，2026-12-25） | `…/research_v2/uesc/raw/`（LICENSE、CONTENT_LICENSE.md、THIRD_PARTY_NOTICES.md、README.md、字体说明 txt、factions 源码和 SVG） |
| uesc 许可文件 | [LICENSE（MPL-2.0）](https://github.com/Captain-Bridge/Captain-Bridge.github.io/blob/master/LICENSE) · [CONTENT_LICENSE.md](https://github.com/Captain-Bridge/Captain-Bridge.github.io/blob/master/CONTENT_LICENSE.md) · [THIRD_PARTY_NOTICES.md](https://github.com/Captain-Bridge/Captain-Bridge.github.io/blob/master/THIRD_PARTY_NOTICES.md) | 同上 |
| Maratype 发布页 | https://www.behance.net/gallery/227048755/MARATYPE-custom-display-font （本次抓取被 403 拦截，内容引用自 uesc 的第三方声明） | — |

**截图（本次用无头 Edge 截取，仅供本地参考，不要放进项目）**

- uesc 首页：`C:/Users/Jam/AppData/Local/Temp/claude/s/130353426916/scratchpad/research_v2/shots/home.png`
- uesc 方案速查：`C:/Users/Jam/AppData/Local/Temp/claude/s/130353426916/scratchpad/research_v2/shots/schemas.png`
- uesc 装备图鉴：`C:/Users/Jam/AppData/Local/Temp/claude/s/130353426916/scratchpad/research_v2/shots/equipment.png`
- uesc 仓库那批 SVG 的预览图：`C:/Users/Jam/AppData/Local/Temp/claude/s/130353426916/scratchpad/research_v2/work/svgs.png`
- maratone 官方截图（仓库内）：`…/research_v2/maratone/repo/design/deck.jpg`（播放台，酸绿大色块）、`design/ring.jpg`（环盘视图）
- 用户提供的侧栏截图：`F:/个人项目/Marathon DIM/ref/QQ_2026-12-25_10-06-40.png`

> 说明：没有下载任何字体文件本体（`Maratype.otf`、maratone 的 woff2/ttf 只是随 `git clone` 落到了本地副本里，没有打开、没有复制进项目）。

---

## 2. 字体

### 2.1 uesc：Maratype 【已验证】

- `index.html`：`<link rel="preload" href="/fonts/Maratype.otf" as="font">`
- `css/shared.css:118`：`@font-face { font-family: "Archive Display"; src: url('/fonts/Maratype.otf') … }`
- 用在哪：`.site-brand strong, .footer-wordmark`（32px 字标），`css/home.css:110` 首页大标题 `MARATHON`（`min(14.5vw, 310px)`，荧光色 + `text-shadow: 2px 2px var(--cobalt)` 钴蓝硬投影）。**中文从不使用 Maratype**。
- 其他字体：正文 `"Segoe UI", "Microsoft YaHei", "PingFang SC"`（系统字体）；技术字 `--technical: "Cascadia Mono", Consolas, "Liberation Mono", monospace`（系统字体）；百科区自托管 Noto Sans SC（OFL，来自 @fontsource）。
- **授权（引自 uesc 的 THIRD_PARTY_NOTICES.md 和随包 `READ_ME_BEFORE_USE.txt`）**：
  - 随包说明的 USAGE RIGHTS：免费发布、不限商用、允许再分发、鼓励但不强制署名。
  - uesc 自己也写了：作者在 Behance 上标的是 `Personal License`，"与随包说明有差异……复用时请核对……有疑问时请向设计者确认"。
  - 随包说明还写着 `STATUS: LEAKED`，以及"compiled using extracted visual fragments from BUNGIE protocol archives"和"[unauthorized, unstable, beautiful]"。
- **结论**：授权互相矛盾，字形还**自称来自 Bungie 素材**。就算作者允许再分发，也没法排除 Bungie 或原字体厂商的权利。**本项目不使用 Maratype，也不建议链接引用 uesc 托管的文件**【推断，属于保守判断】。

### 2.2 maratone：3 款作者自制字体 【已验证】

| 文件 | CSS 名 | 用途 | 说明 |
|---|---|---|---|
| `src/fonts/eventide-grid.woff2` | `Relay Grid` | 编号、时间、节点代码（方角宽体） | 派生自作者另一个项目 Eventide，只有 95 个 ASCII 字符 |
| `src/fonts/eventide-signal.woff2` | `Relay Mono` | 数据串、键帽、小标签（等宽） | 同上 |
| `src/fonts/relay-tall.ttf` | `Relay Tall` | 歌名大字：窄高八角体，只有大写，切角 45° | 由 `design/font/tall.cjs` 用坐标生成，规范里明确写"不要照着游戏字标描" |

- 中文：系统 `Microsoft YaHei UI`；歌名里的汉字套 `.han`，用系统黑体加粗后**横向压到 74%**，配合窄高西文。
- 授权：`SOURCE.md` 写"按 MIT License 提供"，但**仓库根目录没有 LICENSE 文件**，GitHub 也认不出许可证。没有正式的许可文本，就不能当成 MIT 用。**不要复制这几款字体**；想用的话需要先联系作者，请他补上 LICENSE。

### 2.3 官方字体与免费替代

官方字体（Marathon Shapiro、KH Interference、PP Fraktion Mono、TT Interphases Pro）都是商业授权，两个站都没有托管【已验证：CSS 和仓库里都搜不到】。下面是可以合法使用的替代方案：

| 官方字体的角色 | 免费替代（推荐顺序） | 来源 | 授权 | 备注 |
|---|---|---|---|---|
| Shapiro Wide（宽体展示字） | **Archivo**（`wdth 125` + 800/900，已在用） | Google Fonts | OFL 1.1 | 继续用。Black 900 + Expanded 最接近 Shapiro 的厚重宽体 |
| 同上（备选） | Unbounded / Krona One / Chakra Petch | Google Fonts | OFL 1.1 | Chakra Petch 带切角，更"机械"；Unbounded 更圆，不太像 |
| KH Interference（像素 / 干扰装饰字） | **Departure Mono** | https://departuremono.com/ · GitHub `rektdeckard/departure-mono` · Fontsource | **OFL**（字体文件；网站代码是 MIT） | 像素等宽，最适合编号、条码旁的机读字。**只给装饰性的西文和数字用** |
| 同上（备选） | Silkscreen / Pixelify Sans | Google Fonts | OFL 1.1 | 更粗、更"游戏" |
| PP Fraktion Mono（等宽） | JetBrains Mono（已在用）/ IBM Plex Mono / Space Mono | Google Fonts | OFL 1.1 | 不用换 |
| TT Interphases Pro（正文） | Inter（已在用） | Google Fonts | OFL 1.1 | 不用换 |
| 中文标题（可选） | 阿里妈妈数黑体 | fonts.alibabagroup.com | **自定义授权**，一般称"免费商用"，但官方条款原文本次没核实到 | 几何宽黑体，和 Marathon 宽体最搭。**用之前要读官方条款**，确认能否在网页里以 webfont 形式分发 |
| 中文像素（可选） | 方舟像素字体 / 缝合像素字体 | GitHub `TakWolf/ark-pixel-font` / `TakWolf/fusion-pixel-font` | OFL 1.1【推断：根据印象，需再核实】 | 只在极少量装饰中文时用，体积较大，需要子集化 |

> 关于 Departure Mono 的授权依据：[fontsource](https://fontsource.org/fonts/departure-mono/about)、[AUR 包](https://aur.archlinux.org/packages/otf-departure-mono)、[v1.500 发布说明](https://newreleases.io/project/github/rektdeckard/departure-mono/release/v1.500)都写的是 SIL OFL。
> 关于阿里妈妈数黑体：[AUR 包](https://aur.archlinux.org/packages/ttf-alimama-shuheiti)把许可证标为 custom，第三方[字体合集](https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs/hei.html)标为"商免"，**官方条款还要再核实**。

---

## 3. 配色与大面积色块

### 3.1 uesc 【已验证：`css/shared.css:669-693`、`css/home.css`】

| Token | Hex | 用途 |
|---|---|---|
| `--print` | `#090819` | 全站底色（偏紫的近黑） |
| `--panel-dark` | `#19182e` | 面板 |
| `--rule` | `#403c60` | 分隔线 |
| `--stock` | `#eeedff` | 主文字；**首页导航卡片区的整块浅色底** |
| `--steel` | `#b6b5d0` | 次要文字 |
| `--lime` / `--signal` | `#c8ff00`（按钮另有 `#c1fe00`） | 主强调 |
| `--cobalt` | `#3519ec` | **整条分区色带**、选中文字底色、导航悬停、字标硬投影 |
| `--pink` `#ff65c9` / `--cyan` `#5aefff` / `--mint` `#35ffc9` / `--orchid` `#ca9fff` / 经典区 `#ffda48` | — | **按栏目切换 `--signal`**：新闻 / 合约 / 关于用粉，装备用青，闪刷用薄荷，外观用兰紫 |
| 方案速查页 | `--bg #09091a`、`--acid #c5ff00`、`--aqua #64eeff` | 稀有度：标准 `#f7f7ff` / 强化 `#11ec97` / 豪华 `#30abff` / 卓越 `#ad78ff` / 尊享 `#ffaf35` |

**色块在首页版式里的位置（见 `home.png`）**

1. **顶栏导航**（高 68px）：10 个等宽格子，每格是"两位编号 + 中文名"；**当前页那一格整格填荧光绿、配黑字**。宽度约占屏宽 1/10，是页面上第一块实心色块。
2. **Hero**（约 55% 首屏高）：深底 + 径向渐变（`#3113a360` / `#661d842e`），左边是巨大的荧光绿字标，右边是官方插画（Bungie 素材），四角有 L 形取景框。
3. **"站点导航 INDEX" 色带**：**整屏宽的钴蓝 `#3519ec` 实心横条**（约 56px 高），右端是 `repeating-linear-gradient(-65deg, …)` 画出的斜线警示纹 + `01 – 09`。
4. **导航卡片区**：**整块浅色 `#eeedff` 底**（深色站里突然出现的大面积浅色），卡片之间用 1px 线分隔；每张卡片左上是彩色几何图标 + `01 / CODEX` 编号，悬停时**整张卡片翻成荧光绿**（`.node-link:hover { background: var(--signal) }`）。
5. 估算比例：深底约 55%，浅色卡片区约 30%，钴蓝色带约 5%，荧光绿（字标 + 按钮 + 导航当前格）约 8–10%。

只有深色主题，没有浅色主题。

### 3.2 maratone "RELAY" 【已验证：`design/RELAY.md` §2–3、`src/relay.css`】

- **两种"纸"**：
  - **酸性绿纸**：底色 `#C4EF1C`，深纸 `#B9E313`，墨（文字和线）`#151517`，次要字橄榄绿 `#55650E`。**整个左半屏（约 50% 窗宽）都是实心荧光绿**。规则是"在绿纸上，黑色 = 动作和选中"：播放键、当前页签是黑底绿字的实心块。
  - **炭灰纸**：`#151517` / `#1C1D21` / `#27292E` / `#33353B`，线 `#3A3C43`，暗字 `#80838C`，字 `#E4E5E8`。用在对话框、沉浸模式、抽屉。
- 每个平台有一个"阵营色"`--fac`（`#FF5A1F` / `#4B3BFF` / `#2EEBD3` / `#FF2F6E` / `#1E9BFF`），只用在切换时的马赛克和色块上。
- 环盘视图：蓝 `#1233c4` + 黄 `#aec40f` 的大面积色盘，粉色细十字 `#ff2f6e`，青色 `#34e6e0`。
- 报错页：全黑窗口 + 一条横贯的红带 `#c62c2a`，右端有两道约 43° 的黑色斜切。
- 原则：不用渐变、不用发光、不做假 3D，**只用硬边色块**；同一时刻屏幕上只有一种"纸"。
- 版式比例（`deck.jpg`）：左边 50% 是整块荧光绿，右边 50% 是满幅封面；左边内部只有一个巨型窄高标题、一行"机读标记"和底部的导航 / 播放台。**大面积留空的荧光绿本身就是视觉主体**。

---

## 4. "图标堆砌"场景

### 4.1 maratone：机读标记行 `Tally` 【已验证：`src/frame.tsx:220-275, 997-1030`】

在 `deck.jpg` 的标题下方、导航上方，有一行从左到右排开的标记：

```
[条码 22 根] [点阵精灵 cut] [点阵精灵 dial] 01/03 [点阵精灵 drop] 推荐 最近播放 …… ON AIR
```

- **条码**：`<Barcode seed bars={22}>` 用曲目 id 做 FNV-1a 哈希作种子，生成 1–3px 宽的 `<rect>`，`shape-rendering: crispEdges`，`aria-hidden`。同一首歌每次生成的条码都一样。条码内容复制了一份，可以无限横向滚动（随鼓点移动）。
- **点阵精灵**：`sprites = { … }` 用字符串矩阵定义（`X` = 亮点，`O` = 会闪烁的核心点），用 `stamp()` 印成像素图形。
- **编号**：`01/03` 用 GRID 字体逐位渲染（`.digit`），本身就是按钮，点它展开队列。
- **状态字**：`ON AIR` / `STANDBY`（未播放时 2.4 秒呼吸一次）。
- **其他堆砌点**：
  - 底部指令栏：`[SPACE] 播放/暂停 [/] 搜索 [O] 环盘 … FX [ON]`，每个按键提示都是一个**键帽方框**，"ON" 是实心块；
  - 套准十字只出现在播放台顶线和窗框的交点；
  - 顶部编码条：`TX-2C57 ── N-01 · 88.1 MHZ ── 01 / 03 ── 00:03 / 00:38 ── 音量 065`，用细长横线把各个数据段连起来；
  - 编码串变化时，字符从左到右由随机符号"解码"还原（8 帧）。
- **原则（RELAY.md）**："所有图形（点阵精灵、条码、徽记位、遥测串）都是本项目原创或由曲目数据生成"。和本项目已有的"数据即装饰"原则一致。

### 4.2 uesc 【已验证：`css/home.css`、`css/shared.css`、方案速查页内联样式】

- **首页 Hero**：字标下方是一行 `ESCAPE WILL MAKE ME GOD` 宽字距等宽字 + 右边粉色 `#fc63ff` 条码（`.landing-line .barcode`）；右边缘有竖排文字 `UESC / TAU CETI IV`（`writing-mode: vertical-rl`），上面压一段用 `repeating-linear-gradient(0deg, currentColor 0 2px, transparent 2px 5px)` 画的竖向刻度；插画四角有 L 形取景框；轮播控件是 `01 / 08` + 箭头方框 + 暂停块。
- **顶栏**：每格都是"`00` 小编号 + 中文名"，10 格排满，形成密集的"编号矩阵"。
- **INDEX 色带**：中文标题 + `INDEX` 小字 + 斜线纹 + `01 – 09`。
- **导航卡片**：彩色几何图标 + `01 / CODEX` + 右上 `↗`，九张卡片排成编号网格。
- **百科卡片**：`.archive-card-index` 角标（右下角实心编号块）；`.button-acid` 用 `clip-path` 切掉右下角 11px。
- **方案速查页（和本项目功能最接近）**：
  - 每格物品卡片：左上是 10px 小字部位标签（"头部 / 躯干 / 腿部"），中间是物品图，下面是**一排稀有度色块按钮**（每个品质一格，点一下切换"已解锁"）。选中后填稀有度色、配黑字，右上角加一个 3px 三角切角（`.rank[aria-pressed=true]:after`）。
  - **图片饱和度跟着解锁比例变化**：`filter: saturate(var(--progress))`，全部解锁时恢复全彩；武器配件还会叠一层"反光"遮罩（`mask` + `mix-blend-mode: screen`），颜色取已解锁的最高品质。
  - 分区标题：`01 植入物 38 格 ─────────── 点色块切换解锁 / 点图看详情`（编号用青色等宽字，标题后面跟一条细线一直拉到右边）。
  - 顶部统计：`已解锁 0  未解锁 449  [存档]`，数字用 21px 等宽粗体。

### 4.3 用户截图里的像素风分类侧栏

见第 5 节。

---

## 5. 像素风分类图标：来源调查

**截图内容**：竖向一列 12 个图标，第一个（全部）是浅灰底的选中态，其余是灰色线框图标。

**调查过程**

1. 线上的 `/schemas/`、`/equipment/`、`/store/`、`/offline/`、`/flash-boosts/`、`/factions/`、首页都抓取了：方案速查的分类是**纯文字横向页签**（`#groups`），不是像素图标侧栏。全站抓到的文件里，都没有"免费配装"这个分类名【已验证】。
2. uesc 仓库 `source/factions/data/svgs/` 里有 20 个 SVG：`backpack / body / cargo / chest / core / cradle / credit_vault / data_card / head / implant / key / leg / magzine / mail / medic / mods / muzzle / shield / sight / sword`【已验证】。
3. 和截图逐个对照（预览图 `work/svgs.png`）【已验证，肉眼比对】：

| 截图分类 | 对应 SVG |
|---|---|
| 全部 | `cargo.svg`（2×2 方格） |
| 武器 | `sword.svg` |
| 背包 | `backpack.svg` |
| 消耗品 | `medic.svg`（带棋盘格顶边的医疗包） |
| 装备 | `mail.svg`（收件箱 / 下载箭头） |
| 弹药 | `magzine.svg`（截图中横置） |
| 模组 | `mods.svg`（芯片） |
| 植入物 | `implant.svg` / `body.svg` |
| 核心 | `core.svg` |
| 回收 | 仓库里**没有**（截图是虚线框 + ×） |
| 钥匙 | `key.svg` |
| 免费配装 | `chest.svg`（箱子） |

4. 文件特征：`viewBox="0 0 128 128"`，单色填充 `#898C99`（一种游戏 UI 灰），路径坐标全部落在 2.70 的倍数上（例如 `42.38, 34.27, 39.68 …`），是**把低分辨率位图逐格描成矢量**的典型结果【已验证】。
5. 这批文件放在 `source/factions/data/` 下面，和游戏解包导出的 `blue_key.webp` 等文件放在一起；只出现在提交"cyac阵营升级"（2026-06-27）里；当前线上代码（`factions.js`、`data.json`）**没有引用**它们【已验证】。
6. 截图里的分类（全部 / 武器 / 背包 / 消耗品 / 装备 / 弹药 / 模组 / 植入物 / 核心 / 回收 / 钥匙 / 免费配装）和《Marathon》游戏内仓库（Vault）筛选栏的分类一一对应【推断】。

**结论**

- **来源**：很可能是**游戏内 UI 图标**，被描摹成 SVG 后放进了 uesc 仓库【推断，可信度高】。截图本身可能来自游戏，也可能来自 uesc 的某个未上线 / 本地版本，无法确定【推断】。
- **格式**：SVG（`<path>` 填充），不是字体图标，也不是第三方图标库（和 Lucide、Material、Phosphor 等的风格、网格都不一样）。
- **授权**：uesc 的 THIRD_PARTY_NOTICES 明确写"商店、装备……阵营……**图标**……不在 MPL-2.0 / CC BY-NC-SA 授权范围内"，"整理成数据文件……不会让使用者取得底层游戏素材的再许可"。所以**这批图标不能复制、不能描摹后再用**。
- **可以借鉴的**只是"风格思路"：128 网格、单色、粗像素阶梯边、线框 + 局部实心、棋盘格点缀。按这个思路**自己重新设计**一套图标（形状不照抄），是可以的。

---

## 6. 许可证与可复用范围

### 6.1 uesc（Captain-Bridge/Captain-Bridge.github.io）【已验证】

| 内容 | 许可 | 本项目能否复用 | 条件 |
|---|---|---|---|
| 程序代码（HTML / CSS / JS） | **MPL-2.0**（文件级弱 copyleft） | 可以 | 复制或修改过的**文件**要保持 MPL-2.0、保留版权和许可声明、公开这些文件的源码；不影响本项目其他文件。本项目的 MITNC-1.1 和 MPL-2.0 能否共存，需要把复制来的文件单独标注 |
| 原创文字（攻略、说明、文档） | **CC BY-NC-SA 4.0** | 非商业可以 | 署名、标注改动、附协议链接，改编后也要用 CC BY-NC-SA |
| 中英文对照、游戏数据 | 归 Bungie | 已在 THIRD_PARTY_NOTICES 里列为来源 | 维持现有声明 |
| 游戏图标、物品图、截图、渲染图、插画（包括首页 Hero 插画、像素分类图标） | 归 Bungie | **不可复用** | — |
| Maratype | 授权冲突 + 自称来自 Bungie 素材 | **不建议** | — |
| Noto Sans SC 子集 | OFL 1.1 | 可以，但建议直接从 Fontsource 获取 | 保留 OFL |
| 配色、版式思路（色带、编号格子、卡片翻色、饱和度随进度变化） | 思路和风格本身不受版权保护 | 可以借鉴 | 不照抄具体 CSS 文件；如果照搬了代码片段，那部分按 MPL-2.0 处理 |

建议署名写法（如果借用了代码）：`部分样式改编自 marathon.uesc.top（Captain-Bridge/Captain-Bridge.github.io），MPL-2.0`。

### 6.2 maratone（yasneg616/maratone）【已验证】

- **没有 LICENSE 文件**，GitHub API 返回 `license: null`。按惯例，这意味着"保留所有权利"：可以看，但**不能复制代码、字体或图片**。
- `SOURCE.md` 声称字体按 MIT 提供，但没有许可文本，效力不明确。
- **可以借鉴的**：设计思路（两种"纸"、黑色 = 动作、机读标记行、步进动效、"所有装饰都由真实数据生成"）。这些是想法，不是表达。
- 如果想直接用它的字体或代码，需要先联系作者，请对方在仓库里加上 LICENSE。

---

## 7. 分类中文命名

| 概念 | uesc 用法 | 依据 | 用户截图 |
|---|---|---|---|
| 武器配件（weapon mod） | **武器配件**（装备图鉴页签、方案速查 `group`、SEO 描述） | uesc 的 factions/README 写"游戏内显示名称取自简体中文表"；方案数据里 `group: "武器配件"`，子类为弹匣与电池 / 瞄具 / 枪管 / 芯片 / 握把 / 发电机 / 护盾 / 枪托 / 阻尼器 / 弹膛 | **模组** |
| 物品说明文本 | "适用于 WSTR 战斗霰弹枪的**定制模组**"（游戏原文） | 方案数据的 `effect` 字段 | — |
| 方案分组（uesc 方案速查，按数量） | 武器配件 141 · 植入物 128 · 核心 80 · 钥匙 32 · 武器 24 · 背包 14 · 装备 14 · 消耗品 11 · 护盾 5 | `/schemas/` 内嵌 JSON | — |
| 植入物部位 | 头部 / 躯干 / 腿部 | 同上 | — |
| 稀有度 | 标准 / 强化 / 豪华 / 卓越 / 尊享（和本项目一致） | 同上 | — |

【推断】游戏里两种说法都存在："武器配件"更可能是游戏内的**分类 / 栏位名**，"模组"出现在**物品描述**和**仓库筛选栏**里（假设截图来自游戏）。建议本项目分类名**继续用"武器配件"**（和 uesc、PRD 一致，也和"植入物"等其他分类在语义上平级），搜索时把"模组 / 配件 / mod"都作为别名。

---

## 8. 其他值得借鉴的交互和版式

| 来源 | 做法 | 对本项目的价值 |
|---|---|---|
| uesc 方案速查 | **图片饱和度 = 已解锁比例**（`saturate(var(--progress))`） | 和"拥有记录"高度契合：未拥有是灰的，拥有后恢复彩色，一眼就能看出来 |
| uesc 方案速查 | 卡片下方一排稀有度色块，**直接点色块切换** | 同一物品多个稀有度时，比进详情页再切换快得多 |
| uesc 方案速查 | 顶部 `已解锁 N / 未解锁 N` 本身就是筛选按钮 | 统计和筛选合并，省掉一行 |
| uesc 方案速查 | 本机保存 + 导出 JSON + 免注册云存档（恢复码） | 本项目目前只有本地；可以作为以后的参考 |
| uesc 全站 | `/` 打开搜索；按栏目切换强调色 | 已有 `/` 快捷键的话可以对齐 |
| uesc 首页 | 导航当前项**整格填色**；卡片悬停**整张翻色** | 大色块最便宜的实现方式 |
| maratone | **两种纸**：绿纸上黑色 = 动作，炭灰纸上绿色 = 动作 | 解决"大面积绿 + 强调色还是绿"的矛盾 |
| maratone | 小东西用 `steps()` 步进变化，横跨半屏的移动才用连续缓动 | 和现有"克制动效"一致，又更有"机器感" |
| maratone | 抽屉菜单最左边是一条强调色**竖脊**，上面竖排一个大英文词（SETUP / HISTORY） | 详情抽屉、设置页可以用 |
| maratone | 编码串变化时做 8 帧"随机符号 → 真实字符"解码 | 计数变化、标记拥有时可以用（要尊重减少动效设置） |
| maratone | 通知仿游戏"等级达到 N"弹窗：标题条 + 错开一步的内容块 + 像素画逐格拼出 + 数字滚动 | 可以用于"已标记"的 Toast |

---

## 9. 对本项目 v2 UI 的具体建议

> 原则不变：可读性优先、三秒确认、所有装饰都承载真实信息、不使用任何 Bungie 素材和授权不清的字体。

### 9.1 字体方案

| 角色 | v0.1 | v2 建议 | 加载 |
|---|---|---|---|
| 展示（西文 / 数字） | Archivo 125 / 800 | **Archivo 125 / 900**，用得更大（首屏数字、分区标题可到 64–120px），字距 `-0.01em`，可加 2px 硬投影（钴蓝或黑） | Google Fonts，只加载 900 一个字重 |
| 机读装饰（编号、条码旁的字、状态字） | JetBrains Mono | **Departure Mono**（OFL）：`SCH-0123`、`OWNED 128/449`、`ON FILE` 这类字 | 自托管 woff2（OFL 允许），约 20–30KB，`font-display: swap`，在 THIRD_PARTY_NOTICES 里加一行 |
| 正文 / 数据等宽 | Inter / JetBrains Mono | 不变 | — |
| 中文大标题（可选） | 系统黑体 | 方案 A：系统黑体 900 + `transform: scaleX(.9)`，不加载字体；方案 B：阿里妈妈数黑体（**核实授权后**，只对用到的标题字做子集化） | — |

字体总数：最多 4 款（Archivo / Inter / JetBrains Mono / Departure Mono）。如果想守住"最多 3 款"，可以用 Departure Mono 换掉 JetBrains Mono。

### 9.2 色块方案（深色为主，浅色主题照样适用）

1. **"绿纸"统计头**：页面顶部（搜索框下方）放一整块 `#c0fe04` 实心色面（手机上约占首屏 18–25% 高），里面用黑色印：超大的拥有数 `128`、`/ 449`、拥有百分比、一条黑色进度条。在绿面上，**黑色实心块 = 动作 / 选中**（沿用 maratone 的规则）。
2. **钴蓝分区色带**：每个分类分区的标题是一整条 `#3519ec`（或者用已有的珊瑚红 `#f30041` 当辅助色，见待决问题 2）实心横条，里面是白字：`02 武器配件 141 ////////  041/141`。
3. **选中态整块填色**：筛选 chip、分类页签选中时整格填信号绿配黑字（现在是描边）。
4. **已拥有的卡片**：保留左侧 4px 绿条，另外加上"图片饱和度 = 拥有比例"（借鉴 uesc）；同一物品的全部稀有度都拥有时，卡片底部的稀有度格子全部点亮。
5. **浅色主题**：绿纸统计头照用（绿底黑字本来就是浅色）；钴蓝色带照用；其余维持 v0.1 的浅色 token。
6. 比例建议：深底约 65%，绿纸约 15%，钴蓝色带约 5%，其余是卡片和线。

对比度提醒：`#3519ec` 配白字约 8:1（建议实现时用公式复核）；绿纸上次要文字不要用灰色，用橄榄色（maratone 用的是 `#55650E`，需要复核对比度）。

### 9.3 图标堆砌方案（全部原创，全部来自真实数据）

**A. 统计头里的机读标记行**（手机一行，桌面一行半）

```
▌▌▌▍▌▌▍▌  ■ SCH-INDEX  128/449  ▣▣▣▢▢  WPN 24 · MOD 141 · IMP 128  ON FILE
```

- 条码：用"已拥有物品 id 集合"的哈希做种子生成（拥有情况一变，条码就变）。SVG `<rect>` + `crispEdges` + `aria-hidden`。
- `▣▣▣▢▢`：五个稀有度小方格，每格的填充比例 = 该稀有度的拥有率。
- 分类计数：等宽小字，点一下就是筛选。
- 状态字：有未保存的改动时显示 `SYNC`，否则 `ON FILE`。

**B. 卡片角标簇**：卡片左上 `SCH-0123`（本地序号），右上是自绘的像素分类图标（16×16 网格），底部是稀有度格子，右下是实心切角三角（拥有时出现）。

**C. 分区色带**：编号 + 中文名 + 计数 + 斜线纹 + `已拥有/总数`。

**D. 自绘像素分类图标**：在 `assets/symbols.svg` 里新画一套 **16×16 网格**的图标（全部 / 武器 / 武器配件 / 植入物 / 核心 / 背包 / 装备 / 消耗品 / 钥匙 / 护盾），用 `<symbol>` + `currentColor`，`shape-rendering: crispEdges`。设计要求：**不参照**第 5 节那批 SVG 的轮廓描摹，只借用"单色、阶梯边、线框 + 局部实心、偶尔一块棋盘格"的风格。可以作为 v0.1 几何图标的像素化升级。

**E. 桌面端左侧竖栏**（≥1024px）：图标 + 中文名 + 计数的竖向分类栏（就是用户截图那种形式），当前项整格填绿。手机端改成横向滚动页签。

### 9.4 动效补充

- 标记拥有时：卡片图片饱和度从当前值 `steps(4)` 跳到新值；统计数字用 Departure Mono 做 6–8 帧"解码"滚动。
- 分区色带进入视口时，斜线纹做一次 `steps(5)` 横扫。
- 全部遵守 `prefers-reduced-motion`。

---

## 10. 需要用户决定的问题

1. **展示字体**：继续用 Archivo（OFL，零风险），还是愿意承担风险使用 Maratype？（本文建议**不用 Maratype**：授权冲突，而且自称来自 Bungie 素材。）
2. **辅助大色块的颜色**：分区色带用 uesc 式的**钴蓝 `#3519ec`**（新增颜色），还是沿用已确认的辅助色**珊瑚红 `#f30041`**？（v0.1 第 13 节已决定"珊瑚红仅作辅助色"；引入钴蓝需要改这条决定。）
3. **绿纸统计头的面积**：只做顶部统计条（约 20% 首屏），还是做成 maratone 那样桌面端左半屏整块绿？
4. **像素装饰字**：是否引入 Departure Mono（第 4 款字体，或者替换掉 JetBrains Mono）？
5. **中文标题字体**：系统黑体（零加载），还是在核实授权后使用阿里妈妈数黑体？
6. **像素分类图标**：是否批准**自绘**一套 16×16 像素图标替换 v0.1 的几何图标？（第 5 节那套图标属于游戏素材，**不能用**。）
7. **"模组"还是"武器配件"**：分类名保持"武器配件"（和 uesc、PRD 一致），把"模组"作为搜索别名，是否同意？
8. **图片饱和度随拥有状态变化**（借鉴 uesc）：未拥有时物品图显示为灰度，是否接受？（会让"未拥有"看起来更"暗"，但识别更快。）
9. **桌面端左侧竖向分类栏**：是否需要？（目前设计以手机为主。）
10. 如果以后想直接复用 uesc 的代码片段，是否接受这些文件按 **MPL-2.0** 单独标注？

## 11. 用户决定（2026-12-26）

| # | 问题 | 决定 |
|---|---|---|
| 1 | 西文展示字体 | **采用 Maratype**（用户已知授权冲突和"取材于 Bungie 素材"的风险，仍决定使用）。需在第三方声明中注明作者与来源，按原随包说明署名 |
| 2 | 辅助大色块 | **钴蓝 `#3519ec`**，用于分类分区的标题横条；推翻 v0.1"珊瑚红作辅助色"的决定，珊瑚红只保留为警示色 |
| 3 | 绿纸统计头 | **顶部统计条**，手机端约占首屏 20%；桌面端放在左上统计卡位置 |
| 4 | 像素装饰字 | **引入 Departure Mono（OFL）**，只用于 SCH 编号、计数、区块标号等装饰位置 |
| 5 | 中文标题字体 | **Noto Sans SC 900（OFL）**，按标题实际用字子集化；游戏内字体未能确认（见第 12 节），不宣称与游戏一致 |
| 6 | 像素分类图标 | 已在 v1.3 自绘实现 |
| 7 | 分类名 | 已在 v1.3 定为"模组" |
| 8 | 未拥有灰度 | **未拥有的物品图标显示为灰度并稍暗，拥有后恢复彩色**；稀有度色条保留 |
| 9 | 桌面左侧分类栏 | 已实现 |
| 10 | 复用 uesc 代码 | **接受**：复用的文件单独保留 MPL-2.0 头部，并在 THIRD_PARTY_NOTICES 中列出 |

## 12. 中文标题字体调研（2026-12-26，子代理）

- 【已验证】官网中文页（`/zh-chs`）的展示、装饰、等宽变量全部替换为 **Monotype Arial Unicode MS**（400/700，woff2 约 12.4 MB），后备为 TT Interphases Pro；日文页使用 Monotype ShoraiSans。
- 【未能确认】游戏内简体中文 UI 字体没有公开来源（Bungie 公告、字体厂商案例、B 站、NGA、贴吧、知乎、uesc 均未提及）。【推断】可能同属 Monotype 体系，不得对外宣称"与游戏内一致"。
- Arial Unicode MS 为商业字体，网页授权按年、按浏览量计费，不能使用。
- 可用替代：**Noto Sans SC 900**（OFL，可子集化与再分发，最接近）；**得意黑**（OFL，窄长斜体，有速度感；子集化后内部名不能再叫"得意黑"）。不推荐：MiSans（禁止改编和分发、强制署名）、阿里妈妈数黑体（禁止"拆分"）、HarmonyOS Sans（官方原文未核实）。
- Maratype：Behance 发布页 https://www.behance.net/gallery/227048755/MARATYPE-custom-display-font （资源标注 Personal License）；随包 READ_ME_BEFORE_USE.txt 写"released freely / no commercial restrictions / redistribution is allowed / attribution is encouraged"。字体只有 166 个字符，不含中文。署名：页脚致谢与 THIRD_PARTY_NOTICES 中注明"Maratype 1.000，作者 Artyom Galinov（imago）"并附上来源链接；字体旁原样附带随包说明；注明该字体不受项目许可证覆盖。
