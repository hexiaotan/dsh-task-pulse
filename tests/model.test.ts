import { describe, expect, it } from 'vitest'
import {
  PulseTracker,
  derivePulseView,
  formatClock,
  formatClockLong,
  formatTaskDuration,
  isSessionActive,
  previewText,
  textOfError,
  type PulseInput,
  type TodoLike,
} from '../src/client/model'

const T0 = 1_800_000_000_000

function input(overrides: Partial<PulseInput> = {}): PulseInput {
  return {
    sessionId: 's1',
    snapshot: { running: false, pendingSubmissions: [] },
    status: null,
    todos: null,
    outline: null,
    ...overrides,
  }
}

const ALL_DONE: TodoLike[] = [
  { content: '抓取公网站点', status: 'completed' },
  { content: '核对任务清单', status: 'completed' },
]

describe('pure helpers', () => {
  it('detects active rounds from running, pending echoes and awaitingFirstTurn', () => {
    expect(isSessionActive({})).toBe(false)
    expect(isSessionActive({ running: false })).toBe(false)
    expect(isSessionActive({ running: true })).toBe(true)
    expect(isSessionActive({ pendingSubmissions: [{ text: 'x', time: 1 }] })).toBe(true)
    expect(isSessionActive({ pendingSubmissions: [] })).toBe(false)
    expect(isSessionActive({ awaitingFirstTurn: true })).toBe(true)
  })

  it('normalizes preview whitespace and truncates by code points', () => {
    expect(previewText('  你好\n\t世界  ')).toBe('你好 世界')
    expect(previewText('   ')).toBeNull()
    expect(previewText(123)).toBeNull()
    expect(previewText('abcdef', 6)).toBe('abcdef')
    expect(previewText('abcdefg', 6)).toBe('abcde…')
    expect(Array.from(previewText('😀😀😀😀', 3) ?? '')).toHaveLength(3)
  })

  it('extracts error messages from strings, Errors, promptError and nested failures', () => {
    expect(textOfError('  boom \n now ')).toBe('boom now')
    expect(textOfError(new Error('exploded'))).toBe('exploded')
    expect(textOfError({ message: 'direct' })).toBe('direct')
    expect(textOfError({ error: 'plain' })).toBe('plain')
    expect(textOfError({ error: { message: 'nested' } })).toBe('nested')
    expect(textOfError(null)).toBeNull()
    expect(textOfError({})).toBeNull()
  })

  it('formats the clock as mm:ss and h:mm:ss', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(999)).toBe('00:00')
    expect(formatClock(61_000)).toBe('01:01')
    expect(formatClock(3_661_000)).toBe('1:01:01')
    expect(formatClock(Number.NaN)).toBe('00:00')
    expect(formatClock(-5000)).toBe('00:00')
    expect(formatClockLong(61_000, true)).toBe('1 分 1 秒')
    expect(formatClockLong(3_661_000, false)).toBe('1h 1m 1s')
    expect(formatTaskDuration(0, true)).toBe('0 秒')
    expect(formatTaskDuration(65_000, true)).toBe('1 分 5 秒')
    expect(formatTaskDuration(65_000, false)).toBe('1m 5s')
    expect(formatTaskDuration(3_600_000 + 180_000, false)).toBe('1h 3m')
  })
})

