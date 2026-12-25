# 机器学习模块接口契约（ML_API v1.1）

> 示例说明：`contracts/examples/samples.response.json` 是本地模式的响应；云端模式下规则 5 与全库比较，第一条合成样本最像 Hacker Surge，因此被隔离，见 `samples.response.cloud.json`。

> v1.1（2026-12-25）：模型与分类解耦：gallery 去掉 scope；catalogHash 只计算外观相关内容；新增目录刷新和 trigger `catalog`；过滤规则不再依赖分类。

> 主代理编写，2026-12-25。这是主程序（server/）与机器学习模块（ml/）之间**唯一**的耦合点。任何一方要改动本文件，都必须先经过主代理同意。示例 JSON 放在 `contracts/examples/`，两条轨道都必须通过这些示例的契约测试。

## 1. 通用约定

- 基础地址：由配置 `ML_URL` 指定，例如 `http://127.0.0.1:8731`。所有路径都以 `/v1` 开头。
- 鉴权：每个请求都必须带请求头 `X-ML-Key: <共享密钥>`（`/v1/health` 除外）。密钥错误时返回 401。
- 数据格式：JSON，UTF-8 编码。二进制数据用标准 base64 编码。
- 错误格式：`{"error":{"code":"bad_request|unauthorized|not_found|conflict|busy|internal","message":"..."}}`。
- 时间一律使用 ISO 8601 UTC 字符串，例如 `"2026-12-25T07:30:00Z"`。
- 幂等：样本以 `sampleId` 去重，重复提交返回原来的结论。
- 启动参数（环境变量或命令行均可）：

| 参数 | 含义 | 默认值 |
|---|---|---|
| `ML_MODE` | `cloud` 或 `local` | — |
| `ML_KEY` | 共享密钥 | — |
| `ML_DATA_DIR` | 数据目录，存放 ml.db、模型和日志 | — |
| `CATALOG_DIR` | 物品目录，只读，内含 app-data.json 和 icons/ | — |
| `TRAIN_INTERVAL_MIN` | 训练检查间隔（分钟） | 30 |
| `LOCAL_TRAIN_MIN_NEW` | 本地模式触发训练所需的新样本数 | 20 |
| `HOST` | 监听地址 | 127.0.0.1 |
| `PORT` | 端口 | 8731 |

## 2. 接口

### 2.1 `GET /v1/health`

```json
{"status":"ok","mode":"cloud","modelVersion":"2026.12.25-0730","training":false,"samples":{"accepted":1200,"quarantined":35}}
```

### 2.2 `POST /v1/samples`：样本入库（同步执行安全过滤）

请求：

```json
{
  "samples": [
    {
      "sampleId": "srv-9f2c…",
      "userHash": "u-3b7a…",
      "batchId": "b-…",
      "gray": "<base64，4096 字节，64×64 行优先，0–255>",
      "label": {"id": "implant-leg-overdrive-deluxe", "en": "Overdrive", "scope": "implant/Leg", "shape": "wide"},
      "source": "auto|candidate|manual",
      "rarity": "Deluxe",
      "free": false,
      "ts": "2026-12-25T07:21:03Z"
    }
  ]
}
```

- 每次最多 500 条。

响应：与请求的样本逐条对应。

```json
{"results":[{"sampleId":"srv-9f2c…","status":"accepted|quarantined|rejected","reasons":["blank_image"]}]}
```

### 2.3 `DELETE /v1/samples`

请求 `{"sampleIds":["…"]}` 或 `{"batchId":"b-…"}`，响应 `{"deleted":n}`。

被删除的样本不再参加以后的训练；已经训练进模型的部分不追溯。

### 2.4 `DELETE /v1/users/{userHash}`：删除该用户的全部样本

响应 `{"deleted":n}`。

### 2.5 `POST /v1/users/{userHash}/quarantine`：封禁时隔离该用户的全部样本

响应 `{"quarantined":n}`。

### 2.6 `POST /v1/train`：手动触发训练

请求 `{"reason":"manual"}`，响应 `{"runId":"r-…"}`。如果正在训练，返回 409 `busy`。

### 2.7 `GET /v1/runs?limit=50` 与 `GET /v1/runs/{runId}`：训练日志

```json
{
  "runId": "r-20261225-0730",
  "trigger": "schedule|manual|local_threshold|pretrain|catalog",
  "startedAt": "…", "finishedAt": "…", "durationSec": 84.2,
  "status": "published|rejected|skipped|failed",
  "reason": "no_new_samples | worse_than_current | …",
  "data": {"accepted": 1200, "new": 140, "quarantined": 35, "trainSamples": 9800, "synthetic": 8000},
  "baseVersion": "2026.12.25-0700",
  "candidateVersion": "2026.12.25-0730",
  "metrics": {
    "candidate": {"top1": 0.91, "top3": 0.98, "byCategory": {"weapon_mod": 0.86, "implant": 0.99}, "highPrecision": 0.995, "highCoverage": 0.62, "evalSize": 420},
    "current":   {"top1": 0.89, "top3": 0.97, "byCategory": {}, "highPrecision": 0.993, "highCoverage": 0.58, "evalSize": 420}
  },
  "publishedVersion": "2026.12.25-0730",
  "error": null
}
```

