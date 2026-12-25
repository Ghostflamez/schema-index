# 本机解包核对结论

- 来源：本机只读解包。用 tiger-pkg 读取游戏 `packages/*.pkg`，再用 uesc（Captain-Bridge/Captain-Bridge.github.io，MPL-2.0）的导出脚本处理。工作区在 `F:\MarathonUnpack\`，不在本仓库。
- 游戏版本：build 27320986（1.3.0.1）。核对日期 2026-12-26。
- 复现校验：本机导出的装备表和军械库与 uesc 公开版 ec66760 逐字节一致；449 个方案的核心字段一致；8 个被屏蔽、5 个仅旧版的方案，与 uesc audit.html 的 13 条逐项一致。
- 本目录只保存派生的结论（物品 id → 状态、理由、哈希），不含任何游戏资源。

## schema-status.json

`items[id]` 的字段：

| 字段 | 含义 |
|---|---|
| `status` | `schema` 有方案 / `none` 无方案 / `blocked` 方案被屏蔽 / `legacy` 方案仅旧版本提供 |
| `reason` | 给用户看的理由（`schema` 无此字段） |
| `hash` | 物品哈希 |
| `exists` | 物品总表中有定义：true / false / "unknown" |
| `item_obtainable` | 物品本身有静态固定产出途径：true / "unknown" |
| `routes` | 固定产出途径，例如 军械库 / 以物易物 / 配装包 |

## 静态数据证明不了的

- **局内掉落**：客户端中没有找到地面、容器、敌人到具体物品品质的掉落表，912 件均为未知。
- **方案的实际发放**：查不到发放途径，也看不到服务器开关和活动排期。
- **只有定义的物品**：415 件既没有物品产出证据，也没有方案证据，其中混有游戏里实际不存在的品质（如强化将杀）。

这些需要社区数据和用户手动校对来补。

游戏更新后，在 `F:\MarathonUnpack` 下重跑 `python -B adapter/checkpoint.py prepare`、`audit`、`obtain`、`verify`，然后重新生成本文件。

## 效果描述与植入物属性（v2.5.1，2026-12-26）

数据来自 `F:\MarathonUnpack\report\fill\`，用 `python -B adapter/checkpoint.py fill` 和 `verify-fill` 生成。对照组皮纳塔（强化）和溅射防护（卓越）完全吻合。

- **效果描述**：以游戏本地化文本为准，写入 `web/data/items.json` 的 `effect_zh` / `effect_en`。
  - 补齐中文 220 条、英文 101 条。
  - 覆盖与游戏原文不一致的旧文本：中文 21 条、英文 59 条。
  - 17 件在游戏数据中找不到（16 个核心、1 个模组），保留原文。
- **植入物属性**：`web/data/implant-stats.json` 按 id 合并，共 329 条，`src` 为 `unpack`，属性按 `config.js` 的顺序排列。
  - uesc 来源的 173 条与解包结果全部一致。
  - MarathonDB 来源的 44 条里，2 条有误并已更正：标准能量库去掉"硬件 -10、防火墙 -10"；豪华利落收尾的敏捷改为 +15。
  - 原本没有属性的条目新补 115 条。
- **未处理**：9 个植入物的游戏分级表有异常（等级 4 重复、等级 5 缺失），没有猜测数值。其中 3 条保留 MarathonDB 的待核对值，6 条仍然没有属性。

## review.json：校对建议（v2.6.0）

由主代理合并两份结论生成：本机解包的 `items-check.json`（物品是否有定义、固定产出途径），以及社区数据核对结果。社区核对由子代理查阅官方补丁、marathondb.gg、Fandom 等来源，每条都附 URL 和日期。

- **有方案的物品**：`suggest` 一律为 `unknown`。方案本身的发放途径从静态数据无法确认，留给用户校对。
- **无方案的物品**：
  - 解包时找不到该物品，或社区有证据表明不存在、已移出掉落，记为 `absent`；
  - 有固定产出途径，或社区有实际获取记录，记为 `present`；
  - 其余记为 `unknown`。
- **社区来源的局限**：Reddit、Steam 拒绝访问，所以基本没有实拾截图。Fandom 的植入物表照抄了解包数据，不能算作独立证据。