describe('active phases', () => {
  it('shows preparing immediately with a prompt preview and no fake percentage', () => {
    const tracker = new PulseTracker()
    const inp = input({
      snapshot: { running: false, pendingSubmissions: [{ text: '整理本周发布清单', time: T0 - 500, placement: 'transcript' }] },
      outline: [{ turn: 4, prompt: '上一轮' }],
    })
    const run = tracker.observe(inp, T0)
    const view = derivePulseView(inp, run, T0)
    expect(view.phase).toBe('preparing')
    expect(view.active).toBe(true)
    expect(view.percent).toBeNull()
    expect(view.total).toBe(0)
    expect(view.promptPreview).toBe('整理本周发布清单')
    expect(view.focus).toEqual({ kind: 'prompt', text: '整理本周发布清单' })
    expect(view.cardVisible).toBe(true)
    expect(view.barVisible).toBe(true)
    expect(run?.anchor).toBe(T0 - 500)
    expect(run?.baselineTurn).toBe(4)
    expect(run?.adoptedTurn).toBeNull()
  })

  it('shows running without a todo list as indeterminate and uses the adopted outline prompt', () => {
    const tracker = new PulseTracker()
    const pre = input({ snapshot: { running: false, pendingSubmissions: [{ text: '旧预览', time: T0 - 1000 }] } })
    tracker.observe(pre, T0)
    const running = input({
      snapshot: { running: true },
      outline: [{ turn: 8, prompt: '分析全部线上问题' }],
    })
    const run = tracker.observe(running, T0 + 1000)
    const view = derivePulseView(running, run, T0 + 1000)
    expect(view.phase).toBe('running-generic')
    expect(view.percent).toBeNull()
    expect(view.promptPreview).toBe('分析全部线上问题')
    expect(view.focus).toEqual({ kind: 'prompt', text: '分析全部线上问题' })
    expect(view.now).toBe(T0 + 1000)
    expect(run?.id).toBe(1)
    expect(run?.adoptedTurn).toBe(8)
  })

  it('counts statuses, highlights the first in-progress task and reaches finalizing at 100%', () => {
    const todos: TodoLike[] = [
      { content: 'A', status: 'completed' },
      { content: 'B', status: 'in_progress' },
      { content: 'C', status: 'pending' },
      { content: 'D', status: 'mystery' },
    ]
    const inp = input({ snapshot: { running: true }, todos })
    const tracker = new PulseTracker()
    const run = tracker.observe(inp, T0)
    let view = derivePulseView(inp, run, T0)
    expect(view.phase).toBe('running')
    expect([view.total, view.completed, view.inProgress, view.pending]).toEqual([4, 1, 1, 2])
    expect(view.percent).toBeCloseTo(0.25)
    expect(view.focus).toEqual({ kind: 'task', text: 'B' })
    expect(view.tasks.find((t) => t.focus)?.content).toBe('B')
    expect(view.tasks[3]?.status).toBe('pending')

    // All checked while still running → finalizing; no fake tasks added.
    const finalizing = input({ snapshot: { running: true }, todos: ALL_DONE })
    const run2 = tracker.observe(finalizing, T0 + 1000)
    view = derivePulseView(finalizing, run2, T0 + 1000)
    expect(view.phase).toBe('finalizing')
    expect(view.percent).toBe(1)
    expect(view.focus).toEqual({ kind: 'finalizing' })
  })

  it('falls back to the first pending task as focus when nothing is in_progress', () => {
    const todos: TodoLike[] = [
      { content: 'A', status: 'pending' },
      { content: 'B', status: 'pending' },
    ]
    const inp = input({ snapshot: { running: true }, todos })
    const run = new PulseTracker().observe(inp, T0)
    const view = derivePulseView(inp, run, T0)
    expect(view.focus).toEqual({ kind: 'task', text: 'A' })
  })

  it('prioritizes a pending interaction as waiting, even with tasks', () => {
    const inp = input({
      snapshot: { running: true },
      status: { running: true, pendingInteraction: { kind: 'approval' } },
      todos: [{ content: '等待批准', status: 'in_progress' }],
    })
    const run = new PulseTracker().observe(inp, T0)
    const view = derivePulseView(inp, run, T0)
    expect(view.phase).toBe('waiting')
    expect(view.focus).toEqual({ kind: 'waiting' })
    expect(view.percent).toBe(0)
  })

  it('counts queued follow-ups only while running', () => {
    const inp = input({
      snapshot: {
        running: true,
        pendingSubmissions: [
          { text: '再检查英文文档', placement: 'queued' },
          { text: '直接转向下一项', placement: 'steering' },
          { text: '追加一条', placement: 'queued' },
        ],
      },
      outline: [{ turn: 3, prompt: '当前' }],
    })
    const run = new PulseTracker().observe(inp, T0)
    expect(derivePulseView(inp, run, T0).queuedCount).toBe(2)
    expect(derivePulseView(input(), run, T0).queuedCount).toBe(0)
  })
})

