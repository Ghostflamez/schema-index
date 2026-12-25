# 架构设计（v2.0）：前后端分离与机器学习模块

> 主代理编写，2026-12-25。本文中的决定均已由用户确认（见文末"用户决定记录"）。接口细节以 `docs/ML_API.md`（主程序 ↔ 机器学习模块）和本文第 5 节（浏览器 ↔ 主程序）为准。

## 1. 目标

- 把纯静态网页重构为**前端 + 主程序后端 + 机器学习模块**三部分。
- 支持两种部署方式，使用同一份代码，用配置 `MODE=cloud|local` 区分：
  - **云端版**：托管在云服务器上，需要注册账号。每个用户确认过的识图样本经过安全过滤后，汇总训练一个公共模型。每 30 分钟检查一次并重训练，考试成绩不变差才发布新模型。后台保存每次重训练的日志。
  - **本地版**：Windows 便携包，解压后双击即可使用，不需要安装任何东西。只用本机数据训练本机模型，不与任何外部服务器通信。
- **机器学习模块与主程序解耦**：两者只通过 `docs/ML_API.md` 定义的 HTTP 接口通信，可以由两个子代理并行开发。
- **识别在浏览器里完成**：浏览器下载最新模型，用 TensorFlow.js 在本机识别，截图不离开设备。只有用户确认识别结果后，才上传格子小图（64×64 灰度）和标签。
- **轻量化**：
  - 主程序后端零 npm 运行时依赖，只用 Node 22 自带的 `node:http`、`node:sqlite`、`node:crypto`。
  - 机器学习模块只依赖 NumPy 和 Pillow，神经网络手写（不用 PyTorch 或 TensorFlow）。
- **兼容静态模式**：没有后端时（例如直接用静态服务器打开 `web/`），前端仍按 v1.7.1 的方式完整工作：本地存储，使用手工特征识别。

## 2. 目录结构

```
web/                 前端（现有 index.html、src/、assets/、data/、sw.js、manifest 等整体迁入）
  src/api/           后端适配层：static / local / cloud 三种实现，接口一致
  src/recognize/     识别；新增 model.js（模型提供者接口，见 5.6）
  vendor/            本地版使用的第三方前端库（tfjs、tesseract、字体），云端版走 CDN
server/              Node.js 主程序后端（零运行时依赖）
  src/               http 路由、鉴权、许可、清单同步、样本中转、模型分发、管理接口、ML 客户端
  test/
  mock-ml/           按 ML_API.md 编写的模拟机器学习服务（主程序轨道开发和测试用）
ml/                  Python 机器学习模块（依赖 numpy、pillow）
  marathon_ml/       nn/（手写网络层）、data/、filter/、train/、evaluate/、export/、service.py、scheduler.py
  models/initial/    随项目附带的初始模型（预训练权重，几百 KB）
  eval/              固定的考试集（黄金标注）
  tests/
contracts/           接口契约的示例 JSON（examples/*.json），两个轨道都必须通过这些示例的契约测试
tools/               现有数据管线（不变）
deploy/
  docker/            Dockerfile.server、Dockerfile.ml、compose.yml、Caddyfile 示例
  portable/          Windows 便携包打包脚本
docs/
```

迁移规则：`index.html`、`src/`、`assets/`、`data/`、`sw.js`、`manifest.webmanifest`、图标等前端文件整体移入 `web/`，内部相对路径保持不变。`tests/` 中的前端测试移到 `web/test/`（或保留在 `tests/` 但改用新路径，由实现方决定并在 README 说明）。`tools/` 的输出路径改为 `web/data/`。

## 3. 组件与数据流

```
┌──────────── 浏览器（web/）────────────┐
│ 界面 · 本地存储（离线优先）            │
│ 识别：切格子 → 稀有度 → OCR 区块        │
│       → 手工特征 + 模型嵌入 + 本地模板  │
│ 确认 → 本地样本 → 上传队列             │
└───────────────┬───────────────────────┘
                │ /api/v1/*（第 5 节）
┌───────────────▼───────────────────────┐
│ 主程序 server/（Node）                  │
│ 账号 · 许可签署 · 清单同步 · 样本中转     │
│ 模型分发（代理 ML 的模型文件）· 管理接口   │
│ SQLite: server.db                      │
└───────────────┬───────────────────────┘
                │ ML_API（仅本机或内网，共享密钥）
┌───────────────▼───────────────────────┐
│ 机器学习 ml/（Python）                  │
│ 安全过滤 → 样本库 → 定时训练 → 考试      │
│ → 发布（TF.js 格式 + 参考嵌入库）→ 日志   │
│ SQLite: ml.db · 模型文件目录             │
└───────────────────────────────────────┘
```

