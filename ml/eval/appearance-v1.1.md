# ML_API v1.1 外观模型验收记录

## 结论

2026-12-25，随附模型由 2026.12.25-0941 刷新至 2026.12.25-0955。新 catalogHash 为 `sha256:f9cc7fe4582e5ef8d41066f1c64eef21e330ee162735a49b632666d23b2a41e6`。906 件物品按英文名组成 499 组，共 878 行原型。每行只含 key、en、shape、count。物品目录未显式提供 shape，本次全部 906 项按图标宽高比推断的形状都与旧版一致。

|文件|刷新前后相同的 SHA-256|
|---|---|
|weights.bin|441884669A3912AF3E58BB51767B0DD7D83A6261422F5953C13EED4A3D8D51C4|
|golden-io.json|7FAFAC52AA119EC87CC59D329102DAFE75F08DD1AF129B671C58CA5E4E7853BF|
|gallery.bin|854DE61B160FA0FC30E190A9E318E054EBAD413720D92B105F467B2E93039B34|
|model.json|06E43082F93F92B861D23D2C87D1F72E2A365184C79A02735573D9B6B4CDA474|

训练、嵌入和云端规则 5 不使用分类。评估工具单独读取当前目录，生成各区块的候选英文名。模型先对所有同名组打分，再从中选取目录候选。测试用 Node 直接运行前端 itemScope 和 inScope，对比全部区块的候选列表和顺序。评估仍使用灰度手工特征近似前端的彩色原图特征。

## 规则 5 对照

以同一权重与图库对比 v1 按提交标签所在区块筛选和 v1.1 全库对比。模型分数仍为 (1+cos)/2，组内取最大值。v1.1 一批只建立一次英文名索引，使用 NumPy 批量点积和 maximum.at 按组归并，再排除标签组。阈值保持严格大于 0.15。

|测试|旧版|v1.1|
|---|---:|---:|
|黄金图误隔离|0/22|0/22|
|合成留出误隔离|0/1497|0/1497|
|通过格式及质量校验的正确标签误隔离|0/1517|0/1517|
|同区块同形状错标检出|1026/1517（67.63%）|1027/1517（67.70%）|
|跨区块同形状错标检出|552/1517（36.39%）|1466/1517（96.64%）|
|单条相似度比较中位耗时|229.200 µs|37.196 µs|
|500 条云端入库中位耗时|869.152 ms|740.640 ms|

黄金集参与过训练。合成留出来自参考图标，固定种子 1061。前两行直接计算规则 5，另有 2 张未过前置校验，故实际可到达规则 5 的样本为 1517 张。正确标签误隔离率在此样本中均为 0，不能推断真实用户的误隔离率也为 0。错标实验为每张合格样本分别生成同区块和跨区块的其他同形状英文名，使用同一随机种子与同一批输入，未混入用户信誉惩罚。

计时交替运行 6 轮，每条路径丢弃首轮预热，取后 5 轮中位数。单条搜索使用预先生成的嵌入，按 1519 次搜索取平均。整批计时使用同一组 500 条合格样本和独立匿名用户，包含模型加载、前向传播、过滤和 SQLite 事务，不含 HTTP、创建临时库和首次注册。旧路径通过替换相似度函数复现逐行扫描和旧区块限制，两条路径共享其他入库代码。本机全库搜索耗时下降约 83.8%，整批入库耗时下降约 14.8%。

`python -B tools/rule5.py` 原文

```text
version 2026.12.25-0955 groups 499 prototypes 878
golden 22 false_quarantine old/new 0 0 added 0
synthetic 1497 false_quarantine old/new 0 0 added 0
quality_pass 1517 false_quarantine old/new 0 0 added 0
additional by category {}
wrong_same_block 1517 detected old/new 1026 1027
wrong_cross_block 1517 detected old/new 552 1466
legacy median search us/sample 229.2 median ingest ms/500 869.152
similarity_gap median search us/sample 37.196 median ingest ms/500 740.64
example 1 gap old/new 0.09457872807979584 0.3268655836582184
```

## 需主代理确认的示例

现有 samples.response.json 与本地模式逐项一致。云端样本 srv-0001 是合成灰度图，标签 Overdrive，全库首选 Hacker Surge，差值 0.32686558。云端应返回 quarantined 和 label_doubt。srv-0002 在两种模式都返回 rejected 和 blank_image。可标明原示例用于本地并新增云端响应，或将首条灰度图改为评估集中的真实 Overdrive 图。建议契约 catalogHash 段补写 shape，明确分类字段与目录排序不参与哈希。

