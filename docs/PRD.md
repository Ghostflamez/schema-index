# 设计需求文档（PRD）：SCHEMA//INDEX

> 《失落星船：马拉松》（Marathon）方案拥有记录工具 · 版本 v1.0（2026-12-25）
> 配套文档：`docs/UI_DESIGN_LANGUAGE.md`（视觉与组件规范，必须遵守）、`docs/DESIGN_RESEARCH.md`、`data/SOURCES.md`
> 冲突时优先级：**本 PRD > UI_DESIGN_LANGUAGE.md > 其他**。

---

## 1. 背景与目标

在《Marathon》1.3.0（Symbiosis）中，玩家携带**方案（Schema）**成功撤离后，会在军械库（Armory）永久解锁该物品的购买权限。局内捡到方案时，玩家需要快速知道"我是不是已经有这个了"，以决定是否值得冒险带出。

**目标**：做一个纯静态网页应用，让玩家：
1. 平时标记自己已拥有的方案；
2. 局内（手机第二屏、单手、暗光）在 **3 秒内**确认某个方案是否已拥有。

**非目标（v1 不做）**：账号、云同步、多设备同步、后端、添加自定义物品、多语言界面切换（界面文字一律简体中文，物品显示中英双名）。

---

## 2. 已确认的产品决策

| # | 决策 | 来源 |
|---|---|---|
| D1 | 纯静态前端，无后端；数据存 `localStorage`；支持 JSON 导出/导入 | 用户 |
| D2 | 强调色固定荧光绿 `#c0fe04`，不做赛季换色 | 用户 |
| D3 | 深色 + 浅色主题，默认跟随系统，可手动切换 | 用户 |
| D4 | 列表行：**整行点击打开详情**；右侧 48px 按钮切换拥有 | 用户 |
| D5 | 数据保留全部 899 条；用户可把任意物品**标记为"旧物品"**（本地），默认隐藏旧物品 | 用户 |
| D6 | 只有一份拥有清单；提供"一键清空拥有记录"（清空前强提示先导出） | 用户 |
| D7 | 缺中文名的条目显示英文名 + "无译名"标记；用户可在应用内**手动补中文名**（本地） | 用户 |
| D8 | 图标使用 `data/icons/` 中的社区（Fandom）图标；缺失/加载失败时回退为自绘几何类别图标 | 用户要求爬取图标 |
| D9 | 不预置 Fandom 漏列的 7 把基础武器（它们默认可购买，没有方案） | 用户 |
| D10 | 稀有度官方中文：标准 / 强化 / 豪华 / 卓越 / 尊享 | 游戏中英文本对 |
| D11 | **（v1.1，覆盖 D9）** 7 把默认解锁武器加入列表，标"默认解锁"：始终视为已拥有、不可切换、不计入方案进度；局内搜到时明确提示"默认解锁 · 无需方案" | 用户（2026-12-25） |

---

## 3. 技术约束

- **技术栈**：原生 HTML + CSS + JavaScript（ES Modules），**不使用框架，不使用构建工具，不依赖任何 npm 包**（开发环境可能无网络）。
- 字体通过 Google Fonts `<link>` 引入（Archivo / Inter / JetBrains Mono，见设计文档 §3）；离线或加载失败时回退系统字体，页面不能因此出错。
- 必须能用任意静态服务器运行：`python -m http.server 8000`（项目根目录），打开 `http://localhost:8000/`。也要能直接部署到 GitHub Pages（仅相对路径，不能假设部署在域名根目录）。
- 浏览器支持：最近两个版本的 Chrome / Edge / Safari（iOS 16+）/ Firefox。
- 所有 `localStorage` 读写必须 `try/catch`；不可用时应用仍能浏览和搜索，并提示"无法保存"。

### 3.1 目录结构（须按此实现）

