# 目录刷新验收记录

## 随附初始模型

运行 `python -m marathon_ml refresh-catalog --initial` 时，主代理已经修正 11 行 scope。刷新重新生成的 gallery.json、gallery.bin 与手工修正后的版本逐字节相同。训练样本数为零。新目录哈希为 `sha256:8d45bfc14439fb9e7378cd866fb0646de72faf9b1f73a44a8bc4fd2960b1f120`。

|文件|刷新前后相同的 SHA-256|
|---|---|
|weights.bin|441884669A3912AF3E58BB51767B0DD7D83A6261422F5953C13EED4A3D8D51C4|
|golden-io.json|7FAFAC52AA119EC87CC59D329102DAFE75F08DD1AF129B671C58CA5E4E7853BF|
|model.json|06E43082F93F92B861D23D2C87D1F72E2A365184C79A02735573D9B6B4CDA474|
|gallery.bin|854DE61B160FA0FC30E190A9E318E054EBAD413720D92B105F467B2E93039B34|
|gallery.json|AEF5353280EE71CDAF3224262C5EB3A8B2349FB060E7490B05AD75E97DC3F49B|

命令实际输出如下。

```json
{
  "runId": "r-c409fd684fa84e07969f84cf376de59a",
  "trigger": "catalog",
  "startedAt": "2026-12-25T09:41:59Z",
  "finishedAt": "2026-12-25T09:42:04Z",
  "durationSec": 4.563,
  "status": "published",
  "reason": "catalog_refresh",
  "data": {
    "accepted": 0,
    "new": 0,
    "quarantined": 0,
    "trainSamples": 0,
    "synthetic": 0
  },
  "baseVersion": "2026.12.25-0725",
  "candidateVersion": "2026.12.25-0941",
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
  "publishedVersion": "2026.12.25-0941",
  "error": null
}
```

## 已部署模型回放

在临时数据目录注册随附模型，恢复旧 catalogHash，并把下列五组的 11 行 scope 还原为 weapon_mod/special。启动本地调度器，不上传样本，验证只有这 11 行改为 weapon_mod/muzzle，网络、嵌入矩阵和 golden-io.json 均未改变，训练发布次数保持 1。

```text
Counter({'Accu-Point Barrel': 3, 'Quickfire Barrel': 3, 'Rocksteady Barrel': 3, 'Lockout Muzzle Brake': 1, 'Sonar Shot': 1})
catalog published catalog_refresh trainSamples 0
top1 0.6221198156682027 -> 0.6319947333772219
corrected 11 of 878
```

## 测试原文

`python -B -m unittest discover -s tests -v`

```text
test_auth (test_api.Contract.test_auth) ... ok
test_busy (test_api.Contract.test_busy) ... ok
test_limits (test_api.Contract.test_limits) ... ok
test_models (test_api.Contract.test_models) ... ok
test_runs (test_api.Contract.test_runs) ... ok
test_samples (test_api.Contract.test_samples) ... ok
test_cloud_drop_is_published (test_catalog.CatalogRefresh.test_cloud_drop_is_published) ... ok
test_initial_refresh_does_not_use_runtime_samples (test_catalog.CatalogRefresh.test_initial_refresh_does_not_use_runtime_samples) ... ok
test_local_move_add_delete_and_logs (test_catalog.CatalogRefresh.test_local_move_add_delete_and_logs) ... ok
test_preserve_published_user_mean (test_catalog.CatalogRefresh.test_preserve_published_user_mean) ... ok
test_rejected_training_refreshes_winner (test_catalog.CatalogRefresh.test_rejected_training_refreshes_winner) ... ok
test_startup_refresh_and_idempotence (test_catalog.CatalogRefresh.test_startup_refresh_and_idempotence) ... ok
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
Ran 43 tests in 26.219s

OK
```
