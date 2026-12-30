# 上架与发布清单

本文面向维护者。仓库内的市场资料已经生成并通过 `npm run pack:check`；真正对外发布还需要你登录自己的 npm 与 GitHub 账号。

## 0. 名称决定

- 品牌名：**任务脉搏 TaskPulse**；英文标题 `TaskPulse — Live Task Progress`。
- 一句话定位：**每条任务，都有迹可循。**
- **npm 包名：`dsh-taskpulse`**。原候选 `dsh-task-pulse` 在 npm 上已被另一位作者（`Yeti11H/dsh-task-pulse`，侧边栏任务状态插件，0.1.0）占用，因此改用 `dsh-taskpulse`，避免安装时混淆。
- GitHub 仓库保持：`https://github.com/hexiaotan/dsh-task-pulse`。
- 市场分类：`ui`；标签：`todo`、`progress`、`task-status`、`dock`、`productivity`、`tool-timeline`、`process-monitor`。

## 1. 发布前本地核对

```bash
npm install
npm run typecheck
npm test
npm run build:preview
npm run listing:build
npm run pack:check
npm pack
```

产物：`dsh-taskpulse-0.2.0.tgz`。`lib/` 是编译产物（宿主入口自包含 `zod`，浏览器入口只外部依赖宿主 React），用户安装时不需要 TypeScript、esbuild 或任何安装期脚本；`files` 白名单只包含 `lib`、`docs`、`market`、`icon.svg`、`screenshots.json`、`cordis.patch.yml` 和许可证 / README，不包含 `src`、`tests`、`scripts`、`node_modules`。发布前先删除旧版 `dsh-taskpulse-0.1.0.tgz`，避免上传错压缩包。

## 2. 推送仓库并打标签

```bash
git init
git add .
git commit -m "feat: TaskPulse 0.2.0 — live process timeline and native trace filter"
git branch -M main
git remote add origin https://github.com/hexiaotan/dsh-task-pulse.git
git push -u origin main
git tag v0.2.0
git push origin v0.2.0
```

如果远端已有提交，先 `git pull --rebase origin main` 再推送；不要强推覆盖已有历史。

在 GitHub 仓库页面：

1. 添加 topic：`dsh-plugin`、`deepseek-harness`、`task-management`、`progress`。
2. 用 GitHub Web 或 `gh release create v0.2.0 dsh-taskpulse-0.2.0.tgz --title "TaskPulse 0.2.0" --notes-file CHANGELOG.md` 创建 Release（没有 `gh` 时在 Releases → Draft a new release 手动上传 tgz 即可）。
3. 确认 README 中的 `docs/preview.png` 与 `docs/preview-dark.png` 在 GitHub 正常显示。

## 3. 发布 npm 包

先确认登录的是拥有 `dsh-taskpulse` 发布权限的账号：

```bash
npm whoami
npm publish --access public
npm view dsh-taskpulse version
```

预期最后一条输出 `0.2.0`。若两因素认证开启，按 npm 提示在浏览器确认或输入一次性码。不要覆盖已属于其他作者的 `dsh-task-pulse` 包名。

npm 发布后，`market/listing.json` 里要固定的 Git 信息用真实值替换：

```powershell
$env:SOURCE_COMMIT_SHA = (git rev-parse HEAD).Trim()
$env:SOURCE_PUBLISH_TIMESTAMP = [string][DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
npm run listing:build
npm run pack:check
```

这会把 `versions[0].source.commit` 从占位符 `SOURCE_COMMIT_SHA` 换成真实提交，并填入有效的发布时间。请把更新后的 `market/listing.json` 一并提交。

## 4. 提交收录到市场目录

dsh-market 官方指南（2026-12 可访问）：<https://dshmarket.com/zh/guides/publish-a-plugin/>

1. Fork `awesome-dsh-plugin/awesome-dsh-plugin`。
2. 按指南在 `data/plugins/hexiaotan__dsh-task-pulse.yml` 新增一个条目；字段结构以该仓库现有 YAML 与 CI 校验规则为准，至少包含：
   - 仓库：`https://github.com/hexiaotan/dsh-task-pulse`
   - 分类：`ui`（或仓库 schema 中对应的界面分类）
   - 中文简介：任务驾驶舱 + 底部进度胶囊 + 自动执行过程时间线，每次任务开始前自动亮起，并隐藏原生重复流水账。
   - 英文简介：Live task cockpit with an automatic process timeline and bottom progress capsule; native duplicate reasoning and tool rows stay hidden.
3. 提交 PR，等待自动校验与合并。合并后 CI 会同步生成 awesome-dsh-plugin、dsh-market 与官方「发现」索引中的条目。
4. 如果维护者使用 format-1 的 `index.json`，把 `market/listing.json` 的字段（`name/title/description/author/homepage/repository/icon/metadata/versions`）加入其 `plugins` 数组即可；它与 dshmarket.com 和 dsh-purge 的索引条目结构一致（metadata 使用 `category` + `labels`）。

## 5. 其他分发与验证

- **本机 tarball 验证**：`npm pack` 后把 `dsh-taskpulse-0.2.0.tgz` 放入 DSH 插件管理的本地安装入口；或把压缩包解到测试 profile 的 `node_modules/dsh-taskpulse`，并在该 profile 的 `package.json` 中把 `dsh-taskpulse` 加入 `dsh.profile.bundles`。操作前备份该 `package.json`，不要直接改正在运行的 profile（除非你接受重启 DSH）。
- **安装后验收**：插件列表出现“任务脉搏 TaskPulse”且状态为已启用；运行一个会生成待办、思考与终端调用的多步骤任务，提交后出现准备卡片；todo 更新后出现 `任务执行中 · n/N`；过程时间线实时显示思考、工具参数与结果，运行中的工具自动展开；DSH 会话区不再显示原生“思考 / 更新任务清单 / 运行命令”行，但保留提问与最终答复；折叠卡片后底部仍有胶囊；禁用插件后原生界面恢复。切到深色主题与英文界面各检查一次；打开 Network 面板完成一轮任务，应看不到该插件发起的请求。
- **版本更新**：修改 `package.json` 的 `version`，重新构建预览与 listing，跑 `npm test && npm run pack:check`，再次执行上述发布与提交步骤。

## 6. 页面文案速查

- 中文标题：任务脉搏 TaskPulse
- 英文标题：TaskPulse — Live Task Progress
- 中文短简介：把待办清单、自动执行过程（思考、工具调用与输出）和耗时，变成输入框上方的任务驾驶舱与底部进度胶囊；每次任务开始前自动亮起，并隐藏原生重复流水账。
- 英文短简介：Turn todos, live reasoning, tool calls and durations into one task cockpit above the composer and a bottom progress capsule — while native duplicate trace stays hidden.
- 详情页长文案：见 [market/description.md](../market/description.md)。