```
/index.html                  应用入口
/manifest.webmanifest        PWA 清单
/sw.js                       Service Worker（放根目录以覆盖全站作用域）
/src/
  main.js                    启动、路由/状态连接
  config.js                  类别/稀有度中文名、排序、颜色映射等常量
  data.js                    加载 data/app-data.json
  search.js                  搜索与排序（纯函数，可在 Node 中测试）
  store.js                   本地状态读写、导入导出、迁移（核心逻辑为纯函数）
  ui/*.js                    各组件
  styles/tokens.css          设计 token（从设计文档 §11 搬入并按本 PRD 修正）
  styles/app.css
/assets/                     应用自己的图标（自绘 SVG/PNG，用于 PWA 与类别回退图标）
/data/items.json             原始数据（只读，不要修改）
/data/pinyin.json            拼音索引（只读）
/data/icons/*.png            物品图标（只读）
/data/app-data.json          由脚本生成的应用数据（见 §4.2）
/tools/build-app-data.mjs    生成 app-data.json 的 Node 脚本（零依赖）
/tests/*.test.mjs            用 `node --test` 运行的单元测试（零依赖）
/README.md                   运行、部署、重新生成数据的说明
```

`tools/data-pipeline/` 与 `docs/` 已存在，不要改动其中内容（`docs/` 只读）。

---

## 4. 数据

### 4.1 原始数据（已存在）

`data/items.json`：899 条，字段：
`id, name_en, name_zh, category, subcategory, rarity, effect_en, effect_zh, icon, icon_source_url, sources[], match_confidence(high|medium|low), match_note, game_hash, schema_confirmed_symbiosis(bool), schema_seen_in_game_data(bool), in_current_game_data(bool)`

- `name_zh`、`effect_*`、`rarity` 可能为空字符串。
- `icon` 为相对 `data/` 的路径，如 `icons/weapon-m77-assault-rifle.png`。

`data/pinyin.json`：`{ id: { full, initials } }`，覆盖所有有中文名的条目（707 条，含下面 7 把默认武器）。

`data/default-unlocked.json`（v1.1 新增，只读）：7 把默认解锁武器——奔袭突击步枪 Overrun AR、复仇者轻机枪 Retaliator LMG、铁律精密步枪 Hardline PR、近战战术手枪 CE Tactical Sidearm、V11重拳 V11 Punch、V22伏特放射器 V22 Volt Thrower、V17火焰放射器 V17 Flamethrower。字段与 items.json 相同（无 `match_*`、`schema_*`、`in_current_game_data`），另有 `default_unlocked: true`、`type_zh`；`rarity` 为空；图标已在 `data/icons/`。

### 4.2 应用数据 `data/app-data.json`（由 `tools/build-app-data.mjs` 生成）

脚本：`node tools/build-app-data.mjs`，读取上面两个文件，输出精简后的 JSON：

```json
{
  "version": "1.3.0.1-2026-12-24",
  "generated_at": "ISO 时间",
  "count": 899,
  "items": [
    {
      "id": "weapon-m77-assault-rifle",
      "no": 1,
      "en": "M77 Assault Rifle",
      "zh": "M77突击步枪",
      "cat": "weapon",
      "sub": "Assault Rifles",
      "rar": "Enhanced",
      "eff_en": "...",
      "eff_zh": "...",
      "icon": "data/icons/weapon-m77-assault-rifle.png",
      "tier": "confirmed",
      "conf": "high",
      "py": "m77tujibuqiang",
      "pyi": "m77tjbq",
      "src": ["https://..."]
    }
  ]
}
```

- `icon`：改为**相对站点根目录**的路径（加 `data/` 前缀）。
- 合并 `default-unlocked.json`：总数变为 906（方案 899 + 默认 7）。
- `tier`（数据可信度分级）：
  - `default`：来自 `default-unlocked.json`（默认解锁，无需方案）
  - `confirmed`：`schema_confirmed_symbiosis || schema_seen_in_game_data`（当前 47 条）
  - `current`：否则若 `in_current_game_data`
  - `unverified`：其余
