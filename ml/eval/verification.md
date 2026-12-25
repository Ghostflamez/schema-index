# 初始模型验收记录

2026-12-25 · 模型 `2026.12.25-0725` · Python 3.11.9 · NumPy 2.4.6 · Pillow 10.4.0 · Node 22.19.0。Windows，系统报告 20 个逻辑处理器，包默认将 OpenBLAS 线程数设为 1。没有在指定的四核机器上复测。

## 考试

按前端区块约束检索英文同名组，图标变体取最大余弦。目录共 906 个物品、499 组，无真实用户留出。黄金图按需求也用于训练。合成留出使用不同于训练的随机种子，来自同一套参考图标。

|考试范围|张数|Top‑1|Top‑3|高置信精确率|高置信覆盖率|
|---|---:|---:|---:|---:|---:|
|总计|1519|63.20%|76.37%|100%|14.02%|
|黄金图|22|100%|100%|100%|95.45%|
|合成留出|1497|62.59%|75.95%|100%|12.83%|

总计 Top‑1 命中 960 张、Top‑3 命中 1160 张。高置信命中 213/213，采用 README 中的灰度近似手工分，尚未用真实玩家样本和浏览器原图融合校准。

|类别|Top‑1 命中|Top‑1|
|---|---:|---:|
|武器|94/96|97.92%|
|武器模组|435/612|71.08%|
|植入物|276/328|84.15%|
|核心|27/261|10.34%|
|背包|42/42|100%|
|消耗品|26/30|86.67%|
|装备|46/54|85.19%|
|钥匙|14/96|14.58%|

核心与钥匙尤其容易混淆。实际逐字节对比参考裁剪，刺客核心的 11 个物品只有 4 种不同图像，32 把钥匙只有 12 种。仅凭这种输入无法区分所有英文名。

## 三张参考图逐格比对

运行 `python tools/report.py`，加载随附权重和 gallery。使用与 [手工报告](../../tests/recognition-results.md) 相同的区块。仅比较模型与手工各自的首选英文名，包含免费格、低置信格和缺少稀有度的格子。除黄金图以外缺少人工真值，一致率不能用于判断哪一方更准确。

|截图文件末尾|一致|一致率|
|---|---:|---:|
|15-16-10.png|30/39|76.92%|
|15-16-40.png|13/25|52.00%|
|15-16-50.png|24/25|96.00%|
|合计|67/89|75.28%|

全部差异按从零起算的格号列出。

|截图末尾|格号|手工特征|初始模型|
|---|---:|---|---|
|10|1|Vigilant Lens|Shortwave Scout Optic|
|10|7|Cold-Vigilance Scope|Lever Overhaul Interface|
|10|11|Mid-Sight Optic|Pistol Scope|
|10|12|Mid-Sight Optic|Pistol Scope|
|10|13|Accu-Sight Optic|Rangefinder Lens|
|10|18|Turbo Generator|Stabilizing Generator|
|10|19|Turbo Generator|Stabilizing Generator|
|10|34|Mega Belt|Combat Mag|
|10|35|Mega Belt|Combat Mag|
|40|1|Ironhold Barrel|Long-Range Barrel|
|40|2|Ironhold Choke|Long-Range Barrel|
|40|3|Pinpoint Barrel|Ironhold Choke|
|40|4|Stabilizing Barrel|Ironhold Barrel|
|40|7|Pinpoint Barrel|Nano-Suppressor|
|40|12|Hipshot Grip|Quickdraw Grip|
|40|13|Hipshot Grip|Quickdraw Grip|
|40|15|Balanced Shield|Control Shield|
|40|16|Balanced Shield|Control Shield|
|40|19|Versatile Stock|Farshot Barrel|
|40|23|Lockout Muzzle Brake|Farshot Barrel|
|40|24|Lockout Muzzle Brake|Farshot Barrel|
|50|24|Adrenal Converter|Heat Siphon|

## 耗时及体积

- CLI 重跑 80 轮预训练用时 157.109 秒。网络权重与同种子先前训练结果逐字节一致。
- 手动微调共 928 条输入，用时 8.125 秒。候选 Top‑1 为 62.94%，低于当前 63.20%，按规则拒绝。
- `tools/benchmark.py` 使用 19,072 条重复图标模拟已接受 auto 样本，加 906 条增强和 22 条黄金图。共 20,000 条输入，完整一轮含微调、双版本考试和发布判定用时 79.281 秒。候选 Top‑1 为 62.61%，同样被拒绝。两个计时使用相同网络权重，版本时间戳早于最终 CLI 重跑。
- 网络可训练参数 92,992，另有 128 个固定归一化参数，TF.js 共 93,120。训练时还有 499×64 个临时代理参数。weights.bin 372,480 字节，model.json 3,078 字节，878 行 gallery 的二进制和索引分别为 224,768 和 85,944 字节。四个分发文件共 686,270 字节，随附目录共 721,202 字节。

