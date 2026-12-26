# 上线前验证记录（v2.9.0）

> 日期：2026-12-26。执行：主代理（Claude）。环境：Windows 11，真实 Chrome（playwright-core `channel:'chrome'`），Docker 28.5.1。
> 依据：`docs/DEPLOY_DESIGN.md` §4。

构建命令：`node tools/build-pages.mjs --api http://127.0.0.1:9751 --origin http://127.0.0.1:9750`，产物共 1002 个文件，最大的约 3.9 MiB。
静态托管用的是一个按 `_headers` 全局段补上 CSP 等响应头的本机静态服务器，用来模拟 Cloudflare Pages。

| # | 项目 | 结果 | 实测内容 |
|---|---|---|---|
| 1 | Pages 产物 | 通过 | 根路径和子路径 `/sub/` 都能加载 456 个物品，没有 4xx 和页面错误；SW 的 scope 与路径一致，并能接管页面 |
| 2 | 离线 | 通过 | 断网后刷新能打开，456 个物品都在，离线搜索可用 |
| 3 | 自动更新 | 通过 | 打开 2.9.0 后把服务端换成模拟的 2.9.1 产物（新 build）；页面空闲后自动刷新到 2.9.1；搜索词（e）和滚动位置（2400）都保留；已拥有记录保留 |
| 4 | 不依赖 CDN | 通过 | Playwright 拦截所有非本机域名，全程没有任何第三方请求，也没有 CSP 违规；截图识别（自托管 TF.js/Tesseract）完成 25 格识别 |
| 5 | 跨域 API | 通过 | 前端在 9750，API 在 9751（`API_ONLY=1`）。跨域注册、另一个浏览器恢复账号后同步清单、识别样本上传（已接受）、模型下载都正常；预检返回 204，允许头包含 Authorization；白名单外的 Origin 不返回 ACAO；API_ONLY 模式下根路径返回 404 |
| 6 | 后端容器 | 通过（修复 1 处） | `compose.api.yml` 构建并启动，健康检查通过；在 Docker 版 API 上把第 1–5 项的浏览器流程重跑一遍，全部通过。内存峰值：server 44 MiB（限额 512m），ml 148 MiB（限额 900m，包含一次训练：发布 2026.12.26-1019，用时 2.7 s）。`restart` 后统计数据和当前模型都还在。**备份**：第一次运行时 ml.db 备份失败（`unable to open database file`），原因是数据卷只读挂载，WAL 模式下没法创建 `-shm`。改为读写挂载（连接仍以 `mode=ro` 只读打开）后，连续两次都显示 `server OK / ml OK`，同一天只保留一份快照 |
| 7 | 安全头 | 通过 | Pages：CSP（无第三方，`connect-src` 只有 self 和 API）、nosniff、Referrer-Policy、Permissions-Policy。API：CSP、nosniff、`Referrer-Policy: no-referrer`、`Cache-Control: no-store`；畸形 JSON 只返回 `bad_request`，不会带出堆栈 |
| 8 | 版本兼容 | 通过 | 旧前端（v2.8.0）配新后端：注册、恢复、同步、上传、离线都正常。新前端配旧后端（v2.8.0 没有 CORS）：前端自动降级为纯本地模式，没有页面错误，标记照常保存。另外，v2.8 格式的旧记录（没有 lang/reduceMotion）升级后 owned 不丢、lang=auto，也不会生成 corrupt 备份 |
| 9 | 公开仓库导出 | 通过 | 待发布文件 1163 个（不含 `ref/`、`.codex-tasks/`、`JSON/`、`userdata/`；`dist/` 已加入 gitignore），没有扫到学校邮箱、个人邮箱、GitHub/OpenAI/AWS 密钥或私钥；`LICENSE` 是 MITNC-1.1；`.env.example` 里只有示例占位值 |

## 已知事项

- Pages 版不再把物品来源和社区证据渲染成可点击的外链，改成显示“站点 + 路径”文字。这样做是为了让产物通过“没有第三方 URL”的扫描；同源版保留链接。
- 本机静态服务器只模拟了 `_headers` 的全局段；Cloudflare 上按路径设置的 Cache-Control，要部署后再实测。
- 每日备份要靠宿主机的 cron 调度（见 README），本机只验证了脚本本身。

## 需要上线后实测

- 三大运营商晚高峰的延迟；
- 真机 iOS Safari 和 Android Chrome；
- HTTPS 证书签发（Caddy `https` profile）。
