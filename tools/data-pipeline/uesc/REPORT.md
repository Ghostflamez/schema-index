# 方案对照报告（uesc build 27320986）

数据来源：uesc 方案清单 cloud/schema-save/catalog.json（449 个方案）与方案核对页 /schemas/audit/（13 条不可获取），https://github.com/Captain-Bridge/Captain-Bridge.github.io ，原创内容 CC BY-NC-SA 4.0。生成脚本：tools/data-pipeline/match_uesc_schemas.mjs

## 汇总

| 分类 | 有方案 | 无方案 | 暂不可获取 |
|---|---|---|---|
| 背包 | 14 | 0 | 0 |
| 消耗品 | 10 | 0 | 0 |
| 核心 | 72 | 16 | 0 |
| 装备 | 13 | 5 | 0 |
| 植入物 | 128 | 205 | 0 |
| 钥匙 | 25 | 7 | 0 |
| 护盾 | 5 | 0 | 0 |
| 模组 | 138 | 236 | 1 |
| 武器 | 24 | 0 | 1 |
| **合计** | **429** | **469** | **2** |

匹配方式：游戏哈希 366 条，英文名加稀有度 63 条。

## uesc 有方案、但我们库里没有这件物品（20 条）

| 分类 | 稀有度 | 中文名 | 英文名 | 物品哈希 |
|---|---|---|---|---|
| 武器配件 | 豪华 | 脉冲制退器 | Impulse Brake | 3CD90530 |
| 武器配件 | 卓越 | 脉冲制退器 | Impulse Brake | 3CD90533 |
| 武器配件 | 强化 | 赏金猎人 | Bounty Hunter | 9CE89B4B |
| 核心 | 强化 | 卸盾散热 | Out of Dodge | EDA157C6 |
| 核心 | 强化 | 发射控制 | Launch Control | 05B25964 |
| 核心 | 强化 | 喘息空间 | Breathing Space | D6A9D379 |
| 核心 | 豪华 | 安全漏洞 | Security Exploit | 06B25ADF |
| 核心 | 强化 | 战损保障 | Hurt Locker | 1AE20D57 |
| 核心 | 强化 | 贪婪无罪 | Greed Is Good | 3F84FCAE |
| 核心 | 强化 | 重型军火 | Heavy Ordnance | 882EDE8C |
| 核心 | 强化 | 高压电 | High Voltage | B9591233 |
| 消耗品 | 强化 | 仁心包 | Mercy Kit | A89E6D23 |
| 装备 | 强化 | 强化弹药箱 | Enhanced Ammo Crate | A4ECEDA4 |
| 钥匙 | 尊享 | 低温监控 [低温档案室04] | CRYO MONITORING [CRYO ARCHIVE 04] | 1B7CE8E4 |
| 钥匙 | 卓越 | 低温维护室 [低温档案室01] | CRYO MAINTENANCE [CRYO ARCHIVE 01] | BE45C7CD |
| 钥匙 | 卓越 | 发电机室 [低温档案室02] | GENERATOR ROOM [CRYO ARCHIVE 02] | DDD11A5A |
| 钥匙 | 豪华 | 处理站上层 | Processing Upper Level | 217A53C9 |
| 钥匙 | 尊享 | 泵站 [低温档案室03] | PUMP STATION [CRYO ARCHIVE 03] | F522F5B7 |
| 钥匙 | 尊享 | 秘密货舱 [低温档案室05] | SECRET CARGO [CRYO ARCHIVE 05] | E5AEDD09 |
| 钥匙 | 豪华 | 维护部抽水机 | Maintenance Pump | 4C5D8DF6 |

## 暂不可获取（uesc 核对页 13 条，我们库里有 2 条）

| 名称 | 原因 | 我们的物品 |
|---|---|---|
| 8XS基础包 | 固定屏蔽 | — |
| V75 SCAR | 固定屏蔽 | weapon-v75-scar |
| 复仇者轻机枪 | 固定屏蔽 | — |
| 铁律精密步枪 | 固定屏蔽 | — |
| V17火焰放射器 | 固定屏蔽 | — |
| 强化保护者V1 | 固定屏蔽 | — |
| 堆叠溢出 | 固定屏蔽 | — |
| 保险库6钥匙 | 固定屏蔽 | — |
| 特别优惠免费配装 | 只在早期版本生效 | — |
| 豪华UESC安全包 | 只在早期版本生效 | — |
| V22伏特放射器 | 只在早期版本生效 | — |
| 卓越圣约 | 只在早期版本生效 | weapon_mod-testament-superior |
| 豪华超速启动 | 只在早期版本生效 | — |

## 无方案（469 件）