- `no`：稳定的本地序号，显示为 `SCH-0001`。排序规则：类别顺序（见 §4.3）→ 稀有度从低到高（空值最后）→ `en` 字母序。
- 不输出 `match_note`、`game_hash`、`icon_source_url`。
- 脚本输出统计到控制台（总数、各 tier 数、各类别数），并校验：id 唯一、每个 icon 文件存在（缺失只告警，不中断）。

### 4.3 枚举与中文名（放在 `src/config.js`）

| cat | 中文 | 顺序 | 备注 |
|---|---|---|---|
| weapon | 武器 | 1 | 官方 |
| weapon_mod | 武器配件 | 2 | **暂定**，未查到官方译名 |
| shield | 护盾 | 3 | 官方 |
| implant | 植入物 | 4 | 官方 |
| core | 核心 | 5 | 官方 |
| backpack | 背包 | 6 | **暂定** |
| consumable | 消耗品 | 7 | 官方 |
| equipment | 装备 | 8 | 官方 |
| key | 钥匙 | 9 | **暂定** |

| rar | 中文 | 顺序 |
|---|---|---|
| Standard | 标准 | 1 |
| Enhanced | 强化 | 2 |
| Deluxe | 豪华 | 3 |
| Superior | 卓越 | 4 |
| Prestige | 尊享 | 5 |
| （空） | 未知 | 6（用 `--text-3` 灰色） |

| tier | 中文徽标 | 说明（详情页显示） |
|---|---|---|
| confirmed | 已确认 | 当前版本已确认存在该方案 |
| current | 当前物品 | 物品存在于当前游戏数据，方案未经确认 |
| unverified | 未确认 | 来自社区方案总表，可能是旧赛季已移除物品 |
| default | 默认解锁 | 该武器默认可在军械库购买，没有方案，无需记录 |

### 4.4 默认解锁物品的规则（v1.1）

- **编号**：不占用 `SCH-` 序号（已有 899 条的编号必须保持不变），显示为 `DEF-01` … `DEF-07`（按 `en` 字母序）；搜索 `def-1`、`DEF-01` 可命中。
- **列表**：放在"武器"分组内、方案武器之后；右侧不显示拥有切换按钮，改为不可点击的"默认解锁"标签（直角描边，`--text-2`），行左侧不显示荧光竖条（荧光只表示"通过方案拥有"）。
- **快速确认卡**：状态显示 `DEFAULT` + "默认解锁 · 无需方案"，不显示"标记为已拥有"按钮；样式用中性色（非荧光、非警示）。
- **Enter 键**：结果为默认物品时不做任何修改。
- **详情**：不显示拥有切换按钮；显示说明"该武器默认可在军械库购买，没有方案"；"标记为旧物品"与"编辑中文名"照常可用。
- **统计**：不计入任何拥有进度的分子和分母（顶栏 `x/899` 不变）。
- **筛选**：数据分级多了"默认解锁"chip。状态筛选里，默认物品只在"全部"中出现，"已拥有"和"未拥有"中都不出现。
- **状态**：`owned` 中出现默认物品的 id 时忽略（不报错、不计数），切换接口对其无效。

---

## 5. 本地状态

`localStorage` 键：`schema-index:v1`，值为 JSON：

```json
{
  "schemaVersion": 1,
  "owned":   { "<id>": 1735100000000 },
  "legacy":  { "<id>": true },
  "names":   { "<id>": "用户自定义中文名" },
  "settings": {
    "theme": "system",
    "autofocus": true,
    "vibrate": true,
    "showLegacy": false,
    "searchAtBottom": false
  }
}
```

- `owned` 的值为标记时间戳（毫秒）。
- 读取时遇到未知 id（数据更新后被删除的物品）：**保留不删**，但不计入统计；设置页显示"有 N 条记录对应的物品已不在数据中"。
- 读取失败/JSON 损坏：备份原始字符串到 `schema-index:v1:corrupt-<时间戳>`，然后用空状态启动并提示用户。
- 预留 `schemaVersion` 迁移函数（v1 只需原样返回）。

