# TaskPulse 0.2.0 · 真实宿主验证记录

- **日期**：2026-12-30（America/Los_Angeles）
- **宿主**：DeepSeek Harness `0.3.0-rc.5`，Web 宿主（`@deepseek-ai/dsh-web-app`）
- **最终产物**：`dsh-taskpulse-0.2.0.tgz`（`npm pack` 生成，约 331 KB packed / 约 668 KB unpacked，17 个文件）
- **隔离方式**：最终包在全新独立 profile `pulse-smoke3` 中验证（早期轮次在 `pulse-smoke2`，0.1.0 阶段在 `pulse-smoke`）；真实模型会话在隔离 profile 中运行，未修改 DSH 核心文件
- **结论**：**通过**。待办 + 自动执行过程实时进入任务卡与底部胶囊；原生重复的 todo 面板、思考行和工具调用行从会话视图隐藏；禁用 / 卸载后恢复（属性过滤器随插件卸载移除）。

## 1. 自动化基线

| 检查 | 结果 |
| --- | --- |
| `npx tsc --noEmit` | 通过 |
| `npm test -- --run` | 6 个测试文件，**70 / 70** 通过（`model`、`projection`、`controller`、`ui`、`filter`、`bundle`） |
| `npm run pack:check` | 通过：导出、市场条目标记由包生成、tarball 内容与体积（≤ 400 KiB，client ≤ 200 KiB） |
| 离线演示页 | `docs/demo.html` 单文件自包含（约 330 KB），由真实 `PulseController`、`PulseSurface` 与样式渲染；浅色 / 深色截图见 `docs/preview.png`、`docs/preview-dark.png` |

## 2. 在隔离 profile 中安装

在仓库根目录执行（路径按本机替换）：

```powershell
npm run build
npm pack
$tgz = (Resolve-Path '.\dsh-taskpulse-0.2.0.tgz').Path
node "$env:DSH_INSTALL_DIR\lib\bin.js" plugin --profile pulse-smoke3 add "file:$tgz"
```

隔离 profile 的 `%DSH_HOME%\profiles\pulse-smoke3\package.json` 将官方 Web 宿主 bundle 放在基础 bundle 之后：

```json
{
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "dsh-taskpulse"
      ]
    }
  }
}
```

> Windows PowerShell 5 的 `Set-Content -Encoding utf8` 会写 BOM，导致 profile 清单报 `SyntaxError: Unexpected token '﻿'`。请使用无 BOM UTF-8（`[IO.File]::WriteAllText($path, $json, [Text.UTF8Encoding]::new($false))`）。

启动隔离 Web 宿主（系统分配端口，不打开默认浏览器）：

```powershell
node "$env:DSH_INSTALL_DIR\lib\bin.js" --profile pulse-smoke3 --no-open --port 0 --host 127.0.0.1
# dsh web: http://127.0.0.1:<port>/?token=<token>
```

## 3. 真实页面加载证据

用 Playwright（系统 Chrome，无头）打开返回的 URL：

1. 首次弹出的“预览版说明”点击“继续”。
2. 进入“插件”页，冷启动后“已安装插件”出现 `dsh-taskpulse` 和 v0.2.0 简介，开关为开启；描述文本含“自动执行过程”。
3. 控制台无错误、无 `pageerror`。
4. 0.1.0 阶段已验证过网络请求只发往 `127.0.0.1`，插件脚本由宿主组合包加载；0.2.0 的浏览器端与宿主端入口在本地构建并通过真实会话验证。

## 4. 真实会话：待办 + 自动过程时间线

在隔离宿主的工作区 `dsh改动文件夹` 新建会话，发送真实任务（并让智能体真实调用 `todo_write` 与终端）：

> 这是一次插件端到端测试。请先调用 todo_write 工具创建恰好 2 项待办：①检查运行环境；②汇总结果。然后把第①项设为 in_progress，运行一条会回显多行文本的终端命令（输出三行并等待 2 秒）；完成后把第①项设为 completed、第②项设为 in_progress，再运行一条输出两行并等待 2 秒的终端命令；最后把第②项设为 completed 并回复“任务脉搏实时过程测试完成”。不要读写或修改任何文件。

第一轮（过滤代码安装前，验证自动过程数据）：

| 观察项 | 实测 |
| --- | --- |
| 首次出现卡片 | 提交后约 4.5 秒（真实模型建立会话与开始输出需要时间） |
| 待办变化 | `0/3 → 1/3 → 2/3 → 3/3`，三个任务都由模型调用 `todo_write` 写入 |
| 过程类别 | thinking、tool_call、tool_result、reply 均被捕获；工具行含 `todo_write`（多次）与 `pwsh`（多行输出 + 等待） |
| 运行中工具 | 当前 `pwsh` 行自动展开，显示工具名、原始参数 JSON、转圈图标、“调用中，等待结果…”与实时耗时 |
| 工具完成 | 运行行转为已完成，记录结果摘要与实际耗时（例如 8 秒 / 16 秒 / 2 秒），可逐条折叠 / 展开 |
| 持久化终态 | `任务完成 3/3 00:27`，过程共 **22 步**；最终卡片与底部胶囊显示相同进度（胶囊 `3/3 00:27`） |
| 控制台错误 | 0 |

