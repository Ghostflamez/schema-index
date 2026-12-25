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