- 主程序负责"人"：账号、许可、用户数据、上传配额。机器学习模块负责"数据和模型"：过滤、训练、评估、发布。
- 机器学习模块只看到匿名的用户标识 `userHash`（HMAC(服务器密钥, 用户 id)），看不到用户名。
- 物品目录（`web/data/app-data.json` 和 `web/data/icons/`）由机器学习模块通过配置 `CATALOG_DIR` 只读访问。

## 4. 运行模式

| 项目 | 云端 `MODE=cloud` | 本地 `MODE=local` |
|---|---|---|
| 账号 | 必须注册：用户名#四位数字 + PIN | 无账号，使用唯一的本机用户 |
| 用户许可 | 必须阅读并签署，版本更新后要重新签署 | 不需要（首次启动时显示一次说明：数据只在本机） |
| 拥有清单 | 本地优先，联网时同步到服务器 | 存在本机服务器（浏览器本地存储仍保留） |
| 样本 | 上传 → 安全过滤 → 公共训练 | 存在本机 → 本机训练（只做基础校验，不做跨用户共识过滤） |
| 训练触发 | 每 30 分钟检查一次，有新的已接受样本才训练 | 新增已接受样本 ≥ 20 条时，或手动点"立即训练" |
| 发布门槛 | 考试成绩不低于当前版本才发布 | 同左 |
| 对外网络 | 浏览器可从 CDN 加载 tfjs、tesseract | 不访问任何外部网址，所有前端库从 `web/vendor/` 加载 |
| 端口 | 由部署配置决定，前面加反向代理提供 HTTPS | 默认 127.0.0.1:8730（避开 8000）；ML 服务 127.0.0.1:8731 |

## 5. 浏览器 ↔ 主程序 API（/api/v1）

通用约定：
- JSON 格式，UTF-8 编码。
- 错误格式为 `{error:{code,message}}`，`code` 取值：`bad_request`、`unauthorized`、`license_required`、`rate_limited`、`not_found`、`conflict`、`unavailable`。
- 鉴权方式：`Authorization: Bearer <token>`。本地模式不需要鉴权，但只监听 127.0.0.1。

### 5.1 健康与配置

`GET /api/v1/config` → `{mode:"cloud"|"local", version, license:{version}|null, features:{sync,upload,model}}`

前端启动时调用它来选择适配器。请求失败时使用静态模式。

### 5.2 账号（仅云端）

- `POST /register`，请求 `{username, pin, licenseVersion, accepted:true}`，返回 `{id:"名字#1234", token}`。
  - 用户名规则：2–16 个字符，允许中文、英文、数字和下划线，前后空格会被去掉。
  - `#` 后的四位数字由服务器从 0001–9999 中随机分配，同一用户名下不重复。同一用户名的编号用尽时返回 `conflict`。
  - PIN 必须是 4 位数字，用 scrypt 加独立盐值存储。
  - `licenseVersion` 必须等于当前许可版本，并且 `accepted` 为 true。
- 令牌：32 字节随机数，用 base64url 编码，服务器只保存它的 SHA-256。每个账号最多保留 10 个设备令牌，超出时淘汰最久未使用的。
- `POST /recover`，请求 `{id, pin}`，返回新令牌，用于在新设备上恢复账号。
  - 防爆破：同一账号连续失败 5 次锁定 15 分钟；24 小时内累计失败 20 次锁定 24 小时。另有按 IP 的限速（每分钟 10 次）。
  - 被锁定或 PIN 错误时，统一返回 `unauthorized`，并附带 `retryAfter` 秒数，不泄露账号是否存在。
- `GET /me` → `{id, createdAt, license:{signedVersion, signedAt, current}}`
- `POST /me/pin`，请求 `{oldPin, newPin}`。
- `POST /me/logout`：注销当前令牌。`POST /me/logout-all`：注销全部令牌。
- `DELETE /me`，请求 `{pin}`：删除账号、拥有清单和该用户的样本；同时通知 ML 模块清除该用户的样本（`DELETE /v1/users/{userHash}`）。已经训练进模型权重的部分无法逐条撤回，许可中会说明这一点。

