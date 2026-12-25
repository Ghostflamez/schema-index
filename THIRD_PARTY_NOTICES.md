# 第三方内容声明 / Third-Party Notices

本项目的 `LICENSE`（MITNC-1.1）**只适用于本项目作者拥有或有权授权的内容**：应用源代码、样式、文档、测试、工具脚本，以及 `assets/` 中的自绘图形。

以下内容**不在** `LICENSE` 的授权范围内，版权仍归各自权利人所有：

| 内容 | 位置 | 权利人 / 来源 |
|---|---|---|
| 《Marathon》游戏名称、物品名称、物品效果文本、游戏数据 | `web/data/items.json`、`web/data/default-unlocked.json`、`web/data/app-data.json` | Bungie, Inc. |
| 像素分类图标（据游戏 UI 分类图标的截图描摹重绘） | `web/assets/category-pixel/` | 图形设计源自 Bungie, Inc. 的《Marathon》游戏界面 |
| 游戏界面截图（仅作设计参考） | `ref/` | Bungie, Inc. |
| 物品图标 | `web/data/icons/` | Bungie, Inc.；由 [Marathon Fandom Wiki](https://marathonthegame.fandom.com/) 社区整理上传 |
| 方案清单、稀有度等社区整理信息 | `web/data/` 内 | Marathon Fandom Wiki 社区（Fandom 文本内容通常采用 CC BY-SA 许可） |
| 中英文本对照、游戏数据解析、植入物属性 | `web/data/` 内（含 `web/data/implant-stats.json`） | [marathon.uesc.top](https://marathon.uesc.top/) 及其仓库 |
| 补充英文效果文本、部分植入物属性（第 2 赛季旧数据，标“待核对”） | `web/data/` 内（含 `web/data/implant-stats.json`） | [MarathonDB](https://marathondb.gg/) |
| 网页字体 Archivo、Inter、JetBrains Mono | 在线版运行时从 Google Fonts 加载；本地便携包内附带 `web/vendor/` 中的字体文件（来自 Fontsource） | 各字体作者，SIL Open Font License 1.1 |
| 截图识别 OCR：Tesseract.js、tesseract.js-core 及 tessdata_fast 模型（chi_sim、eng） | 在线版首次使用时从 jsDelivr 按需加载；本地便携包内附带于 `web/vendor/` | Tesseract.js 贡献者，Apache License 2.0；tessdata 模型为 Google/Tesseract OCR 项目，Apache License 2.0 |
| TensorFlow.js（浏览器端模型推理） | 在线版从 jsDelivr 按需加载；本地便携包内附带 `web/vendor/tf.es2017.min.js` | Google LLC 及 TensorFlow.js 贡献者，Apache License 2.0 |
| Node.js 运行时（node.exe） | 仅随 Windows 便携包分发，不在仓库中 | OpenJS Foundation 及 Node.js 贡献者，MIT License（含其捆绑组件的各自许可，见 Node.js 发行包的 LICENSE） |
| Python 嵌入式发行版 | 仅随 Windows 便携包分发，不在仓库中 | Python Software Foundation，PSF License Agreement |
| NumPy | 仅随 Windows 便携包分发（wheel），不在仓库中 | NumPy 开发者，BSD 3-Clause License（wheel 内捆绑的 OpenBLAS 等组件适用各自许可） |
| Pillow | 仅随 Windows 便携包分发（wheel），不在仓库中 | Jeffrey A. Clark 及贡献者，MIT-CMU（HPND）License（wheel 内捆绑的图像库适用各自许可） |

分发 Windows 便携包时，请同时附上本文件；各第三方组件的完整许可文本随其发行包或 wheel 一并保留。

本项目是非官方粉丝工具，与 Bungie, Inc. 无关联。Marathon 是 Bungie, Inc. 的商标。

`web/data/overrides.json` 中的人工校订（中文名、旧物品标记）由本项目作者整理，按 `LICENSE` 授权；其中引用的物品名称仍属上表权利人。