- 日志同时追加写入 `ML_DATA_DIR/logs/runs.jsonl`，并保存在 ml.db 中。
- 每次检查都要写一条日志，没有新样本时也写，状态为 `skipped`。

### 2.8 `GET /v1/models/current`：模型清单

```json
{
  "version": "2026.12.25-0730",
  "createdAt": "…",
  "format": "tfjs-layers",
  "input": {"width": 64, "height": 64, "channels": 1, "normalize": "x/255"},
  "embeddingDim": 64,
  "files": {"model": "model.json", "weights": "weights.bin", "gallery": "gallery.bin", "galleryIndex": "gallery.json"},
  "fusion": {"weight": 0.6, "high": 0.82, "margin": 0.12},
  "metrics": {"top1": 0.91, "top3": 0.98, "evalSize": 420},
  "catalogHash": "sha256:…"
}
```

### 2.9 `GET /v1/models/{version}/{name}`：模型文件

`name` 只能是清单 `files` 中列出的文件名，其他名字返回 404。

### 2.10 `GET /v1/stats`

```json
{"samples":{"accepted":…,"quarantined":…,"rejected":…,"byUser":{"top":[["u-…",n]]}},"models":{"current":"…","history":[…]}}
```

## 3. 安全过滤（`POST /v1/samples` 内同步执行，云端模式下全部启用）

按顺序判定，任何一条命中都返回对应的 reason：

1. **格式**：`gray` 必须正好是 4096 字节；`label.id` 必须存在于物品目录中；`label.en`、`shape` 必须与该 id 的英文名和格子形状一致（植入物为 wide，模组为 square，其余按目录）。`label.scope` 只作为参考信息记录，不做校验（分类由前端决定，ML 不依赖分类，见第 4 节"职责边界"）。不满足时 `rejected`，reason 为 `bad_format`、`unknown_id` 或 `label_mismatch`。
2. **图像质量**：标准差 < 6（空白图）、95% 以上像素饱和、或者均值超出 [8, 240] 时 `rejected`，reason 为 `blank_image` 或 `bad_exposure`。
3. **去重**：用 64 位感知哈希 dHash。同一用户的同一标签下已经有汉明距离 ≤ 3 的样本时 `rejected`，reason 为 `duplicate`。
4. **配额**：同一 `userHash` 每天超过 3000 条时 `rejected`，reason 为 `rate_limited`。
5. **标签可信度**：用当前模型（没有模型时用手工特征）计算样本与标签参考图的相似度 s_label，以及与全部其他同名组的最高相似度 s_other（不按分类限定范围）。如果 `s_other - s_label > 0.15`，判为 `quarantined`，reason 为 `label_doubt`。
6. **用户信誉**：某个用户最近 200 条样本中，rejected 加 quarantined 的比例超过 30% 时，该用户的新样本一律 `quarantined`，reason 为 `low_trust`。
7. 其余样本 `accepted`。

**隔离样本的晋升**：有 ≥ 2 个不同用户提交了 dHash 距离 ≤ 6 的相似图，并且标签相同时，隔离样本自动晋升为 accepted。每次训练前执行一次晋升。

**本地模式**：只执行第 1–3 条（不做配额、标签可信度和信誉判断，因为数据都是用户自己的）。

## 4. 模型与训练（机器学习轨道的实现要求）

- **任务**：度量学习，只负责判断物品种类（同名组，按英文名 en 区分）。稀有度和区块由前端规则判断。
- **职责边界（用户 2026-12-25 确认）**：模型只根据外观判断"像哪一组同名物品"，**不记录、也不使用物品的类别和子类**。区块范围内有哪些候选，完全由前端按当前物品目录决定。因此调整物品分类不需要改动模型，也不会产生新版本。
- **catalogHash**：只对与外观相关的目录内容计算哈希，即全部物品的 id、英文名、格子形状（shape，影响参考图预处理）和图标文件内容，按 id 排序，**不包含** cat、sub 等分类字段。
- **目录刷新**：catalogHash 变化（新增或删除物品、图标变化）时，不重训，用当前权重为新增的参考图标计算嵌入，删除已不存在的组，然后以新版本号发布，trigger 记为 `catalog`。这类发布不受考试门槛限制，但日志中要记录新旧成绩；如果成绩下降超过 0.01，要在 reason 中注明。服务启动时和每次调度检查时都要检测 catalogHash。目录刷新日志的 reason 取值：`catalog_refresh`（正常刷新）、`catalog_unchanged`（手动刷新时目录没有变化）、`catalog_refresh_drop_<指标名>`（top1、top3 或 highPrecision 下降超过 0.01，但仍然发布）。目录刷新不计入新增样本，也不计入"每 10 次发布做一次完整重训"的周期。CLI：`python -m marathon_ml refresh-catalog [--initial]`。
- **网络**（纯 NumPy 手写，包括前向、反向传播和优化器）：
  - 输入 64×64×1。
  - 三个卷积块，通道数 16 → 32 → 64，3×3 卷积，每块后接 ReLU 和 2×2 最大池化。
  - 全局平均池化 → 全连接 64 → L2 归一化，得到嵌入向量。
  - 实现可以调整，但必须满足：前端 TF.js 能加载；参数量 ≤ 300k；单张推理在浏览器中 < 5 ms。