## 初始化刷新原文

`python -m marathon_ml refresh-catalog --initial`

```json
{
  "runId": "r-216284725e484f699cfa104d90638e64",
  "trigger": "catalog",
  "startedAt": "2026-12-25T09:55:10Z",
  "finishedAt": "2026-12-25T09:55:13Z",
  "durationSec": 3.219,
  "status": "published",
  "reason": "catalog_refresh",
  "data": {
    "accepted": 0,
    "new": 0,
    "quarantined": 0,
    "trainSamples": 0,
    "synthetic": 0
  },
  "baseVersion": "2026.12.25-0941",
  "candidateVersion": "2026.12.25-0955",
  "metrics": {
    "current": {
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
    },
    "candidate": {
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
  },
  "publishedVersion": "2026.12.25-0955",
  "error": null
}
```

## 单元测试原文

`python -B -m unittest discover -s tests -v`

```text
test_auth (test_api.Contract.test_auth) ... ok
test_busy (test_api.Contract.test_busy) ... ok
test_limits (test_api.Contract.test_limits) ... ok
test_local_sample_example (test_api.Contract.test_local_sample_example) ... ok
test_models (test_api.Contract.test_models) ... ok
test_runs (test_api.Contract.test_runs) ... ok
test_samples (test_api.Contract.test_samples) ... ok
test_appearance_hash_add_delete_icon_name_shape (test_catalog.CatalogRefresh.test_appearance_hash_add_delete_icon_name_shape) ... ok
test_classification_only_never_publishes (test_catalog.CatalogRefresh.test_classification_only_never_publishes) ... ok
test_cloud_drop_is_published (test_catalog.CatalogRefresh.test_cloud_drop_is_published) ... ok
test_initial_refresh_does_not_use_runtime_samples (test_catalog.CatalogRefresh.test_initial_refresh_does_not_use_runtime_samples) ... ok
test_legacy_scope_ignored_then_migrated_once (test_catalog.CatalogRefresh.test_legacy_scope_ignored_then_migrated_once) ... ok
test_local_move_add_delete_and_logs (test_catalog.CatalogRefresh.test_local_move_add_delete_and_logs) ... ok
test_preserve_published_user_mean (test_catalog.CatalogRefresh.test_preserve_published_user_mean) ... ok
test_rejected_training_refreshes_winner (test_catalog.CatalogRefresh.test_rejected_training_refreshes_winner) ... ok
test_startup_refresh_and_idempotence (test_catalog.CatalogRefresh.test_startup_refresh_and_idempotence) ... ok
test_augmentation (test_data.Data.test_augmentation) ... ok
test_current_candidates_match_frontend (test_data.Data.test_current_candidates_match_frontend) ... ok
test_held_out (test_data.Data.test_held_out) ... ok
test_js_and_golden (test_data.Data.test_js_and_golden) ... ok
test_tfjs_layout_and_roundtrip (test_data.Data.test_tfjs_layout_and_roundtrip) ... ok
test_user_gallery (test_data.Data.test_user_gallery) ... ok
test_consensus_boundary (test_filter.Filter.test_consensus_boundary) ... ok
test_doubt_and_promotion (test_filter.Filter.test_doubt_and_promotion) ... ok
test_exact_similarity_threshold (test_filter.Filter.test_exact_similarity_threshold) ... ok
test_fallback_and_local_bypass (test_filter.Filter.test_fallback_and_local_bypass) ... ok
test_format (test_filter.Filter.test_format) ... ok
test_global_other_and_multiple_prototypes (test_filter.Filter.test_global_other_and_multiple_prototypes) ... ok
test_local_and_idempotent (test_filter.Filter.test_local_and_idempotent) ... ok
test_low_trust_window_and_threshold (test_filter.Filter.test_low_trust_window_and_threshold) ... ok
test_migrate_legacy_samples_table (test_filter.Filter.test_migrate_legacy_samples_table) ... ok
test_quality (test_filter.Filter.test_quality) ... ok
test_quota_and_order (test_filter.Filter.test_quota_and_order) ... ok
test_scope_only_recorded (test_filter.Filter.test_scope_only_recorded) ... ok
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
Ran 51 tests in 25.528s

OK
```
