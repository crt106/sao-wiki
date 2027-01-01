# 刀剑物语改图 Wiki

魔兽争霸 III 地图《刀剑物语改图》的非官方资料站。改图作者泠，Wiki 维护 crt106。

本站使用 Astro 输出静态网页。右上角的「主题」提供浅色、深色和跟随系统，默认跟随系统。相邻的「速查 / 绘卷」只切换阅读布局。绘卷模式展示浮城、英雄横幅与物品原图，速查模式压缩页头并将桌面目录移到左侧。按 `/` 或 `Ctrl + K` 可以搜索，手机使用导航栏的放大镜。全文模式支持以空格分隔多个关键词。

## Windows 快速开始

建议 Node.js 24、Python 3.12 和 Git。项目包含依赖锁文件，常规构建不需要地图工程。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-wiki.txt
npm ci
npm run dev
```

开发地址默认为 http://localhost:4321/ 。已有虚拟环境可以直接安装依赖。构建优先使用 `PYTHON` 环境变量，然后查找项目的 `.venv`，最后使用 PATH 上的 Python。

| 命令 | 产物和用途 |
|---|---|
| `npm run check` | 检查 Astro 和 TypeScript |
| `npm run build` | 输出到 `dist/`，校验本地路径、图片、标题锚点、技能和搜索目标 |
| `npm run preview` | 用 Astro 预览构建结果 |
| `npm test` | 在 Chrome 测试已构建的页面，拦截外部请求并模拟投票服务 |
| `npm run offline` | 构建并导出到 `dist-offline/`，可直接双击其中的 `index.html` |
| `npm test -- --offline` | 额外验证文件协议下搜索和跨页跳转 |

浏览器回归默认使用本机 Chrome，设置 `WIKI_BROWSER=msedge` 可使用 Edge。访问 localhost、127.0.0.1 或离线文件时，投票仅写本机状态。

### 在本机查看更新日志草稿

PowerShell 中按下面的方式构建独立预览。打开 `http://127.0.0.1:4322/` 后，从首页搜索框下方的「更新草稿」进入。草稿页面会标明尚未发布。

```powershell
$env:WIKI_PREVIEW_DRAFTS = "1"
try {
    npm run build
    if ($LASTEXITCODE -eq 0) { .\.venv\Scripts\python.exe -m http.server 4322 --bind 127.0.0.1 --directory dev/tmp/wiki-preview }
} finally {
    Remove-Item Env:WIKI_PREVIEW_DRAFTS -ErrorAction SilentlyContinue
}
```

预览输出在 `dev/tmp/wiki-preview/`，不覆盖正式站。默认构建、Pages 和常规离线导出均排除草稿。

## 文档维护

- 在 `docs/` 编辑 UTF-8 Markdown。英雄与物品模板见 `docs_template/`。物品文件名开头的四字符 ID 关联装备图标和配方，保留大小写。改名时注意旧网址和站内链接。
- 原有提示框、技能折叠、表格、围栏代码、标题 ID 和相对链接继续由 Python-Markdown 处理。英雄资料以一级标题为名，技能用折叠块。专属横幅使用 `hero_id`、`hero_title`、`hero_subtitle`、`hero_banner`，可选 `hero_intro`。示例见 [爱弥斯](docs/heroes/爱弥斯.md)。
- 更新日志保留 `docs/changelogs/posts/` 中的日期、分类、作者和草稿标记。带 `draft: true` 的日志不进入发布包和搜索。作者表在 `docs/changelogs/.authors.yml`。
- 页面版本优先取 `map_version`，缺省值和主导航在 [wiki.ts](src/lib/wiki.ts)。详细数据仍应根据地图触发器验证。首页说明与署名沿用 [首页文档](docs/index.md)，新版首页入口和绘卷在 [Home.astro](src/components/Home.astro)。
- 合成关系读取 [可合成物品](docs/info/可合成物品.md) 的固定配方、提升链和料理数量。侧栏将正文反向引用与配方用途分开显示。随机打造表保留概率说明。
- [wiki.py](scripts/wiki.py) 在构建时解析内容和 Git 历史，[prepare.mjs](scripts/prepare.mjs) 输出两级搜索索引及静态资源到 `.wiki/`，Astro 从中生成页面。修改 Markdown 后开发服务会自动刷新。旧 MkDocs 配置、模板和演出脚本保留用于对照，Astro 的正式构建不调用 MkDocs。

