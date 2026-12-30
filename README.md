<p align="center">
  <img src="icon.svg" width="88" height="88" alt="TaskPulse icon" />
</p>

<h1 align="center">任务脉搏 TaskPulse</h1>
<p align="center"><strong>每条任务，都有迹可循。</strong><br/>把待办、思考、工具调用、实时输出和耗时，汇成输入框上方的任务驾驶舱与底部进度胶囊；原生重复流水账自动收起。</p>

<p align="center">
  <a href="README.en.md">English</a> · <a href="docs/demo.html">离线交互预览</a> · <a href="https://github.com/hexiaotan/dsh-task-pulse">GitHub</a>
</p>

![任务脉搏 TaskPulse — 运行态：待办清单、自动执行过程和底部进度胶囊](docs/preview.png)

<p align="center"><sub>v0.2.0 离线演示页的运行态（由与插件相同的控制器、组件和样式渲染，1440×1000）。</sub></p>

<p align="center"><img src="docs/preview-dark.png" width="880" alt="TaskPulse 深色主题运行态" /></p>

<p align="center"><sub>深色运行态。浅色 / 深色预览图均由真实组件渲染。</sub></p>

## 它解决什么问题

AI 执行长任务时，界面往往被两类信息淹没：一个只说“思考中”的转圈，以及一串不断刷屏的“思考… / 更新任务清单… / 运行命令…”。TaskPulse 把同一份实时数据整理成一个视野：

- **任务驾驶舱**：替换 `conversation.input.dock` 上原有的 `todo` 面板。显示总进度条、当前焦点任务、逐项状态与每步耗时、整轮计时。
- **自动执行过程**：同一张卡片里实时列出“思考 / 工具 / 回复”等步骤。工具调用显示工具名、原始参数、实时状态；完成后保留结果、错误与耗时，可逐条展开或收起。
- **底部进度胶囊**：收起卡片或滚动离开输入框后，窗口底部仍有 `任务执行中 · n/N · 00:00`，点一下重新展开。
- **开始前就亮起**：提交请求后先出现“正在准备任务”的等待卡片与胶囊，待办或过程步骤一到就无缝切成真实内容。

## 功能

- **每次任务自动出现**：无需额外交互。任务开始、等待确认、完成、部分完成或出错都有明确状态。
- **待办 + 自动过程合一**：待办来自 `todo_write` 投影；思考、工具调用与输出来自插件宿主投影 `taskPulseProcess`（`sessionProjections.register`）。同一轮内实时更新，不调用额外模型。
- **原生流水账自动隐藏**：通过宿主公开槽位替换原生 todo 面板；通过作用域受限、可逆的样式隐藏原生 `call:` 工具行和 `data-variant="think"` 思考行，保留你的提示、最终回复、用量与时间。禁用或卸载插件时过滤样式自动移除，原生界面立即恢复。
- **真实计时**：当前步骤与整轮耗时每秒更新；步骤耗时来自投影事件里记录的 `startedAt / endedAt`，缺失时显示 `—`，不编造历史。
- **可操作的过程详情**：每条过程记录可点击展开原始思考、工具参数、结果与错误；运行中的工具显示转圈与已用时间。
- **双语、无障碍、双主题**：跟随宿主语言；`progressbar`、`aria-live`、键盘可操作；`light-dark()` 主题；尊重 `prefers-reduced-motion`。
- **安静且透明**：零网络请求、零遥测、零额外模型或工具调用、零后台轮询线程。数据仅在内存中渲染。

## 安装

### 从 Release 压缩包安装（当前推荐）

