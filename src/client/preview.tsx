/**
 * Standalone gallery build for the plugin marketplace. It mounts the real
 * PulseController + PulseSurface with a deterministic clock, so screenshots
 * show the same DOM, state machine and CSS that ship in lib/client.js.
 */
import React, { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PulseController } from './controller'
import { buildInput, PulseSurface } from './TaskPulse'
import type { PulseInput, TaskPulseProcessLike, TodoLike } from './model'

type ScenarioId = 'preparing' | 'running' | 'waiting' | 'done' | 'partial'

const PROMPT = '把任务进度条做出来，并在每次任务执行前自动出现。'
const SECOND = 1000
const T0 = Date.UTC(2026, 11, 30, 10, 0, 0)

const TASKS: TodoLike[] = [
  { content: '列出当前页面交互与视觉细节', status: 'pending' },
  { content: '对齐卡片、清单与底部胶囊的状态机', status: 'pending' },
  { content: '补全双语文案、动效与无障碍细节', status: 'pending' },
  { content: '构建、验证并整理插件市场素材', status: 'pending' },
]

function todos(...statuses: Array<'pending' | 'in_progress' | 'completed'>): TodoLike[] {
  return TASKS.map((task, index) => ({ ...task, status: statuses[index] ?? 'pending' }))
}

/**
 * Deterministic sample of the `taskPulseProcess` projection. Shapes match the
 * host projection exactly, so the preview exercises the real process renderer.
 */
function demoProcess(
  mode: 'running' | 'waiting' | 'done' | 'partial',
  now: number,
): TaskPulseProcessLike {
  const done = mode === 'done'
  const lastStatus = mode === 'running' ? 'running' : 'completed'
  const thinking1 = now - 46 * SECOND
  const todoCall = now - 38 * SECOND
  const scanCall = now - 32 * SECOND
  const thinking2 = now - 16 * SECOND
  const buildCall = now - 8 * SECOND
  const steps: NonNullable<TaskPulseProcessLike['steps']>[number][] = [
    {
      id: 'preview-think-1', kind: 'thinking', status: 'completed', turn: 12, step: 1,
      text: '先梳理输入框上方的待办与底部胶囊，确认它们共享同一份进度状态。',
      startedAt: thinking1, endedAt: thinking1 + 2600,
    },
    {
      id: 'preview-todo', kind: 'tool', toolName: 'todo_write', status: 'completed', turn: 12, step: 2,
      detail: '{"todos":[{"content":"列出当前页面交互与视觉细节","status":"in_progress"},{"content":"对齐卡片、清单与底部胶囊的状态机","status":"pending"},{"content":"补全双语文案、动效与无障碍细节","status":"pending"},{"content":"构建、验证并整理插件市场素材","status":"pending"}]}',
      result: '已更新 4 项待办',
      startedAt: todoCall, endedAt: todoCall + 1400,
    },
    {
      id: 'preview-pwsh', kind: 'tool', toolName: 'pwsh', status: 'completed', turn: 12, step: 3,
      detail: '{"description":"扫描现有插件插槽并定位 todo 注入点","command":"rg -n \\"todo\\" src/client"}',
      result: 'src/client/index.ts:13  id: "todo"',
      startedAt: scanCall, endedAt: scanCall + 5200,
    },
    {
      id: 'preview-think-2', kind: 'thinking', status: 'completed', turn: 12, step: 4,
      text: '底部胶囊和卡片共用控制器，动画只改 transform 与 opacity，避免整块重排。',
      startedAt: thinking2, endedAt: thinking2 + 4100,
    },
    {
      id: 'preview-build', kind: 'tool', toolName: 'pwsh', status: lastStatus, turn: 12, step: 5,
      detail: '{"description":"运行构建并执行完整测试套件","command":"npm test -- --run"}',
      ...(mode === 'running' ? {} : { result: 'Test Files 6 passed · Tests 70 passed' }),
      startedAt: buildCall, endedAt: mode === 'running' ? null : buildCall + 7600,
    },
  ]
  if (mode === 'waiting') {
    steps.push({
      id: 'preview-wait', kind: 'tool', toolName: 'approval', status: 'completed', turn: 12, step: 6,
      detail: '{"reason":"需要确认是否写入示例工作区"}',
      result: '等待你确认后继续',
      startedAt: now - 2000, endedAt: now - 500,
    })
  }
  if (done) {
    steps.push({
      id: 'preview-reply', kind: 'reply', status: 'completed', turn: 12, step: 6,
      text: '任务进度条已完成：实时展示待办进度、自动执行过程与底部胶囊。',
      startedAt: now - 700, endedAt: now - 100,
    })
  }
  return {
    turn: 12,
    startedAt: thinking1,
    endedAt: mode === 'running' ? null : now - 100,
    outcome: done ? 'completed' : mode === 'running' ? 'running' : mode,
    steps,
  }
}