### 5.1 导出 / 导入

- **导出**：下载 `schema-index-YYYYMMDD-HHmm.json`，内容 = 上述状态对象 + `"exportedAt"` + `"dataVersion"`。
- **导入**：选择 JSON 文件 → 校验结构（字段类型错误则拒绝并说明原因）→ 弹窗让用户选 **合并**（取并集，`names` 冲突以导入为准）或 **替换** → 显示导入结果（新增/覆盖条数）。
- 导入前自动把当前状态备份到 `schema-index:v1:backup-<时间戳>`（最多保留 3 份）。

---

## 6. 功能需求

### F1 搜索（最高优先级）
- 搜索框始终可见（sticky），规范见设计文档 §7.2。
- 匹配字段：中文名（含用户自定义名）、拼音全拼、拼音首字母、英文名、编号（`sch-12`、`12` 均可）。
- 规则：忽略大小写、空格、`-`、`·`、`'`；英文支持多词任意顺序（`rifle m77` 命中 `M77 Assault Rifle`）。
- 排序：完全相等 > 前缀匹配 > 词首匹配 > 子串匹配；同级按 `no`。
- 匹配到的字符用 2px `--signal` 下划线高亮（拼音命中时高亮对应汉字，做不到则不高亮，不能报错）。
- 899 条下每次按键到结果渲染 ≤ 50ms（中端手机），不做防抖或防抖 ≤ 80ms。
- `Esc` 清空；桌面 `/` 聚焦。

### F2 快速确认卡
- 当前结果恰好 1 条时，在列表顶部显示快速确认卡（设计文档 §7.5）：大号 `OWNED / MISSING` + "已拥有 / 未拥有"，图标、中英名、稀有度、tier 徽标；未拥有时有大号"标记为已拥有"按钮。
- **Enter 键**：结果恰好 1 条且未拥有时 → 标记为已拥有并清空搜索框（批量录入）；其他情况 Enter 不做任何修改。

### F3 列表
- 默认单列列表行（设计文档 §7.4），按类别分组，分组标题 sticky：`01 — 武器 · 已拥有 3/25`。
- 每行：图标（48，上边 3px 稀有度色）、中文名（无中文名时显示英文名 + 小号"无译名"标签；有用户自定义名时显示自定义名 + 小号"自定义"标签）、编号、第二行英文名 · 稀有度 · 类别、tier 徽标（仅 `unverified` 和 `current` 显示小徽标，`confirmed` 显示小号 ✓已确认）、右侧拥有切换按钮。
- **整行点击 → 打开详情（F5）；右侧按钮 → 切换拥有**，两个热区互不触发。
- 已拥有行：左侧 4px 荧光竖条 + `--signal-dim` 底。
- 图标 `loading="lazy"`，加载失败显示该类别的自绘几何图标。
- ≥480px 时可切换到网格视图（设计文档 §7.5），视图选择保存在设置中（可加字段 `view`）。
- 899 行首屏渲染 ≤ 1s（中端手机）；可用 `content-visibility: auto` 或分批渲染，不强制虚拟列表。

### F4 切换拥有
- 乐观更新 + 立即保存；Toast：`OK // 已标记「名字」` 或 `OK // 已取消「名字」`，带"撤销"，6 秒。
- 动效与振动按设计文档 §8.3（`vibrate` 设置可关；不支持则静默跳过）。

