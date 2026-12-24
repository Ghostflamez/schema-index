# 数据来源与说明（Marathon / 失落星船：马拉松 方案数据）

整理日期：2026-12-24
对应游戏版本：**1.3.0.1**（Symbiosis/“共生”更新，2026-12-08 上线；热修 1.3.0.1 于 2026-12-15 发布），Steam 构建号 27320986。当前这一轮进度从 2026-10-06 的 Nightfall Refresh 重置开始计算。

---

## 1. “方案”机制

### 英文术语
**Schema**（复数 Schemas）。依据如下：

- 官方补丁说明写作 "Schemas"，例如 1.3.0 写 "Schemas have been reworked"，1.3.0.1 写 "Fixed an issue where the **Maverick Schema** did not unlock the weapon for purchase from The Armory after exfil."
- 中文对照：同一条 1.3.0.1 说明的中文版为“修复了**独行侠方案**未能在撤离后解锁武器，导致无法在军械库购买的问题”。官方中文链接：https://www.bungie.net/7/zh-chs/News/Article/marathon_update_1_3_0_1 ，由 marathon.uesc.top 转载。
- 游戏内中英文本对里有成对的条目，例如 `M77突击步枪方案` ↔ `M77 Assault Rifle Schema`、`随机强化植入物方案` ↔ `Random Enhanced Implant Schema`，来源见 §2 的 catalog.json。
- 另外几个相关译名：军械库 = Armory，撤离 = Exfil，疾行 = Run。

### 机制（当前版本 1.3.0 及以后）
官方 1.3.0 补丁说明（Steam 公告镜像：https://store.steampowered.com/news/app/3065800/view/710042136972624565 ，Bungie 原文：https://www.bungie.net/7/en/News/Article/marathon_update_1_3_0 ）原文：

> Schemas have been reworked. They now **permanently unlock daily-resetting stock** of the corresponding item and are the primary method for expanding the Armory.
> Each exfil with a schema unlocks a **free claim** of the corresponding item, regardless of if that schema has been exfilled previously.

按条说明：
1. 方案是局内掉落的物品。必须带着它**成功撤离**才生效，死亡就和其他战利品一起丢失。
2. 首次带出某个方案后，该物品会在军械库（Armory）**永久解锁**，库存每天重置，需要用信用点购买。
3. 每次带出方案，包括重复的方案，都能**免费领取一件**对应物品。所以重复方案并非没用。
4. 获取途径：
   - Extraction 模式局内掉落。
   - Expedition（PvE）的 Run Series 奖励包里可能含 "various Schemas"（官方 "Future of Marathon, Part 2"，2026-12-01）。
   - 阵营契约奖励。游戏数据中契约奖励含具体方案，例如“M77突击步枪方案”“破片手雷方案”。
5. 历史变化：
   - 1.3.0 之前，方案只提供有限数量的购买次数，买完即失效。
   - 1.1.9.2（2026-10-06）起，"Weapon and Backpack Schema wares in the Armory now cost Credits"，并且第 2 赛季奖励通行证里的武器方案被换成了信用点。

### 关于“本赛季内永久”——**存疑**
- 官方原文只写了 "permanently unlock"，**没有说明 Vault Wipe（重置）时方案解锁是否清空**。
- 官方 "The Future of Extraction Mode"（2026-12-02）写道：Bungie 将从 **2027 年 3 月**起放弃“赛季”概念，Extraction 改为独立的 **Vault Wipe 周期，目前目标约 3 个月一次**。
- 2026-10-06 Nightfall Refresh 的重置清单包括 Runner/Cradle/Faction 等级、Priority Contracts、Rank、Vault Contents、Zone access。那次重置发生在方案改为永久解锁之前，所以对新机制没有参考价值。
- 因此，“解锁保留到下一次重置为止”是合理推测，但**未经官方确认**。
- Fandom 的 Schema 行模板里写着 "Unlocks gear in the Armory for the remainder of the season"，这是社区写法，并且早于 1.3.0。

