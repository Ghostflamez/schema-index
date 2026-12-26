# 英文界面设计（v2.7.0）

> 依据：英文界面调研（2026-12-26，原始报告在主代理的 scratchpad，结论都已写进本文），以及本机解包的中英本地化文本（build 27320986，73,658 条）。
> 视觉规范沿用 `UI_V2_DESIGN.md` 与 `UI_DESIGN_LANGUAGE.md`。本文只规定英文模式的差异。

## 1. 目标与范围

- 页面右上角加中 / 英切换，切换后整个界面变成英文：所有界面文案、分类和稀有度名、属性名、提示、弹窗、设置、截图识别、校对清单、统计页都要切换。
- 物品数据本身已经有英文，不用补：919 条都有 `en`，918 条有 `eff_en`。
- **不切换的内容**：
  - 更新日志（CHANGELOG）只写中文；
  - 社区证据的备注原文（`evidence[].note`）；
  - 许可证正文；
  - 用户自定义的中文名。
  这几处在英文模式下保持原文，并在旁边加一个小标签 `中文原文 / Chinese only`。

## 2. 用词：以游戏官方英文为准

术语表是英文文案的唯一依据。表里没有的词再用通用英文。

| 中文 | 英文 | 备注 |
|---|---|---|
| 方案 | Schema / Schemas | 官方 |
| 军械库 | Armory | 官方 |
| 已拥有 / 未拥有 | Owned / Not Owned | 官方。Maratype 大字 `MISSING` 是本项目自创，保留 |
| 稀有度 | Rarity | 官方 |
| 类别 | Category | 通用英文 |
| 全部 / 搜索 / 设置 / 筛选 / 重置 / 清除 | All / Search / Settings / Filters / Reset / Clear | 官方 |
| 确认 / 取消 / 关闭 / 返回 | Confirm / Cancel / Close / Back | 官方 |
| 进度 / 总计 | Progress / Total | 官方 |
| 属性 | Stats | 官方 |
| 导入 / 导出 | Import / Export | 通用英文 |
| 武器 · 模组 · 植入物 · 核心 · 背包 · 消耗品 · 装备 · 钥匙 | Weapons · Weapon Mods · Implants · Cores · Backpacks · Consumables · Equipment · Keys | 官方。chip 和机器行用短名：Weapons / Mods / Implants / Cores / Packs / Consumables / Equipment / Keys |
| 标准 · 强化 · 豪华 · 卓越 · 尊享 | Standard · Enhanced · Deluxe · Superior · Prestige | 官方 |
| 头部 · 躯干 · 腿部 · 护盾 | Head · Torso · Legs · Shield。分组标题用 Head Implants / Torso Implants / Leg Implants / Shield Implants | 官方 |
| 刺客 · 毕肖 · 毁灭者 · 侦察 · 哨兵 · 盗贼 · 救援 · 暴徒 | Assassin · BISHOP · Destroyer · Recon · Sentinel · Thief · Triage · Vandal | 官方。BISHOP 全大写；分组标题为"<外壳> Cores" |
| 武器芯片 · 瞄准镜 · 发电机 · 弹匣 · 枪口 · 前握把 · 专用武器模组 | Weapon Chip Mods · Weapon Optic Mods · Weapon Generator Mods · Weapon Magazine Mods · Weapon Muzzle Mods · Weapon Foregrip Mods · Specialized Weapon Mods | 官方分类标题，chip 用短名：Chip / Optic / Generator / Magazine / Muzzle / Foregrip / Specialized |
| 13 个植入物属性 | Heat Capacity · Agility · Loot Speed · Melee Damage · Prime Recovery · Tactical Recovery · Self-Repair Speed · Finisher Siphon · Revive Speed · Hardware · Firewall · Fall Resistance · Ping Duration | 官方。属性的官方英文说明可以用作 tooltip |
| 武器子类、钥匙地图 | 现有 `sub` 的英文原值 | 官方 |
| 数据分级：已确认 · 当前物品 · 未确认 · 默认解锁 | Confirmed · In Current Data · Unverified · Default Unlock | 项目自有词 |
| 无方案 · 暂不可获取 · 游戏中不存在 · 方案目前拿不到 · 手动 | No Schema · Unavailable · Not in Game · Schema Unobtainable · Manual | 项目自有词 |
| 旧物品 | Legacy | 项目自有词 |
| 截图识别 | Screenshot Scan | 项目自有词 |
| 校对清单 | Review List | 项目自有词 |