- **损失**：采用归一化 softmax 或代理（proxy）类损失，每个同名组一个可学习的代理向量，加缩放系数和间隔。
- **优化器**：Adam。
- **必须带梯度校验单元测试**：各层的数值梯度与解析梯度的相对误差 < 1e-4。
- **训练数据**：
  - 合成数据：对每个物品的参考图标做数据增强，包括随机平移、缩放（±15%）、亮度和对比度扰动、高斯噪声、模糊；随机遮挡左上角色块区和左下角 × 区；把背景合成为截图里的底色；裁剪规则与前端的 64×64 样本保持一致（见 `web/src/recognize/match.js` 中的样本裁剪函数，ML 轨道需要用 Python 复刻，并以 ref 截图做一致性测试）。
  - 已接受的用户样本：来源权重为 manual 1.0、candidate 0.8、auto 0.3（auto 是模型自己认出的结果，权重低，避免强化自身的错误）。
- **考试集（固定，所有版本都在同一份上比较）**：
  1. `ml/eval/golden.jsonl`：从 ref 截图中切出的格子与人工标注，由主代理维护。初始只有腿部植入物；武器模组的标注等用户校对后再补充。
  2. 留出集：按 `hash(sampleId) % 10 == 0` 取出的已接受样本中，来源为 manual 或 candidate 的部分。这些样本永不参加训练。
  3. 合成留出集：用固定随机种子生成，每个同名组 3 张。
  - 每次考试都同时重新测当前版本和候选版本。
  - 指标包括：top1、top3、按类别的 top1、高置信度精确率、高置信度覆盖率。高置信度按清单中的 fusion 参数计算。
- **发布规则**：候选版本的 top1 ≥ 当前版本，并且高置信度精确率 ≥ 当前版本 - 0.002，才发布；否则 `rejected`。首次发布（没有当前版本）时直接发布。
- **调度**：
  - 云端：每 `TRAIN_INTERVAL_MIN` 分钟检查一次。有新的已接受样本，从当前权重开始微调；否则记一条 `skipped`。catalogHash 变化时，先按下文"目录刷新"处理。
  - 本地：新增已接受样本达到 `LOCAL_TRAIN_MIN_NEW` 条时触发，也可以手动触发。
  - 每 10 次发布做一次完整重训（从初始权重开始），防止漂移。
  - 同一时间只能有一个训练在运行。
- **导出**：
  - TF.js layers 格式（`model.json` 加 `weights.bin`），由 Python 直接写出，不依赖 TensorFlow。
  - `gallery.bin`：float32 的 N×D 矩阵，存放每个同名组的参考嵌入，包括参考图标的嵌入，以及该组用户样本嵌入的均值（如果有）。每组最多 4 个原型。
  - `gallery.json`：`[{key, en, shape, count}]`，与 gallery.bin 的行一一对应。**不含分类字段**（v1.1 起移除 `scope`；前端如果读到旧文件中的 scope，一律忽略）。
  - **一致性测试**：导出时附带 `golden-io.json`（5 个输入及对应的 NumPy 输出嵌入），前端测试用 TF.js 加载后比较，误差 < 1e-4。
- **初始模型**：
  - `python -m marathon_ml pretrain` 只用合成数据加 golden 训练，产物提交到 `ml/models/initial/`。
  - 服务启动时，如果数据目录中没有模型，就复制初始模型并发布为第一个版本，trigger 记为 `pretrain`。
- **性能**：在普通 4 核 CPU 上，一次微调（≤ 2 万样本）应在 10 分钟内完成。训练放在独立线程或子进程中运行，不阻塞 HTTP 服务。

## 5. 契约测试示例（contracts/examples/）

主代理提供以下示例：
- `samples.request.json` 与 `samples.response.json`（第二条为全灰空白图，必须被拒绝，reason 为 blank_image）
- `runs.response.json`（`GET /v1/runs` 的响应格式为 `{"runs":[…]}`）
- `model.manifest.json`
- `error.unauthorized.json`

两条轨道都必须验证：自己产出或消费的 JSON 与这些示例的结构一致，字段名、类型、枚举值都要对上。