### 哪些类别有方案
| 类别 | 依据 |
|---|---|
| 武器 Weapons | 官方（Maverick Schema、"Weapon ... Schema wares"）；游戏数据中有武器方案 |
| 背包 Backpacks | 官方 1.1.9.2 "Backpack Schema wares"；游戏数据中有“随机强化/豪华背包方案” |
| 护盾 Shields | 游戏数据中有“强化加固护盾V1方案”；Fandom 有 4 条已确认 |
| 植入物 Implants | 游戏数据中有“随机强化/豪华植入物方案”；Fandom 有 3 条已确认 |
| 核心 Cores | 游戏数据中有“随机强化/豪华核心方案”；Fandom 有 5 条已确认 |
| 消耗品 Consumables | 游戏数据中有“万能药工具包方案”“高级修补包方案”等 |
| 装备/战术道具 Equipment | 游戏数据中有“破片手雷方案”“电磁脉冲手雷方案”“高级弹药箱方案”；1.1.0.1 修复了 "Enhanced Duck and Cover Schema"（物品类别未查明） |
| 武器配件 Weapon Mods | **仅 Fandom 社区标记**（8 条在 Symbiosis 中确认）。游戏数据契约奖励中**没有**看到配件方案 |
| 钥匙 Keys | **仅 Fandom 社区标记**（7 条在 Symbiosis 中确认）。游戏数据中**没有**看到钥匙方案 |

---

## 2. 来源列表

| # | 来源 | URL | 覆盖范围 | 中文 | 数据时效 | API/JSON | 本次用途 |
|---|---|---|---|---|---|---|---|
| 1 | Bungie 官方补丁说明（Steam 公告镜像） | https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=3065800 ；https://www.bungie.net/7/en/News/Marathon | 机制、版本、重置 | 有官方中文版（bungie.net/7/zh-chs） | 当前（至 2026-12-16） | Steam News API（JSON） | 机制定义、版本号 |
| 2 | **Marathon Fandom Wiki**：Valuables/Schema | https://marathonthegame.fandom.com/wiki/Valuables/Schema | 方案总表，分 9 个子页（武器/配件/护盾/背包/消耗品/装备/核心/植入物/钥匙），共 893 行。每行带 "Confirmed" 列，表示有玩家在 Symbiosis 中确认见过该方案 | 无 | 子页最后编辑于 2026-12-23/24 | MediaWiki API（`api.php`，robots 允许） | **方案清单主来源**、英文名、类别、稀有度、图标 |
| 3 | **marathon.uesc.top**（《失落星船：马拉松》中文站，非官方） | https://marathon.uesc.top/equipment/ | 武器 99、植入物+护盾 176、配件 342、核心 88。每条同时含游戏内中文名、英文名、中英效果原文和游戏内部编号 | **有（游戏内简体中文）** | build 27320986 / 1.3.0.1，核对于 2026-12-16 | `/equipment/equipment.json`、`/factions/data.json`、`/contracts/data.json` | **中英对齐主来源**、中英效果文本；契约奖励中的“XX方案”用来交叉验证 |
| 4 | uesc 站 GitHub 仓库 `locales/en/catalog.json` | https://github.com/Captain-Bridge/Captain-Bridge.github.io/blob/master/locales/en/catalog.json | 4997 条“游戏中英文本对”（仓库 README 原话），覆盖背包、消耗品、装备、地点名和方案物品名 | 有 | 与站点同步 | raw JSON | 背包/消耗品/装备的中英对齐 |
| 5 | MarathonDB | https://marathondb.gg/ ，API：https://api.marathondb.gg/api/{weapons,items,implants,mods,cores} | 武器 49、物品 139、植入物 141、配件 139、核心 98 | 无 | **约 2026-08（第 2 赛季），已过时**，没有 1.3.0 新物品 | 有公开 JSON API | 仅在 uesc 没有数据时补英文效果 |
| 6 | marathon-wiki.pages.dev Schema tracker | https://marathon-wiki.pages.dev/loot/schema-tracker/ | 社区方案追踪器（据搜索摘要，近期更新） | 无 | 较新 | 未知 | **未抓取**：其 robots.txt 明确禁止 Claude-User 访问。只引用了搜索引擎摘要，见 §5 |
| 7 | CyberAcme Marathon Wiki | https://www.marathonwiki.com/Marathon_(2026) | 综合百科 | 无 | — | robots 禁止 api.php | 未使用 |
| 8 | wzstats.gg / mobalytics / metaforge | https://wzstats.gg/marathon/items 等 | 物品库 | 无 | 不明 | 未确认 | 未使用 |
| 9 | 游侠网、233乐园等中文攻略 | https://gl.ali213.net/html/2026-3/1750911.html 等 | 2026-03 版本攻略 | 有 | 过时 | 无 | 未使用 |
| 10 | 社区解读文章（gamingcy、shatteredvault、theclick.gg） | https://gamingcy.com/blog/marathon-schemas-armory-guide | 机制解读 | 无 | 2026-12 | 无 | 仅作参考，机制以官方原文为准 |