### F5 详情（手机底部抽屉 / 桌面右侧栏或模态框）
内容：
- 大图标（96）、中文名、英文名、编号、类别 · 子类别、稀有度、tier 徽标及说明（§4.3）。
- 中文效果 / 英文效果（为空则不显示该块）。
- 对齐置信度（`conf` 为 `medium`/`low` 时显示"中英对齐存疑"提示）。
- 操作：
  1. 主按钮：标记 / 取消已拥有；
  2. "标记为旧物品" / "取消旧物品标记"；
  3. "编辑中文名"：输入框（预填当前显示名），保存写入 `names`；可"恢复默认"删除自定义名。保存后搜索立即可用新名字（新名字不提供拼音匹配即可）。
- 数据来源链接列表（`src`，新窗口打开，`rel="noopener noreferrer"`）。
- 关闭：关闭按钮 / Esc / 点遮罩 / 下滑（手机）。焦点管理按设计文档 §7.11。

### F6 筛选
- 状态（单选分段）：全部 / 已拥有 / 未拥有。
- 类别（多选 chip，带计数）；稀有度（多选 chip，带色块）；数据分级（多选：已确认 / 当前物品 / 未确认）。
- 无选中 = 不过滤。筛选与搜索叠加生效。
- 筛选条件保存在 `sessionStorage`（刷新保留，关闭标签页重置）。
- "清除筛选"按钮在有筛选时出现。

### F7 旧物品
- 被标记为旧物品的条目，在 `showLegacy=false`（默认）时：不出现在列表与搜索结果中，不计入统计。
- 搜索时若因此被隐藏的匹配项 ≥1，在结果末尾显示一行提示："另有 N 个旧物品匹配 · 显示"，点击临时显示（本次搜索内）。
- `showLegacy=true` 时，旧物品正常显示，行内加"旧"标签并降低不透明度到 0.6（文字对比度仍需 ≥4.5:1，降低的是图标与装饰）。

### F8 统计
- 顶栏计数 `已拥有/总数`（不含旧物品），点击打开统计页/抽屉。
- 统计：总进度卡 + 各类别进度 + 各稀有度进度 + 各 tier 进度（设计文档 §7.8）。总进度卡标签用 `SYMBIOSIS // SCHEMAS`。

### F9 设置
- 主题：跟随系统 / 深色 / 浅色（`<html data-theme>`，规则见设计文档 §11）。
- 打开时自动聚焦搜索框（开关）。
- 振动反馈（开关）。
- 显示旧物品（开关）。
- 搜索框置底（开关，手机单手用；开启后搜索框固定在底部，Toast 移到搜索框上方）。
- 数据：导出 / 导入（§5.1）。
- **清空拥有记录**：危险按钮 → 危险确认弹窗（设计文档 §7.11）：文案提示"建议先导出备份"并提供"先导出"按钮；需输入"清空"二字才能确认。只清空 `owned`，保留旧物品标记、自定义名、设置。
- **重置全部数据**：同样的危险确认流程，清空整个状态。
- 关于：数据版本、条目数、来源（Fandom Marathon Wiki、marathon.uesc.top、MarathonDB、Bungie 官方公告）、图标来源说明（"物品图标来自 Marathon Fandom Wiki 社区"）、免责声明（设计文档 §0）。

### F10 PWA 与离线
- `manifest.webmanifest`：名称 `SCHEMA//INDEX`，`display: standalone`，`theme_color #000000`，`background_color #000000`，图标用 `/assets/` 中自绘图标（192、512，含 maskable），**不得**使用官方 logo。
- `sw.js`：
  - 安装时预缓存应用外壳（html/css/js/manifest/app-data.json/自绘资源）；
  - 物品图标运行时缓存（cache-first，首次访问后可离线）；
  - `app-data.json` 用 stale-while-revalidate；
  - 缓存名带版本号，激活时清理旧缓存；
  - 有新版本时显示 Toast"有新版本 · 刷新"。
- 屏幕常亮（Wake Lock）为可选，v1 不做。

---

## 7. 非功能需求

