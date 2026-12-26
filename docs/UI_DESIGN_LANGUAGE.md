# UI 设计语言：RUNNER // INDEX

> 适用：Marathon 方案（Schema）拥有情况查询网页应用
> 版本：v0.1（2026-12-24）· 依据：`docs/DESIGN_RESEARCH.md`
> 一句话：**黑底、直角、一种荧光强调色、等宽编号、技术标签感**，借用《Marathon》"Graphic Realism"的气质，但可读性优先于装饰。

---

## 0. 版权边界（先读）

- **只借用**：配色气质、版式手法（大写宽字距、编号、条码感、直角、警示条）、动效节奏。
- **禁止放进应用**：官方 Logo/字标、官方字体文件（Shapiro、KH Interference、PP Fraktion Mono、TT Interphases Pro 都是商业授权字体）、游戏贴图/贴花/海报、官方美术图、Bungie 商标图形。
- 物品图标：如果使用游戏内物品图，属于 Bungie 版权素材，需用户另行决定（见文末"待确认"）。默认方案是**用自绘的几何类别图标 + 文字**，不依赖官方图。
- 所有装饰元素（条码、警示条、角标、抖动纹理）都用 CSS / 内联 SVG 原创绘制。
- 页脚放一句免责声明："非官方粉丝工具，与 Bungie 无关联。Marathon 是 Bungie, Inc. 的商标。"

---

## 1. 设计原则

1. **三秒确认（Glanceable）**：局内捡到方案 → 切到手机 → 输入两三个字 → 一眼看到"已拥有 / 未拥有"。所有设计决策先服务这条路径。状态用**颜色 + 形状 + 文字**三重编码。
2. **一屏一个强调色（Single Signal）**：沿用官网的做法，全局只有一个荧光强调色 `--signal`，而且只给"已拥有"、主按钮、焦点这类最重要的东西用。其他一律黑白灰。
3. **直角与网格（Hard Edges）**：圆角为 0，靠 1px 线、对齐和留白组织信息，不用阴影堆层级。
4. **数据即装饰（Data as Ornament）**：编号、计数、条码、坐标这些"技术标签"本身就是装饰，必须**承载真实信息**（如物品序号、拥有数），不放纯装饰的假数据。
5. **克制的 SAUCE**：游戏 UI 被批"fontslop"。本应用最多 3 款字体（展示 / 正文 / 等宽），同一组件里字体组合不超过 2 种。
6. **单手、暗处、分心**：手机竖屏、单手拇指、局内暗光，还可能同时开着语音。触控目标大、对比度高、无需精确点击。

---

## 2. 颜色

### 2.1 来源说明

| Token | 值 | 来源 |
|---|---|---|
| `--signal` | `#c0fe04` | **官方**：marathonthegame.com `--primary` |
| `--alt-signal`（赛季主题） | `#f30041` | **官方**：官网 CMS 主题 "Coral Red" |
| `--bg-0` | `#000000` | **官方**：`--background` |
| `--bg-2` | `#1c1c1c` | **官方**：`--surface` |
| `--text-disabled` | `#717171` | **官方**：`--foreground-muted` |
| `--danger` | `#f24723` | **官方**：`--error` |
| 其余 | — | **推断/自定**：为满足层级和 WCAG 补出来的值 |

### 2.2 深色主题（默认）

| Token | Hex | 用途 |
|---|---|---|
| `--bg-0` | `#000000` | 页面底 |
| `--bg-1` | `#0d0d0d` | 列表区底、顶栏 |
| `--bg-2` | `#1c1c1c` | 卡片、输入框、行 |
| `--bg-3` | `#262626` | 悬停/按下、模态框 |
| `--line` | `#333333` | 装饰性分隔线（非必要信息） |
| `--line-strong` | `#717171` | 输入框、chip、按钮描边（需要被看见的边界，≥3:1） |
| `--text-1` | `#ffffff` | 主文字 |
| `--text-2` | `#a3a3a3` | 次要文字（英文名、说明） |
| `--text-3` | `#8f8f8f` | 辅助文字（编号、时间戳） |
| `--text-disabled` | `#717171` | 禁用/占位符（不承载必要信息） |
| `--signal` | `#c0fe04` | 已拥有、主按钮、焦点环、进度条 |
| `--on-signal` | `#0d0d0d` | 荧光绿上的文字 |
| `--signal-dim` | `rgba(192,254,4,.12)` | 已拥有行的底色 |
| `--alt-signal` | `#f30041` | 赛季主题强调（可选） |
| `--alt-signal-text` | `#ff4d73` | 珊瑚红作为文字时用 |
| `--danger` | `#f24723` | 破坏性操作底色（配黑字） |
| `--danger-text` | `#ff6a4d` | 错误文字 |
| `--warning` | `#ffd60a` | 警告、警示条（配黑字） |

**语义状态色**

| 状态 | 颜色 | 形状 | 文字 |
|---|---|---|---|
| 已拥有 OWNED | `--signal` 实心方块 + 黑色 ✓ | 行左侧 4px 荧光竖条 | "已拥有" |
| 未拥有 MISSING | `--line-strong` 虚线空心方块 | 无竖条 | "未拥有" |
| 本次新标记 | `--signal` + 扫描动画一次 | — | Toast "已标记" |