function createScenario(name: ScenarioId): PulseController {
  let now = T0 - 3000
  const sessionId = `preview-${name}`
  const clock = () => now
  const controller = new PulseController(
    buildInput({ sessionId, snapshot: { running: false }, todos: null, outline: [] }),
    { clock, sessionStore: null, localStore: null },
  )
  const apply = (input: Omit<PulseInput, 'sessionId'>) => controller.setInput(buildInput({ sessionId, ...input }))
  const outline = [{ turn: 12, prompt: PROMPT }]

  if (name === 'preparing') {
    apply({
      snapshot: { running: false, pendingSubmissions: [{ text: PROMPT, time: now }] },
      todos: null,
      outline: [],
    })
    return controller
  }

  now = T0
  apply({
    snapshot: { running: true },
    status: { running: true, pendingInteraction: null, completionFailed: false },
    todos: todos('in_progress'),
    outline,
    process: demoProcess('running', now),
  })

  if (name === 'running') {
    now = T0 + 329 * SECOND
    apply({
      snapshot: { running: true },
      status: { running: true, pendingInteraction: null, completionFailed: false },
      todos: todos('completed', 'in_progress'),
      outline,
      process: demoProcess('running', now),
    })
    return controller
  }

  if (name === 'waiting') {
    now = T0 + 170 * SECOND
    apply({
      snapshot: { running: true },
      status: { running: true, pendingInteraction: { id: 'approval-1', kind: 'approval' }, completionFailed: false },
      todos: todos('completed', 'completed', 'in_progress'),
      outline,
      process: demoProcess('waiting', now),
    })
    return controller
  }

  if (name === 'partial') {
    now = T0 + 54 * SECOND
    apply({ snapshot: { running: true }, todos: todos('completed', 'in_progress'), outline, process: demoProcess('running', now) })
    now = T0 + 128 * SECOND
    apply({
      snapshot: { running: false },
      status: { running: false, pendingInteraction: null, completionFailed: false },
      todos: todos('completed', 'completed', 'in_progress'),
      outline,
      process: demoProcess('partial', now),
    })
    return controller
  }

  // Complete run: every timestamp is observation-driven, so durations are real.
  now = T0 + 32 * SECOND
  apply({ snapshot: { running: true }, todos: todos('completed', 'in_progress'), outline, process: demoProcess('running', now) })
  now = T0 + 86 * SECOND
  apply({ snapshot: { running: true }, todos: todos('completed', 'completed', 'in_progress'), outline, process: demoProcess('running', now) })
  now = T0 + 141 * SECOND
  apply({ snapshot: { running: true }, todos: todos('completed', 'completed', 'completed', 'in_progress'), outline, process: demoProcess('running', now) })
  now = T0 + 205 * SECOND
  apply({ snapshot: { running: true }, todos: todos('completed', 'completed', 'completed', 'completed'), outline, process: demoProcess('running', now) })
  apply({
    snapshot: { running: false },
    status: { running: false, pendingInteraction: null, completionFailed: false },
    todos: todos('completed', 'completed', 'completed', 'completed'),
    outline,
    process: demoProcess('done', now),
  })
  return controller
}