describe('task timing observations', () => {
  it('times running tasks from first in_progress observation through completion', () => {
    const tracker = new PulseTracker()
    const a = input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'in_progress' }, { content: 'B', status: 'pending' }] })
    let run = tracker.observe(a, T0)
    expect(run?.taskTimes.A).toEqual({ startedAt: T0 })

    // Re-observing keeps the original start.
    run = tracker.observe(a, T0 + 2000)
    expect(run?.taskTimes.A?.startedAt).toBe(T0)

    const b = input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'completed' }, { content: 'B', status: 'in_progress' }] })
    run = tracker.observe(b, T0 + 5000)
    expect(run?.taskTimes.A).toEqual({ startedAt: T0, completedAt: T0 + 5000 })
    expect(run?.taskTimes.B).toEqual({ startedAt: T0 + 5000 })
    const view = derivePulseView(b, run, T0 + 7000)
    const taskA = view.tasks.find((t) => t.content === 'A')
    const taskB = view.tasks.find((t) => t.content === 'B')
    expect(taskA?.durationMs).toBe(5000)
    expect(taskB?.durationMs).toBeNull()
    expect(taskB?.timing?.startedAt).toBe(T0 + 5000)
  })

  it('does not invent a start time for tasks completed directly from pending', () => {
    const tracker = new PulseTracker()
    const inp = input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'completed' }] })
    const run = tracker.observe(inp, T0)
    expect(run?.taskTimes.A).toEqual({ completedAt: T0 })
    const task = derivePulseView(inp, run, T0).tasks[0]
    expect(task?.durationMs).toBeNull()
  })

  it('restarts a reopened task and drops timing when a task returns to pending or disappears', () => {
    const tracker = new PulseTracker()
    let run = tracker.observe(input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'in_progress' }] }), T0)
    run = tracker.observe(input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'completed' }] }), T0 + 3000)
    expect(run?.taskTimes.A).toEqual({ startedAt: T0, completedAt: T0 + 3000 })
    run = tracker.observe(input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'in_progress' }] }), T0 + 5000)
    expect(run?.taskTimes.A).toEqual({ startedAt: T0 + 5000 })
    run = tracker.observe(input({ snapshot: { running: true }, todos: [{ content: 'A', status: 'pending' }] }), T0 + 6000)
    expect(run?.taskTimes).toEqual({})
    run = tracker.observe(input({ snapshot: { running: true }, todos: [{ content: 'B', status: 'in_progress' }] }), T0 + 7000)
    expect(run?.taskTimes.A).toBeUndefined()
    run = tracker.observe(input({ snapshot: { running: true }, todos: null }), T0 + 8000)
    expect(run?.taskTimes).toEqual({})
  })
})