另外：marathon.wiki.gg 访问返回 401（可能尚未开放）；marathon.fandom.com 访问返回 403。

---

## 3. items.json 字段说明
任务规定的字段：`id, name_en, name_zh, category, rarity, effect_en, effect_zh, icon, icon_source_url, sources[], match_confidence, match_note`。

为方便网页筛选，另外加了几个字段：
- `subcategory`：武器类型 / 植入物部位 / 核心所属外壳 / 配件类型 / 钥匙所在地图。
- `game_hash`：uesc 数据中的游戏内部物品编号（只有能精确对上的条目才填）。
- `schema_confirmed_symbiosis`：Fandom 上该行 Confirmed=Yes，表示有玩家确认在 Symbiosis（1.3.0）中见过这个方案。
- `schema_seen_in_game_data`：游戏数据的契约奖励中存在对应的“XX方案”物品。
- `in_current_game_data`：该英文名能否在 uesc 的 1.3.0.1 装备图鉴中找到（只对武器/植入物/护盾/配件/核心有意义，其他类别为 null）。

`id` 的规则是 `类别-[部位或外壳-]名称-稀有度`，例如 `implant-head-backdraft-superior`。武器只有一种稀有度，所以不带稀有度后缀。图标文件名 = `id.png`。

`category` 的取值：weapon / weapon_mod / shield / implant / core / backpack / consumable / equipment / key。
`rarity` 用游戏英文分级：Standard 标准 / Enhanced 强化 / Deluxe 豪华 / Superior 卓越 / Prestige 尊享。武器在 Fandom 中标为 Unknown 的留空。

### match_confidence 判定
- **high**：两种情况。
  - uesc 游戏数据的同一条记录里同时有该英文名和中文名，英文名与稀有度都完全一致。
  - 或者 catalog.json（游戏中英文本对）里物品名精确对应，并且阵营奖励中的品质与之一致或无冲突。
- **medium**：三种情况。
  - 英文名能对上，但游戏数据里没有这个稀有度（中文名照同名条目给出，效果取自其他稀有度）。
  - 中文名只出现在句子形式的文本对里（化学手雷、热量手雷、陷阱包）。
  - 同名条目在当前版本中查不到，中文名只能从文本对里取到。
- **low**：没找到可靠的中文名，`name_zh` 留空。

---

## 4. 覆盖度统计

| 类别 | 条目 | 有中文名 | high | medium | low | Fandom 标记已确认 | 游戏数据中见到方案 | 有英文效果 | 有中文效果 | 有图标 |
|---|---|---|---|---|---|---|---|---|---|---|
| weapon 武器 | 25 | 25 | 25 | 0 | 0 | 7 | 5 | 25 | 25 | 25 |
| weapon_mod 武器配件 | 375 | 361 | 337 | 24 | 14 | 8 | 0 | 360 | 360 | 375 |
| shield 护盾 | 5 | 5 | 5 | 0 | 0 | 4 | 1 | 5 | 5 | 5 |
| implant 植入物 | 333 | 202 | 169 | 33 | 131 | 3 | 0 | 300 | 202 | 333 |
| core 核心 | 87 | 71 | 71 | 0 | 16 | 5 | 0 | 87 | 71 | 87 |
| backpack 背包 | 14 | 14 | 14 | 0 | 0 | 2 | 0 | 5 | 0 | 14 |
| consumable 消耗品 | 10 | 10 | 10 | 0 | 0 | 0 | 5 | 5 | 0 | 10 |
| equipment 装备 | 18 | 12 | 9 | 3 | 6 | 1 | 3 | 8 | 0 | 18 |
| key 钥匙 | 32 | 0 | 0 | 0 | 32 | 7 | 0 | 3 | 0 | 32 |
| **合计** | **899** | **700** | **640** | **60** | **199** | **37** | **14** | **798** | **663** | **899** |