### 图鉴与首领的四字符 ID

主标题、正文、表格和链接文字使用游戏内名称。构建时将当前条目的 ID 放在副标题中，只显示一次，保留原始大小写。站内搜索可直接输入 ID。

- 物品从文件名的四字符前缀读取。英雄使用 [英雄 ID 表](art/heroes.json) 中的基础单位 ID，新增英雄时用 Markdown 文件名去掉扩展名作为键。`hero_id` 继续控制横幅主题。
- 独立 Boss 页在 YAML 页头写 `unit_id: nJ00`。多 Boss 攻略在对应二级或三级标题末尾加 `{data-unit="n02B"}`。已有锚点时写在同一组花括号里，如 `{#floor-75 data-unit="nB75"}`。
- 同一节介绍多个单位时，给每个 ID 注明名称，如 `{data-unit="n013:墓地的宿主 n012:悲哀魔人 n014:死亡执行者"}`。仅在介绍该单位的章节标注，前置条件、掉落引用和目录无需重复填写。

## 美术资源

[art](art/) 包含首页浮城图、书法字形子集、图集与图标坐标。字形来自 Ma Shan Zheng，许可见 [OFL](art/OFL.txt)。未提供对应图标的条目使用名称或部位标记。原画及爱弥斯的演出按点击加载。

黄泉（雷电·忘川守·芽衣）的「一刀缭断」每次新加载页面时自动静音播放一次，刷新会重置，页内跳转和切换主题不会重播。右下角可开关音效或跳过，也可按 Esc 退出。绘卷与速查均支持手动重播。开启系统的「减少动态效果」时仅手动播放。

演出入口见 [RaidenIntro.astro](src/components/RaidenIntro.astro)，仅 `hero_id: raiden` 引入脚本。[渲染代码](src/client/raiden/) 读取当前视口，支持 HTML-in-Canvas 时直接绘制排版，其他浏览器近似重绘文字和版面。没有 WebGL 2 时使用 CSS 简版。音效 [raiden-cut.m4a](art/raiden-cut.m4a) 与画面共用 6.3 秒时间轴。

站徽、图鉴入口和英雄纹章使用 [Game-icons.net](https://game-icons.net/) 的图标，经 `@iconify-json/game-icons` 在构建时选取。新增图标时在 [作者清单](src/lib/game-icons.json) 登记名称和作者，并核对 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 署名链接。搜索、主题与翻页控件使用 [Lucide Astro](https://lucide.dev/guide/astro)。两套图标都在静态 HTML 中直接输出 SVG，页脚「图标署名」链接到构建时生成的 `art/icons.txt`，其中含原图网址和 Lucide 许可。

要更新图集，在本机准备含 `table/unit.ini`、`table/item.ini` 和 `resource/` 的地图工程，确认 [英雄 ID 表](art/heroes.json) 对应当前版本。以下是独立的维护步骤。

```powershell
.\.venv\Scripts\python.exe -m pip install Pillow
$env:PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
node scripts/pack-icons.mjs "地图工程目录"
```

只导出能在地图工程中定位的图标。检查生成的 WebP 图集及 `atlas.json` 后一同提交。切勿将地图工程或本地密钥提交到仓库。

## 发布

[自动发布流程](.github/workflows/deploy.yml) 仅在推送到 master 时运行。根目录版和子目录版均通过校验后，将 `dist-pages/` 同步到 GitHub Pages 和自建服务器。两个线上站点都使用 `/sao-wiki/` 路径。根目录版 `dist/` 用于本地预览和导出离线站。访问计数仅在 `WIKI_COUNTER=1` 时启用。站点地图默认采用原 GitHub Pages 地址，可通过 `WIKI_ORIGIN` 指定自建站点源。

在 PowerShell 中检查子目录构建和交互时使用以下命令。

```powershell
$env:WIKI_PAGES = "1"
npm run build
npm test
Remove-Item Env:WIKI_PAGES
```

旧版使用的 `site/` 与 Astro 发布目录相互独立。勿直接修改构建产物。
