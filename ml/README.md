# SCHEMA//INDEX · ML_API v1.1

独立的 Python 3.11 服务。只接收主程序转发的 64×64 灰度格子和匿名标签。运行时只读物品目录，写入自己的 SQLite、模型与日志，不访问外网。网页端负责格子定位、稀有度、区块和最终融合。

## 启动与验证

在仓库根目录打开 PowerShell。下列命令从 `ml/` 运行。生产部署应通过环境注入与主程序相同的随机密钥。

```powershell
Set-Location ml
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:ML_MODE = 'local'
$env:ML_KEY = 'replace-with-shared-secret'
$env:ML_DATA_DIR = "$PWD\runtime"
$env:CATALOG_DIR = (Resolve-Path ..\web\data).Path
python -m marathon_ml serve
```

用 Ctrl+C 关闭。首次启动会复制随附模型到数据目录，注册版本，写入 trigger 为 `pretrain` 的日志。已有模型时直接恢复。HTTP 只提供内部 `/v1` 接口，除 `GET /v1/health` 外所有请求都须携带 `X-ML-Key`。完整请求字段见 [ML_API.md](../docs/ML_API.md)。

| 变量 | 默认值及用法 |
|---|---|
| ML_MODE | 优先读取 ML_MODE，再取 MODE，缺省 local。cloud 开启全部过滤 |
| ML_KEY | 服务必填，非空可打印 ASCII，CLI 训练和考试无需密钥 |
| ML_DATA_DIR | 默认 ml/runtime，存放 ml.db、train.lock、logs/runs.jsonl、models/版本号。云端与本地应使用不同目录 |
| CATALOG_DIR | 包含 app-data.json 和 icons/ 的只读目录。未传时依次查找 web/data、data |
| TRAIN_INTERVAL_MIN | 云端检查间隔，默认 30 分钟 |
| LOCAL_TRAIN_MIN_NEW | 本地新增已接受数阈值，默认 20 |
| HOST、PORT | 默认 127.0.0.1、8731。本地只允许回环地址。云端限内网使用 |

```powershell
python -m marathon_ml eval
python -m marathon_ml refresh-catalog
python -m marathon_ml refresh-catalog --initial
python -m marathon_ml train
python -m unittest discover -s tests -v
python tools/fixtures.py
python tools/report.py
python tools/benchmark.py
python tools/rule5.py
```

- `eval` 读取已发布模型，无发布记录时使用随附初始模型。训练、考试、服务按相同方式解析目录。
- `refresh-catalog` 检查运行目录的当前版本。加 `--initial` 时只更新随附的 models/initial，考试不读本机用户数据，也不切换运行版本。两种命令都记录日志。哈希相同时返回 skipped 和 catalog_unchanged。
- `train` 发起一次同步手动训练。HTTP 的 `POST /v1/train` 返回 runId 后在后台训练。日志在检查完成后才可查询，运行中用 health.training 判断。另一个训练请求会返回 409 busy。
- 单元测试需要仓库中的契约、前端源码、tests/png.mjs 和三张原图，使用 Node 22 计算前端裁剪对照，HTTP 服务只绑定随机端口。测试数据和基准使用模块内自动清理的临时目录。
- `tools/fixtures.py --write` 重新生成 eval/golden.jsonl，会覆盖人工维护的文件。当前只包含 PRD §4.11 的腿部植入物第 1–22 格。格子由原版 sections 和 rarity 定位，训练图由 Python 裁剪。额外校对数据应先妥善保留。
- `tools/report.py` 用初始模型对三张原图逐格预测。限定与手工报告相同的区块，只比英文同名组。输出不同格号及两种预测。[实测报告](eval/verification.md) 含测试原文、指标和差异。
- `tools/benchmark.py` 将重复的参考图模拟为已接受的 auto 行，和合成图、黄金图合计 20,000 条训练输入，计时覆盖微调、双版本考试、判定。仅测负载。
- `tools/rule5.py` 对同一批黄金图与合成留出图比较 v1 区块过滤和 v1.1 全库过滤，统计误隔离、错标检出和耗时。使用独立临时数据库。[v1.1 验收报告](eval/appearance-v1.1.md) 包含实测结果、刷新和测试原文。
- `python -m marathon_ml pretrain` 从随机初始化训练 80 轮，覆盖 ml/models/initial/，不读取用户样本，也不切换已上线的模型。通常无需重跑。随机种子固定，浮点运算可能随 BLAS、CPU 和依赖版本变化。