### 5.3 用户许可

- `GET /license` → `{version, title, body(markdown), updatedAt}`。正文来自 `server/license/USER_LICENSE.<version>.md`，草稿见 `docs/legal/USER_LICENSE_DRAFT.md`。
- `POST /license/sign`，请求 `{version}`。服务器记录签署版本、时间、正文的 SHA-256、IP 的哈希和 User-Agent。
- 用户签署的版本低于当前版本时：上传样本和同步返回 `license_required`；浏览模型和下载模型不受影响。
- 前端签署界面：
  - 全文可滚动，滚动到底部后才能勾选"我已阅读并同意"。
  - 页面明确列出"你的确认结果（格子小图和物品标签）会被用于训练公共识别模型"。
  - 不同意就不能注册。已有用户拒绝新版许可时，可以继续以只读方式使用本地功能，也可以删除账号。

### 5.4 拥有清单同步

- 本地优先：所有修改都先写入 localStorage，界面立即生效，再放进同步队列。
- `GET /collection` → `{rev, state, updatedAt}`。`state` 的结构与前端 `schema-index:v1` 的用户数据部分一致（owned、legacy、自定义名称、植入物属性覆盖等）。每个键带有最后修改时间。
- `POST /collection/ops`，请求 `{baseRev, ops:[{key, path, value|null, at}]}`。服务器按键做"最后写入者胜"合并，返回 `{rev, state}`。
- 首次登录时，如果本地已有数据，让用户选择"合并"（默认）或"以服务器为准"。
- 离线时排队，恢复联网后自动重试。界面显示同步状态：已同步、同步中、离线、需要签署许可。

### 5.5 样本上传与撤销

- `POST /samples`，请求 `{batchId, samples:[{clientId, gray(base64，4096 字节), id, en, scope, shape, source, rarity, free, ts}]}`。
  - 每批最多 200 条；每人每天最多 3000 条。
  - 返回 `{batchId, accepted:n, queued:n}`。主程序只做格式校验，然后保存并转发给 ML。
  - ML 的过滤结论异步回写，可以通过 `GET /samples/stats` 查看：`{total, accepted, quarantined, rejected}`。
- `DELETE /samples/batch/{batchId}`：撤销标记时调用。主程序删除这批样本，并转发 `DELETE /v1/samples` 给 ML。
- 前端在 v1.7.1 的"标记 → 写本地样本"之后，再把样本放进上传队列。撤销标记时，没上传的从队列中移除，已上传的调用删除接口。
- 本地模式下这些接口同样可用，只是数据不离开本机。

### 5.6 模型分发

- `GET /model/current` → ML 的模型清单（见 ML_API 第 4 节），其中的文件 URL 改写为 `/api/v1/model/files/{version}/{name}`。
- `GET /model/files/{version}/{name}`：主程序代理 ML 的文件，并加上 `Cache-Control: public, max-age=31536000, immutable`（版本号不同，文件路径就不同）。
- 前端：
  - 启动时和每 30 分钟检查一次 `/model/current`。版本有变化时下载新模型，缓存在 IndexedDB 中，并记住版本号。
  - 识别时通过 `web/src/recognize/model.js` 的模型提供者接口取得嵌入：

    ```js
    // 模型提供者接口（主程序轨道实现；静态模式下 available() 返回 false）
    export interface ModelProvider {
      available(): Promise<boolean>
      version(): string | null
      embed(grays: Uint8Array[]): Promise<Float32Array[]>  // 每张 64×64 灰度图 → 嵌入向量（已 L2 归一化）
      gallery(): Promise<{ key: string, en: string, vec: Float32Array }[]>  // 参考嵌入（按同名组 en）；区块范围由前端按当前物品目录筛选，模型不含分类信息（ML_API v1.1）
    }
    ```

  - 打分融合：`score = w·cos(模型嵌入, 参考嵌入) + (1-w)·手工特征分`。w 取模型清单中的 `fusion.weight`，由 ML 根据考试结果给出，默认 0.5。
  - 判为高置信度需要同时满足三点：手工特征和模型给出的第一名一致；融合分 ≥ `fusion.high`；领先第二名 ≥ `fusion.margin`。本地模板命中规则不变。
  - 模型不可用时，完全退回 v1.7.1 的行为。