数据层还有一些中文文案：`sch_reason` 共 5 种，`review.json` 的 `basis` 是模板加途径名，约 14 种片段。英文版由主代理在 `tools/data-pipeline/unpack/i18n-en.json` 中给出，构建时生成 `sch_reason_en`，`basis` 由前端按模板翻译。

## 3. 字体

调研结论：Noto Sans SC 900 子集里一个拉丁字母都没有，所以现在标题里夹的英文都在用系统字体；仓库里的 `archivo.woff2` 实际是 Archivo Black 900，覆盖完整的 Latin-1，大小 13.5 KB。游戏官网用的是 Shapiro Wide、KH Interference、Fraktion Mono 等商业字体，不能使用。

| 角色 | 中文模式 | 英文模式 |
|---|---|---|
| 展示大字 `--font-display` | Maratype（不变） | Maratype（不变，只有大写，正好符合游戏风格） |
| 标题和物品名 `--font-title` | Noto Sans SC 900 → **Archivo Title** → 系统字体 | **Archivo Title** → 系统字体 |
| 机器字 / 正文 / 等宽 | Departure Mono / Inter / JetBrains Mono（不变） | 同左 |

- 新增 `@font-face "Archivo Title"`：复用 `archivo/archivo.woff2`，**不设** `size-adjust:62%`（那个值只给展示字后备用）。字体不新增文件。
- 中文模式把 Archivo Title 排在 Noto 之后：中文标题里夹的拉丁字母和数字，比如"V75 SCAR""24XS"，不再落到系统字体，这一点顺带改进。
- 英文标题字号：Archivo Black 比 Noto 宽很多，同样的物品名在英文下约宽 1.7 倍。
  - 标题和物品名的字号在英文模式下降到中文的约 88%，用 `:lang(en)` 选择器调整；
  - 字距 `-0.01em`；
  - 物品名不全大写，分组标题和色带可以全大写。
  - 实现方在 320 / 390 / 1440 三个宽度下截图核对后，可以微调这些数值，但要在总结里说明最终取值。

## 4. 物品名的显示

用户决定（2026-12-26）：**列表中只显示英文**。

- **列表行、网格卡片、快速确认卡、校对清单行、截图识别结果行**：主名称用 `en`，副行原来是"英文名 · 稀有度 · 类别"，改为"Rarity · Category"，不显示中文名。
- **详情**：
  - 标题用 `en`，标题下方用小字显示中文名，标 `lang="zh-CN"`。这是英文模式下唯一显示中文名的地方，用户自定义的中文名也只在这里生效。
  - 效果区只显示 `eff_en`，中文效果放进"中文 / Chinese"折叠小节，默认收起。
- **搜索**：英文模式下仍然可以用中文和拼音搜索，匹配高亮落在英文主名称上；只匹配到中文名时，不显示高亮。

## 5. 切换控件

- **位置**：顶栏右侧，放在"统计 x/449"和设置齿轮之间。
- **宽度 ≥ 540px**：分段按钮 `中 | EN`。
  - 外层 `role="group"`，`aria-label="界面语言 / Language"`；
  - 两个按钮都是 `<button>`，当前项设 `aria-pressed="true"`，样式与现有分段控件一致（荧光绿底黑字）；
  - "中"标 `lang="zh-CN"`，"EN"标 `lang="en"`。
- **宽度 < 540px**：一个 44×44 的按钮，显示要切换到的语言（中文模式显示 `EN`，英文模式显示 `中`），`aria-label` 分别为"Switch to English"和"切换到中文"。
- 不用国旗图标。
- 设置页"外观"里加一个"界面语言 / Language"下拉框，选项为 自动（跟随浏览器） / 中文 / English。
- **保存**：`settings.lang`，取值 `auto`、`zh`、`en`，默认 `auto`。只存在本机，不参与云同步，但参与导出导入的 settings。
- **auto 的规则**：`navigator.languages` 里有任何一项以 `zh` 开头就用中文，否则用英文。
- **切换时**：
  - 不刷新页面，就地重新渲染；
  - 保留搜索词、筛选、滚动位置和焦点，规则同 §4.5；
  - 正在识别或有弹窗打开时也可以切换，弹窗内容就地更新；
  - `<html lang>`、`document.title`、`manifest` 的名称保持 `SCHEMA//INDEX`。