## 架构与数据

- `data/` 读取物品和图标，按去首尾空白的 en 分组。形状优先用目录显式 shape，缺省时按图标宽高比大于 1.5 判 wide，其余为 square。现有目录的植入物均为 wide、模组均为 square。修改 cat 或 sub 不会改变形状。
- catalogHash 使用所有物品的 `[id, en, shape, SHA256(图标文件字节)]`，按 id 排序，以紧凑 UTF-8 JSON 数组序列化后再算 SHA-256。目录排序、图标路径、分类、中文名和生成时间均不参与。仅改分类无需刷新、训练或重新下载模型。
- `training_crop` 等比放入 64×64，右边缘中位灰度填充，遮挡左上及左下区域，免费方格额外遮整条横幅，像素超采样与 match.js 相同。合成增强对裁剪结果做平移、±15% 缩放、背景合成、亮度、对比度、噪声、模糊和随机遮挡。
- `nn/` 采用 NHWC 和 float32。首层步幅 2，之后两层步幅 1。三个 3×3 SAME 卷积块的输出通道为 16、32、64，各接 ReLU 和 2×2 最大池化。将 4×4×64 保留位置的特征与全局均值拼接，映射到 64 维，去均值后 L2 归一化。卷积用滑动窗口展开和矩阵乘法。归一化代理 softmax 使用缩放 24、间隔 0.1，Adam 更新，批量 32。代理仅在训练期间存在，每次微调从当前图标中心初始化。来源权重为 manual 1、candidate 0.8、auto 0.3。
- `filter/` 按 sampleId 幂等，依次校验格式与 id、en、shape，图像质量，同一用户同一 id 的 64 位 dHash 距离 ≤3。上传 scope 仅作可选备注，缺失、过期或无法记录均不影响结果。旧库启动时自动增加可空字段。灰度饱和按 0 或 255 计。
- 云端继续检查当日 3000 条限额、全库标签可信度和最近 200 条信誉。模型相似度为 (1+cos)/2，无模型时用非负手工特征余弦。一次对全部原型打分，每个英文名取最大值，排除标签同名组后取最高分。它比标签分严格高出 0.15 时隔离，比较包含其他类别和形状。使用服务端 UTC 收件日计数，历史不足 200 条时用全部已有记录。训练前对同 id、不同用户、距离 ≤6 的样本晋升。封禁隔离不参与共识。幂等重放返回当前判定。
- `store.py` 为每个事务打开 SQLite 连接，WAL 允许训练时并发读。训练使用已接受样本快照，完成后仅清除快照内样本的新增标志，期间到达的样本留到下一轮。删除与隔离影响之后的快照，已训练权重无法逐条撤回。
- `scheduler.py` 使用后台线程、进程内互斥和数据目录文件锁。云端每个周期检查新增样本，本地上传时唤醒检查，另有 10 秒轮询。手动触发始终运行。训练发布累计到 10 的倍数后下一轮从随附初始权重用全部非留出数据重训 3 轮，初始发布计入累计，目录刷新不计入。微调为 1 轮。

## 目录刷新

云端和本地在启动、每次调度检查及训练前比较 catalogHash。若不同，先用当前权重重新计算目录图标的嵌入，按新目录生成英文名和形状，移除已删除组。保留仍存在的同名组已发布的用户原型，禁止混入尚未通过考试的新样本。训练结束后再次检查，期间若外观数据有变，以最终保留的权重刷新。刷新与训练共用互斥锁，不清除待训练计数。升级时读取 v1 gallery 会忽略旧 scope。旧版哈希会触发一次刷新，保留原版本文件。

刷新时，旧版与新版共用新目录生成的同一份考试集。无需通过训练门槛，直接发布不同版本号以刷新浏览器缓存。权重、网络结构和 golden-io.json 原样保留。运行目录的旧版继续可用。训练日志使用 trigger 为 `catalog`、status 为 `published`、reason 为 `catalog_refresh`。Top‑1、Top‑3 或高置信精确率下降超过 0.01 时，reason 追加 `_drop_` 和相应指标名，例如 `catalog_refresh_drop_top1`。各项实测值见 metrics.current 和 metrics.candidate。