图标下载结果：899 条记录的图标全部下载完成（来自 Fandom 的 834 个不同源文件，总计约 12 MB），每个文件都通过了 PNG 文件头校验，保存在 `data/icons/<id>.png`。下载时在 URL 后加了 `format=original` 参数；不加的话服务器会返回 webp 格式。

**注意**：899 条中，只有 37 条被社区确认在当前版本（Symbiosis）中见过方案，另有 14 条在游戏数据的契约奖励中直接出现。其余条目来自 Fandom 的“全部方案”列表，**这份列表可能包含旧赛季已移除的物品**，下面细说。

---

## 5. 未对齐 / 存疑条目

### 5.1 当前版本游戏数据中找不到的条目（`in_current_game_data=false`，共 162 条）
uesc 装备图鉴只收录“在军械库、配装或奖励记录中有依据”的条目，所以这些条目**可能已在 1.3.0 中移除或改名，也可能只是 uesc 没收录**。它们都没有中文名，标为 low；有英文效果的，效果取自 MarathonDB（2026-08 数据）。
- 植入物（43 个名称，共 131 条稀有度变体）：Amped Up, Augmented Capacitors, Bedside Manner, Bionic Legs, Carnage Cartridge, Clean Slate, Cold Cuts, Crouching Tiger, Crowd Control, Distance Runner, Dr. Killjoy, Emergency Intel, Escape Vector, Finish the Job, Graceful Landings, Group Therapy, Haptic Feedback, Heat Siphon, Helping Hands, Hurting Hands, In Plain Sight, Knife Fight, Last Train Out, Muscular Augments, Never There, Nimble Fingers, No Stone Unturned, Ping+, Rat Pack, Recycler, Regen Matrix, Savior Complex, Snapshot Rifling, Solid Stance, Spectre Protocol, Sprint Kit, Stealth Servos, Strike Kit, Survival Kit, Sympathetic Reflex, Targeting Brace, Thick Skull, Walk It Off
  - 注：Fandom 上 "Augmented Capacitors Prestige" 等页面的图标在 2026-12-18 更新过，说明这些物品可能仍在游戏中。所以“uesc 未收录”不等于“已删除”。
- 核心（16）：Adaptive Barrier, Adrenaline Rush, Advanced Tracking, Cloak and Dagger, Combat Medic, Emergency Response, Explosive Payload, Extended Amp, Extended Battery, Extended Field, Field Medic, Missile Barrage, Pulse Amplifier, Reinforced Plating, Silent Killer, X-Ray Vision
- 配件（7 个名称，共 15 条）：Impulse Break, SP Scope III, Shortwave Optic Lens, Speed Cylinder, Stability Cylinder, Stabilizing Barrel, Stack Overflow（Stack Overflow 已从文本对中取到中文名“堆叠溢出”，标为 medium）

### 5.2 稀有度不一致（medium）
英文名能在游戏数据中找到，但游戏数据里没有 Fandom 所列的那个稀有度，共 56 条：植入物 33 条，配件 23 条。配件的 medium 一共 24 条，多出的 1 条是 Stack Overflow，属于 5.1 的情况。中文名按同名条目给出，同名条目在各稀有度下的中文名一致。具体条目可在 items.json 中按 `match_confidence=medium` 筛选，原因写在 `match_note` 里。
- 可能的原因有三种：Fandom 列错；该稀有度已删除；uesc 的芯片每种只列一个品质。
- 例子：Backdraft(Prestige)、Stolen Intel(Prestige/Superior/Deluxe)、Hipshot Grip(Superior/Deluxe)。