**稀有度色**（官方只给了"灰/绿/蓝/紫/金"，具体值为自定，均已过对比度检查）

| 稀有度 | 中文 | 深色主题 | 浅色主题 |
|---|---|---|---|
| Standard | 标准 | `#a8aca9` | `#5c605e` |
| Enhanced | 强化 | `#3ddc84` | `#17723f` |
| Deluxe | 豪华 | `#4aa8ff` | `#1a5fb4` |
| Superior | 卓越 | `#b88cff` | `#7a45d6` |
| Prestige | 尊享 | `#ffc23d` | `#7a5c00` |

> 注意：强化绿 `#3ddc84` 和信号绿 `#c0fe04` 色相接近。规则：**稀有度色只出现在"稀有度标签"和图标框的上边条里，而且一定带文字**；信号绿只表示"已拥有"。两者从不填充同一种元素。
> 稀有度的中文译名为暂定，需用户确认官方简中译名。

### 2.3 浅色主题（可选，户外/白天用）

| Token | Hex |
|---|---|
| `--bg-0` | `#f2f2ed` |
| `--bg-1` | `#ebebe5` |
| `--bg-2` | `#ffffff` |
| `--bg-3` | `#e4e4de` |
| `--line` | `#d4d4cc` |
| `--line-strong` | `#6b6b6b` |
| `--text-1` | `#0a0a0a` |
| `--text-2` | `#5c5c5c` |
| `--text-3` | `#6b6b6b`（不要放在 `--bg-3` 上） |
| `--signal` | `#c0fe04`（仍然作为**填充**，配黑字） |
| `--signal-text` | `#3f5c00`（信号色作为文字时） |
| `--alt-signal-text` | `#c40035` |
| `--danger-text` | `#b8301a` |

浅色主题里荧光绿**不能直接作文字或细线**（对白底只有约 1.2:1），一律改成"荧光绿色块 + 黑字"或使用 `--signal-text`。

### 2.4 对比度检查（WCAG 2.1，已用公式计算）

| 前景 / 背景 | 比值 | 结果 |
|---|---|---|
| `#ffffff` / `#1c1c1c` | 17.04 | AAA |
| `#a3a3a3` / `#262626` | 6.00 | AA |
| `#8f8f8f` / `#262626` | 4.68 | AA |
| `#8f8f8f` / `#1c1c1c` | 5.27 | AA |
| `#717171` / `#1c1c1c` | 3.49 | 只能用于大字或非必要信息；作为边框满足 3:1 |
| `#c0fe04` / `#262626` | 12.55 | AAA |
| `#0d0d0d` / `#c0fe04` | 16.12 | AAA |
| `#000000` / `#f30041` | 4.89 | AA（珊瑚红底配**黑字**） |
| `#ffffff` / `#f30041` | 4.30 | 仅大字 AA，正文不要用白字 |
| `#ff4d73` / `#262626` | 4.73 | AA |
| `#ff6a4d` / `#262626` | 5.35 | AA |
| `#000000` / `#f24723` | 5.70 | AA |
| `#000000` / `#ffd60a` | 14.88 | AAA |
| 稀有度（深色）/ `#262626` | 最低 5.93（`#b88cff`） | AA |
| `#0a0a0a` / `#f2f2ed` | 17.63 | AAA |
| `#5c5c5c` / `#e4e4de` | 5.24 | AA |
| `#6b6b6b` / `#f2f2ed` | 4.75 | AA |
| `#3f5c00` / `#ffffff` | 7.66 | AAA |
| 稀有度（浅色）/ `#e4e4de` | 最低 4.51（`#7a45d6`） | AA |

---

## 3. 字体

### 3.1 字体栈（全部免费，Google Fonts）

| 角色 | 官方原字体（不使用） | 本应用 | 用法 |
|---|---|---|---|
| 展示 Display | Marathon Shapiro Wide 65 | **Archivo**（`font-stretch: 125%`，700–800） | 页面标题、大数字、空状态标题。只用于西文和数字，**全大写** |
| 正文 Body | TT Interphases Pro | **Inter**（400/500/600）+ 中文 **Noto Sans SC** / 系统 PingFang SC、Microsoft YaHei | 物品中文名、说明 |
| 等宽 Mono | PP Fraktion Mono | **JetBrains Mono**（400/500） | 编号、计数、标签、chip、英文名小字、状态码 |

- KH Interference（装饰字）**不引入替代品**，它的作用由等宽字 + 宽字距大写来承担，避免字体过多。
- 中文永远用正文字体，不要用宽体或等宽字体渲染中文。
- 中文不加字距（`letter-spacing: 0`）；英文大写标签加 `0.1em`。
- 性能：Archivo 只按需加载 700 一个字重并 `font-display: swap`；中文优先用系统字体，Noto Sans SC 作为可选 web font（体积大，建议子集化或干脆不加载）。

### 3.2 字号阶梯（手机基准，rem 以 16px 计）