新导出的私有 training.json 以 userGroups 标明哪些同名组的最后一行是用户原型。旧版没有该字段，刷新时依据原型数量、顺序和向量与参考图的相似性推断。若旧版只有一个用户样本且该组参考图数量也有变化，可能无法准确区分这行和参考图。
- `service.py` 用标准库 ThreadingHTTPServer。样本批次至多 500 条。500 张 base64 图像超过通用 1 MiB 请求上限，所以仅内部 POST samples 允许 4 MiB，其余 JSON 请求体限 1 MiB。模型文件必须同时匹配已发布版本和清单文件名。

## 考试与发布

考试集为 golden、已接受用户中 manual/candidate 且 SHA-256(sampleId UTF-8) 解释为大端整数模 10 等于 0 的留出样本，以及每个英文组固定种子 1061 的 3 张合成图。用户留出永不参加反传或原型计算。按项目要求，黄金图同时参与预训练和考试，成绩包含已见数据。当前没有武器模组人工金标。

- 训练、gallery 和过滤按全库英文同名组工作。考试单独从当前目录建立区块候选表，和前端 inScope 对照测试。黄金截图使用标题标注，合成及用户留出样本以 id 查当前目录区块。模型先计算全库各英文组的最大余弦，再按候选英文名取分。Top‑1 和 Top‑3 统计真值在这些候选中排第 1、前 3 的比例。byCategory 按 cat 报告 Top‑1。总分按样本计。单纯分类调整后运行 eval 可查看新候选下的成绩，历史清单保留发布时成绩。
- 高置信度要求模型与手工首选一致，融合分至少 0.82，领先至少 0.12，模型权重 0.5。高置信精确率按其中正确数除以高置信数，无命中时记 0。覆盖率按高置信数除以总数。服务端只有已遮挡的 64×64 灰度图，手工分用前景与梯度描述子近似，无法还原前端原图颜色或稀有度校验。
- 每次重测当前版本和候选版本，使用相同考试样本和各自的 gallery。Top‑1 不下降且高置信精确率下降不超过 0.002 才发布，首次无基线可直接发布。完整写出版本后才在数据库注册，拒绝时保留旧版本。同分钟重名时追加短随机后缀。

## TF.js 交付

`export/` 直接生成 Keras Functional Model 结构，层类型为 InputLayer、Conv2D（内置 relu）、MaxPooling2D、Flatten、GlobalAveragePooling2D、Concatenate、Dense、LayerNormalization。最后一层固定 gamma=1/8、beta=0、epsilon=1e-12/64，等价于对去均值的 64 维向量做 L2 归一化。无需自定义层。weights.bin 以小端 float32 顺序保存，卷积核为 HWIO。gallery.bin 为 N×64 小端 float32，gallery.json 每行一个原型，同名组至多 4 个，含图标以及按来源权重归一化的用户平均嵌入。key 为 en，count 表示该原型的样本数。

gallery.json 格式为 `[{key, en, shape, count}]`，不含 scope、cat、sub。manifest.json 描述清单。training.json 保存启动注册用的详细成绩和数据量。golden-io.json 包含 5 个 {gray, embedding}，gray 为 base64 字节，送入模型前除以 255。后面两个文件只供本地验证或注册。HTTP 只开放清单内的四个文件。

有本地 TF.js 4.22.0 时可执行以下命令，或直接打开 tools/verify.html 选择本地 TF.js 与三个模型文件，测试浏览器的单张延迟。目标为 5 个向量最大绝对误差小于 1e-4，浏览器预热后单张平均少于 5 ms。Node CPU 时间不能代表浏览器时间。

```powershell
node tools/verify.cjs ..\web\vendor\tf.min.js
```

没有本地单文件时，可以在 ml/ 内临时安装 `npm install --prefix .tfcheck --ignore-scripts @tensorflow/tfjs@4.22.0`，运行 `node tools/verify.cjs`，验证后移除临时目录。TF.js 不属于 Python 运行时依赖。