## 6. 实现结构（给实现方）

- 新增 `web/src/i18n.js`：
  - 提供 `t(key, params)`、`setLang`、`getLang` 和 `onLangChange`；
  - 词典 `web/src/i18n/zh.js` 和 `web/src/i18n/en.js`，键名按模块分组，例如 `catalog.missing`、`settings.exportTitle`。
  - 复数和数量用函数值处理，例如 `en: n => n===1 ? '1 item' : n+' items'`，不要拼接字符串。
- `config.js` 里的标签（categories、rarities、subcategories、implantStats、tiers、descriptions、schemaLabels 等）改成 `{zh, en}` 两份，或者由 i18n 按键查表。现有导出的接口要保持兼容，或者同步更新所有调用方。
- 现有约 464 条硬编码中文文案全部迁移到词典，分布在 25 个文件里，按调研统计，数量最多的是 config 77、settings 74、recognition 73、account 68、catalog 48、review 41。
  - 测试里新增一条扫描：`web/src/**` 中除词典以外不得出现中文字面量。允许的例外写进白名单，例如分类别名、OCR 别名这类用于匹配的数据。
- 日期和数字用 `Intl.DateTimeFormat` 和 `Intl.NumberFormat`，跟随当前语言。
- 搜索：匹配逻辑不变，中文、拼音、英文都能搜。占位符按语言显示，英文为"Search schemas · name / pinyin / SCH-0004"。`categoryTerms` 补上官方英文类别名和子类名，比如搜 "foregrip""implants"。
- 截图识别：识别逻辑不变，它按图标匹配，OCR 也已经同时支持中英文，只把界面文案切换成英文。顺带修两个英文区块标题匹配的缺陷：`Specialized Weapon Mods`、`Weapon Buttstock Mods` 匹配不上；"武器枪托模组"被归到枪口类，和 config 的别名（归在专用类）不一致。统一归入专用类，并补上测试。
- 服务端返回的错误信息如果是中文，前端按错误码映射到 i18n；没有错误码的，就显示原文。

## 7. 排版风险与规则

| 位置 | 风险 | 规则 |
|---|---|---|
| 顶栏 | 360px 下最挤 | 小于 540px 时语言按钮只占 44px；统计数字不缩小；需要时隐藏"截图识别"的文字，只留图标，并保留 `aria-label` |
| 统计纸条 | 标签和状态码在同一行 | 英文标签用短形式 `SCHEMAS OWNED`，状态码不变 |
| 分区色带、子类标题 | 设了 `nowrap` | 英文允许省略号截断，色带标题设 `title` 显示全称；计数始终可见 |
| 手机状态 chip | 等宽均分 | 英文用短词：All / Owned / Not Owned |
| 两个并排按钮 | 各占 50% | 允许按钮文字换成两行，不截断 |
| 类别 chip、机器行 | 机器行本来就是英文代号，不受影响 | chip 用短名（见 §2） |

验收宽度：1440 / 390 / 320，每个宽度都要看深色和浅色主题，两种语言都要检查，共 12 组，都不能出现横向溢出。

## 8. 测试

- **词典完整性**：zh 和 en 的键集合完全相同；en 的值里不能有中文，白名单除外。
- **硬编码扫描**：`web/src` 里没有词典以外的中文字面量，按白名单放行。
- **切换**：
  - `auto` 规则对 `zh-CN`、`zh-TW`、`en-US`、`ja` 的结果；
  - 选择后刷新仍然保留；
  - 导出导入保留 `lang`；
  - 云同步不同步 `lang`。
- **就地重渲染**：搜索词、筛选、滚动位置、焦点都保留，打开中的详情就地切换语言。
- **显示**：英文模式下列表只显示英文（副行为 Rarity · Category），详情标题下显示中文名，中文效果默认折叠。
- **术语**：类别、稀有度、子类、属性名逐条与 §2 一致。
- **截图识别**：英文区块标题的匹配，包括上面修复的两个缺陷。
- **主代理验收**（真实 Chrome，全新数据库）：
  - 12 组截图；
  - 搜 "m77""foregrip""sch-4" 都能命中；
  - 切换后滚动位置不变；
  - 设置页语言下拉框和顶栏控件状态同步；
  - 英文模式下标记拥有、撤销、校对等操作的 Toast 都是英文。