从 [GitHub Releases](https://github.com/hexiaotan/dsh-task-pulse/releases) 下载 `dsh-taskpulse-0.2.0.tgz`，在 DSH 插件管理的本地安装入口选择该文件，重启 DSH 后启用 **任务脉搏 TaskPulse**。

> **包名**：npm 上的 `dsh-task-pulse` 已被另一位作者的侧边栏插件占用，因此本项目发布名为 **`dsh-taskpulse`**；GitHub 仓库名保持 `hexiaotan/dsh-task-pulse`。市场条目位于 [`market/listing.json`](market/listing.json)，上架步骤见 [`docs/market-submission.md`](docs/market-submission.md)。

### 环境要求

| 项目 | 要求 |
| --- | --- |
| DSH | `>=0.3.0-rc.5 <0.4.0`（在 0.3.0-rc.5 实机验证） |
| 构建环境 | Node.js ≥ 20，npm |
| 运行时依赖 | 无额外运行时依赖（`zod` 已打入宿主入口包）；React 18 / 19 由宿主提供 |

## 五分钟上手

1. 安装并启用插件，重启 DSH。打开任意会话，输入框上方的原生 todo 面板会换成 TaskPulse。
2. 让智能体执行一个多步骤任务，例如：“先列出 3 项待办，逐项完成；第二项运行时用终端输出三行并等待 3 秒。”
3. 提交后先看到等待卡片；待办与步骤出现后，卡片实时显示进度、逐项耗时以及与 DSH 原生数据一致的思考 / 工具过程。
4. 原生对话区不再重复显示“思考 / 更新任务清单 / 运行命令”等行，只保留你的消息、最终回复与用量时间；想回看过程时，展开 TaskPulse 卡片中的对应行。
5. 结束后卡片短暂停留，底部胶囊保留完成状态与耗时；可点 `···` 暂时隐藏胶囊，或点卡片右上角关闭本轮记录。下一轮任务开始时会自动再次出现。

> **不需要删除 DSH 内置的 `todo_write` 工具**。它是模型更新任务清单的数据源；TaskPulse 替换的是原生界面并隐藏重复显示，禁用插件即可恢复，不修改任何 DSH 核心文件。

## 离线预览

打开 [`docs/demo.html`](docs/demo.html)（单文件自包含，无网络请求），右上角切换 **准备中 / 执行中 / 待确认 / 已完成 / 部分完成**。预览中的待办和自动执行过程即使用真实组件、真实投影字段结构与样式，只替换了时钟和演示数据。

## 真实验证（v0.2.0）

- **自动化**：`npx tsc --noEmit` 通过；`npm test` 6 个测试文件、**70 / 70** 通过（含投影归并、客户端控制器、UI、打包契约、原生流水账过滤）。
- **真实宿主**：把最终 `dsh-taskpulse-0.2.0.tgz` 装入全新隔离 profile `pulse-smoke3` 的 DSH `0.3.0-rc.5` Web 宿主，通过真实模型会话验证（不改动日常 profile 的依赖）。
- **实时过程**：观察到一个真实任务在 28 秒内完成：卡片先进入通用运行态并展示思考行；待办出现后显示 `0/3 → 1/3 → 2/3 → 3/3`；运行中的 `pwsh` 工具自动展开原始参数和“调用中，等待结果…”，随后逐条记录完成结果与耗时；最终显示 `任务完成 3/3 00:27`、22 个过程步骤。
- **原生过滤**：刷新真实会话后，DOM 中存在 14 个原生思考块与 16 个原生工具调用行，过滤后可见数量均为 **0**；用户消息、最终回复与用量时间保持可见，卡片和底部胶囊正常，浏览器控制台零错误。
- **过滤后再跑一轮真实任务**：23 秒完成，`3/3 00:22`，过程栏显示“已记录”并可展开 22 步；原生思考 / 工具行隐藏，TaskPulse 卡片与胶囊正常出现。
- **最终压缩产物复验**：重新打包（`zod/mini` + 代码压缩 + 预览图调色板压缩，约 331 KB packed）后在 `pulse-smoke3` 重跑，真实任务 19 秒完成，`3/3 00:19`，22 步可展开，控制台 0 错误；详见验证记录 6.1 节。

完整证据、复现命令与 DOM 校验见 [`docs/verification.md`](docs/verification.md)。

## 开发

```bash
npm install
npm run build          # 生成 lib/index.js（宿主投影）与 lib/client.js（浏览器包）
npm run typecheck      # TypeScript 严格检查
npm test               # 构建后运行 6 个测试文件、70 个测试
npm run build:preview  # 重新生成 docs/demo.html
npm run listing:build  # 从 package.json、文案与 icon.svg 重新生成 market/listing.json
npm run pack:check     # 发布门禁：导出、元数据、tarball 内容与体积
npm pack               # 生成 dsh-taskpulse-0.2.0.tgz
```

### 重新生成市场预览图

```powershell
$u = 'file:///C:/Users/86159/Desktop/dsh改动文件夹/dsh-task-pulse/docs/demo.html?state=running'
npx playwright screenshot --channel chrome --color-scheme light --viewport-size "1440,1000" --wait-for-selector ".tp-card" --wait-for-timeout 900 "$u" "docs/preview.png"
npx playwright screenshot --channel chrome --color-scheme dark --viewport-size "1440,1000" --wait-for-selector ".tp-card" --wait-for-timeout 900 "$u" "docs/preview-dark.png"
```

请把路径替换为本机仓库路径。`screenshots.json` 当前列出 `docs/preview.png`。

## 结构

```text
src/
  index.ts                 宿主入口：注册 taskPulseProcess 会话投影（Zod schema + fold）
  client/
    index.ts               apply()：挂载原生流水账过滤、替换 input.dock 的 todo 槽位
    filter.ts              可逆的原生思考/工具行隐藏样式（带 disposer）
    TaskPulse.tsx          PulseSurface、任务驾驶舱、过程时间线、底部胶囊、ARIA
    model.ts               纯函数推导：todo/session/process 投影 → phases、focus、timings、步骤视图
    controller.ts          PulseController：计时、订阅、本地持久化、折叠/关闭状态
    storage.ts             localStorage / sessionStorage 安全封装
    styles.ts              全部 CSS（light-dark、reduced motion、响应式、过程行）
    locale.ts              zh / en 文案
    preview.tsx            离线预览壳与演示场景（不进入 client bundle）
scripts/
  build.mjs                esbuild：宿主入口 + 带宿主模块加载封装的浏览器包
  build-preview.mjs        生成自包含 docs/demo.html
  build-listing.mjs        生成市场条目
  pack-check.mjs           发布前自动门禁
tests/
  model.test.ts            待办状态、焦点、计时、进度与过程视图推导
  projection.test.ts       taskPulseProcess 的 Zod、事件归并、错误/工具结果/多轮
  controller.test.ts       生命周期、存储、订阅、可见性、落盘恢复
  ui.test.tsx              渲染、交互、ARIA、双语、过程行展开
  filter.test.ts           原生过滤选择器与可逆清理
  bundle.test.ts           打包产物、宿主注册契约与过滤副作用
market/
  listing.json             format-1 市场条目
  description.md           市场详情页文案（中英）
docs/
  demo.html                自包含交互预览
  preview.png              市场截图（真实组件渲染，浅色）
  preview-dark.png         市场截图（真实组件渲染，深色）
  verification.md          真实宿主冒烟记录与复现方法
  market-submission.md     上架与发布步骤
icon.svg                   插件图标
cordis.patch.yml           声明 bundle 挂载行
screenshots.json           市场截图清单
```

## 隐私与权限

| 访问项 | 用途 |
| --- | --- |
| 宿主已记录的会话事件（思考、工具调用、输出、回复） | 宿主投影在内存中折算出当前轮的自动执行过程；不新增录制、不写文件 |
| DSH 客户端待办、会话、状态与过程投影（前端已加载数据） | 渲染卡片、过程时间线与底部胶囊 |
| 浏览器 `localStorage` | 记住卡片在某会话中是否折叠或关闭、底部胶囊是否隐藏 |
| 浏览器 `sessionStorage` | 仅当前标签页保存 24 小时内的运行起点锚点，刷新同标签页时恢复总耗时 |
| 网络 | **不访问** |
| 文件系统 / 子进程 / 系统凭据 | **不访问** |
| 模型调用 / 额外工具调用 | **不调用** |

思考内容与工具参数会在 TaskPulse 卡片中显示（这与 DSH 原生界面已经展示的内容一致）。所有任务文本只存在于当前页面内存和宿主内存投影；无上报、无遥测、无远程资源。离线预览页也不发网络请求、不加载 CDN。

## 已知边界

- **原生过滤依赖宿主的 DOM 标记**：当前针对 `data-chat-anchor-key^="call:"` 与 `data-variant="think"`。若 DSH 未来大版本更改这些属性，原生重复行可能重新出现，但 TaskPulse 自身仍能工作；需要随宿主升级更新 `src/client/filter.ts`。过滤只作用于本插件的样式元素，卸载即恢复。
- **“自动执行过程”覆盖本轮事件**：宿主投影记录当前轮（turn）从开始到结束的思考、工具、错误与最终回复，并在新轮开始时重置；历史轮次可在 DSH 自己的轨迹 / 会话记录中查看。未产生这些事件的纯问答只显示短暂的通用运行卡片。
- **单个过程列表高度有限**：卡片内过程区有最大高度并可滚动；最新记录会保留在列表中，旧记录不会丢失，可滚动查看或在过程区展开详情。
- **耗时来源**：宿主投影为每个事件保存真实 `startedAt / endedAt`；缺失时间戳的旧记录显示 `—`。整轮总耗时在刷新同标签页后可由 `sessionStorage` 中 24 小时锚点恢复。
- **只读展示**：TaskPulse 不编辑待办、不执行工具、不修改模型行为，只展示宿主已经提供的状态。
- **主题**：CSS 使用现代 `light-dark()`；过旧浏览器可能只能得到浅色主题。

## 参与贡献

欢迎 Issue 与 PR。复现问题请附 DSH 版本、主题（浅/深）、最小任务序列截图、`npm test` 结果，以及是否启用其它会改动对话区的插件。涉及投影请补 `tests/projection.test.ts`，涉及 UI 请补 `tests/ui.test.tsx`，涉及原生过滤请补 `tests/filter.test.ts` / `tests/bundle.test.ts`。提交前：

```bash
npm run typecheck && npm test && npm run pack:check
```

## 许可

[MIT](LICENSE) © hexiaotan
