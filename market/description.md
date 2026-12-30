# 任务脉搏 TaskPulse

> **每条任务，都有迹可循。**
> 把待办清单、自动执行过程、实时输出和耗时，汇成输入框上方的任务驾驶舱和一条底部进度胶囊；原生重复流水账自动收起。

## 一句话简介

TaskPulse 在每次任务开始前自动亮起：输入框上方实时显示待办做到第几步、智能体此刻在思考还是调用工具、参数和输出是什么、每一步花了多久；收起或滚动后，底部胶囊继续显示总进度与耗时。DSH 原生对话区里重复的 todo 面板、思考行与工具调用行不再刷屏。

## 为什么值得装

- **一屏看清“它在干什么”**：除了待办完成比例与焦点任务，还在同一张卡片中实时列出思考、工具调用、输出与回复。运行中的工具自动展开原始参数并显示“调用中，等待结果…”；完成后保留结果、耗时与错误，可逐条展开。
- **原生界面做减法**：替换输入框上方的原生 todo 面板，并隐藏对话流中重复的“思考 / 更新任务清单 / 运行命令”行；你的提问、最终答复、用量与时间完整保留。禁用或卸载插件即恢复原生界面，不修改 DSH 核心文件、也不删除内置 `todo_write` 工具。
- **开始前就有反馈**：提交请求后先出现准备卡片与底部胶囊，待办或过程步骤到达即无缝切换为真实内容。
- **三合一进度视图**：任务驾驶舱、逐项清单、底部胶囊共享同一份状态；卡片可折叠、可关闭本轮，胶囊可展开或暂时收起。
- **真正的时间感**：当前工具、当前任务与整轮耗时每秒更新；步骤耗时来自宿主事件记录的时间戳，不知道时显示 `—`，不猜测。
- **状态说人话**：准备中、执行中、等待确认、已完成、部分完成、出错均有清晰图标、文案与色彩，结束态短暂停留后自动让出界面。
- **原生中文 + English，浅色 / 深色都好看**：跟随宿主语言与主题；支持键盘操作、读屏语义并尊重减少动态效果偏好。
- **安静且透明**：零网络请求、零遥测、零额外模型或工具调用，数据只在内存中渲染。

## 界面预览

![TaskPulse 运行态：待办清单、思考与工具调用过程时间线、底部进度胶囊](docs/preview.png)

预览为真实组件渲染的离线演示运行态（浅色）。深色预览见 [`docs/preview-dark.png`](docs/preview-dark.png)，也可打开自包含交互页 [`docs/demo.html`](docs/demo.html)。

## 怎么用

1. 从市场或 Release 压缩包安装 **任务脉搏 TaskPulse**，在插件管理中启用并重启 DSH。无需配置、密钥或额外模型工具。
2. 像平常一样让智能体做多步骤任务。提交后输入框上方出现“正在准备任务…”，随后切换为 `任务执行中 · n/N · 00:00`。
3. 卡片上半部是待办清单：已完成（绿色对勾）、进行中（高亮脉冲）、待处理（空心圆）及各自耗时。下半部是“执行过程”时间线：思考、工具调用、错误与最终回复按发生顺序实时追加。
4. 点任意过程行展开原始思考、工具参数、结果或错误。运行中的最新工具行默认展开；过程区可滚动，自动跟随最新进展。
5. 在真实会话中，DSH 对话区原生重复的思考 / 工具调用行会被隐藏，只留下你的消息与最终回复。需要看细节时，查看 TaskPulse 卡片即可。
6. 点右上角箭头折叠卡片；底部胶囊仍显示 `任务执行中 · 2/4 · 05:29`。点胶囊重新展开，点 `···` 可暂时收起胶囊。结束后显示“任务完成”或“部分完成”；下一轮任务开始会重新亮起。

> **说明**：TaskPulse 展示 DSH 已经记录的本轮思考、工具参数、输出与回复，因此这些内容会出现在任务卡和底部胶囊展开视图中。原生行仅从视图隐藏，并未删除。若不希望展示思考内容，可在不需要时禁用插件；禁用后原生界面立即恢复。

## 兼容性、隐私与边界

- 在 **DSH 0.3.0-rc.5** 真实 Web 宿主完成端到端验证；`engines.dsh` 为 `>=0.3.0-rc.5 <0.4.0`。70 项自动化测试通过。
- 使用宿主公开的 `sessionProjections.register` 与 `conversation.input.dock` 的 `todo` 槽位；原生行隐藏只依赖两处稳定的 DOM 标记（`data-chat-anchor-key^="call:"`、`data-variant="think"`），未来宿主大版本若改动名称需适配，卸载即恢复。
- 不访问网络、不上传任务文本、不执行命令、不修改文件。仅在浏览器本地存储卡片折叠 / 胶囊隐藏偏好，以及当前标签页 24 小时内的计时锚点。
- 自动执行过程记录**当前轮**事件，新一轮开始时重置；历史轮次仍在 DSH 自身的轨迹 / 会话记录中。
- 纯问答且没有待办或过程事件的轮次，只显示短暂的通用运行卡片，不编造进度。
- 过程列表有最大高度，可通过滚动查看全部本轮步骤；原始参数 / 输出可能较长，列表中显示截断预览，展开后查看完整文本。

## 链接

- 源码与问题反馈：https://github.com/hexiaotan/dsh-task-pulse
- 离线交互预览：[docs/demo.html](docs/demo.html)
- 许可证：MIT

## English

**TaskPulse — live task progress, without the guesswork.**

It lights up before every task: one cockpit above the composer shows the todo checklist, the focused step, live reasoning / tool calls / output and durations; a floating bottom capsule keeps `Running · 2/4 · 05:29` visible when the card is folded or scrolled away. It replaces the native todo dock and hides DSH's duplicate native reasoning and tool-call rows while keeping your prompts and final answers. Disable or uninstall to restore the native view — no DSH core files are edited and the built-in `todo_write` tool stays intact.

- **Live automatic process timeline:** thinking, tool calls, results, errors and replies in order; expandable raw details and real timestamps.
- **Real host, real sessions:** verified on DSH 0.3.0-rc.5 with 70 automated tests and live model runs; the filter was checked against 14 native reasoning blocks and 16 tool rows (0 visible after filtering).
- **Extras:** light/dark themes, Chinese/English UI, accessible markup, zero network, zero telemetry, zero extra model/tool calls.
- **Boundaries:** the process covers the current turn; native filtering relies on current host DOM markers; read-only, never edits todos or runs tools.

Repository: https://github.com/hexiaotan/dsh-task-pulse