describe('terminal phases and linger', () => {
  function finish(todos: TodoLike[] | null, snapshot: Record<string, unknown> = {}, status: Record<string, unknown> | null = null) {
    const tracker = new PulseTracker()
    const active = input({ snapshot: { running: true }, todos, status: null })
    tracker.observe(active, T0)
    const ended = input({
      snapshot: { running: false, ...snapshot },
      todos,
      status: status as never,
    })
    const run = tracker.observe(ended, T0 + 4000)
    return { run, ended }
  }

  it('reports done for all-completed tasks and hides transient cards after linger', () => {
    const { run, ended } = finish(ALL_DONE)
    let view = derivePulseView(ended, run, T0 + 4000, { lingerMs: 8000 })
    expect(view.phase).toBe('done')
    expect(view.terminal).toBe(true)
    expect(view.terminalAt).toBe(T0 + 4000)
    expect(view.cardVisible).toBe(true)
    expect(view.barVisible).toBe(true)
    expect(view.terminalKey).toBe(`${run?.id}:${T0 + 4000}`)

    view = derivePulseView(ended, run, T0 + 12_000, { lingerMs: 8000 })
    expect(view.lingerExpired).toBe(true)
    expect(view.cardVisible).toBe(true) // task list stays until dismissed
    expect(view.barVisible).toBe(false)

    const noTasks = finish(null)
    expect(derivePulseView(noTasks.ended, noTasks.run, T0 + 8000, { lingerMs: 8000 }).cardVisible).toBe(true)
    expect(derivePulseView(noTasks.ended, noTasks.run, T0 + 12_000, { lingerMs: 8000 }).cardVisible).toBe(false)
    expect(derivePulseView(noTasks.ended, noTasks.run, T0 + 12_000, { lingerMs: 8000, lingerPaused: true }).cardVisible).toBe(true)
  })

  it('reports partial when finished with unchecked tasks, regardless of percentage', () => {
    const todos: TodoLike[] = [
      { content: 'A', status: 'completed' },
      { content: 'B', status: 'in_progress' },
      { content: 'C', status: 'pending' },
    ]
    const { run, ended } = finish(todos)
    const view = derivePulseView(ended, run, T0 + 4000)
    expect(view.phase).toBe('partial')
    expect(view.tone).toBe('partial')
    expect(view.focus).toEqual({ kind: 'partial', remaining: 2 })
    expect(view.percent).toBeCloseTo(1 / 3)
    expect(view.terminalAt).toBe(T0 + 4000)
  })

  it('reports error for lastAgentError, promptError and completionFailed fallback; error wins over partial', () => {
    const partial: TodoLike[] = [{ content: 'A', status: 'pending' }]
    let f = finish(partial, { lastAgentError: 'API key rejected' })
    let view = derivePulseView(f.ended, f.run, T0 + 4000)
    expect(view.phase).toBe('error')
    expect(view.errorText).toBe('API key rejected')
    expect(view.focus).toEqual({ kind: 'error', text: 'API key rejected' })

    f = finish(partial, { promptError: { op: 'send', error: { message: 'Network down' } } })
    view = derivePulseView(f.ended, f.run, T0 + 4000)
    expect(view.phase).toBe('error')
    expect(view.errorText).toBe('Network down')

    f = finish(partial, {}, { running: false, completionFailed: true })
    view = derivePulseView(f.ended, f.run, T0 + 4000)
    expect(view.phase).toBe('error')
    expect(view.errorText).toBeNull()
    expect(view.focus).toEqual({ kind: 'error', text: null })
  })

  it('treats a completed, empty run as done and respects explicit expired/hidden options', () => {
    const { run, ended } = finish(null)
    const view = derivePulseView(ended, run, T0 + 4000)
    expect(view.phase).toBe('done')
    expect(view.percent).toBeNull()
    expect(view.focus).toEqual({ kind: 'none' })

    const hiddenBar = derivePulseView(input({ snapshot: { running: true } }), run, T0 + 4000, { bottomBarHidden: true })
    expect(hiddenBar.cardVisible).toBe(true)
    expect(hiddenBar.barVisible).toBe(false)
    const expired = derivePulseView(ended, run, T0 + 4000, { expiredKey: view.terminalKey })
    expect(expired.lingerExpired).toBe(true)
    expect(expired.cardVisible).toBe(false)
    expect(expired.barVisible).toBe(false)

    const withTasks = finish(ALL_DONE)
    const terminalKey = derivePulseView(withTasks.ended, withTasks.run, T0 + 4000).terminalKey
    const dismissed = derivePulseView(withTasks.ended, withTasks.run, T0 + 4000, { dismissedKey: terminalKey })
    expect(dismissed.cardVisible).toBe(false)
    expect(dismissed.barVisible).toBe(false)
    const otherKey = derivePulseView(withTasks.ended, withTasks.run, T0 + 4000, { dismissedKey: 'old-key' })
    expect(otherKey.cardVisible).toBe(true)
  })

  it('returns hidden when idle with no tracked run', () => {
    const view = derivePulseView(input(), null, T0)
    expect(view.phase).toBe('hidden')
    expect(view.cardVisible).toBe(false)
    expect(view.barVisible).toBe(false)
  })
})