const SCENARIOS: Array<{ id: ScenarioId; label: string; blurb: string }> = [
  { id: 'preparing', label: '准备中', blurb: '消息已提交，等待第一轮输出' },
  { id: 'running', label: '执行中', blurb: '待办、自动执行过程与耗时实时更新' },
  { id: 'waiting', label: '待确认', blurb: '暂停推进时明确说明正在等待你' },
  { id: 'done', label: '已完成', blurb: '完成态停留片刻，胶囊保留耗时' },
  { id: 'partial', label: '部分完成', blurb: '未完成项仍待处理时如实显示' },
]

function initialScenario(): ScenarioId {
  const value = new URLSearchParams(window.location.search).get('state')
  return SCENARIOS.some((item) => item.id === value) ? (value as ScenarioId) : 'running'
}

function Logo() {
  return (
    <svg className="demo-logo" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="demo-logo-g" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5d6bff" />
          <stop offset="1" stopColor="#09a9c7" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#demo-logo-g)" />
      <circle cx="14" cy="16" r="2.4" fill="#fff" fillOpacity=".55" />
      <circle cx="14" cy="24" r="2.4" fill="#fff" />
      <circle cx="14" cy="32" r="2.4" fill="#fff" fillOpacity=".4" />
      <path d="M21 16h13M21 24h13M21 32h9" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeOpacity=".92" />
      <path d="M27 24h5l2.2-5.5 3 10 2-4.5H41" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

function App() {
  const [scenario, setScenario] = useState<ScenarioId>(initialScenario)
  const controller = useMemo(() => createScenario(scenario), [scenario])
  const meta = SCENARIOS.find((item) => item.id === scenario)!

  return (
    <div className="demo-page">
      <header className="demo-header">
        <div className="demo-brand">
          <Logo />
          <div>
            <div className="demo-name">任务脉搏 <span>TaskPulse</span></div>
            <div className="demo-tagline">每条任务，都有迹可循。</div>
          </div>
        </div>
        <nav className="demo-nav" aria-label="预览场景">
          {SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === scenario ? 'demo-pill demo-pill--on' : 'demo-pill'}
              onClick={() => setScenario(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="demo-main">
        <section className="demo-window" aria-label="DSH 会话预览">
          <div className="demo-window-bar">
            <span className="demo-dots"><i /><i /><i /></span>
            <span className="demo-window-title">新的会话</span>
            <span className="demo-model">预览 · 真实组件渲染</span>
          </div>
          <div className="demo-chat">
            <div className="demo-turn demo-turn--user">
              <span className="demo-avatar demo-avatar--user">你</span>
              <p>{PROMPT}</p>
            </div>
            <div className="demo-turn demo-turn--agent">
              <span className="demo-avatar demo-avatar--agent">✦</span>
              <div>
                <p>收到。我先把工作拆成四步，自动执行中的思考、工具调用与输出会实时汇入下方任务卡；原生流水账自动隐藏，只留下这段回复。</p>
                <p className="demo-muted">当前场景：{meta.blurb}。</p>
              </div>
            </div>
            <div className="demo-dock-slot">
              <div className="demo-slot-label"><span>conversation.input.dock</span><em>实时组件</em></div>
              <PulseSurface key={scenario} controller={controller} lang="zh" />
            </div>
            <div className="demo-composer" aria-hidden="true">
              <span className="demo-plus">＋</span>
              <span className="demo-placeholder">给智能体发送消息…</span>
              <span className="demo-send">↑</span>
            </div>
          </div>
        </section>
        <p className="demo-footnote">单文件离线预览 · 数据均为演示样本 · 实际插件直接读取 DSH 的待办、自动执行过程与会话投影</p>
      </main>
    </div>
  )
}

const DEMO_CSS = `
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; }
body {
  min-height: 100vh;
  background:
    radial-gradient(900px 420px at 12% -8%, #dfe4ff 0%, transparent 65%),
    radial-gradient(760px 420px at 96% 4%, #d4f3fb 0%, transparent 62%),
    #f2f4fa;
  color: #172033;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased;
}
button { font-family: inherit; }
.demo-page { min-height: 100vh; padding-bottom: 86px; }
.demo-header {
  width: min(1120px, calc(100% - 48px));
  margin: 0 auto;
  padding: 24px 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.demo-brand { display: flex; align-items: center; gap: 12px; }
.demo-logo { width: 40px; height: 40px; filter: drop-shadow(0 6px 12px rgba(67, 82, 214, .22)); }
.demo-name { font-size: 18px; font-weight: 720; letter-spacing: -.01em; line-height: 24px; }
.demo-name span { color: #5461d9; font-weight: 640; margin-left: 4px; font-size: 15px; letter-spacing: .01em; }
.demo-tagline { font-size: 12px; color: #6f7a91; margin-top: 2px; letter-spacing: .03em; }
.demo-nav { display: flex; gap: 4px; padding: 4px; border-radius: 13px; background: rgba(255,255,255,.68); border: 1px solid rgba(23,32,51,.08); box-shadow: 0 4px 18px rgba(28, 42, 84, .06); backdrop-filter: blur(12px); }
.demo-pill { appearance: none; border: 0; background: transparent; padding: 7px 13px; border-radius: 9px; color: #5d687e; font-size: 12.5px; font-weight: 580; cursor: pointer; transition: background .16s, color .16s, box-shadow .16s; }
.demo-pill:hover { color: #263354; background: rgba(88,103,242,.07); }
.demo-pill--on { color: #fff; background: linear-gradient(135deg, #5867f2, #3f79e8); box-shadow: 0 4px 12px rgba(80, 100, 230, .32); }
.demo-main { width: min(880px, calc(100% - 40px)); margin: 4px auto 0; }
.demo-window { border-radius: 20px; background: rgba(255,255,255,.76); border: 1px solid rgba(23,32,51,.09); box-shadow: 0 28px 70px rgba(32, 45, 92, .12), 0 2px 6px rgba(32, 45, 92, .05); overflow: hidden; backdrop-filter: blur(18px); }
.demo-window-bar { height: 42px; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid rgba(23,32,51,.07); background: rgba(250,251,255,.72); }
.demo-dots { display: inline-flex; gap: 6px; }
.demo-dots i { width: 9px; height: 9px; border-radius: 50%; background: #d5daea; display: block; }
.demo-dots i:first-child { background: #f1a5aa; }
.demo-dots i:nth-child(2) { background: #f4d38f; }
.demo-dots i:last-child { background: #9edcc2; }
.demo-window-title { font-size: 12.5px; font-weight: 620; color: #49556d; }
.demo-model { margin-left: auto; font-size: 11px; color: #8a94a9; letter-spacing: .02em; }
.demo-chat { padding: 22px 26px 24px; display: flex; flex-direction: column; gap: 18px; }
.demo-turn { display: flex; align-items: flex-start; gap: 11px; font-size: 13.5px; line-height: 22px; }
.demo-turn p { margin: 0; }
.demo-turn--user { justify-content: flex-end; }
.demo-turn--user p { order: -1; max-width: 72%; padding: 9px 14px; border-radius: 15px 15px 5px 15px; background: linear-gradient(135deg, #eef0ff, #e7f4ff); color: #293665; border: 1px solid rgba(88,103,242,.12); font-weight: 520; }
.demo-turn--agent { color: #364159; }
.demo-turn--agent > div { min-width: 0; }
.demo-muted { color: #7a859a; margin-top: 3px !important; font-size: 12.5px; }
.demo-avatar { flex: none; width: 27px; height: 27px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 660; }
.demo-avatar--user { background: #dce2ff; color: #4656c9; margin-top: 5px; }
.demo-avatar--agent { margin-top: 1px; background: linear-gradient(135deg, #5867f2, #10a8c4); color: #fff; box-shadow: 0 3px 9px rgba(68, 105, 220, .25); }
.demo-dock-slot { padding: 2px 0 4px; }
.demo-slot-label { display: flex; align-items: center; gap: 8px; margin: 0 4px 7px; font-size: 10.5px; color: #8b95a9; letter-spacing: .02em; }
.demo-slot-label span { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.demo-slot-label em { font-style: normal; padding: 1px 6px; border-radius: 999px; background: rgba(17,154,108,.1); color: #13805d; font-weight: 600; letter-spacing: .04em; }
.demo-composer { display: flex; align-items: center; gap: 9px; height: 46px; padding: 0 10px 0 13px; border-radius: 14px; border: 1px solid rgba(23,32,51,.11); background: rgba(255,255,255,.8); box-shadow: 0 2px 8px rgba(28,42,84,.04); color: #8993a8; font-size: 13px; }
.demo-plus { font-size: 19px; color: #7d88a0; font-weight: 400; }
.demo-placeholder { flex: 1; }
.demo-send { width: 27px; height: 27px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #5867f2, #3578e8); color: #fff; font-weight: 700; font-size: 14px; box-shadow: 0 3px 8px rgba(78, 100, 230, .28); }
.demo-footnote { margin: 16px 0 0; text-align: center; font-size: 11.5px; letter-spacing: .02em; color: #8992a5; }
@media (max-width: 760px) {
  .demo-header { flex-direction: column; align-items: flex-start; }
  .demo-nav { flex-wrap: wrap; }
  .demo-chat { padding: 18px 14px 20px; }
  .demo-model { display: none; }
}
@media (prefers-color-scheme: dark) {
  body {
    background:
      radial-gradient(900px 420px at 12% -8%, #202a58 0%, transparent 65%),
      radial-gradient(760px 420px at 96% 4%, #0c3947 0%, transparent 62%),
      #0d1220;
    color: #e9edf8;
  }
  .demo-name { color: #f1f4ff; }
  .demo-name span { color: #9dabff; }
  .demo-tagline { color: #8c98b0; }
  .demo-logo { filter: drop-shadow(0 6px 14px rgba(20, 30, 80, .5)); }
  .demo-nav { background: rgba(24,30,48,.74); border-color: rgba(255,255,255,.09); box-shadow: 0 4px 18px rgba(0,0,0,.25); }
  .demo-pill { color: #a9b4cb; }
  .demo-pill:hover { background: rgba(125,145,255,.1); color: #e3e9ff; }
  .demo-pill--on { color: #fff; }
  .demo-window { background: rgba(19,25,40,.82); border-color: rgba(255,255,255,.09); box-shadow: 0 28px 70px rgba(0,0,0,.44), 0 2px 6px rgba(0,0,0,.25); }
  .demo-window-bar { background: rgba(24,31,48,.8); border-bottom-color: rgba(255,255,255,.07); }
  .demo-window-title { color: #ccd5e8; }
  .demo-model { color: #7e8aa3; }
  .demo-chat { color: #c8d1e4; }
  .demo-turn--agent { color: #c6d0e4; }
  .demo-muted { color: #8b97ae; }
  .demo-turn--user p { background: linear-gradient(135deg, rgba(88,103,242,.2), rgba(16,168,196,.14)); color: #e1e8ff; border-color: rgba(125,145,255,.22); }
  .demo-avatar--user { background: #2b3566; color: #bdc8ff; }
  .demo-slot-label { color: #7f8ba2; }
  .demo-slot-label em { background: rgba(28,183,128,.14); color: #61d5a8; }
  .demo-composer { background: rgba(24,30,47,.82); border-color: rgba(255,255,255,.1); color: #8e99ae; box-shadow: 0 2px 10px rgba(0,0,0,.2); }
  .demo-plus { color: #93a0b8; }
  .demo-footnote { color: #7c879d; }
}
`

const style = document.createElement('style')
style.textContent = DEMO_CSS
document.head.appendChild(style)
createRoot(document.getElementById('root')!).render(<App />)
