# 上线部署设计（v2.9.0）

> 依据：托管方案调研（2026-12-26；价格多为当日查询，部分来自第三方资料）。
> 用户决定（2026-12-26）：**完整云端版·最省**。前端放 Cloudflare Pages，后端放腾讯云轻量应用服务器（香港，2 核 2 GB，约 ¥38/月）。项目面向国内和海外用户，代码以公开仓库 `schema-index` 发布，许可证为 MITNC-1.1。

## 1. 架构

```
浏览器 ──HTTPS──> https://<域名>            Cloudflare Pages：web/ 加 vendor 静态资源，_headers
       └─HTTPS──> https://api.<域名>/api/v1   腾讯云香港：Caddy → server（Node）→ ml（Python），SQLite 卷
```

- 前端必须使用**自定义域名**。`*.pages.dev` 在大陆部分地区存在 DNS 污染（社区实测）。域名解析可以托管在 Cloudflare。
- 后端只提供 `/api/v1/*` 和 `/admin/`，不再托管前端静态文件。也可以保留，但上线配置里关闭。
- 不做大陆 ICP 备案：前端托管在 Cloudflare，后端在香港。

## 2. 需要改的代码

### 2.1 API 地址可配置
- 前端读取 `web/deploy.json`：`{"api":"https://api.example.com"}`。
  - 构建 Pages 产物时写入这个文件；仓库里不放，或者放默认的 `{"api":""}`，表示同源。
  - SW 需要预缓存它，并且按 `no-cache` 策略重新请求。
- `web/src/api/index.js` 的 `request('/api/v1'+path)` 改为 `apiBase+'/api/v1'+path`；`/api/v1/config` 的探测同样改。
- 本地版和同源云端版的行为保持不变：`api` 为空，就是同源。

### 2.2 后端 CORS
- 新增环境变量 `CORS_ORIGINS`，用逗号分隔，比如 `https://example.com,https://www.example.com`。
- 只对白名单里的 Origin 返回以下响应头：
  - `Access-Control-Allow-Origin: <origin>`
  - `Vary: Origin`
  - `Access-Control-Allow-Headers: Authorization, Content-Type`
  - `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`
  - `Access-Control-Max-Age: 600`
  - **不允许携带凭据**。认证用 Bearer token，不用 cookie。
- 预检请求 `OPTIONS` 返回 204。不在白名单里的 Origin 不返回任何 CORS 头。
- 对 Origin 为空的请求（curl、同源请求）保持现有行为。
- `/admin/` 不开放 CORS。
- 样本上传的大小限制、限流、`TRUST_PROXY` 等现有安全措施保持不变。

### 2.3 识别运行库自托管
jsDelivr 在大陆被封锁（GreatFire 2026-03 测试；2021 年起失去 ICP 许可证），所以 Pages 产物里要自带 vendor：
- 新增 `tools/build-pages.mjs`，输出 `dist/pages/`，内容包括：
  - 复制 `web/`；
  - 写入 `deploy.json`；
  - 复制 `web/vendor/` 里的 TF.js、Tesseract、`chi_sim`/`eng` 两个 OCR 模型；
  - 生成 `_headers`；
  - 运行发布一致性检查。
- 缺少 vendor 时，脚本先下载：直接复用 `deploy/portable/vendor.ps1` 的清单和摘要，或者在 Node 里实现等价的下载，并按 `cdnHashes` 校验。
- 前端在 `deploy.json` 声明 `"vendor":"local"` 时，从同源 `vendor/` 加载，不再请求 CDN。这条和本地版的加载路径是同一条。
- vendor 不进仓库，现在已经在 gitignore 里，只出现在 Pages 产物中。在产物里加 `vendor/LICENSES.txt`，收录 TF.js 和 Tesseract 的 Apache-2.0 许可证，以及 tessdata 的许可证。
- Cloudflare Pages 单个文件上限 25 MiB，这里需要逐个文件核对（`chi_sim.traineddata` 约 2.4 MB，在上限内）。