### 5.3 没有中文名的非装备类条目
- 装备：Bubble Shield、Superior Medical Crate、Advanced Medical Crate、Medical Crate、Proximity Sensor、Blue Signal Flare。
- 钥匙（全部 32 条）：游戏文本对里能找到**地点名**的中文（例如 Greenhouse Operations → 温室操作室），写在了 `match_note` 中。但**钥匙物品本身**的中文名没有找到，所以没有自行拼成“XX钥匙”。

### 5.4 其他存疑
- **Self Revive**：Fandom 把它放在 Superior 分组，MarathonDB 标为 Deluxe，以 Fandom 为准。消耗品的 5 个嵌套模板（Panacea Kit / Self Revive / Advanced Patch Kit / Advanced Shield Charge / Signal Jammer）在 Fandom 上对应的模板页不存在，这 5 条只有名称和所在分组。
- **Advanced Ammo Crate（高级弹药箱）**：Fandom 方案表没有收录这一条，但游戏数据的契约奖励中存在“高级弹药箱方案 / Advanced Ammo Crate Schema”，所以作为额外条目加入。稀有度取自阵营奖励（豪华）。
- **武器方案缺口**：以下 7 把基础武器存在于当前游戏数据中，但 Fandom 方案表没有收录：Overrun AR（奔袭突击步枪）、Retaliator LMG（复仇者轻机枪）、Hardline PR（铁律精密步枪）、V11 Punch（V11重拳）、CE Tactical Sidearm（近战战术手枪）、V22 Volt Thrower（V22伏特放射器）、V17 Flamethrower（V17火焰放射器）。
  - 搜索引擎对 marathon-wiki.pages.dev schema tracker 的摘要提到 Hardline PR、Retaliator LMG、V17 Flamethrower、V22 Volt Thrower 有方案。另外还提到 8XS Base Pack 方案，而 Fandom 背包表里没有 8XS Base Pack。
  - 因为该站禁止本工具抓取，**这些条目没有加入 items.json**，需要人工核实。
- 独特武器（Unique weapons，例如 Exitus、Say It Again）：没有任何来源显示它们有方案，所以未收录。
- 武器的稀有度：Fandom 给出的是“方案稀有度”（例如 M77 = Enhanced）。基础武器本身在游戏数据中是“基础型”，没有品质。
- 核心的图标在 Fandom 上按“外壳+稀有度”通用（例如 Gold Assassin Core.png），所以同一外壳、同一稀有度的核心图标相同。

---

## 6. 已知缺口
1. **没有官方的完整方案清单**。Fandom 是社区维护的，而且把可能存在的方案都列了出来；只有 37 条有 Symbiosis 确认标记。建议网页里把 `schema_confirmed_symbiosis || schema_seen_in_game_data` 作为“已确认”的标识。
2. 背包、消耗品、装备、钥匙**没有中文效果描述**：uesc 不收录这几类的效果文本。这几类的英文效果来自 MarathonDB（2026-08），可能过时；没有的就留空。
3. 钥匙没有中文物品名。
4. 图标来自 Fandom（社区上传的游戏截图或素材），不是官方 API。
5. Bungie 网站是 JS 渲染的，本次没有直接抓取 bungie.net 的正文，官方文本取自 Steam 公告 API（同一份官方公告）。
6. 方案解锁在下一次 Vault Wipe（预计 2027 年 3 月）时是否清空，目前未知。

## 7. 抓取方式
- 只访问了 robots.txt 允许的路径，User-Agent 为 `MarathonPersonalTracker/0.1 (personal non-commercial research)`，请求间隔 0.4–2 秒。
- marathon-wiki.pages.dev 的 robots 明确禁止 Claude-User，因此没有访问。
- 图标只接受 PNG 文件头校验通过的数据，以二进制形式直接写入，没有执行或解析任何下载内容。