> 会话运行在隔离 profile 中，因此若在会话进行中另开浏览器抓页面，可能看到新会话尚在草稿页；通过轮询新建会话行并点击进入，即可观察实时卡片。模型完成后卡片在输入区上方保留，原生“已完成，用时 27秒”和最终答复仍在。

## 5. 原生重复行过滤：真实 DOM 验证

`src/client/filter.ts` 在插件 `apply()` 中安装一个自有 `<style>`（`data-dsh-taskpulse-native-filter`），规则为：

```css
[data-chat-anchor-key^="call:"] { display: none !important; }
[data-variant="think"] { display: none !important; }
```

在真实 DSH 会话刷新后的页面上，通过 Playwright 读取真实 DOM（`%TEMP%\tp-filter-check.mjs` 的一次实测）：

```json
{
  "styles": 1,
  "thinkCount": 14,
  "thinkVisible": 0,
  "thinkDisplay": "none",
  "callCount": 16,
  "callVisible": 0,
  "callDisplay": "none",
  "finalReplyVisible": true,
  "errors": []
}
```

- 该会话包含 2 个用户回合，实测共有 **14 个原生思考块**、**16 个原生工具调用行**；过滤后可见数量均为 **0**。
- 用户提问气泡、每轮最终答复、轮次“已完成，用时 20秒”、用量与时间保持可见。截图 `%TEMP%\taskpulse-filter-live.png` 显示会话区只剩这些原生摘要与回复，不再有“思考 / 更新任务清单 / 运行命令”行。
- DOM 中隐藏的文本仍可能在 `innerText` / 无障碍缓存中残留，验收以计算样式 `display:none` 与截图为准。

## 6. 过滤后再次真实运行（端到端）

通过页面输入框继续同一真实会话，要求再验证一次待办 + 两条终端命令；在启用过滤器的新版本页面上轮询 0.7 秒并截图：

| 观察项 | 实测 |
| --- | --- |
| 最终卡片 | `任务完成 3/3 00:22`，过程 **22 步**，状态“已记录” |
| 三轮全部完成 | ①检查环境 5 秒；②运行命令 6 秒；③整理结果 5 秒 |
| 过程类型 | sawTrace=true、sawRunningTool=true、sawCompletedTool=true、sawThinking=true、sawReply=true |
| 过程状态转换 | 29 次可见状态变化，14 张截图 |
| 原生流水账 | 真实会话区只显示“已完成，用时 22秒”、最终答复“任务脉搏实时过程验证完成”、用量与时间；原生思考 / 工具行不可见 |
| TaskPulse 卡片与底部胶囊 | 完成态卡片保留在输入框上方；底部胶囊显示“任务完成 · 3/3 · 00:22”，并可展开 / 收起 |
| 控制台错误 | 0 |

### 6.1 最终打包产物复验

完成 `zod/mini` 按需打包、宿主 / 客户端压缩与预览图无损压缩后，将最终 `dsh-taskpulse-0.2.0.tgz` 安装到全新 profile `pulse-smoke3` 并重新启动真实 DSH Web 宿主，再执行同一真实任务：

| 观察项 | 最终包实测 |
| --- | --- |
| 运行耗时 | 19 秒完成 |
| 最终卡片 | `任务完成 3/3 00:19`；①检查环境 4 秒；②运行命令 6 秒；③整理结果 4 秒；过程 **22 步**，状态“已记录” |
| 过程类型 | sawTrace、sawRunningTool、sawCompletedTool、sawThinking、sawReply 全部为 true |
| 可见状态变化 | 25 次状态转换，14 张轮询截图 |
| 原生流水账 | 截图确认只保留最终答复、完成用时、用量 / 时间与 TaskPulse 卡片；原生思考 / 工具行不显示 |
| 底部胶囊 | 显示“任务完成 · 3/3 · 00:19” |
| 控制台错误 / 页面异常 | 0 |

> 验证脚本位于 `%TEMP%`，不属于发布产物；真实会话、profile 与临时截图留在隔离环境，不影响日常 `desktop` profile 的数据。

## 7. 日常 profile 的安装与回滚

- 日常 `desktop` profile 通过插件管理安装的 `dsh-taskpulse` 是指向本仓库的 `link:` 依赖；`node_modules/dsh-taskpulse/package.json` 已读取到最终 `0.2.0`。当前正在运行的桌面宿主仍加载着旧版代码，**需要完整退出并重新打开 DSH** 才会激活 0.2.0 的自动过程时间线与原生流水账隐藏；本次验证没有从会话内部强制重启桌面宿主。
- 回滚：在插件管理禁用或卸载 TaskPulse 并重启 DSH。原生 todo 槽位、原生思考行与工具调用行立即恢复；内置 `todo_write` 工具始终未改动。
- 因原生过滤仅依赖当前宿主的两个 DOM 标记，未来 DSH 大版本若改名，卡片本身仍工作，但原生重复行可能重新出现，需要同步更新 `src/client/filter.ts`。

## 8. 历史记录：0.1.0 阶段

0.1.0 在独立的 `pulse-smoke` profile 完成了首轮真实宿主验证：插件页列出并启用、真实会话三步任务从 `任务执行中 00:00` 更新到 `任务完成 3/3 00:24`，50 项测试通过。0.2.0 保留其 todo 槽位接管与胶囊状态机，并新增自动过程时间线、宿主投影、原生过滤与对应测试。