describe('run boundaries in the tracker', () => {
  it('adopts a new outline turn without resetting the anchor, and resets on the next active round', () => {
    const tracker = new PulseTracker()
    const pending = input({
      snapshot: { running: false, pendingSubmissions: [{ text: '开始', time: T0 - 1200 }] },
      outline: [{ turn: 3, prompt: '上一轮' }],
    })
    let run = tracker.observe(pending, T0)
    expect(run).toMatchObject({ id: 1, anchor: T0 - 1200, baselineTurn: 3, adoptedTurn: null })
    const running = input({ snapshot: { running: true }, outline: [{ turn: 4, prompt: '开始' }] })
    run = tracker.observe(running, T0 + 800)
    expect(run).toMatchObject({ id: 1, anchor: T0 - 1200, adoptedTurn: 4, terminalAt: null })
    expect(run?.baselineTurn).toBe(3)
    // Same adopted turn does not reset.
    run = tracker.observe(running, T0 + 1800)
    expect(run).toMatchObject({ id: 1, anchor: T0 - 1200, adoptedTurn: 4 })
    // Finish, then start again.
    run = tracker.observe(input({ snapshot: { running: false }, outline: [{ turn: 4, prompt: '开始' }] }), T0 + 5000)
    expect(run?.terminalAt).toBe(T0 + 5000)
    const nextPending = input({
      snapshot: { running: false, pendingSubmissions: [{ text: '第二轮', time: T0 + 9000 }] },
      outline: [{ turn: 4, prompt: '开始' }],
    })
    run = tracker.observe(nextPending, T0 + 9500)
    expect(run).toMatchObject({ id: 2, anchor: T0 + 9000, baselineTurn: 4, adoptedTurn: null, terminalAt: null })
    expect(run?.taskTimes).toEqual({})
  })

  it('resets when another outline turn starts without an idle frame between rounds', () => {
    const tracker = new PulseTracker()
    const first = input({
      snapshot: { running: true },
      outline: [{ turn: 5, prompt: '第一轮' }],
      todos: [{ content: 'A', status: 'in_progress' }],
    })
    let run = tracker.observe(first, T0)
    expect(run).toMatchObject({ id: 1, adoptedTurn: 5, anchor: T0 })
    const second = input({
      snapshot: { running: true },
      outline: [{ turn: 5, prompt: '第一轮' }, { turn: 6, prompt: '第二轮' }],
      todos: [{ content: 'B', status: 'in_progress' }],
    })
    run = tracker.observe(second, T0 + 5000)
    expect(run).toMatchObject({ id: 2, adoptedTurn: 6, anchor: T0 + 5000 })
    expect(run?.taskTimes.A).toBeUndefined()
    expect(run?.taskTimes.B).toEqual({ startedAt: T0 + 5000 })
  })

  it('starts a fresh, not-before-previous-baseline round when first seen already running', () => {
    const tracker = new PulseTracker()
    const inp = input({ snapshot: { running: true }, outline: [{ turn: 9, prompt: '已在运行' }] })
    const run = tracker.observe(inp, T0)
    expect(run).toMatchObject({ id: 1, adoptedTurn: 9, baselineTurn: null, anchor: T0 })
  })
})