## 契约自查

- §1–2 覆盖全部路由、鉴权、样本幂等、500 条批次、后台训练互斥、日志、文件白名单及删除隔离。启动注册时没有基线，baseVersion、metrics.current 为 null。日志仅包含已结束的轮次。
- §3 覆盖七条顺序规则、本地模式、晋升、封禁排除。两种模式的示例第二条都按空白图拒绝。示例请求和响应在云端 HTTP 测试逐项相等。
- §4 覆盖逐层梯度、训练、三部分考试、门槛、重训、初始权重及模型导出。用户留出拆分使用单元测试验证。浏览器端数值和耗时待验证。
- §5 测试直接读取 contracts/examples 的五份 JSON。byCategory 允许目录中增加类别，同时校验值类型和范围。

TF.js 安装时 npm 仅可读缓存，缓存未命中，联网安装和单文件下载的审批请求失败。已核对参数布局、归一化等价性和 NumPy 往返。没有实测 tf.loadLayersModel、跨运行时误差或浏览器单张 5 ms 目标。可用 tools/verify.cjs 或 tools/verify.html 复验。便携脚本检查时默认依赖为 NumPy 1.26.4、Pillow 11.3.0，与以上实测组合不同。

## 测试原文

`python tools/fixtures.py`

```text
cells 89 max MAE 0.0
```

`python -m marathon_ml eval` 在空数据目录使用随附模型。

```json
{
  "top1": 0.6319947333772219,
  "top3": 0.7636603028308098,
  "evalSize": 1519,
  "byCategory": {
    "implant": 0.8414634146341463,
    "weapon": 0.9791666666666666,
    "weapon_mod": 0.7107843137254902,
    "core": 0.10344827586206896,
    "backpack": 1.0,
    "consumable": 0.8666666666666667,
    "equipment": 0.8518518518518519,
    "key": 0.14583333333333334
  },
  "highPrecision": 1.0,
  "highCoverage": 0.1402238314680711
}
```

`python -B -m unittest discover -s tests -v`

```text
test_auth (test_api.Contract.test_auth) ... ok
test_busy (test_api.Contract.test_busy) ... ok
test_limits (test_api.Contract.test_limits) ... ok
test_models (test_api.Contract.test_models) ... ok
test_runs (test_api.Contract.test_runs) ... ok
test_samples (test_api.Contract.test_samples) ... ok
test_augmentation (test_data.Data.test_augmentation) ... ok
test_held_out (test_data.Data.test_held_out) ... ok
test_js_and_golden (test_data.Data.test_js_and_golden) ... ok
test_tfjs_layout_and_roundtrip (test_data.Data.test_tfjs_layout_and_roundtrip) ... ok
test_user_gallery (test_data.Data.test_user_gallery) ... ok
test_consensus_boundary (test_filter.Filter.test_consensus_boundary) ... ok
test_doubt_and_promotion (test_filter.Filter.test_doubt_and_promotion) ... ok
test_exact_similarity_threshold (test_filter.Filter.test_exact_similarity_threshold) ... ok
test_fallback_and_local_bypass (test_filter.Filter.test_fallback_and_local_bypass) ... ok
test_format (test_filter.Filter.test_format) ... ok
test_local_and_idempotent (test_filter.Filter.test_local_and_idempotent) ... ok
test_low_trust_window_and_threshold (test_filter.Filter.test_low_trust_window_and_threshold) ... ok
test_quality (test_filter.Filter.test_quality) ... ok
test_quota_and_order (test_filter.Filter.test_quota_and_order) ... ok
test_adam (test_nn.Gradients.test_adam) ... ok
test_center (test_nn.Gradients.test_center) ... ok
test_conv (test_nn.Gradients.test_conv) ... ok
test_dense (test_nn.Gradients.test_dense) ... ok
test_global (test_nn.Gradients.test_global) ... ok
test_l2 (test_nn.Gradients.test_l2) ... ok
test_maxpool (test_nn.Gradients.test_maxpool) ... ok
test_proxy (test_nn.Gradients.test_proxy) ... ok
test_relu (test_nn.Gradients.test_relu) ... ok
test_spatial (test_nn.Gradients.test_spatial) ... ok
test_catalog_change_and_failure (test_training.Training.test_catalog_change_and_failure) ... ok
test_cloud_busy_check_is_recorded (test_training.Training.test_cloud_busy_check_is_recorded) ... ok
test_gates (test_training.Training.test_gates) ... ok
test_local_trigger_and_lock (test_training.Training.test_local_trigger_and_lock) ... ok
test_paired_evaluation_and_publication (test_training.Training.test_paired_evaluation_and_publication) ... ok
test_reject_without_swapping (test_training.Training.test_reject_without_swapping) ... ok
test_schedule_skip_and_logs (test_training.Training.test_schedule_skip_and_logs) ... ok

----------------------------------------------------------------------
Ran 37 tests in 17.807s

OK
```