| 分类 | 子类 | 稀有度 | 中文名 | 英文名 | id |
|---|---|---|---|---|---|
| 核心 | Assassin | 卓越 |  | Cloak and Dagger | core-assassin-cloak-and-dagger-superior |
| 核心 | Assassin | 尊享 |  | Silent Killer | core-assassin-silent-killer-prestige |
| 核心 | Destroyer | 卓越 |  | Adaptive Barrier | core-destroyer-adaptive-barrier-superior |
| 核心 | Destroyer | 强化 |  | Explosive Payload | core-destroyer-explosive-payload-enhanced |
| 核心 | Destroyer | 豪华 |  | Missile Barrage | core-destroyer-missile-barrage-deluxe |
| 核心 | Destroyer | 尊享 |  | Reinforced Plating | core-destroyer-reinforced-plating-prestige |
| 核心 | Recon | 卓越 |  | Advanced Tracking | core-recon-advanced-tracking-superior |
| 核心 | Recon | 卓越 |  | Pulse Amplifier | core-recon-pulse-amplifier-superior |
| 核心 | Thief | 卓越 |  | Extended Battery | core-thief-extended-battery-superior |
| 核心 | Thief | 尊享 |  | X-Ray Vision | core-thief-x-ray-vision-prestige |
| 核心 | Triage | 豪华 |  | Combat Medic | core-triage-combat-medic-deluxe |
| 核心 | Triage | 尊享 |  | Emergency Response | core-triage-emergency-response-prestige |
| 核心 | Triage | 卓越 |  | Extended Field | core-triage-extended-field-superior |
| 核心 | Triage | 强化 |  | Field Medic | core-triage-field-medic-enhanced |
| 核心 | Vandal | 强化 |  | Adrenaline Rush | core-vandal-adrenaline-rush-enhanced |
| 核心 | Vandal | 豪华 |  | Extended Amp | core-vandal-extended-amp-deluxe |
| 装备 | Equipment | 豪华 |  | Advanced Medical Crate | equipment-advanced-medical-crate-deluxe |
| 装备 | Equipment | 标准 |  | Blue Signal Flare | equipment-blue-signal-flare-standard |
| 装备 | Equipment | 标准 | 绿色信号弹 | Green Signal Flare | equipment-green-signal-flare-standard |
| 装备 | Equipment | 强化 |  | Medical Crate | equipment-medical-crate-enhanced |
| 装备 | Equipment | 卓越 |  | Superior Medical Crate | equipment-superior-medical-crate-superior |
| 植入物 | Head | 尊享 |  | Augmented Capacitors | implant-head-augmented-capacitors-prestige |
| 植入物 | Head | 尊享 | 反冲 | Backdraft | implant-head-backdraft-prestige |
| 植入物 | Head | 卓越 | 反冲 | Backdraft | implant-head-backdraft-superior |
| 植入物 | Head | 尊享 |  | Bedside Manner | implant-head-bedside-manner-prestige |
| 植入物 | Head | 卓越 |  | Bedside Manner | implant-head-bedside-manner-superior |
| 植入物 | Head | 豪华 |  | Bedside Manner | implant-head-bedside-manner-deluxe |
| 植入物 | Head | 强化 |  | Bedside Manner | implant-head-bedside-manner-enhanced |
| 植入物 | Head | 尊享 | 制造盲点 | Blindside | implant-head-blindside-prestige |
| 植入物 | Head | 卓越 | 制造盲点 | Blindside | implant-head-blindside-superior |
| 植入物 | Head | 豪华 | 制造盲点 | Blindside | implant-head-blindside-deluxe |
| 植入物 | Head | 强化 | 制造盲点 | Blindside | implant-head-blindside-enhanced |
| 植入物 | Head | 标准 | 制造盲点 | Blindside | implant-head-blindside-standard |
| 植入物 | Head | 强化 | 将杀 | Checkmate | implant-head-checkmate-enhanced |
| 植入物 | Head | 尊享 |  | Clean Slate | implant-head-clean-slate-prestige |
| 植入物 | Head | 卓越 |  | Clean Slate | implant-head-clean-slate-superior |
| 植入物 | Head | 豪华 |  | Clean Slate | implant-head-clean-slate-deluxe |
| 植入物 | Head | 强化 |  | Clean Slate | implant-head-clean-slate-enhanced |
| 植入物 | Head | 标准 |  | Clean Slate | implant-head-clean-slate-standard |
| 植入物 | Head | 尊享 | 动力核 | Dynamo | implant-head-dynamo-prestige |
| 植入物 | Head | 卓越 | 动力核 | Dynamo | implant-head-dynamo-superior |
| 植入物 | Head | 尊享 | 高效治疗 | Efficient Curatives | implant-head-efficient-curatives-prestige |
| 植入物 | Head | 尊享 |  | Emergency Intel | implant-head-emergency-intel-prestige |
| 植入物 | Head | 卓越 |  | Emergency Intel | implant-head-emergency-intel-superior |
| 植入物 | Head | 豪华 |  | Emergency Intel | implant-head-emergency-intel-deluxe |
| 植入物 | Head | 强化 |  | Emergency Intel | implant-head-emergency-intel-enhanced |
| 植入物 | Head | 尊享 | 能量采集 | Energy Harvester | implant-head-energy-harvester-prestige |
| 植入物 | Head | 标准 | 能量库 | Energy Reservoir | implant-head-energy-reservoir-standard |
| 植入物 | Head | 尊享 |  | Group Therapy | implant-head-group-therapy-prestige |
| 植入物 | Head | 卓越 |  | Group Therapy | implant-head-group-therapy-superior |
| 植入物 | Head | 豪华 |  | Group Therapy | implant-head-group-therapy-deluxe |
| 植入物 | Head | 强化 |  | Group Therapy | implant-head-group-therapy-enhanced |
| 植入物 | Head | 尊享 |  | In Plain Sight | implant-head-in-plain-sight-prestige |
| 植入物 | Head | 卓越 |  | In Plain Sight | implant-head-in-plain-sight-superior |
| 植入物 | Head | 豪华 |  | In Plain Sight | implant-head-in-plain-sight-deluxe |
| 植入物 | Head | 尊享 |  | Last Train Out | implant-head-last-train-out-prestige |
| 植入物 | Head | 卓越 |  | Last Train Out | implant-head-last-train-out-superior |
| 植入物 | Head | 豪华 |  | Last Train Out | implant-head-last-train-out-deluxe |
| 植入物 | Head | 强化 |  | Last Train Out | implant-head-last-train-out-enhanced |
| 植入物 | Head | 标准 |  | Last Train Out | implant-head-last-train-out-standard |
| 植入物 | Head | 尊享 | 逻辑炸弹 | Logic Bomb | implant-head-logic-bomb-prestige |
| 植入物 | Head | 标准 | 神经稳定剂 | Neural Stabilizer | implant-head-neural-stabilizer-standard |
| 植入物 | Head | 尊享 |  | Never There | implant-head-never-there-prestige |
| 植入物 | Head | 卓越 |  | Never There | implant-head-never-there-superior |
| 植入物 | Head | 豪华 |  | Never There | implant-head-never-there-deluxe |
| 植入物 | Head | 强化 |  | Never There | implant-head-never-there-enhanced |
| 植入物 | Head | 标准 |  | Never There | implant-head-never-there-standard |
| 植入物 | Head | 尊享 |  | No Stone Unturned | implant-head-no-stone-unturned-prestige |
| 植入物 | Head | 卓越 |  | No Stone Unturned | implant-head-no-stone-unturned-superior |
| 植入物 | Head | 豪华 |  | No Stone Unturned | implant-head-no-stone-unturned-deluxe |
| 植入物 | Head | 尊享 | 军械报告 | Ordnance Report | implant-head-ordnance-report-prestige |
| 植入物 | Head | 标准 | 军械报告 | Ordnance Report | implant-head-ordnance-report-standard |
| 植入物 | Head | 尊享 | 超频冷却 | Overclocked Cooling | implant-head-overclocked-cooling-prestige |
| 植入物 | Head | 卓越 | 超频冷却 | Overclocked Cooling | implant-head-overclocked-cooling-superior |
| 植入物 | Head | 豪华 | 超频冷却 | Overclocked Cooling | implant-head-overclocked-cooling-deluxe |
| 植入物 | Head | 强化 | 超频冷却 | Overclocked Cooling | implant-head-overclocked-cooling-enhanced |
| 植入物 | Head | 标准 | 超频冷却 | Overclocked Cooling | implant-head-overclocked-cooling-standard |
| 植入物 | Head | 尊享 |  | Ping+ | implant-head-ping-plus-prestige |
| 植入物 | Head | 尊享 |  | Regen Matrix | implant-head-regen-matrix-prestige |
| 植入物 | Head | 尊享 |  | Sprint Kit | implant-head-sprint-kit-prestige |
| 植入物 | Head | 卓越 |  | Sprint Kit | implant-head-sprint-kit-superior |
| 植入物 | Head | 尊享 |  | Targeting Brace | implant-head-targeting-brace-prestige |
| 植入物 | Head | 卓越 |  | Targeting Brace | implant-head-targeting-brace-superior |
| 植入物 | Head | 豪华 |  | Targeting Brace | implant-head-targeting-brace-deluxe |
| 植入物 | Head | 尊享 |  | Thick Skull | implant-head-thick-skull-prestige |
| 植入物 | Head | 卓越 |  | Thick Skull | implant-head-thick-skull-superior |
| 植入物 | Head | 标准 | 毒素注射 | Tox Injectors | implant-head-tox-injectors-standard |
| 植入物 | Head | 标准 | 伏特抗性 | Volt Resistance | implant-head-volt-resistance-standard |
| 植入物 | Head | 尊享 |  | Walk It Off | implant-head-walk-it-off-prestige |
| 植入物 | Head | 卓越 |  | Walk It Off | implant-head-walk-it-off-superior |
| 植入物 | Head | 豪华 |  | Walk It Off | implant-head-walk-it-off-deluxe |
| 植入物 | Leg | 标准 | 肾上腺转换器 | Adrenal Converter | implant-leg-adrenal-converter-standard |
| 植入物 | Leg | 标准 | 权衡之道 | Balancing Act | implant-leg-balancing-act-standard |
| 植入物 | Leg | 尊享 |  | Bionic Legs | implant-leg-bionic-legs-prestige |
| 植入物 | Leg | 卓越 |  | Bionic Legs | implant-leg-bionic-legs-superior |
| 植入物 | Leg | 尊享 |  | Carnage Cartridge | implant-leg-carnage-cartridge-prestige |
| 植入物 | Leg | 卓越 |  | Carnage Cartridge | implant-leg-carnage-cartridge-superior |
| 植入物 | Leg | 尊享 |  | Crouching Tiger | implant-leg-crouching-tiger-prestige |
| 植入物 | Leg | 卓越 |  | Crouching Tiger | implant-leg-crouching-tiger-superior |
| 植入物 | Leg | 豪华 |  | Crouching Tiger | implant-leg-crouching-tiger-deluxe |
| 植入物 | Leg | 强化 |  | Crouching Tiger | implant-leg-crouching-tiger-enhanced |
| 植入物 | Leg | 标准 |  | Crouching Tiger | implant-leg-crouching-tiger-standard |
| 植入物 | Leg | 尊享 |  | Distance Runner | implant-leg-distance-runner-prestige |
| 植入物 | Leg | 尊享 | 卧倒掩护 | Duck and Cover | implant-leg-duck-and-cover-prestige |
| 植入物 | Leg | 尊享 |  | Escape Vector | implant-leg-escape-vector-prestige |
| 植入物 | Leg | 卓越 |  | Escape Vector | implant-leg-escape-vector-superior |
| 植入物 | Leg | 豪华 |  | Escape Vector | implant-leg-escape-vector-deluxe |
| 植入物 | Leg | 强化 |  | Escape Vector | implant-leg-escape-vector-enhanced |
| 植入物 | Leg | 标准 |  | Escape Vector | implant-leg-escape-vector-standard |
| 植入物 | Leg | 标准 | 爆炸和近战抗性 | Explosive and Melee Resistance | implant-leg-explosive-and-melee-resistance-standard |
| 植入物 | Leg | 尊享 | 快肌纤维 | Fast-Twitch Fiber | implant-leg-fast-twitch-fiber-prestige |
| 植入物 | Leg | 卓越 | 快肌纤维 | Fast-Twitch Fiber | implant-leg-fast-twitch-fiber-superior |
| 植入物 | Leg | 豪华 | 快肌纤维 | Fast-Twitch Fiber | implant-leg-fast-twitch-fiber-deluxe |
| 植入物 | Leg | 强化 | 快肌纤维 | Fast-Twitch Fiber | implant-leg-fast-twitch-fiber-enhanced |
| 植入物 | Leg | 标准 | 快肌纤维 | Fast-Twitch Fiber | implant-leg-fast-twitch-fiber-standard |
| 植入物 | Leg | 尊享 |  | Finish the Job | implant-leg-finish-the-job-prestige |
| 植入物 | Leg | 卓越 |  | Finish the Job | implant-leg-finish-the-job-superior |
| 植入物 | Leg | 豪华 |  | Finish the Job | implant-leg-finish-the-job-deluxe |
| 植入物 | Leg | 强化 |  | Finish the Job | implant-leg-finish-the-job-enhanced |
| 植入物 | Leg | 尊享 |  | Graceful Landings | implant-leg-graceful-landings-prestige |
| 植入物 | Leg | 尊享 |  | Heat Siphon | implant-leg-heat-siphon-prestige |
| 植入物 | Leg | 卓越 |  | Heat Siphon | implant-leg-heat-siphon-superior |
| 植入物 | Leg | 豪华 |  | Heat Siphon | implant-leg-heat-siphon-deluxe |
| 植入物 | Leg | 尊享 |  | Muscular Augments | implant-leg-muscular-augments-prestige |
| 植入物 | Leg | 卓越 |  | Muscular Augments | implant-leg-muscular-augments-superior |
| 植入物 | Leg | 豪华 |  | Muscular Augments | implant-leg-muscular-augments-deluxe |
| 植入物 | Leg | 强化 |  | Muscular Augments | implant-leg-muscular-augments-enhanced |
| 植入物 | Leg | 标准 |  | Muscular Augments | implant-leg-muscular-augments-standard |
| 植入物 | Leg | 尊享 | 超速 | Overdrive | implant-leg-overdrive-prestige |
| 植入物 | Leg | 尊享 | 恐慌反应 | Panic Response | implant-leg-panic-response-prestige |
| 植入物 | Leg | 卓越 | 恐慌反应 | Panic Response | implant-leg-panic-response-superior |
| 植入物 | Leg | 豪华 | 恐慌反应 | Panic Response | implant-leg-panic-response-deluxe |
| 植入物 | Leg | 强化 | 恐慌反应 | Panic Response | implant-leg-panic-response-enhanced |
| 植入物 | Leg | 标准 | 恐慌反应 | Panic Response | implant-leg-panic-response-standard |
| 植入物 | Leg | 尊享 |  | Rat Pack | implant-leg-rat-pack-prestige |
| 植入物 | Leg | 卓越 |  | Rat Pack | implant-leg-rat-pack-superior |
| 植入物 | Leg | 豪华 |  | Rat Pack | implant-leg-rat-pack-deluxe |
| 植入物 | Leg | 强化 |  | Rat Pack | implant-leg-rat-pack-enhanced |
| 植入物 | Leg | 标准 |  | Rat Pack | implant-leg-rat-pack-standard |
| 植入物 | Leg | 尊享 | 反应枪套 | Reactive Holster | implant-leg-reactive-holster-prestige |
| 植入物 | Leg | 卓越 | 反应枪套 | Reactive Holster | implant-leg-reactive-holster-superior |
| 植入物 | Leg | 尊享 |  | Recycler | implant-leg-recycler-prestige |
| 植入物 | Leg | 卓越 |  | Recycler | implant-leg-recycler-superior |
| 植入物 | Leg | 豪华 |  | Recycler | implant-leg-recycler-deluxe |
| 植入物 | Leg | 强化 |  | Recycler | implant-leg-recycler-enhanced |
| 植入物 | Leg | 标准 |  | Recycler | implant-leg-recycler-standard |
| 植入物 | Leg | 尊享 | 风险与回报 | Risk Reward | implant-leg-risk-reward-prestige |
| 植入物 | Leg | 卓越 | 风险与回报 | Risk Reward | implant-leg-risk-reward-superior |
| 植入物 | Leg | 豪华 | 风险与回报 | Risk Reward | implant-leg-risk-reward-deluxe |
| 植入物 | Leg | 强化 | 风险与回报 | Risk Reward | implant-leg-risk-reward-enhanced |
| 植入物 | Leg | 尊享 |  | Solid Stance | implant-leg-solid-stance-prestige |
| 植入物 | Leg | 卓越 |  | Solid Stance | implant-leg-solid-stance-superior |
| 植入物 | Leg | 尊享 |  | Stealth Servos | implant-leg-stealth-servos-prestige |
| 植入物 | Leg | 卓越 |  | Stealth Servos | implant-leg-stealth-servos-superior |
| 植入物 | Leg | 豪华 |  | Stealth Servos | implant-leg-stealth-servos-deluxe |
| 植入物 | Leg | 尊享 |  | Strike Kit | implant-leg-strike-kit-prestige |
| 植入物 | Leg | 尊享 | 热能吸收 | Thermal Sinks | implant-leg-thermal-sinks-prestige |
| 植入物 | Leg | 尊享 | 开拓者套组 | Trailblazer Kit | implant-leg-trailblazer-kit-prestige |
| 植入物 | Leg | 卓越 | 开拓者套组 | Trailblazer Kit | implant-leg-trailblazer-kit-superior |
| 植入物 | Torso | 尊享 |  | Amped Up | implant-torso-amped-up-prestige |
| 植入物 | Torso | 卓越 |  | Amped Up | implant-torso-amped-up-superior |
| 植入物 | Torso | 豪华 |  | Amped Up | implant-torso-amped-up-deluxe |
| 植入物 | Torso | 尊享 | 自主应急包 | Autonomous Emergency Kit | implant-torso-autonomous-emergency-kit-prestige |
| 植入物 | Torso | 标准 | 再入杀阵 | Back in Action | implant-torso-back-in-action-standard |
| 植入物 | Torso | 尊享 | 连锁反应 | Chain Reaction | implant-torso-chain-reaction-prestige |
| 植入物 | Torso | 卓越 | 连锁反应 | Chain Reaction | implant-torso-chain-reaction-superior |
| 植入物 | Torso | 尊享 |  | Cold Cuts | implant-torso-cold-cuts-prestige |
| 植入物 | Torso | 卓越 |  | Cold Cuts | implant-torso-cold-cuts-superior |
| 植入物 | Torso | 豪华 |  | Cold Cuts | implant-torso-cold-cuts-deluxe |
| 植入物 | Torso | 强化 |  | Cold Cuts | implant-torso-cold-cuts-enhanced |
| 植入物 | Torso | 尊享 |  | Crowd Control | implant-torso-crowd-control-prestige |
| 植入物 | Torso | 卓越 |  | Crowd Control | implant-torso-crowd-control-superior |
| 植入物 | Torso | 豪华 |  | Crowd Control | implant-torso-crowd-control-deluxe |
| 植入物 | Torso | 强化 |  | Crowd Control | implant-torso-crowd-control-enhanced |
| 植入物 | Torso | 尊享 |  | Dr. Killjoy | implant-torso-dr-killjoy-prestige |
| 植入物 | Torso | 卓越 |  | Dr. Killjoy | implant-torso-dr-killjoy-superior |
| 植入物 | Torso | 豪华 |  | Dr. Killjoy | implant-torso-dr-killjoy-deluxe |
| 植入物 | Torso | 强化 |  | Dr. Killjoy | implant-torso-dr-killjoy-enhanced |
| 植入物 | Torso | 尊享 | 酶抑制剂 | Enzyme Suppressants | implant-torso-enzyme-suppressants-prestige |
| 植入物 | Torso | 强化 | 能量转移 | Freeloader | implant-torso-freeloader-enhanced |
| 植入物 | Torso | 尊享 | 白衣夜行 | Going Dark | implant-torso-going-dark-prestige |
| 植入物 | Torso | 卓越 | 白衣夜行 | Going Dark | implant-torso-going-dark-superior |
| 植入物 | Torso | 尊享 |  | Haptic Feedback | implant-torso-haptic-feedback-prestige |
| 植入物 | Torso | 卓越 |  | Haptic Feedback | implant-torso-haptic-feedback-superior |
| 植入物 | Torso | 豪华 |  | Haptic Feedback | implant-torso-haptic-feedback-deluxe |
| 植入物 | Torso | 强化 |  | Haptic Feedback | implant-torso-haptic-feedback-enhanced |
| 植入物 | Torso | 标准 |  | Haptic Feedback | implant-torso-haptic-feedback-standard |
| 植入物 | Torso | 尊享 |  | Helping Hands | implant-torso-helping-hands-prestige |
| 植入物 | Torso | 卓越 |  | Helping Hands | implant-torso-helping-hands-superior |
| 植入物 | Torso | 标准 | 群体免疫 | Herd Immunity | implant-torso-herd-immunity-standard |
| 植入物 | Torso | 尊享 |  | Hurting Hands | implant-torso-hurting-hands-prestige |
| 植入物 | Torso | 尊享 | 接种套组 | Inoculation Kit | implant-torso-inoculation-kit-prestige |
| 植入物 | Torso | 卓越 | 接种套组 | Inoculation Kit | implant-torso-inoculation-kit-superior |
| 植入物 | Torso | 尊享 |  | Knife Fight | implant-torso-knife-fight-prestige |
| 植入物 | Torso | 尊享 |  | Nimble Fingers | implant-torso-nimble-fingers-prestige |
| 植入物 | Torso | 卓越 |  | Nimble Fingers | implant-torso-nimble-fingers-superior |
| 植入物 | Torso | 标准 | 顺手牵羊 | Petty Theft | implant-torso-petty-theft-standard |
| 植入物 | Torso | 尊享 |  | Savior Complex | implant-torso-savior-complex-prestige |
| 植入物 | Torso | 卓越 |  | Savior Complex | implant-torso-savior-complex-superior |
| 植入物 | Torso | 豪华 |  | Savior Complex | implant-torso-savior-complex-deluxe |
| 植入物 | Torso | 强化 |  | Savior Complex | implant-torso-savior-complex-enhanced |
| 植入物 | Torso | 标准 |  | Savior Complex | implant-torso-savior-complex-standard |
| 植入物 | Torso | 尊享 | 出手如电 | Sleight Of Hand | implant-torso-sleight-of-hand-prestige |
| 植入物 | Torso | 卓越 | 出手如电 | Sleight Of Hand | implant-torso-sleight-of-hand-superior |
| 植入物 | Torso | 豪华 | 出手如电 | Sleight Of Hand | implant-torso-sleight-of-hand-deluxe |
| 植入物 | Torso | 强化 | 出手如电 | Sleight Of Hand | implant-torso-sleight-of-hand-enhanced |
| 植入物 | Torso | 标准 | 出手如电 | Sleight Of Hand | implant-torso-sleight-of-hand-standard |
| 植入物 | Torso | 尊享 |  | Snapshot Rifling | implant-torso-snapshot-rifling-prestige |
| 植入物 | Torso | 卓越 |  | Snapshot Rifling | implant-torso-snapshot-rifling-superior |
| 植入物 | Torso | 豪华 |  | Snapshot Rifling | implant-torso-snapshot-rifling-deluxe |
| 植入物 | Torso | 尊享 |  | Spectre Protocol | implant-torso-spectre-protocol-prestige |
| 植入物 | Torso | 卓越 |  | Spectre Protocol | implant-torso-spectre-protocol-superior |
| 植入物 | Torso | 尊享 | 溅射防护 | Splash Guard | implant-torso-splash-guard-prestige |
| 植入物 | Torso | 标准 | 溅射防护 | Splash Guard | implant-torso-splash-guard-standard |
| 植入物 | Torso | 尊享 | 失窃情报 | Stolen Intel | implant-torso-stolen-intel-prestige |
| 植入物 | Torso | 卓越 | 失窃情报 | Stolen Intel | implant-torso-stolen-intel-superior |
| 植入物 | Torso | 豪华 | 失窃情报 | Stolen Intel | implant-torso-stolen-intel-deluxe |
| 植入物 | Torso | 强化 | 失窃情报 | Stolen Intel | implant-torso-stolen-intel-enhanced |
| 植入物 | Torso | 标准 | 失窃情报 | Stolen Intel | implant-torso-stolen-intel-standard |
| 植入物 | Torso | 尊享 |  | Survival Kit | implant-torso-survival-kit-prestige |
| 植入物 | Torso | 尊享 |  | Sympathetic Reflex | implant-torso-sympathetic-reflex-prestige |
| 植入物 | Torso | 卓越 |  | Sympathetic Reflex | implant-torso-sympathetic-reflex-superior |
| 植入物 | Torso | 豪华 |  | Sympathetic Reflex | implant-torso-sympathetic-reflex-deluxe |
| 植入物 | Torso | 强化 |  | Sympathetic Reflex | implant-torso-sympathetic-reflex-enhanced |
| 植入物 | Torso | 尊享 | 救援斗篷 | Triage Cloak | implant-torso-triage-cloak-prestige |
| 植入物 | Torso | 卓越 | 救援斗篷 | Triage Cloak | implant-torso-triage-cloak-superior |
| 钥匙 | Cryo Archive | 卓越 |  | Cryo Maintenance Cryo Archive 01 Key | key-cryo-maintenance-cryo-archive-01-key-superior |
| 钥匙 | Cryo Archive | 尊享 |  | Cryo Monitoring Cryo Archive 04 Key | key-cryo-monitoring-cryo-archive-04-key-prestige |
| 钥匙 | Cryo Archive | 卓越 |  | DNA Access Card | key-dna-access-card-superior |
| 钥匙 | Cryo Archive | 卓越 |  | Generator Room Cryo Archive 02 Key | key-generator-room-cryo-archive-02-key-superior |
| 钥匙 | Cryo Archive | 尊享 |  | Pump Station Cryo Archive 03 Key | key-pump-station-cryo-archive-03-key-prestige |
| 钥匙 | Cryo Archive | 尊享 |  | Secret Cargo Cryo Archive 05 Key | key-secret-cargo-cryo-archive-05-key-prestige |
| 钥匙 | Dire Marsh | 豪华 |  | Maintenance Key | key-maintenance-key-deluxe |
| 模组 | Barrel Mods | 卓越 | 精瞄枪管 | Accu-Point Barrel | weapon_mod-accu-point-barrel-superior |
| 模组 | Barrel Mods | 豪华 | 精瞄枪管 | Accu-Point Barrel | weapon_mod-accu-point-barrel-deluxe |
| 模组 | Barrel Mods | 强化 | 精瞄枪管 | Accu-Point Barrel | weapon_mod-accu-point-barrel-enhanced |
| 模组 | Barrel Mods | 卓越 | 精瞄阻尼器 | Accu-Point Dampener | weapon_mod-accu-point-dampener-superior |
| 模组 | Barrel Mods | 豪华 | 精瞄阻尼器 | Accu-Point Dampener | weapon_mod-accu-point-dampener-deluxe |
| 模组 | Barrel Mods | 强化 | 精瞄阻尼器 | Accu-Point Dampener | weapon_mod-accu-point-dampener-enhanced |
| 模组 | Barrel Mods | 豪华 | 远射枪管 | Farshot Barrel | weapon_mod-farshot-barrel-deluxe |
| 模组 | Barrel Mods | 卓越 | 高精聚焦阻尼器 | Hi-Focus Dampener | weapon_mod-hi-focus-dampener-superior |
| 模组 | Barrel Mods | 豪华 | 高精聚焦阻尼器 | Hi-Focus Dampener | weapon_mod-hi-focus-dampener-deluxe |
| 模组 | Barrel Mods | 强化 | 高精聚焦阻尼器 | Hi-Focus Dampener | weapon_mod-hi-focus-dampener-enhanced |
| 模组 | Barrel Mods | 豪华 | 腰射阻尼器 | Hipshot Dampener | weapon_mod-hipshot-dampener-deluxe |
| 模组 | Barrel Mods | 卓越 |  | Impulse Break | weapon_mod-impulse-break-superior |
| 模组 | Barrel Mods | 豪华 |  | Impulse Break | weapon_mod-impulse-break-deluxe |
| 模组 | Barrel Mods | 强化 |  | Impulse Break | weapon_mod-impulse-break-enhanced |
| 模组 | Barrel Mods | 强化 | 铁固枪管 | Ironhold Barrel | weapon_mod-ironhold-barrel-enhanced |
| 模组 | Barrel Mods | 卓越 | 铁固收束器 | Ironhold Choke | weapon_mod-ironhold-choke-superior |
| 模组 | Barrel Mods | 豪华 | 铁固收束器 | Ironhold Choke | weapon_mod-ironhold-choke-deluxe |
| 模组 | Barrel Mods | 强化 | 铁固收束器 | Ironhold Choke | weapon_mod-ironhold-choke-enhanced |
| 模组 | Barrel Mods | 卓越 | 远程枪管 | Long-Range Barrel | weapon_mod-long-range-barrel-superior |
| 模组 | Barrel Mods | 豪华 | 远程枪管 | Long-Range Barrel | weapon_mod-long-range-barrel-deluxe |
| 模组 | Barrel Mods | 强化 | 远程枪管 | Long-Range Barrel | weapon_mod-long-range-barrel-enhanced |
| 模组 | Barrel Mods | 卓越 | 纳米抑制器 | Nano-Suppressor | weapon_mod-nano-suppressor-superior |
| 模组 | Barrel Mods | 豪华 | 纳米抑制器 | Nano-Suppressor | weapon_mod-nano-suppressor-deluxe |
| 模组 | Barrel Mods | 强化 | 纳米抑制器 | Nano-Suppressor | weapon_mod-nano-suppressor-enhanced |
| 模组 | Barrel Mods | 豪华 | 精确枪管 | Pinpoint Barrel | weapon_mod-pinpoint-barrel-deluxe |
| 模组 | Barrel Mods | 卓越 | 精密枪管 | Precision Barrel | weapon_mod-precision-barrel-superior |
| 模组 | Barrel Mods | 豪华 | 精密枪管 | Precision Barrel | weapon_mod-precision-barrel-deluxe |
| 模组 | Barrel Mods | 强化 | 精密枪管 | Precision Barrel | weapon_mod-precision-barrel-enhanced |
| 模组 | Barrel Mods | 强化 | 精密收束器 | Precision Choke | weapon_mod-precision-choke-enhanced |
| 模组 | Barrel Mods | 强化 | 速射枪管 | Quickfire Barrel | weapon_mod-quickfire-barrel-enhanced |
| 模组 | Barrel Mods | 豪华 | 强固枪管 | Rocksteady Barrel | weapon_mod-rocksteady-barrel-deluxe |
| 模组 | Barrel Mods | 卓越 |  | Stabilizing Barrel | weapon_mod-stabilizing-barrel-superior |
| 模组 | Barrel Mods | 豪华 |  | Stabilizing Barrel | weapon_mod-stabilizing-barrel-deluxe |
| 模组 | Barrel Mods | 强化 |  | Stabilizing Barrel | weapon_mod-stabilizing-barrel-enhanced |
| 模组 | Barrel Mods | 卓越 | 稳固枪管 | Steady Barrel | weapon_mod-steady-barrel-superior |
| 模组 | Barrel Mods | 豪华 | 稳固枪管 | Steady Barrel | weapon_mod-steady-barrel-deluxe |
| 模组 | Barrel Mods | 强化 | 稳固枪管 | Steady Barrel | weapon_mod-steady-barrel-enhanced |
| 模组 | Barrel Mods | 强化 | 抑制阻尼器 | Suppression Dampener | weapon_mod-suppression-dampener-enhanced |
| 模组 | Barrel Mods | 卓越 | 真视枪管 | Tru-Shot Barrel | weapon_mod-tru-shot-barrel-superior |
| 模组 | Barrel Mods | 豪华 | 真视枪管 | Tru-Shot Barrel | weapon_mod-tru-shot-barrel-deluxe |
| 模组 | Barrel Mods | 强化 | 真视枪管 | Tru-Shot Barrel | weapon_mod-tru-shot-barrel-enhanced |
| 模组 | Barrel Mods | 豪华 | 配重枪管 | Weighted Barrel | weapon_mod-weighted-barrel-deluxe |
| 模组 | Chip Mods | 强化 | 警报主义者 | Alarmist | weapon_mod-alarmist-enhanced |
| 模组 | Chip Mods | 卓越 | 交流电 | Alternating Current | weapon_mod-alternating-current-superior |
| 模组 | Chip Mods | 标准 | 后台进程 | Background Process | weapon_mod-background-process-standard |
| 模组 | Chip Mods | 豪华 | 区块节奏 | Bits Per Second | weapon_mod-bits-per-second-deluxe |
| 模组 | Chip Mods | 卓越 | 蓝血 | Blue Blood | weapon_mod-blue-blood-superior |
| 模组 | Chip Mods | 卓越 | 思维冻结 | Brain Freeze | weapon_mod-brain-freeze-superior |
| 模组 | Chip Mods | 强化 | 缓存溢出 | Buffer Overflow | weapon_mod-buffer-overflow-enhanced |
| 模组 | Chip Mods | 豪华 | 猫腰伏击 | Bushwhack | weapon_mod-bushwhack-deluxe |
| 模组 | Chip Mods | 卓越 | 电路追踪器 | Circuit Tracers | weapon_mod-circuit-tracers-superior |
| 模组 | Chip Mods | 豪华 | 清晰 | Clarity | weapon_mod-clarity-deluxe |
| 模组 | Chip Mods | 强化 | 云裔 | Cloudborn | weapon_mod-cloudborn-enhanced |
| 模组 | Chip Mods | 豪华 | 共同敌人 | Common Enemy | weapon_mod-common-enemy-deluxe |
| 模组 | Chip Mods | 强化 | 循环打击 | Cycling Strike | weapon_mod-cycling-strike-enhanced |
| 模组 | Chip Mods | 卓越 | 自我挑战 | Ego Challenge | weapon_mod-ego-challenge-superior |
| 模组 | Chip Mods | 标准 | 无尽疾行者 | Endless Runner | weapon_mod-endless-runner-standard |
| 模组 | Chip Mods | 强化 | 昆虫学家 | Entomologist | weapon_mod-entomologist-enhanced |
| 模组 | Chip Mods | 豪华 | 撤离伙伴 | Exit Buddy | weapon_mod-exit-buddy-deluxe |
| 模组 | Chip Mods | 强化 | 灭绝者 | Exterminator | weapon_mod-exterminator-enhanced |
| 模组 | Chip Mods | 强化 | 火眼金睛 | Eyes On Fire | weapon_mod-eyes-on-fire-enhanced |
| 模组 | Chip Mods | 标准 | 顺手牵羊 | Five Finger Discount | weapon_mod-five-finger-discount-standard |
| 模组 | Chip Mods | 强化 | 吉利服 | Ghillie Suit | weapon_mod-ghillie-suit-enhanced |
| 模组 | Chip Mods | 豪华 | 黑客能涌 | Hacker Surge | weapon_mod-hacker-surge-deluxe |
| 模组 | Chip Mods | 标准 | 散热器 | Heat Sink | weapon_mod-heat-sink-standard |
| 模组 | Chip Mods | 卓越 | 飓风 | Hurricane | weapon_mod-hurricane-superior |
| 模组 | Chip Mods | 标准 | 保险计划 | Insurance Plan | weapon_mod-insurance-plan-standard |
| 模组 | Chip Mods | 强化 | 键盘战士 | Keyboard Warrior | weapon_mod-keyboard-warrior-enhanced |
| 模组 | Chip Mods | 卓越 | 神经能量 | Nervous Energy | weapon_mod-nervous-energy-superior |
| 模组 | Chip Mods | 豪华 | 机会主义 | Opportunist | weapon_mod-opportunist-deluxe |
| 模组 | Chip Mods | 标准 | 最优主导 | Optimal Prime | weapon_mod-optimal-prime-standard |
| 模组 | Chip Mods | 强化 | 鸟类学家 | Ornithologist | weapon_mod-ornithologist-enhanced |
| 模组 | Chip Mods | 卓越 | 残弹回收 | Pocket Change | weapon_mod-pocket-change-superior |
| 模组 | Chip Mods | 卓越 | 惩戒 | Punishment | weapon_mod-punishment-superior |
| 模组 | Chip Mods | 卓越 | 鲁莽行动 | Reckless Behavior | weapon_mod-reckless-behavior-superior |
| 模组 | Chip Mods | 豪华 | 重新聚焦 | Refocuser | weapon_mod-refocuser-deluxe |
| 模组 | Chip Mods | 豪华 | 超速启动 | Rocket Start | weapon_mod-rocket-start-deluxe |
| 模组 | Chip Mods | 豪华 | 废料场 | Scrapyard | weapon_mod-scrapyard-deluxe |
| 模组 | Chip Mods | 强化 | 秘密隔间 | Secret Compartment | weapon_mod-secret-compartment-enhanced |
| 模组 | Chip Mods | 卓越 | 告别 | See Ya | weapon_mod-see-ya-superior |
| 模组 | Chip Mods | 豪华 | 自锐 | Self-Sharpening | weapon_mod-self-sharpening-deluxe |
| 模组 | Chip Mods | 卓越 | 堆叠溢出 | Stack Overflow | weapon_mod-stack-overflow-superior |
| 模组 | Chip Mods | 强化 | 群体指令 | Swarm Directive | weapon_mod-swarm-directive-enhanced |
| 模组 | Chip Mods | 卓越 | 沙漏 | The Hourglass | weapon_mod-the-hourglass-superior |
| 模组 | Chip Mods | 豪华 | 照明虫 | Torch Bug | weapon_mod-torch-bug-deluxe |
| 模组 | Chip Mods | 卓越 | 毒素复制器 | Toxic Replicator | weapon_mod-toxic-replicator-superior |
| 模组 | Chip Mods | 强化 | 技巧填装 | Trick Reload | weapon_mod-trick-reload-enhanced |
| 模组 | Chip Mods | 豪华 | 扳机纪律 | Trigger Discipline | weapon_mod-trigger-discipline-deluxe |
| 模组 | Chip Mods | 强化 | 紧急护理 | Urgent Care | weapon_mod-urgent-care-enhanced |
| 模组 | Generator Mods | 卓越 | 零重力发电机 | Null-Grav Generator | weapon_mod-null-grav-generator-superior |
| 模组 | Generator Mods | 豪华 | 零重力发电机 | Null-Grav Generator | weapon_mod-null-grav-generator-deluxe |
| 模组 | Generator Mods | 强化 | 零重力发电机 | Null-Grav Generator | weapon_mod-null-grav-generator-enhanced |
| 模组 | Generator Mods | 豪华 | 稳定发电机 | Stabilizing Generator | weapon_mod-stabilizing-generator-deluxe |
| 模组 | Generator Mods | 强化 | 调谐发电机 | Tuned Generator | weapon_mod-tuned-generator-enhanced |
| 模组 | Grip Mods | 卓越 | 战斗握把 | Combat Grip | weapon_mod-combat-grip-superior |
| 模组 | Grip Mods | 豪华 | 战斗握把 | Combat Grip | weapon_mod-combat-grip-deluxe |
| 模组 | Grip Mods | 强化 | 战斗握把 | Combat Grip | weapon_mod-combat-grip-enhanced |
| 模组 | Grip Mods | 豪华 | 防护握把 | Guarded Grip | weapon_mod-guarded-grip-deluxe |
| 模组 | Grip Mods | 卓越 | 腰射握把 | Hipshot Grip | weapon_mod-hipshot-grip-superior |
| 模组 | Grip Mods | 豪华 | 腰射握把 | Hipshot Grip | weapon_mod-hipshot-grip-deluxe |
| 模组 | Grip Mods | 强化 | 腰射握把 | Hipshot Grip | weapon_mod-hipshot-grip-enhanced |
| 模组 | Grip Mods | 强化 | 快拔握把 | Quickdraw Grip | weapon_mod-quickdraw-grip-enhanced |
| 模组 | Grip Mods | 卓越 | 速射握把 | Snapshot Grip | weapon_mod-snapshot-grip-superior |
| 模组 | Grip Mods | 豪华 | 速射握把 | Snapshot Grip | weapon_mod-snapshot-grip-deluxe |
| 模组 | Grip Mods | 强化 | 速射握把 | Snapshot Grip | weapon_mod-snapshot-grip-enhanced |
| 模组 | Grip Mods | 豪华 | 迅捷侦察握把 | Speed-Scout Grip | weapon_mod-speed-scout-grip-deluxe |
| 模组 | Grip Mods | 卓越 | 坚固支架握把 | Sturdy Brace Grip | weapon_mod-sturdy-brace-grip-superior |
| 模组 | Grip Mods | 豪华 | 坚固支架握把 | Sturdy Brace Grip | weapon_mod-sturdy-brace-grip-deluxe |
| 模组 | Grip Mods | 强化 | 坚固支架握把 | Sturdy Brace Grip | weapon_mod-sturdy-brace-grip-enhanced |
| 模组 | Grip Mods | 强化 | 警戒握把 | Vigilant Grip | weapon_mod-vigilant-grip-enhanced |
| 模组 | Magazine Mods | 卓越 | 风冷弹膛 | Air-Cooled Chamber | weapon_mod-air-cooled-chamber-superior |
| 模组 | Magazine Mods | 豪华 | 风冷弹膛 | Air-Cooled Chamber | weapon_mod-air-cooled-chamber-deluxe |
| 模组 | Magazine Mods | 强化 | 风冷弹膛 | Air-Cooled Chamber | weapon_mod-air-cooled-chamber-enhanced |
| 模组 | Magazine Mods | 卓越 | 平衡弹链 | Balanced Belt | weapon_mod-balanced-belt-superior |
| 模组 | Magazine Mods | 豪华 | 平衡弹链 | Balanced Belt | weapon_mod-balanced-belt-deluxe |
| 模组 | Magazine Mods | 强化 | 平衡弹链 | Balanced Belt | weapon_mod-balanced-belt-enhanced |
| 模组 | Magazine Mods | 卓越 | 平衡弹匣 | Balanced Mag | weapon_mod-balanced-mag-superior |
| 模组 | Magazine Mods | 豪华 | 平衡弹匣 | Balanced Mag | weapon_mod-balanced-mag-deluxe |
| 模组 | Magazine Mods | 强化 | 平衡弹匣 | Balanced Mag | weapon_mod-balanced-mag-enhanced |
| 模组 | Magazine Mods | 卓越 | 平衡弹头 | Balanced Payload | weapon_mod-balanced-payload-superior |
| 模组 | Magazine Mods | 豪华 | 平衡弹头 | Balanced Payload | weapon_mod-balanced-payload-deluxe |
| 模组 | Magazine Mods | 强化 | 平衡弹头 | Balanced Payload | weapon_mod-balanced-payload-enhanced |
| 模组 | Magazine Mods | 豪华 | 云羽弹链 | Cloudfeather Belt | weapon_mod-cloudfeather-belt-deluxe |
| 模组 | Magazine Mods | 强化 | 云羽弹膛 | Cloudfeather Chamber | weapon_mod-cloudfeather-chamber-enhanced |
| 模组 | Magazine Mods | 强化 | 战斗弹匣 | Combat Mag | weapon_mod-combat-mag-enhanced |
| 模组 | Magazine Mods | 强化 | 分舱弹匣I | Compartmental Mag I | weapon_mod-compartmental-mag-i-enhanced |
| 模组 | Magazine Mods | 豪华 | 分舱弹匣II | Compartmental Mag II | weapon_mod-compartmental-mag-ii-deluxe |
| 模组 | Magazine Mods | 卓越 | 分舱弹匣III | Compartmental Mag III | weapon_mod-compartmental-mag-iii-superior |
| 模组 | Magazine Mods | 卓越 | 压缩弹膛 | Compression Chamber | weapon_mod-compression-chamber-superior |
| 模组 | Magazine Mods | 豪华 | 压缩弹膛 | Compression Chamber | weapon_mod-compression-chamber-deluxe |
| 模组 | Magazine Mods | 强化 | 压缩弹膛 | Compression Chamber | weapon_mod-compression-chamber-enhanced |
| 模组 | Magazine Mods | 强化 | 鼓式弹匣 | Drum Mag | weapon_mod-drum-mag-enhanced |
| 模组 | Magazine Mods | 强化 | 增容弹匣I | Extra Mag I | weapon_mod-extra-mag-i-enhanced |
| 模组 | Magazine Mods | 豪华 | 增容弹匣II | Extra Mag II | weapon_mod-extra-mag-ii-deluxe |
| 模组 | Magazine Mods | 卓越 | 增容弹匣III | Extra Mag III | weapon_mod-extra-mag-iii-superior |
| 模组 | Magazine Mods | 强化 | 速填弹匣I | Fastload Mag I | weapon_mod-fastload-mag-i-enhanced |
| 模组 | Magazine Mods | 豪华 | 速填弹匣II | Fastload Mag II | weapon_mod-fastload-mag-ii-deluxe |
| 模组 | Magazine Mods | 卓越 | 速填弹匣III | Fastload Mag III | weapon_mod-fastload-mag-iii-superior |
| 模组 | Magazine Mods | 豪华 | 羽毛弹匣 | Feather Mag | weapon_mod-feather-mag-deluxe |
| 模组 | Magazine Mods | 卓越 | 高容弹膛 | Hi-Cap Chamber | weapon_mod-hi-cap-chamber-superior |
| 模组 | Magazine Mods | 豪华 | 高容弹膛 | Hi-Cap Chamber | weapon_mod-hi-cap-chamber-deluxe |
| 模组 | Magazine Mods | 强化 | 高容弹膛 | Hi-Cap Chamber | weapon_mod-hi-cap-chamber-enhanced |
| 模组 | Magazine Mods | 豪华 | 高容弹巢 | Hi-Cap Cylinder | weapon_mod-hi-cap-cylinder-deluxe |
| 模组 | Magazine Mods | 卓越 | 高容散热器 | Hi-Cap Heatsink | weapon_mod-hi-cap-heatsink-superior |
| 模组 | Magazine Mods | 豪华 | 高容散热器 | Hi-Cap Heatsink | weapon_mod-hi-cap-heatsink-deluxe |
| 模组 | Magazine Mods | 强化 | 高容散热器 | Hi-Cap Heatsink | weapon_mod-hi-cap-heatsink-enhanced |
| 模组 | Magazine Mods | 卓越 | 高容弹匣 | Hi-Cap Mag | weapon_mod-hi-cap-mag-superior |
| 模组 | Magazine Mods | 豪华 | 高容弹匣 | Hi-Cap Mag | weapon_mod-hi-cap-mag-deluxe |
| 模组 | Magazine Mods | 强化 | 高容弹匣 | Hi-Cap Mag | weapon_mod-hi-cap-mag-enhanced |
| 模组 | Magazine Mods | 豪华 | 高速弹匣 | Hi-Speed Mag | weapon_mod-hi-speed-mag-deluxe |
| 模组 | Magazine Mods | 卓越 | 高速弹头 | Hi-Velocity Payload | weapon_mod-hi-velocity-payload-superior |
| 模组 | Magazine Mods | 豪华 | 高速弹头 | Hi-Velocity Payload | weapon_mod-hi-velocity-payload-deluxe |
| 模组 | Magazine Mods | 强化 | 高速弹头 | Hi-Velocity Payload | weapon_mod-hi-velocity-payload-enhanced |
| 模组 | Magazine Mods | 卓越 | 空心子弹 | Hollow-Case Rounds | weapon_mod-hollow-case-rounds-superior |
| 模组 | Magazine Mods | 豪华 | 空心子弹 | Hollow-Case Rounds | weapon_mod-hollow-case-rounds-deluxe |
| 模组 | Magazine Mods | 强化 | 空心子弹 | Hollow-Case Rounds | weapon_mod-hollow-case-rounds-enhanced |
| 模组 | Magazine Mods | 豪华 | 巨型驱动 | Mega Drive | weapon_mod-mega-drive-deluxe |
| 模组 | Magazine Mods | 卓越 | 零重力弹膛 | Null-Grav Chamber | weapon_mod-null-grav-chamber-superior |
| 模组 | Magazine Mods | 豪华 | 零重力弹膛 | Null-Grav Chamber | weapon_mod-null-grav-chamber-deluxe |
| 模组 | Magazine Mods | 强化 | 零重力弹膛 | Null-Grav Chamber | weapon_mod-null-grav-chamber-enhanced |
| 模组 | Magazine Mods | 强化 | 射程弹巢 | Range Cylinder | weapon_mod-range-cylinder-enhanced |
| 模组 | Magazine Mods | 豪华 | 填装者弹匣 | Reloader Mag | weapon_mod-reloader-mag-deluxe |
| 模组 | Magazine Mods | 强化 | 顺滑弹匣I | Slick Mag I | weapon_mod-slick-mag-i-enhanced |
| 模组 | Magazine Mods | 豪华 | 顺滑弹匣II | Slick Mag II | weapon_mod-slick-mag-ii-deluxe |
| 模组 | Magazine Mods | 卓越 | 顺滑弹匣III | Slick Mag III | weapon_mod-slick-mag-iii-superior |
| 模组 | Magazine Mods | 卓越 |  | Speed Cylinder | weapon_mod-speed-cylinder-superior |
| 模组 | Magazine Mods | 豪华 |  | Speed Cylinder | weapon_mod-speed-cylinder-deluxe |
| 模组 | Magazine Mods | 强化 |  | Speed Cylinder | weapon_mod-speed-cylinder-enhanced |
| 模组 | Magazine Mods | 卓越 |  | Stability Cylinder | weapon_mod-stability-cylinder-superior |
| 模组 | Magazine Mods | 豪华 |  | Stability Cylinder | weapon_mod-stability-cylinder-deluxe |
| 模组 | Magazine Mods | 强化 |  | Stability Cylinder | weapon_mod-stability-cylinder-enhanced |
| 模组 | Magazine Mods | 卓越 | 稳定弹匣 | Stabilizing Mag | weapon_mod-stabilizing-mag-superior |
| 模组 | Magazine Mods | 豪华 | 稳定弹匣 | Stabilizing Mag | weapon_mod-stabilizing-mag-deluxe |
| 模组 | Magazine Mods | 强化 | 稳定弹匣 | Stabilizing Mag | weapon_mod-stabilizing-mag-enhanced |
| 模组 | Magazine Mods | 强化 | 稳固弹匣 | Steady Mag | weapon_mod-steady-mag-enhanced |
| 模组 | Magazine Mods | 卓越 | 稳固子弹 | Steady Rounds | weapon_mod-steady-rounds-superior |
| 模组 | Magazine Mods | 豪华 | 稳固子弹 | Steady Rounds | weapon_mod-steady-rounds-deluxe |
| 模组 | Magazine Mods | 强化 | 稳固子弹 | Steady Rounds | weapon_mod-steady-rounds-enhanced |
| 模组 | Magazine Mods | 卓越 | 锥形散热器 | Tapered Heat Sink | weapon_mod-tapered-heat-sink-superior |
| 模组 | Magazine Mods | 豪华 | 锥形散热器 | Tapered Heat Sink | weapon_mod-tapered-heat-sink-deluxe |
| 模组 | Magazine Mods | 强化 | 锥形散热器 | Tapered Heat Sink | weapon_mod-tapered-heat-sink-enhanced |
| 模组 | Magazine Mods | 强化 | 涡轮弹链 | Turbo Belt | weapon_mod-turbo-belt-enhanced |
| 模组 | Magazine Mods | 豪华 | 涡轮弹膛 | Turbo Chamber | weapon_mod-turbo-chamber-deluxe |
| 模组 | Magazine Mods | 强化 | 涡轮驱动 | Turbo Drive | weapon_mod-turbo-drive-enhanced |
| 模组 | Optic Mods | 卓越 | 精瞄镜片 | Accu-Sight Lens | weapon_mod-accu-sight-lens-superior |
| 模组 | Optic Mods | 强化 | 精瞄瞄具 | Accu-Sight Optic | weapon_mod-accu-sight-optic-enhanced |
| 模组 | Optic Mods | 豪华 | 清视镜片 | Clear-Eyed Lens | weapon_mod-clear-eyed-lens-deluxe |
| 模组 | Optic Mods | 豪华 | 冷峻警戒瞄准镜 | Cold-Vigilance Scope | weapon_mod-cold-vigilance-scope-deluxe |
| 模组 | Optic Mods | 卓越 | 暗视全息镜 | Darksight Holo | weapon_mod-darksight-holo-superior |
| 模组 | Optic Mods | 豪华 | 暗视全息镜 | Darksight Holo | weapon_mod-darksight-holo-deluxe |
| 模组 | Optic Mods | 豪华 | 暗视镜片 | Darksight Lens | weapon_mod-darksight-lens-deluxe |
| 模组 | Optic Mods | 卓越 | 暗视瞄具 | Darksight Optic | weapon_mod-darksight-optic-superior |
| 模组 | Optic Mods | 豪华 | 暗视瞄具 | Darksight Optic | weapon_mod-darksight-optic-deluxe |
| 模组 | Optic Mods | 卓越 | 暗视瞄准镜 | Darksight Scope | weapon_mod-darksight-scope-superior |
| 模组 | Optic Mods | 豪华 | 暗视瞄准镜 | Darksight Scope | weapon_mod-darksight-scope-deluxe |
| 模组 | Optic Mods | 卓越 | 暗视勘测者 | Darksight Surveyor | weapon_mod-darksight-surveyor-superior |
| 模组 | Optic Mods | 豪华 | 暗视勘测者 | Darksight Surveyor | weapon_mod-darksight-surveyor-deluxe |
| 模组 | Optic Mods | 卓越 | 决斗者镜片 | Duelist Lens | weapon_mod-duelist-lens-superior |
| 模组 | Optic Mods | 强化 | 远程瞄具 | Far Reach Optic | weapon_mod-far-reach-optic-enhanced |
| 模组 | Optic Mods | 卓越 | 高缩放瞄具 | Hi-Zoom Optic | weapon_mod-hi-zoom-optic-superior |
| 模组 | Optic Mods | 豪华 | 高缩放瞄具 | Hi-Zoom Optic | weapon_mod-hi-zoom-optic-deluxe |
| 模组 | Optic Mods | 强化 | 高缩放瞄具 | Hi-Zoom Optic | weapon_mod-hi-zoom-optic-enhanced |
| 模组 | Optic Mods | 强化 | 远程瞄准镜I | Long-Scope I | weapon_mod-long-scope-i-enhanced |
| 模组 | Optic Mods | 豪华 | 远程瞄准镜II | Long-Scope II | weapon_mod-long-scope-ii-deluxe |
| 模组 | Optic Mods | 卓越 | 远程瞄准镜III | Long-Scope III | weapon_mod-long-scope-iii-superior |
| 模组 | Optic Mods | 豪华 | 中距瞄具 | Mid-Sight Optic | weapon_mod-mid-sight-optic-deluxe |
| 模组 | Optic Mods | 豪华 | 视神经镜片 | Neuro-Optic Lens | weapon_mod-neuro-optic-lens-deluxe |
| 模组 | Optic Mods | 强化 | 瞄具1.4x I | Optic 1.4X I | weapon_mod-optic-1-4x-i-enhanced |
| 模组 | Optic Mods | 卓越 | 神谕镜片 | Oracle Lens | weapon_mod-oracle-lens-superior |
| 模组 | Optic Mods | 豪华 | 神谕镜片 | Oracle Lens | weapon_mod-oracle-lens-deluxe |
| 模组 | Optic Mods | 强化 | 神谕镜片 | Oracle Lens | weapon_mod-oracle-lens-enhanced |
| 模组 | Optic Mods | 强化 | 测距仪透镜 | Rangefinder Lens | weapon_mod-rangefinder-lens-enhanced |
| 模组 | Optic Mods | 强化 | 测距仪瞄具 | Rangefinder Optic | weapon_mod-rangefinder-optic-enhanced |
| 模组 | Optic Mods | 强化 | 测距仪瞄具1.3x I | Rangefinder Optic 1.3X I | weapon_mod-rangefinder-optic-1-3x-i-enhanced |
| 模组 | Optic Mods | 豪华 | 测距仪瞄具1.3x II | Rangefinder Optic 1.3X II | weapon_mod-rangefinder-optic-1-3x-ii-deluxe |
| 模组 | Optic Mods | 卓越 | 测距仪瞄具1.3x III | Rangefinder Optic 1.3X III | weapon_mod-rangefinder-optic-1-3x-iii-superior |
| 模组 | Optic Mods | 卓越 |  | Shortwave Optic Lens | weapon_mod-shortwave-optic-lens-superior |
| 模组 | Optic Mods | 卓越 | 短波侦察瞄具 | Shortwave Scout Optic | weapon_mod-shortwave-scout-optic-superior |
| 模组 | Optic Mods | 卓越 |  | SP Scope III | weapon_mod-sp-scope-iii-superior |
| 模组 | Optic Mods | 卓越 | 热能瞄具 | Thermal Optic | weapon_mod-thermal-optic-superior |
| 模组 | Optic Mods | 卓越 | 双镜瞄具 | Twinscope Optic | weapon_mod-twinscope-optic-superior |
| 模组 | Optic Mods | 豪华 | 双镜瞄具 | Twinscope Optic | weapon_mod-twinscope-optic-deluxe |
| 模组 | Optic Mods | 强化 | 双镜瞄具 | Twinscope Optic | weapon_mod-twinscope-optic-enhanced |
| 模组 | Optic Mods | 豪华 | 警戒镜片 | Vigilant Lens | weapon_mod-vigilant-lens-deluxe |
| 模组 | Shield Mods | 豪华 | 平衡护盾 | Balanced Shield | weapon_mod-balanced-shield-deluxe |
| 模组 | Shield Mods | 卓越 | 控场护盾 | Control Shield | weapon_mod-control-shield-superior |
| 模组 | Shield Mods | 豪华 | 控场护盾 | Control Shield | weapon_mod-control-shield-deluxe |
| 模组 | Shield Mods | 强化 | 控场护盾 | Control Shield | weapon_mod-control-shield-enhanced |
| 模组 | Shield Mods | 卓越 | 决斗者护盾 | Duelist Shield | weapon_mod-duelist-shield-superior |
| 模组 | Shield Mods | 豪华 | 决斗者护盾 | Duelist Shield | weapon_mod-duelist-shield-deluxe |
| 模组 | Shield Mods | 强化 | 决斗者护盾 | Duelist Shield | weapon_mod-duelist-shield-enhanced |
| 模组 | Stock Mods | 强化 | 悬臂枪托 | Cantilever Stock | weapon_mod-cantilever-stock-enhanced |
| 模组 | Stock Mods | 卓越 | 刚体枪托 | Rigidbody Stock | weapon_mod-rigidbody-stock-superior |
| 模组 | Stock Mods | 豪华 | 刚体枪托 | Rigidbody Stock | weapon_mod-rigidbody-stock-deluxe |
| 模组 | Stock Mods | 强化 | 刚体枪托 | Rigidbody Stock | weapon_mod-rigidbody-stock-enhanced |
| 模组 | Stock Mods | 豪华 | 万能枪托 | Versatile Stock | weapon_mod-versatile-stock-deluxe |
