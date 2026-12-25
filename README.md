# SCHEMA//INDEX

《失落星船：马拉松》方案拥有记录工具。界面使用原生 HTML、CSS 和 ES Modules，应用和测试均无 npm 依赖。数据和图标随站点发布。Google Fonts 不可用时自动使用系统字体。

## 静态运行

在项目根目录执行以下命令。

```sh
python -m http.server 8090 --bind 127.0.0.1 --directory web
```

打开 [http://127.0.0.1:8090/](http://127.0.0.1:8090/)。请保持主机名与端口一致，浏览器按来源单独保存记录。直接双击 HTML 文件会受到浏览器模块和数据加载限制。启动时请求 `/api/v1/config`，静态服务器返回 404 属于预期行为。静态模式沿用 v1.7.1 本机存储、手工特征与模板识别。

## 版本发布与迁移

使用 Node 22 和装有 `ml/requirements.txt` 所列依赖的 Python。执行 `npm run release patch`、`npm run release minor` 或 `npm run release major`。需要构建 Windows 便携包时追加 `-- --portable`。Windows PowerShell 也可以直接运行 `npm.cmd run release minor`。

发布脚本以 package.json 的 version 为准，扫描 web/，生成 version.json、SW 的发布块、根目录过渡文件和更新记录。它运行 npm test、隔离副本中的 ML 单元测试、契约示例和发布一致性检查，失败会还原版本及生成文件。只有在 ML 轨道暂时无法运行时才用 `-- --skip-ml-tests`，并在交付时说明。脚本仅读取 git log，不提交或推送。独立复核可运行 `node --input-type=module -e "import {verify} from './tools/release.mjs';verify()"`。本地开发无需发布。

根目录的 **sw.js 和 index.html** 由发布流程维护，须与 web/ 一起保留。原先从仓库根目录运行 Python 静态服务器的用户可以继续打开旧网址。浏览器导航时会检查原作用域的 sw.js，过渡 SW 接管旧页、清理对应缓存并注销。请先运行新版本地服务，在同一个浏览器配置中用原来的主机名和端口普通刷新一次。若仍停在旧缓存中，可在 Chrome 开发者工具的 Application → Service Workers 点击 Update 后刷新。不要清除站点数据。

部署映射在 `deploy/migrations.json`。同源路径迁往 /web/，Node 也将根入口重定向到 /web/。旧网址 localhost:8000 和 127.0.0.1:8000 分别迁往 http://127.0.0.1:8730/。目标不在线时可点“暂时继续使用这里”，之后重新打开原网址重试。成功提交后旧站保留数据并标记已迁移，再次访问直接跳转。请在 24 小时内让新版页面完成导入。模板和样本按物品及图片内容去重，清单按键保留较新的修改，缺少修改时间且有冲突时优先本机。登录令牌不转移。单个包上限 64 MiB，仅本机服务接收，保存在数据库旁的 migration/ 下，导入后删除。仓库根目录静态服务仅应绑定回环地址，避免对外公开本机资料。

同网址更新在页面加载、回到前台及每 30 分钟检查。新版下载完成后等待空闲，自动刷新并恢复筛选、搜索、详情和滚动位置。升级前在 IndexedDB 的 schema-index-backups 库保留最近三份快照。迁移失败会暂停启动，可以导出备份或重试。

## 主程序

使用 Node.js 22.19 或更新的 22.x，主程序无 npm 运行时依赖。在项目根目录执行命令。Windows PowerShell 如限制 npm 脚本，可用 npm.cmd。

### 本地版

首次准备离线资源需要联网，在 Windows PowerShell 执行 `./deploy/portable/vendor.ps1`。脚本将 TF.js、Tesseract、简体中文及英文 OCR 模型和字体写入 `web/vendor/`。缺少资源时保留系统字体、手动选择区块和手工特征匹配。本地运行不请求 CDN。

```sh
npm run dev:local
```

默认打开 [本地站点](http://127.0.0.1:8730/)。开发命令优先使用本机 Python 的 marathon_ml 服务，需预先安装 ML 轨道的依赖。启动不可用时使用内存 mock-ml，终端会提示。mock 只校验格式与空白图，提供固定清单、小型测试模型和示例日志，不训练。设置 PORT、ML_PORT 可分别修改默认的 8730、8731，PYTHON 指定 Python 可执行文件。单独运行主程序用 `node server/src/main.js --mode local`，配套服务通过 ML_URL 和 ML_KEY 指定。本地模式只允许回环地址。

### 云端版

运行 `node server/src/main.js --mode cloud`，设置 ML_URL、ML_KEY、USER_HASH_SECRET、ADMIN_TOKEN。请使用独立的随机密钥，保持用户哈希密钥稳定。HOST 和 PORT 设置监听地址，DB_PATH 默认为 userdata/server.db。命令行支持同名小写连字符参数，例如 `--license-version 2026-12-25-draft`。正式部署前需审阅许可、补充联系方式，并将每个新版本存为 server/license/USER_LICENSE.<版本>.md，修改 LICENSE_VERSION 后重启。拒签时清单只读，仍可导出或删除账号。

部署时在 deploy/docker 下复制 .env.example 为 .env，替换域名和三个密钥。使用 `docker compose --profile https up -d --build` 启动 Caddy、主程序和真实 ML。构建需要 ML 轨道的 requirements.txt、代码和初始模型。已有 HTTPS 代理时可省略 profile，转发到仅绑定回环的 SERVER_PORT。启用 TRUST_PROXY=1 时代理必须覆盖 X-Real-IP。管理页位于 /admin/，输入 ADMIN_TOKEN 只读查看当日统计和训练趋势。数据库与模型由独立命名卷保存。

### 数据与同步

首次注册需读完许可并勾选同意。保存完整 ID 和四位 PIN，换设备时在恢复账号页输入。首次登录有本机记录时可合并或以服务器为准。每次编辑先写浏览器，再发送更改。联网恢复或每 15 秒重试并检查其他设备的更改。设置中显示同步状态。仅同步 owned、legacy、names、implants，界面偏好按设备保存。

清单操作采用 `{path:"owned",key:"物品 ID",value:时间戳或 null,at:毫秒时间戳}`。服务器按 path 和 key 保留时间较新的记录，同时间保留先到值。返回 state[path][key] 为 {value,at}，删除时保留 null 以防旧操作复活。时间以设备时钟为准。样本按 200 条和 1 MiB 两项上限自动拆分，日配额按 UTC 计算。主程序按批幂等，失败的转发、删除和隔离在 SQLite 中排队，服务恢复后继续处理。统计反映主程序收到的过滤结论，ML 后续自动晋升暂无逐样本回传接口。

### Windows 便携版

在 Windows x64 PowerShell 执行 `./deploy/portable/build.ps1`。脚本下载 Node 22、Python 3.11 嵌入版和 cp311 win_amd64 的 NumPy、Pillow wheel，下载前端资源并做导入检查。包内保留压缩 wheel，首次启动时解包到 userdata/site-packages，运行期需要额外磁盘空间。NumPy 与 Pillow 版本直接读取 ml/requirements.txt 中的固定版本。输出 deploy/portable/out/SchemaIndex-portable-win64.zip，构建日志会显示解压后大小。解压后双击启动.bat，关闭启动窗口结束服务。服务端数据在 userdata/，浏览器离线副本仍保存在浏览器中。

## 截图识别

点击顶栏的“截图识别”，选择一张或多张军械库截图，也可直接拖入图片或按 Ctrl+V 粘贴。请保留区块标题与完整格子。原始截图只在本机处理。云端在用户确认后上传 64×64 灰度格子及标签用于公共训练，本地版只发往本机服务。静态与云端模式首次使用通过 jsDelivr 加载 Tesseract.js 及简体中文、英文模型，Service Worker 会缓存这些资源。可跳过 OCR，按截图标题手选类别。离线时只有已缓存的图标能参与首次比对。

高置信度结果默认勾选，发现误识别时点“报告错误”，包括本机模板命中的格子。低置信度结果可点选候选或更改稀有度。“都不是”和“报告错误”都会把格子移入待确认栏，可直接撤回。输入中文、英文或拼音，在当前区块或全库搜索，用方向键和回车或直接点选。免费格也算解锁，颜色不明确时请手选稀有度。手动确认后可改选，忽略后可撤回。

校正到已有方案时，该行显示“已拥有 · 已校正”，保留原拥有时间。没有新增方案时可单独提交校正样本。有新增时，按钮显示新增件数，下方另列随同提交的校正样本数。待确认和忽略的格子不提交。

确认标记后，本机保存匹配模板和 64×64 灰度训练样本。撤销会删除本次写入的训练样本，保留识别模板。设置中可查看两者的条数并分别清除，不影响拥有记录。模板和样本均不写入导出的 JSON。

用 `node tests/recognition-report.mjs` 复现[逐格实测表](tests/recognition-results.md)。脚本解码原始 PNG，以已知标题代替 OCR，不读取本机学习模板。

从仓库根目录的静态服务打开 [识别校正布局测试](tests/recognition-layout.html)，页面会检查 320、390、1440 像素宽度下的结果行、待确认栏和提交区，列出横向溢出的组件。

## 记录与搜索

- 当前目录共收录 899 个方案和 7 把默认解锁武器。默认武器可直接在军械库购买，支持改名和标记旧物品。它们不计入方案进度，按回车不会标记或清空搜索。
- 植入物和护盾的详情卡显示中文效果与属性增量。青绿色表示增加，红色表示减少，条长表示增量绝对值在 0 到 100 刻度上的位置。第 2 赛季旧数据有待核对提示。
- 使用“编辑属性”或“添加属性”可修改当前稀有度的中文效果和最多 6 条属性。每条增量须为 -100 到 100 的整数。修改仅保存在当前物品上，可恢复默认。导出包含这些修改，导入兼容旧版文件。合并时属性列表和中文效果分开处理，同一字段以导入值为准。
- 模组按武器芯片、武器瞄准镜、武器发电机、武器弹匣、武器枪口、武器前握把和专用武器模组分组。搜索“专用”可找到机枪护盾、冲锋枪库存模组和狙击枪的枪管。
- 植入物按头部、躯干、腿部、护盾分组，核心按 8 种外壳分组。选中类别后可多选类型、部位或外壳，其他类别不受影响。取消类别会同时清除其子类选择。搜索支持中英文子类名，统计面板可查看各小组的拥有进度。
- 护盾归入植入物，原有编号保持不变。搜索“模组”“武器配件”“配件”或“mod”都能找到模组，名称匹配的结果优先显示。
- 在“全部”状态下选择“默认解锁”可查看这 7 把武器。它们按英文名排序，使用独立编号 `DEF-01` 至 `DEF-07`，可简写为 `def-1` 等。
- 用中文、英文、拼音全拼、首字母或编号查找。按 `/` 聚焦搜索，按 `Esc` 退出弹窗或清空搜索。仅有一个未拥有结果时，搜索框内按回车即可标记并清空搜索。
- 点物品名看详情，右侧方框切换拥有状态。最近一次标记可在 6 秒内撤销。详情中可编辑中文名、恢复默认、标记旧物品及查看来源。
- 详情中的“同名各稀有度”按固定顺序列出同组全部方案，荧光绿描边标出当前项。切换后焦点留在所选稀有度按钮上。编辑或恢复中文名会同步到整组。分组按去除首尾空格后的英文名精确匹配，区分大小写。默认解锁武器不参与分组。拥有、旧物品标记和导入的名称仍按单个 id 记录。
- 详情操作会保留列表位置和筛选。关闭详情时焦点回到原行，原行已隐藏时会优先选择相邻行。
- 类别、稀有度和数据分级各组内取并集，组间取交集。筛选保存在当前标签页的 sessionStorage。旧物品默认隐藏。显示旧物品只影响浏览，进度分母和已拥有计数始终排除旧物品。
- 编号按类别、稀有度和英文名生成。当前 `SCH-0004` 和 `sch-4` 均可查到 M77 突击步枪，`sch-1` 对应马格南巨级。数据更新可能改变序号，记录始终以原始 id 关联。
- 浏览器优先写入 `schema-index:v1`。换设备、清理浏览器数据或重置前，请先在设置中导出 JSON。合并保留本机设置，标记时间和自定义名冲突时采用导入值。替换会恢复导入文件中的设置。导入前在同一来源下保留最近三次备份，键名前缀为 `schema-index:v1:backup-`。清空拥有记录只移除拥有标记。重置会恢复初始状态，历史备份单独保存。

## 重新生成数据与运行测试

建议使用 Node.js 22.19 或更新版本。仅当源数据变更或需要复核输出时才需重新生成。

```sh
node tools/build-app-data.mjs
npm test
```

旧测试保留在 tests/，可用 `node --test tests/` 单独运行 87 项回归。npm test 同时运行 server/test/ 和 tests/v2.test.mjs，测试服务仅使用随机回环端口。若尚未下载 web/vendor/tf.es2017.min.js，真实 TF.js 推理用例会明确标为跳过。可执行 `./deploy/portable/vendor.ps1 -TensorFlowOnly` 获取 ES2017 运行时后重跑，测试会对照预训练模型的 golden-io.json 校验五组嵌入。

生成脚本读取 `web/data/items.json`、`web/data/default-unlocked.json`、`web/data/pinyin.json`、`web/data/mod-slots.json` 和只读校订文件 `web/data/overrides.json`，检查图标路径后写入 `web/data/app-data.json`。模组类型缺失或无效时会告警并保留原子类别。重复 id 会中止生成，缺失图标和未知校订 id 只告警。更新数据版本时同步修改脚本中的 version。

植入物默认属性来自 `web/data/implant-stats.json`。校订文件可在 `implants` 中按 id 覆盖 `stats` 或 `eff_zh`，校订后不再标记为待核对。加载或导入记录时会移除与默认值相同的植入物字段，以及未知 id 和非植入物的属性记录。

校订名按单个 id 覆盖中文名，拼音仍来自拼音索引。用户自定义名优先，恢复默认后显示校订名或原名。旧物品状态也优先采用用户选择。取消默认旧物品标记会保存 `false`，重新标记时移除本地覆盖。打开应用和导入记录时，会自动清理与当前数据完全一致的本地名称和旧物品标记。未知 id 的拥有、名称和旧物品记录会保留。

若运行环境限制 Node 创建子进程，出现 `spawn EPERM`，可用以下命令在当前进程中执行相同的测试入口。

```sh
node --experimental-test-isolation=none --test tests/index.js server/test/index.mjs
```

## 部署到 GitHub Pages

1. 以 `web/` 的内容作为静态发布根，保留所有内部相对路径。无需发布 server、ml、contracts 或项目根目录。
2. 在 Pages 发布工作流将上传目录设为 web/。站点支持仓库名子路径。
3. 打开 Pages 的 HTTPS 地址。第一次联网访问会安装 Service Worker，第二次访问后可断网刷新。类别像素图标随应用预缓存，物品图标按需缓存。离线时未缓存的物品图标会显示对应类别的像素图标。
4. 发布前运行上文的 release 脚本。离线功能需要 HTTPS 或本机回环地址。

## 浏览器复核

建议使用单独的浏览器配置或测试端口，避免影响日常记录。用 360 × 640 视口检查首屏 5 行、筛选条横滑、置底搜索和抽屉。用键盘 Tab、Shift+Tab 和 Esc 检查焦点进出，切换深浅色及减少动效。搜索 `m77` 并按回车，刷新核对进度。导出后检查输入“清空”前确认按钮是否禁用，再测试合并与替换。联网刷新两次，检查 Service Worker 已控制页面，再切换浏览器开发工具到离线并刷新。

非官方粉丝工具，与 Bungie 无关联。Marathon 是 Bungie, Inc. 的商标。物品图标来自 Marathon Fandom Wiki 社区。

## 许可证

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)

本项目代码采用 [MITNC-1.1](LICENSE) 许可证。游戏数据、物品图标等第三方内容不在该许可证的授权范围内，详见 [第三方内容声明](THIRD_PARTY_NOTICES.md)。