| Token | 尺寸 / 行高 | 字体 | 场景 |
|---|---|---|---|
| `--fs-display` | 40 / 40（桌面 56） | Display 800，`-0.02em` | 统计页大数字 "37/112" |
| `--fs-h1` | 24 / 28 | Display 700，大写 | 页面标题 "SCHEMAS" |
| `--fs-h2` | 18 / 24 | Body 600 | 分组标题、模态框标题 |
| `--fs-item` | 17 / 24 | Body 600 | **物品中文名**（列表主文字，偏大以便局内扫读） |
| `--fs-body` | 15 / 22 | Body 400 | 正文（官网同为 15px） |
| `--fs-label` | 12 / 16 | Mono 500，大写，`0.1em` | 标签、chip、英文名、状态文字 |
| `--fs-micro` | 11 / 14 | Mono 400，`0.05em` | 编号、条码下方文字、页脚（只放非必要信息） |

搜索框输入文字用 17px，**不低于 16px**，避免 iOS Safari 自动缩放。

---

## 4. 间距与网格

- 基础单位 **4px**。Token：`--sp-1: 4px` `--sp-2: 8px` `--sp-3: 12px` `--sp-4: 16px` `--sp-5: 24px` `--sp-6: 32px` `--sp-7: 48px` `--sp-8: 64px`。
- 页面左右边距：手机 16px，平板 24px，桌面 32px。
- 内容最大宽度 960px；列表模式最大 720px（便于阅读）。
- 网格：手机 4 列 / 间距 8px；平板 8 列 / 12px；桌面 12 列 / 16px。
- 列表行高最小 **64px**（图标 48 + 上下各 8）；紧凑模式 52px。
- 触控目标最小 **44×44px**，拥有切换按钮 **48×48px**。

---

## 5. 圆角 / 描边 / 阴影

- **圆角：全部为 0**（官网实测 `border-radius:0`）。唯一例外：系统滚动条、原生控件不强行改。
- **切角（可选的特色）**：主按钮、模态框右上角可用 `clip-path` 切掉 8px 的 45° 角，强化"技术标签"感。同一屏最多 2 处切角。
- **描边**：
  - 1px `--line`：分隔线、卡片外框
  - 1px `--line-strong`：输入框、chip、次要按钮
  - 2px `--signal`：焦点环（`outline: 2px solid; outline-offset: 2px`）、选中 chip
  - 4px `--signal`：已拥有行左侧竖条
- **阴影：不用投影**。层级靠背景明度（`bg-0 → bg-3`）。模态框下用 `rgba(0,0,0,.72)` 遮罩，可加 2px 抖动纹理（见 6.4）。
- 如果需要表现"浮起"（如 Toast），用 **1px `--line-strong` 实线 + 4px 硬偏移的纯色"影子"块**（`box-shadow: 4px 4px 0 var(--signal)` 仅限主按钮按下前态，其余组件不用）。

---

## 6. 图形装饰元素

所有元素都必须原创绘制，且**每屏最多 2 种**。装饰只能放在页眉、空状态、统计区和模态框标题栏，**不能出现在列表行里**（列表要干净以便扫读）。

### 6.1 编号与坐标标签
- 格式：`SCH-0042`、`S02 // WK03`、`37/112`。
- 物品序号在列表行右上角用 `--fs-micro` + `--text-3`。
- 区块标题前缀编号：`01 — 武器`、`02 — 装备`。

### 6.2 条码
- 用 CSS `repeating-linear-gradient` 生成竖条，高度 16–24px，颜色 `--text-3`。
- **必须编码真实信息**：例如顶栏条码下方写赛季和最后同步时间 `S02 · 2026-12-24 21:04`。
- 只出现在顶栏或统计卡片，一处即可。

### 6.3 警示条（Hazard Stripe）
- 45° 斜纹，`--warning` 与 `--bg-0` 交替，条宽 6px。
- 仅用于：危险操作模态框顶部（如"重置本赛季数据"）、离线/同步失败横幅。不要当普通装饰。

### 6.4 抖动 / 网点纹理（Dither）
- 官方言论提到数字抖动。用 2×2 像素的 SVG 图案或 `radial-gradient` 网点，透明度 ≤ 8%。
- 仅用于：空状态背景、模态框遮罩、统计大数字背后。
- `prefers-reduced-transparency` 或低端设备时可关闭。

### 6.5 角标与括号
- 卡片四角的 8px L 形角标（`::before/::after` 绘制），表示"被选中/聚焦"的取景框。
- 方括号标签：`[ 已拥有 ]`、`[ 3 ]` 用于 chip 计数。

### 6.6 贴纸/标签（Sticker）
- 实心色块 + 黑色等宽大写字，例如 "NEW"（本次新获得）、"S02"（赛季）。
- 可以有 −2° 的轻微倾斜，只在空状态和统计页用，列表里不倾斜。

### 6.7 图标风格
- **线性图标，1.5px 描边，方头方角**（`stroke-linecap: square; stroke-linejoin: miter`），24×24 网格，2px 内边距。
- 推荐基础库：**Lucide**（MIT）或 **Phosphor**（MIT，Regular 粗细）中的方角风格图标，再统一描边端点为方形；或者自绘。
- 物品类别图标（武器 / 护甲 / 核心 / 模组 / 植入物 / 消耗品等）自绘为**几何抽象符号**（如武器 = 斜向长矩形 + 短横，护甲 = 盾形折线），装在 48×48 方框里，方框上边 3px 用稀有度色。
- 已拥有 = 实心方块内 ✓（方头勾）；未拥有 = 虚线空心方块。

