# SCHEMA//INDEX

《失落星船：马拉松》方案拥有记录工具。界面使用原生 HTML、CSS 和 ES Modules，应用和测试均无 npm 依赖。数据和图标随站点发布。Google Fonts 不可用时自动使用系统字体。

## 本地运行

在项目根目录执行以下命令。

```sh
python -m http.server 8000
```

打开 [http://localhost:8000/](http://localhost:8000/)。请保持主机名与端口一致，浏览器按来源单独保存记录。直接双击 HTML 文件会受到浏览器模块和数据加载限制。如仅在本机使用，可在命令后加 `--bind 127.0.0.1`。

## 记录与搜索

- 用中文、英文、拼音全拼、首字母或编号查找。按 `/` 聚焦搜索，按 `Esc` 退出弹窗或清空搜索。仅有一个未拥有结果时，搜索框内按回车即可标记并清空搜索。
- 点物品名看详情，右侧方框切换拥有状态。最近一次标记可在 6 秒内撤销。详情中可编辑中文名、恢复默认、标记旧物品及查看来源。
- 类别、稀有度和数据分级各组内取并集，组间取交集。筛选保存在当前标签页的 sessionStorage。旧物品默认隐藏。显示旧物品只影响浏览，进度分母和已拥有计数始终排除旧物品。
- 编号按类别、稀有度和英文名生成。当前 M77 的完整编号为 `SCH-0004`。为兼容验收示例，`SCH-1` 额外包含 M77，精确查找 1 号可用 `SCH-0001`。数据更新可能改变序号，记录始终以原始 id 关联。
- 记录仅保存在本机浏览器的 `schema-index:v1`。换设备、清理浏览器数据或重置前，请先在设置中导出 JSON。合并保留本机设置，标记时间和自定义名冲突时采用导入值。替换会恢复导入文件中的设置。导入前在同一来源下保留最近三次备份，键名前缀为 `schema-index:v1:backup-`。清空拥有记录只移除拥有标记。重置会恢复初始状态，历史备份单独保存。

## 重新生成数据与运行测试

建议使用 Node.js 22.19 或更新版本。仅当源数据变更或需要复核输出时才需重新生成。

```sh
node tools/build-app-data.mjs
node --test tests/
```

生成脚本读取 `data/items.json`、`data/pinyin.json` 和图标路径，写入 `data/app-data.json`。重复 id 会中止生成，缺失图标只告警。更新数据版本时同步修改脚本中的 version。测试覆盖编号、分级、排序、检索、状态恢复、导入及模拟离线缓存。

若运行环境限制 Node 创建子进程，出现 `spawn EPERM`，可用以下命令在当前进程中执行相同的测试入口。

```sh
node --experimental-test-isolation=none --test tests/index.js
```

## 部署到 GitHub Pages

1. 将 `index.html`、`manifest.webmanifest`、`sw.js`、`src/`、`assets/`、`data/app-data.json` 和 `data/icons/` 按当前相对位置放在发布目录，提交到要发布的分支。
2. 在仓库 Settings → Pages 中选择 Deploy from a branch，选择该分支和包含入口的根目录，保存。无需打包，站点支持仓库名子路径。
3. 打开 Pages 的 HTTPS 地址。第一次联网访问会安装 Service Worker，第二次访问后可断网刷新。图标按需缓存，尚未缓存的图标离线时以几何符号替代。
4. 发布外壳或图标变更时，递增 `sw.js` 中的 version 并同步 files 列表。仅更新数据时，后台检查新的 generated_at 和 version，按“刷新”载入新版。离线功能需要 HTTPS 或本机 localhost 环境。

## 浏览器复核

建议使用单独的浏览器配置或测试端口，避免影响日常记录。用 360 × 640 视口检查首屏 5 行、筛选条横滑、置底搜索和抽屉。用键盘 Tab、Shift+Tab 和 Esc 检查焦点进出，切换深浅色及减少动效。搜索 `m77` 并按回车，刷新核对进度。导出后检查输入“清空”前确认按钮是否禁用，再测试合并与替换。联网刷新两次，检查 Service Worker 已控制页面，再切换浏览器开发工具到离线并刷新。

非官方粉丝工具，与 Bungie 无关联。Marathon 是 Bungie, Inc. 的商标。物品图标来自 Marathon Fandom Wiki 社区。