- **可访问性**：遵守设计文档 §10；所有交互可用键盘完成；状态不仅靠颜色表达；`prefers-reduced-motion` 生效。
- **响应式**：遵守设计文档 §9；手机竖屏 360×640 下首屏可见搜索框 + 至少 5 行结果；不出现横向滚动。
- **安全**：所有物品文本、用户自定义名都用 `textContent` 渲染，**禁止**把数据拼进 `innerHTML`；导入文件只按 JSON 解析。
- **性能**：首屏 JS + CSS（不含数据和字体）≤ 150KB 未压缩；`app-data.json` 预计约 400KB 以内。
- **代码质量**：模块职责清晰；搜索、状态、导入校验、排序逻辑为纯函数并有单元测试（`node --test tests/`，零依赖），覆盖：拼音/英文/编号/多词搜索与排序、旧物品过滤、导入校验（合法/非法/合并/替换）、损坏状态恢复、未知 id 保留。

---

## 8. 验收标准（主代理将逐条检查）

1. `node tools/build-app-data.mjs` 成功生成 `data/app-data.json`，899 条，tier 统计为 confirmed 47 / 其余按数据，id 唯一。
2. `node --test tests/` 全部通过。
3. `python -m http.server` 启动后页面无控制台报错；深色、浅色、跟随系统三种主题正确。
4. 搜索 `m77`、`突击步枪`、`tjbq`、`tujibuqiang`、`rifle m77`、`SCH-0004`、`sch-4` 均能命中（M77 按 §4.2 排序为 4 号；编号搜索不得有针对个别物品的特例） M77 突击步枪；结果唯一时出现快速确认卡；Enter 标记成功并清空搜索框。
5. 整行点击打开详情，右侧按钮只切换拥有；撤销有效；刷新后状态保留。
6. 标记旧物品后默认消失、统计减少、搜索出现"另有 N 个旧物品匹配"提示；开启显示旧物品后可见并带"旧"标签。
7. 无中文名条目显示英文名 +"无译名"；自定义中文名后列表、详情、搜索立即生效；可恢复默认。
8. 导出 → 清空拥有记录 → 导入（合并/替换）能完整恢复；非法 JSON 被拒绝并有提示；清空需输入"清空"。
9. 图标正常显示；人为改坏一个图标路径时显示几何回退图标。
10. 360px 宽无横向滚动；键盘可完成全部操作；`prefers-reduced-motion` 下无擦除动画。
11. 二次访问后断网刷新仍可使用（已访问过的图标可见）。
12. 不含任何官方 logo/字体文件/官方美术图；页脚有免责声明与图标来源说明。
13. `README.md` 说明运行、部署 GitHub Pages、重新生成数据、运行测试的方法。
14. （v1.1）app-data 共 906 条，原 899 条的 `no` 与 v1.0 完全一致；搜索 `V17`、`火焰`、`hyfsq`、`DEF-07` 能命中 V17 火焰放射器，唯一结果时快速确认卡显示"默认解锁 · 无需方案"且无标记按钮；Enter 不改状态；顶栏仍为 `x/899`；7 把默认武器符合 §4.4 全部规则。

---

## 9. 开发约定（给实现方）

- 视觉细节以 `docs/UI_DESIGN_LANGUAGE.md` 为准（颜色 token、字号、间距、组件状态、动效时长），本 PRD 已覆盖其 §13 的待确认项。
- 设计文档 §0 中"默认用自绘类别图标"已被 D8 覆盖：使用爬取的图标，自绘图标仅作回退。
- 设计文档 §7.4 中"如果没有详情页，整行都可切换"不适用：本应用有详情页（D4）。
- 不要修改 `data/items.json`、`data/pinyin.json`、`data/default-unlocked.json`、`data/icons/`、`docs/`、`tools/data-pipeline/`。
- 遇到本文档未覆盖且影响行为的关键问题，**不要自行假设**：在最终汇报中列出问题与你采用的临时做法（选最保守、最容易修改的方案）。
- 完成后汇报：文件清单、如何运行与验证、测试结果、未完成项与存疑点。