---

## 7. 组件规范

下面尺寸以手机为准。所有可交互组件都有：默认 / 悬停（仅指针设备）/ 按下 / 焦点 / 禁用 五态。

### 7.1 顶栏 App Bar
- 高 56px，`--bg-1`，下边 1px `--line`，`position: sticky; top: 0`。
- 左：应用字标（自制纯文字，如 `SCHEMA//INDEX`，Display 700 18px 大写），**不能**模仿官方 Marathon 字标。
- 右：拥有计数 `37/112`（Mono 500，`--signal` 数字 + `--text-3` 分母）、设置图标按钮（44×44）。
- 顶栏下方可放 4px 高的全宽进度条（见 7.8 迷你版）。

### 7.2 搜索框 Search（最重要的组件）
- 位置：顶栏正下方，**sticky**，始终可见。高 52px，`--bg-2`，1px `--line-strong`。
- 左侧 20px 放大镜图标 `--text-3`；右侧清除按钮（有内容时出现，44×44）。
- 占位符："搜索方案 · 中文 / 拼音 / 英文"（`--text-disabled`）。
- 输入字号 17px；`inputmode="search"`、`enterkeyhint="search"`、`autocomplete="off"`、`autocapitalize="off"`、`spellcheck="false"`。
- 焦点：描边变 2px `--signal`，左侧出现 4px 荧光竖条。
- 进入页面自动聚焦（可在设置里关掉，避免手机弹键盘打扰）；桌面端 `/` 快捷键聚焦，`Esc` 清空。
- 匹配：中文、全拼、拼音首字母、英文名、别名，均做模糊匹配；结果里匹配到的字符用 `--signal` 下划线（2px）高亮，**不用**改变文字颜色。
- 搜索结果为 1 条时，结果行自动放大为"快速确认卡"（见 7.5 变体）。

### 7.3 筛选 Chip
- 高 32px（触控热区通过 padding 扩到 44px），左右 padding 12px，1px `--line-strong`，Mono 12px 大写。
- 选中：底 `--signal`、字 `--on-signal`、无描边；前面加 ✓。
- 计数：`武器 [24]`。
- 一行横向滚动（`overflow-x: auto; scroll-snap-type: x`），不换行；右侧用渐隐遮罩提示可滚动。
- 第一组固定为状态筛选：`全部` / `已拥有` / `未拥有`（这是分段控件，单选）；后面是类别与稀有度（多选）。
- 稀有度 chip 左侧有 8×8 稀有度色方块。

### 7.4 物品列表行 Item Row（默认视图）
```
┌─┬──────┬───────────────────────────────┬──────┐
│▌│ [图] │ 物品中文名            SCH-0042 │ [✓]  │
│▌│ 48px │ ENGLISH NAME · 豪华 · 武器      │ 48px │
└─┴──────┴───────────────────────────────┴──────┘
 ↑ 已拥有时 4px 荧光竖条
```
- 高 ≥64px，`--bg-2`，行间 1px `--line`（不留缝），左右 padding 12px。
- 图标框 48×48，`--bg-1`，上边 3px 稀有度色。
- 第一行：中文名 `--fs-item` `--text-1`（单行省略）；右上编号 `--fs-micro` `--text-3`。
- 第二行：英文名 + 稀有度 + 类别，Mono 12px 大写 `--text-2`；稀有度文字用稀有度色。
- 右侧拥有切换按钮（见 7.6）。
- 已拥有行：左侧 4px `--signal` 竖条，背景叠 `--signal-dim`。
- 点整行 = 打开详情（可选）；点右侧按钮 = 切换拥有。**两个热区分开**，防止局内误触。如果没有详情页，整行都可切换。

### 7.5 物品卡片 Item Card（网格视图 / 快速确认卡）
- 网格视图：手机 2 列，平板 3–4 列；卡片 `--bg-2`，1px `--line`，内边距 12px；图标 64×64 居中；下方中文名（2 行省略）+ 英文名 Mono 11px；底部全宽状态条 32px："已拥有"（荧光底黑字）或"未拥有"（虚线框灰字）。
- **快速确认卡**（搜索结果只有 1 条时）：全宽，高约 160px；状态文字放大到 Display 32px 大写 `OWNED` / `MISSING` + 中文"已拥有 / 未拥有"；已拥有时整卡荧光底黑字，未拥有时黑底 + 2px 虚线 `--line-strong` + 一个大号"标记为已拥有"按钮。
- 聚焦/选中时显示四角 L 形角标。

### 7.6 拥有切换 Owned Toggle
- 48×48 方形按钮，内含 24×24 状态方块。
- 未拥有：1.5px 虚线 `--line-strong` 空心方块；`aria-pressed="false"`。
- 已拥有：`--signal` 实心方块 + `--on-signal` 方头 ✓；`aria-pressed="true"`。
- 切换动效见 8.3。切换后立即本地保存，同时弹 Toast 并提供"撤销"。
- 按钮 `aria-label="标记 {中文名} 为已拥有"` / `"取消标记 {中文名}"`。
- 可选"长按 400ms 才能取消已拥有"，防误触（设置项，默认关）。