### 5.7 管理与日志（仅云端）

- 用环境变量 `ADMIN_TOKEN` 鉴权。
- `GET /admin/runs?limit=50`：代理 ML 的 `/v1/runs`。
- `GET /admin/stats`：用户数，以及当日上传、接受、隔离、拒绝的样本数。
- `POST /admin/train`：手动触发训练。
- `POST /admin/users/{id}/ban`：封禁用户，并通知 ML 把该用户的样本全部隔离。
- `server/admin/index.html`：只读的管理页，用表格展示每次训练的结果和指标趋势。

## 6. 安全与隐私

- 截图本身永不上传，只上传确认后的 64×64 灰度格子和标签。
- 主程序日志：使用访问日志时，IP 只保存截断后的哈希；不记录令牌和 PIN。
- ML 服务只监听本机或内网，请求必须带 `X-ML-Key`（共享密钥）。
- 请求体大小上限 1 MB；对 JSON 的字段类型和长度做严格校验。
- 云端版必须由反向代理（Caddy 示例）提供 HTTPS；主程序设置安全响应头（CSP、`X-Content-Type-Options`、`Referrer-Policy`）。
- 安全过滤的规则见 ML_API 第 3 节。

## 7. 部署

- **云端**：`deploy/docker/compose.yml` 包含 server、ml，以及可选的 caddy，数据卷挂载 `server.db`、`ml.db` 和模型目录。环境变量有 `MODE=cloud`、`ML_URL`、`ML_KEY`、`USER_HASH_SECRET`、`ADMIN_TOKEN`、`TRAIN_INTERVAL_MIN=30`。
- **本地便携包（Windows x64）**：`deploy/portable/build.ps1` 负责打包，产出 `SchemaIndex-portable-win64.zip`。
  - 包内有：官方 Node 22 便携版（node.exe）、Python 3.11 嵌入版、NumPy 和 Pillow 的 wheel、`web/`（含 `vendor/` 下的 tfjs、tesseract 和字体）、`server/`、`ml/`、`启动.bat`。
  - 双击 `启动.bat` 后：
    1. 启动 ML（127.0.0.1:8731）和主程序（127.0.0.1:8730）。
    2. 打开浏览器访问 `http://127.0.0.1:8730/`。
    3. 窗口关闭时停止两个进程。
  - 数据都保存在包内的 `userdata/` 目录。
  - 目标体积不超过 150 MB（解压后）。
- **开发**：`node server/src/main.js --mode local`，加上 `python -m marathon_ml serve`。只开发前端时，仍然可以用任意静态服务器打开 `web/`。

## 8. 开发分工（两条并行轨道）

| 轨道 | 负责范围 | 不得修改 |
|---|---|---|
| **main**（主程序） | `web/` 的迁移和改造、`server/`、`server/mock-ml/`、`deploy/`、前端的注册、许可、同步、上传、模型提供者接口和打分融合、README | `ml/` |
| **ml**（机器学习） | `ml/` 全部内容：手写网络、数据增强、安全过滤、训练、考试、导出、调度、日志、HTTP 服务、初始模型 | `ml/` 以外的任何文件（只读 `web/data/`；目录迁移完成前读取根目录的 `data/`，路径通过配置传入） |
| 主代理 | `docs/`、`contracts/`、用户许可文本、第三方声明、验收、联调 | — |

两条轨道都必须让 `contracts/examples/` 中的示例通过契约测试：main 用于测试 mock-ml 和 ML 客户端，ml 用于测试自己的服务。轨道完成后，由主代理进行联调验收。

## 9. 用户决定记录（2026-12-25）

- 技术栈：主程序用 Node.js，机器学习用 Python。
- 推理：在浏览器里完成。
- 上传：只上传确认后的格子小图。
- 账号：用户名#四位数字，数字由服务器随机分配；另设 4 位 PIN 用于换设备；平时依靠浏览器令牌登录。
- 拥有清单：存服务器，跨设备同步。
- 发布：考试成绩不变差才发布。
- 本地部署：轻量化、注重可用性、尽量减少环境依赖，做成便携包，解压后双击即用。
- 训练框架：纯 NumPy 手写。
- 浏览器推理：使用 TensorFlow.js（v1.8 规划时的决定沿用）。
- 初始权重：随项目附带预训练权重。
- 本地版：只训练本机模型。