### 2.4 `_headers`（Cloudflare Pages）
- 全站：
  - CSP：`connect-src 'self' https://api.<域名>`，`script-src 'self' blob: 'wasm-unsafe-eval'`，`worker-src 'self' blob:`，`font-src 'self'`，`img-src 'self' blob: data:`；**不包含任何第三方 CDN**。
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy` 只开启需要的权限。
- `sw.js`、`version.json`、`deploy.json`、`index.html`：`Cache-Control: no-cache`。
- 文件名里带内容哈希的资源，以及 `vendor/`、`data/icons/`：`public, max-age=31536000, immutable`。前提是这些文件名确实带哈希，或者内容永远不会改；否则改用 `no-cache`。实现方要逐类核对并在总结里说明。
- 由脚本生成上面这些头，并写测试，确保它和 `server/src/http.js` 的 CSP 结构一致。

### 2.5 后端部署配置
- 新增 `deploy/docker/compose.api.yml`，可以作为 profile，也可以是单独文件。内容包括 server、ml、caddy：
  - Caddy 只代理 `api.<域名>`；
  - server 和 ml 只绑定回环地址或内部网络。
- 针对 2 GB 内存：
  - 给 ml 设内存上限，比如 `mem_limit: 900m`；
  - 训练批量和样本上限要保证峰值在限额以内，用现有配置或新增的环境变量控制；
  - server 设 `--max-old-space-size=384`。
- `.env.example` 增加 `CORS_ORIGINS`、`PUBLIC_API_ORIGIN`。
- 补充文档：服务器初始化（Docker 安装、防火墙只开放 80/443、自动安全更新）、SQLite 卷备份（每日用 `sqlite3 .backup` 备份到另一个卷，保留 7 份），以及升级流程。

## 3. 自动更新

现有机制保持不变。上线后的要求：
- Pages 的 `_headers` 让 `sw.js`、`version.json` 走 `no-cache`，这样新版本在下一次检查时就能被发现。
- 前端和后端可以分开升级，而且相邻版本必须兼容：
  - `/api/v1/config` 返回服务端版本；
  - 前端比服务端新、服务端还不支持某个接口时，降级为不使用这个功能，不能报错；
  - 先升级后端，再发布前端。

## 4. 上线前验证（主代理执行，结果记录到 `docs/LAUNCH_CHECK.md`）

| # | 项目 | 方法 | 通过标准 |
|---|---|---|---|
| 1 | Pages 产物 | 本机用纯静态服务器托管 `dist/pages/`，路径用根目录，也测一次子路径 | 没有 404，没有控制台错误，SW 能安装和接管页面 |
| 2 | 离线 | Chrome 访问后切到离线并刷新 | 能打开，能搜索，标记会保存 |
| 3 | 自动更新 | 构建 v(n)，打开页面后替换成 v(n+1) 的产物 | 页面空闲后自动切到新版本，筛选和滚动位置保留 |
| 4 | 不依赖 CDN | 用 Playwright 拦截所有第三方域名 | 识别模型、OCR、字体都能加载；没有第三方请求 |
| 5 | 跨域 API | 前端在 `:9750`，后端在 `:9751`，设置 `CORS_ORIGINS` | 注册、登录、同步、上传、拉取模型都正常；不在白名单的 Origin 被拒；预检返回 204 |
| 6 | 后端容器 | 本机 `docker compose -f compose.api.yml up --build`，不开 HTTPS profile，限内存 2 GB | 健康检查通过；一次训练的内存峰值在限额以内；重启后数据还在 |
| 7 | 安全头 | 检查 Pages 和 API 的响应头 | CSP、nosniff、Referrer-Policy 齐全；API 不泄露堆栈 |
| 8 | 版本兼容 | 新前端配旧后端、旧前端配新后端 | 不报错，功能正常降级 |
| 9 | 公开仓库导出 | 生成公开版目录并扫描 | 不含 `ref/`、`.codex-tasks/`、`JSON/`、userdata、本机密钥、学校邮箱；`LICENSE` 是 MITNC-1.1 |

**需要在线上实测的项目**（买好服务器、配好域名后，由用户或主代理执行）：
- 三大运营商晚高峰的延迟；
- 真机 iOS Safari 和 Android Chrome；
- HTTPS 证书签发。

## 5. 公开仓库发布

用户决定：
- 仓库名 `schema-index`，公开，许可证 MITNC-1.1（仓库已有 `LICENSE`）；
- 只有**一个初始提交**，作者邮箱用 GitHub noreply；
- 移除 `ref/`。

步骤：
1. 从当前 `main` 的 HEAD，用 `git archive` 导出到一个临时目录，删除 `ref/`。
2. 在临时目录里 `git init`，设置提交作者为 `<GitHub 用户名> <id+用户名@users.noreply.github.com>`，只做一次提交："首次公开发布 vX.Y.Z"。
3. 按 §4 第 9 项扫描。
4. 用户确认后，执行 `gh repo create schema-index --public --source . --push`，再设置仓库描述和 topics。
5. 本机原仓库保留完整历史，同时把公开仓库加为 remote `public`。以后公开发布用单独的流程：从 `main` 生成快照提交，不推送私有历史。具体做法在实现时再定，定之前先问用户。
6. 部署关联：可以由 Cloudflare Pages 连接这个 GitHub 仓库，运行 `node tools/build-pages.mjs`，输出 `dist/pages`。也可以在本机构建后用 `wrangler pages deploy` 上传。哪种方式由用户决定，需要用户的 Cloudflare 账号。