### 7.7 空状态 Empty State
三种：
1. **无搜索结果**：大号 Mono `NO MATCH // 0`，下方"没有找到「xx」"，再给建议："试试拼音首字母或英文名"，以及"清除筛选"次要按钮。背景用抖动纹理。
2. **尚未标记任何方案**：Display `0/112`，"捡到方案并成功撤离后，在这里点亮它"，主按钮"开始标记"。
3. **离线/数据加载失败**：顶部警示条 + "数据加载失败"+"重试"按钮；本地已有数据时仍正常显示列表。

### 7.8 统计进度条 Progress
- **总进度卡**：`--bg-2`，内边距 16px；左上 Mono 标签 `SEASON 02 // SCHEMAS`；大数字 Display 40px `37`，后接 `/112` `--text-3`；右侧百分比 Mono `33%`。
- 进度条：高 8px，轨道 `--bg-3`，填充 `--signal`，**直角**；轨道上每 10% 一个 1px `--bg-0` 刻度缝，制造"分段仪表"感。
- **分类进度**：每类一行，标签 + 迷你进度条（4px 高）+ `12/30`；稀有度分组的进度条用稀有度色填充。
- 进度条要带 `role="progressbar"` `aria-valuenow` `aria-valuemax` 和可见文字数值。

### 7.9 Toast
- 位置：手机底部居中，距底 16px + `env(safe-area-inset-bottom)`；桌面右下。
- 宽度 `min(100% - 32px, 420px)`，高 48px，`--bg-3`，1px `--line-strong`，左侧 4px 状态色竖条（成功 `--signal`、错误 `--danger`、警告 `--warning`）。
- 内容：Mono 大写状态码 + 中文，例如 `OK // 已标记「xx」`，右侧"撤销"文字按钮（`--signal`，44px 热区）。
- 显示 4 秒；带撤销的 6 秒；悬停/聚焦时暂停计时。同时只显示 1 条，新的替换旧的。
- `role="status"`（错误用 `role="alert"`）。

### 7.10 按钮 Button
| 类型 | 样式 | 用途 |
|---|---|---|
| 主按钮 Primary | 底 `--signal`，字 `--on-signal`，Mono 500 14px 大写 `0.1em`，高 48px，右上可切角 | 每屏最多 1 个 |
| 次按钮 Secondary | 透明底，1px `--line-strong`，字 `--text-1` | 一般操作 |
| 文字按钮 Ghost | 无边框，字 `--text-2`，悬停 `--text-1` + 下划线 | 撤销、清除 |
| 危险按钮 Danger | 底 `--danger`，字 `#000` | 重置、删除数据 |
| 图标按钮 Icon | 44×44，图标 24px `--text-2` | 顶栏、清除 |

- 按下：`transform: translate(1px,1px)`，底色变暗 8%（主按钮用 `#a8e000`）。
- 禁用：`opacity: .4`，`cursor: not-allowed`，保留文字说明为何禁用（如可能）。
- 加载中：文字替换为三个方块的循环闪烁 `■□□ → □■□ → □□■`。

### 7.11 模态框 Modal / 底部抽屉 Sheet
- 手机：底部抽屉，最大高度 85vh，顶部 4px 宽 32px 的拖动条（`--line-strong`），可下滑关闭。
- 桌面：居中模态框，宽 480px。
- `--bg-3`，1px `--line-strong`，右上切角 12px。标题栏：左 Mono 编号 `SYS-01` + 中文标题，右关闭按钮 44×44。
- 遮罩 `rgba(0,0,0,.72)` + 抖动纹理。
- 危险确认类模态框顶部加 8px 警示条，确认按钮用 Danger，且需二次确认（输入"重置"或长按）。
- 打开时焦点移入，`Esc` 关闭，焦点陷阱，关闭后焦点返回触发元素；`role="dialog" aria-modal="true" aria-labelledby`。

### 7.12 其他
- **分组标题**：`01 — 武器 · 12/30`，Mono 12px 大写 `--text-3`，下方 1px `--line`，sticky 于搜索框下。
- **设置项**：行式布局，右侧开关为**方形开关**（36×20 直角轨道，16×16 方块滑块，开启时轨道 `--signal`）。
- **页脚**：Mono 11px `--text-3`：数据版本、赛季、免责声明。

---

## 8. 交互与动效

### 8.1 气质
**硬、快、扫描式**。参考官网：150ms 默认、`cubic-bezier(.4,0,.2,1)`，横向 `clip-path` 擦除。不用弹簧、不用回弹、不用模糊淡入。

### 8.2 时长与缓动 Token
| Token | 值 | 用途 |
|---|---|---|
| `--dur-instant` | 80ms | 按下反馈、颜色切换 |
| `--dur-fast` | 150ms | 悬停、chip 选中、焦点 |
| `--dur-base` | 220ms | 拥有切换、Toast 进出 |
| `--dur-slow` | 350ms | 抽屉、模态框、页面区块揭示 |
| `--ease-standard` | `cubic-bezier(.4,0,.2,1)` | 通用 |
| `--ease-out` | `cubic-bezier(0,0,.2,1)` | 进入 |
| `--ease-step` | `steps(4, end)` | 故障/扫描感的点缀（数字跳动） |

### 8.3 关键动效
- **标记为已拥有**：方块从左到右 `clip-path: inset(0 100% 0 0) → inset(0)` 擦除填满（220ms），✓ 随后出现；行左侧竖条同时从上往下伸出；可选触发 `navigator.vibrate(10)`（设置可关）。
- **取消已拥有**：反向擦除，150ms。
- **列表筛选**：不做逐项动画（大列表卡顿且分散注意力），只对结果计数数字做 `steps(4)` 跳变。
- **搜索结果变为 1 条**：快速确认卡用 220ms 横向擦除揭示。
- **Toast**：从下方 8px 位移 + clip 擦入，退出直接淡出 150ms。
- **页面首屏**：统计数字从 0 用 `steps` 跳到实际值（≤ 400ms），仅首次加载。
- **故障（glitch）效果**：空状态标题可以用一次 2 帧的水平错位。**语言切换例外**：只在当次切换会替换文字、且位于视口内的元素上，做 400ms 的局部花屏（见 `LANG_GLITCH_DESIGN.md`）。除此之外，列表和搜索中禁止使用 glitch。

### 8.4 减少动效
`@media (prefers-reduced-motion: reduce)`：所有过渡缩短到 0.01ms，擦除改为直接切换，禁用数字跳动和 glitch，振动保留（由设置单独控制）。设置中的“减少动效：始终减少”与系统设置效果相同（v2.8.0）。

### 8.5 交互规则
- 所有切换**乐观更新**、本地立即保存（localStorage / IndexedDB），失败时回滚并提示。
- 每次切换都可撤销（Toast 内 6 秒）。
- 列表滚动位置、筛选条件、搜索词在切换页面后保持。
- 支持"连续标记模式"：在搜索框回车 = 切换唯一结果的拥有状态并清空搜索框，方便批量录入。

---

## 9. 响应式

| 断点 | 宽度 | 布局 |
|---|---|---|
| `xs`（默认） | < 480px | 单列列表；顶栏 56 + 搜索 52 + chip 行 44 sticky；Toast 底部 |
| `sm` | ≥ 480px | 列表/网格切换出现，网格 3 列 |
| `md` | ≥ 768px | 左侧 240px 筛选栏（chip 变为竖向列表）+ 右侧列表；统计卡片放在筛选栏顶部 |
| `lg` | ≥ 1200px | 三栏：筛选 / 列表 / 详情；内容最大宽 1200px |

**手机竖屏优先 & 局内第二屏**：
- 首屏（无滚动）必须看到：搜索框 + 至少 5 行结果。
- 搜索框固定在上方（键盘弹出时仍可见）；考虑提供"搜索框置底"设置项，方便单手拇指够到。
- 使用 `100dvh` 和 `env(safe-area-inset-*)` 处理刘海与底部手势条。
- 横屏手机：隐藏统计卡片，只保留顶栏计数。
- 加 `<meta name="theme-color" content="#000000">`，支持 PWA 安装到主屏、离线可用。
- 屏幕常亮（可选）：Screen Wake Lock API，设置里开关，默认关。

---

## 10. 无障碍

- 文字对比度全部 ≥ 4.5:1（见 2.4）；必要的界面边界 ≥ 3:1（`--line-strong`）。
- 状态不只靠颜色：已拥有 = 荧光 + 实心 + ✓ + 文字；稀有度 = 颜色 + 文字。
- 焦点可见：所有可交互元素 `:focus-visible` 时 2px `--signal` outline，偏移 2px；浅色主题焦点环改为 2px `#0a0a0a` + 外圈 2px `--signal`。
- 拥有切换用 `<button aria-pressed>`；列表用 `<ul>`/`<li>`；搜索用 `<input type="search">` + `<label>`（视觉隐藏）；结果数量变化通过 `aria-live="polite"` 播报"找到 3 个方案"。
- 字号使用 rem，支持浏览器放大到 200% 不出现横向滚动（chip 行除外）。
- 触控目标 ≥ 44×44px。
- 尊重 `prefers-reduced-motion`、`prefers-color-scheme`（默认跟随系统，深色优先）、`prefers-contrast: more`（此时 `--text-2/3` 都提升到 `#d4d4d4`，`--line` 提升到 `--line-strong`）。
- `lang="zh-CN"`；英文名包在 `<span lang="en">` 中，方便读屏切换发音。
- 不使用纯装饰字体渲染任何必要信息；条码等装饰加 `aria-hidden="true"`。

---

## 11. CSS 变量（可直接使用）

```css
/* ============ RUNNER // INDEX design tokens ============ */
@import url("https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap");

:root {
  color-scheme: dark;

  /* ---- 颜色：深色（默认） ---- */
  --bg-0: #000000;
  --bg-1: #0d0d0d;
  --bg-2: #1c1c1c;
  --bg-3: #262626;
  --line: #333333;
  --line-strong: #717171;

  --text-1: #ffffff;
  --text-2: #a3a3a3;
  --text-3: #8f8f8f;
  --text-disabled: #717171;

  --signal: #c0fe04;          /* 官网 --primary */
  --signal-press: #a8e000;
  --signal-text: #c0fe04;
  --on-signal: #0d0d0d;
  --signal-dim: rgba(192, 254, 4, 0.12);

  --alt-signal: #f30041;      /* 官网 Coral Red 主题 */
  --alt-signal-text: #ff4d73;
  --on-alt-signal: #000000;

  --danger: #f24723;          /* 官网 --error */
  --danger-text: #ff6a4d;
  --on-danger: #000000;
  --warning: #ffd60a;
  --on-warning: #000000;

  /* 语义：拥有状态 */
  --owned: var(--signal);
  --owned-bg: var(--signal-dim);
  --on-owned: var(--on-signal);
  --missing: var(--line-strong);
  --missing-text: var(--text-3);

  /* 稀有度 */
  --rarity-standard: #a8aca9;
  --rarity-enhanced: #3ddc84;
  --rarity-deluxe: #4aa8ff;
  --rarity-superior: #b88cff;
  --rarity-prestige: #ffc23d;

  /* ---- 字体 ---- */
  --font-display: "Archivo", "Inter", system-ui, sans-serif;
  --font-body: "Inter", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace;

  --fs-display: 2.5rem;  --lh-display: 1;
  --fs-h1: 1.5rem;       --lh-h1: 1.75rem;
  --fs-h2: 1.125rem;     --lh-h2: 1.5rem;
  --fs-item: 1.0625rem;  --lh-item: 1.5rem;
  --fs-body: 0.9375rem;  --lh-body: 1.375rem;
  --fs-label: 0.75rem;   --lh-label: 1rem;
  --fs-micro: 0.6875rem; --lh-micro: 0.875rem;

  --tracking-tight: -0.02em;
  --tracking-wide: 0.05em;
  --tracking-widest: 0.1em;

  /* ---- 间距 ---- */
  --sp-1: 4px;  --sp-2: 8px;  --sp-3: 12px; --sp-4: 16px;
  --sp-5: 24px; --sp-6: 32px; --sp-7: 48px; --sp-8: 64px;
  --page-x: 16px;
  --content-max: 960px;

  /* ---- 尺寸 ---- */
  --appbar-h: 56px;
  --search-h: 52px;
  --row-h: 64px;
  --row-h-compact: 52px;
  --touch: 44px;
  --toggle: 48px;
  --icon-box: 48px;

  /* ---- 形状 ---- */
  --radius: 0;
  --border: 1px;
  --border-focus: 2px;
  --owned-bar: 4px;
  --notch: 8px;          /* 切角尺寸 */

  /* ---- 动效 ---- */
  --dur-instant: 80ms;
  --dur-fast: 150ms;
  --dur-base: 220ms;
  --dur-slow: 350ms;
  --ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-out: cubic-bezier(0, 0, 0.2, 1);
  --ease-step: steps(4, end);

  /* ---- 层级 ---- */
  --z-sticky: 10;
  --z-sheet: 40;
  --z-toast: 50;
  --scrim: rgba(0, 0, 0, 0.72);

  /* ---- 装饰 ---- */
  --hazard: repeating-linear-gradient(-45deg, var(--warning) 0 6px, var(--bg-0) 6px 12px);
  --barcode: repeating-linear-gradient(90deg,
      var(--text-3) 0 1px, transparent 1px 3px,
      var(--text-3) 3px 5px, transparent 5px 6px,
      var(--text-3) 6px 7px, transparent 7px 10px);
  --dither: radial-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px) 0 0 / 3px 3px;
}

/* ---- 浅色主题 ---- */
[data-theme="light"] {
  color-scheme: light;
  --bg-0: #f2f2ed;
  --bg-1: #ebebe5;
  --bg-2: #ffffff;
  --bg-3: #e4e4de;
  --line: #d4d4cc;
  --line-strong: #6b6b6b;
  --text-1: #0a0a0a;
  --text-2: #5c5c5c;
  --text-3: #6b6b6b;
  --text-disabled: #8f8f8f;
  --signal-text: #3f5c00;
  --signal-dim: rgba(192, 254, 4, 0.35);
  --alt-signal-text: #c40035;
  --danger-text: #b8301a;
  --rarity-standard: #5c605e;
  --rarity-enhanced: #17723f;
  --rarity-deluxe: #1a5fb4;
  --rarity-superior: #7a45d6;
  --rarity-prestige: #7a5c00;
  --scrim: rgba(10, 10, 10, 0.5);
  --dither: radial-gradient(rgba(0, 0, 0, 0.06) 1px, transparent 1px) 0 0 / 3px 3px;
}

/* ---- 赛季主题：珊瑚红（可选） ---- */
[data-season-theme="coral"] {
  --signal: #f30041;
  --signal-press: #c40035;
  --signal-text: #ff4d73;
  --on-signal: #000000;
  --signal-dim: rgba(243, 0, 65, 0.14);
}

/* ---- 响应式 ---- */
@media (min-width: 768px) {
  :root { --page-x: 24px; --fs-display: 3.5rem; }
}
@media (min-width: 1200px) {
  :root { --page-x: 32px; --content-max: 1200px; }
}

/* ---- 高对比 ---- */
@media (prefers-contrast: more) {
  :root { --text-2: #d4d4d4; --text-3: #d4d4d4; --line: var(--line-strong); }
}

/* ---- 减少动效 ---- */
@media (prefers-reduced-motion: reduce) {
  :root { --dur-instant: 0.01ms; --dur-fast: 0.01ms; --dur-base: 0.01ms; --dur-slow: 0.01ms; }
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}

/* ---- 基础 ---- */
html { background: var(--bg-0); color: var(--text-1); font-family: var(--font-body); font-size: 100%; -webkit-text-size-adjust: 100%; }
body { margin: 0; font-size: var(--fs-body); line-height: var(--lh-body); }
*, *::before, *::after { box-sizing: border-box; border-radius: var(--radius); }
:focus-visible { outline: var(--border-focus) solid var(--signal); outline-offset: 2px; }
[data-theme="light"] :focus-visible { outline-color: var(--text-1); box-shadow: 0 0 0 4px var(--signal); }

.t-label { font-family: var(--font-mono); font-size: var(--fs-label); line-height: var(--lh-label); font-weight: 500; letter-spacing: var(--tracking-widest); text-transform: uppercase; }
.t-display { font-family: var(--font-display); font-stretch: 125%; font-weight: 800; letter-spacing: var(--tracking-tight); text-transform: uppercase; }
.notch { clip-path: polygon(0 0, calc(100% - var(--notch)) 0, 100% var(--notch), 100% 100%, 0 100%); }

/* ---- 示例：拥有切换 ---- */
.owned-toggle { inline-size: var(--toggle); block-size: var(--toggle); display: grid; place-items: center; background: none; border: 0; cursor: pointer; }
.owned-toggle__box { inline-size: 24px; block-size: 24px; border: 1.5px dashed var(--missing); position: relative; }
.owned-toggle__box::after { content: ""; position: absolute; inset: 0; background: var(--owned); clip-path: inset(0 100% 0 0); transition: clip-path var(--dur-base) var(--ease-standard); }
.owned-toggle[aria-pressed="true"] .owned-toggle__box { border: 0; }
.owned-toggle[aria-pressed="true"] .owned-toggle__box::after { clip-path: inset(0); }

/* ---- 示例：列表行 ---- */
.item-row { display: grid; grid-template-columns: var(--icon-box) 1fr var(--toggle); gap: var(--sp-3); align-items: center; min-block-size: var(--row-h); padding: var(--sp-2) var(--sp-3); background: var(--bg-2); border-block-end: var(--border) solid var(--line); box-shadow: inset 0 0 0 0 var(--owned); transition: background var(--dur-fast) var(--ease-standard), box-shadow var(--dur-base) var(--ease-standard); }
.item-row[data-owned="true"] { background: linear-gradient(var(--owned-bg), var(--owned-bg)), var(--bg-2); box-shadow: inset var(--owned-bar) 0 0 0 var(--owned); }
.item-row__icon { inline-size: var(--icon-box); block-size: var(--icon-box); background: var(--bg-1); border-block-start: 3px solid var(--rarity, var(--rarity-standard)); }
.item-row__name { font-size: var(--fs-item); line-height: var(--lh-item); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-row__meta { font-family: var(--font-mono); font-size: var(--fs-label); letter-spacing: var(--tracking-wide); text-transform: uppercase; color: var(--text-2); }

/* ---- 示例：进度条 ---- */
.progress { block-size: 8px; background: var(--bg-3); position: relative; }
.progress__fill { block-size: 100%; background: var(--signal); inline-size: calc(var(--value) * 1%); transition: inline-size var(--dur-slow) var(--ease-out); }
.progress::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), var(--bg-0) calc(10% - 1px) 10%); pointer-events: none; }
```

---

## 12. 页面结构示意（手机）

```
┌──────────────────────────────┐
│ SCHEMA//INDEX      37/112  ⚙ │ ← 顶栏 56（sticky）
│▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░ │ ← 4px 迷你进度
├──────────────────────────────┤
│ 🔍 搜索方案 · 中文/拼音/英文 ✕ │ ← 搜索 52（sticky）
├──────────────────────────────┤
│[全部][已拥有][未拥有]|武器 护甲…│ ← chip 行（横滑）
├──────────────────────────────┤
│ 01 — 武器 · 12/30            │ ← 分组标题（sticky）
│▌[■] 物品中文名      SCH-0001 [✓]│
│ [■] 物品中文名      SCH-0002 [ ]│
│ …                            │
└──────────────────────────────┘
        [ OK // 已标记「xx」 撤销 ]  ← Toast
```

---

## 13. 已确认事项（2026-12-25，用户决定）

1. **物品图标**：使用 `data/icons/` 中爬取的社区（Fandom）图标；图标缺失或加载失败时回退到自绘几何类别图标。页脚注明图标来源。
2. **官方简中译名**：方案 = Schema；稀有度官方中文（取自游戏中英文本对）：标准 Standard / 强化 Enhanced / 豪华 Deluxe / 卓越 Superior / 尊享 Prestige。
3. **强调色**：固定荧光绿 `#c0fe04`，珊瑚红仅作辅助色，不做赛季切换。
4. **主题**：深色 + 浅色都做，默认跟随系统，可手动切换。
5. **编号**：无官方编号，`SCH-xxxx` 用本地序号（按数据排序稳定生成）。
6. **整行点击**：整行进入详情；右侧 48px 按钮切换拥有。
7. 以 `docs/PRD.md` 为准，若本文与 PRD 冲突，以 PRD 为准。
