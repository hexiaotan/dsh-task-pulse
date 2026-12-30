/**
 * Pure task-pulse state model. No React, DOM, timer or storage access lives
 * here so every transition can be exercised with plain objects and a clock.
 */

export type TodoStatus = 'pending' | 'in_progress' | 'completed'

export interface TodoLike {
  content: string
  status: string
}

export interface PendingLike {
  text?: string
  time?: number
  placement?: string
}

export interface SessionSnapshotLike {
  running?: boolean
  pendingSubmissions?: readonly PendingLike[]
  awaitingFirstTurn?: boolean
  blank?: boolean
  lastAgentError?: string | null
  promptError?: unknown
  promptAttempted?: boolean
}

export interface OutlineEntryLike {
  turn: number
  prompt: string
  response?: string
  seq?: number
}

export interface SessionStatusLike {
  running?: boolean | undefined
  pendingInteraction?: unknown
  completionFailed?: boolean
  completionUnread?: boolean
}

export type ProcessStepKind = 'thinking' | 'reply' | 'tool' | 'error'
export type ProcessStepStatus = 'running' | 'completed' | 'error'

/** Wire shape of one automatic process row (projection `taskPulseProcess`). */
export interface ProcessStepLike {
  id: string
  kind: string
  text?: string
  detail?: string
  result?: string
  error?: string
  toolName?: string
  callId?: string
  status?: string
  startedAt?: number
  endedAt?: number | null
  turn?: number
  step?: number
}

export interface TaskPulseProcessLike {
  turn?: number | null
  startedAt?: number | null
  endedAt?: number | null
  outcome?: string | null
  steps?: readonly ProcessStepLike[] | null
}

export interface ProcessStepView {
  id: string
  kind: ProcessStepKind
  text: string
  detail: string | null
  result: string | null
  error: string | null
  toolName: string | null
  callId: string | null
  status: ProcessStepStatus
  startedAt: number
  endedAt: number | null
  durationMs: number | null
}

export type PulsePhase =
  | 'hidden'
  | 'preparing'
  | 'waiting'
  | 'finalizing'
  | 'running'
  | 'running-generic'
  | 'done'
  | 'partial'
  | 'error'

export type PulseTone = 'active' | 'waiting' | 'success' | 'partial' | 'error'

export interface TaskTiming {
  startedAt?: number
  completedAt?: number
}

export interface RunState {
  /** Monotonic local run identity; changes at every turn boundary. */
  id: number
  /** Wall-clock ms when this round started (submission time when known). */
  anchor: number
  /** Last outline turn that belonged to the previous round, when starting pre-turn. */
  baselineTurn: number | null
  /** Outline turn already adopted as this running round. */
  adoptedTurn: number | null
  /** Wall-clock ms when this round was first observed finished. */
  terminalAt: number | null
  /** Observation-based per-task timestamps, keyed by todo content. */
  taskTimes: Readonly<Record<string, TaskTiming>>
}

export interface PulseInput {
  sessionId?: string
  snapshot: SessionSnapshotLike
  status?: SessionStatusLike | null
  todos?: readonly TodoLike[] | null
  outline?: readonly OutlineEntryLike[] | null
  /** Automatic process log for this session's active/latest turn. */
  process?: TaskPulseProcessLike | null
}

export interface TaskView {
  content: string
  status: TodoStatus
  timing: TaskTiming | null
  /** Present only when both observation timestamps are known. */
  durationMs: number | null
  /** The row highlighted as the current focus while running. */
  focus: boolean
}

export type PulseFocus =
  | { kind: 'task'; text: string }
  | { kind: 'prompt'; text: string }
  | { kind: 'waiting' }
  | { kind: 'finalizing' }
  | { kind: 'partial'; remaining: number }
  | { kind: 'error'; text: string | null }
  | { kind: 'none' }

export interface PulseView {
  /** Clock value used for this derivation; drives live timers in the UI. */
  now: number
  phase: PulsePhase
  tone: PulseTone
  active: boolean
  terminal: boolean
  total: number
  completed: number
  inProgress: number
  pending: number
  /** completed / total when a task list exists; otherwise null (never a fake percent). */
  percent: number | null
  tasks: readonly TaskView[]
  /** Thinking, replies, tool calls and outputs of this turn, payloads untouched. */
  processSteps: readonly ProcessStepView[]
  hasProcess: boolean
  processCount: number
  focus: PulseFocus
  promptPreview: string | null
  errorText: string | null
  /** Commands issued or accepted while the round is already running. */
  queuedCount: number
  runId: number | null
  anchor: number | null
  terminalAt: number | null
  terminalKey: string | null
  lingerExpired: boolean
  cardVisible: boolean
  barVisible: boolean
}

export const DEFAULT_LINGER_MS = 8000
const ANCHOR_MAX_AGE_MS = 24 * 60 * 60 * 1000

/** Normalize any projected status string into the three public todo states. */
export function normalizeStatus(status: unknown): TodoStatus {
  return status === 'completed' || status === 'in_progress' ? status : 'pending'
}

export function normalizeProcessKind(kind: unknown): ProcessStepKind {
  return kind === 'reply' || kind === 'tool' || kind === 'error' ? kind : 'thinking'
}

export function normalizeProcessStatus(status: unknown): ProcessStepStatus {
  return status === 'completed' || status === 'error' ? status : 'running'
}

function normalizeProcessSteps(
  input: TaskPulseProcessLike | null | undefined,
  phase: PulsePhase,
  run: RunState | null,
  now: number,
): ProcessStepView[] {
  if (!input || !Array.isArray(input.steps)) return []
  const active = phase === 'preparing' || phase === 'waiting' || phase === 'finalizing' || phase === 'running' || phase === 'running-generic'
  // While a fresh round is starting, the projection may still hold the previous
  // turn's closed log until turn/start resets it. Never show that as current.
  if (active && phase === 'preparing' && input.endedAt != null) return []
  if (run?.adoptedTurn != null && input.turn != null && input.turn !== run.adoptedTurn) return []

  const closedError = phase === 'error' || (!active && input.outcome != null && input.outcome !== 'completed')
  const endStamp = input.endedAt != null ? input.endedAt : now
  const rows: ProcessStepView[] = []
  for (const raw of input.steps) {
    if (!raw || typeof raw.id !== 'string' || raw.id === '') continue
    const kind = normalizeProcessKind(raw.kind)
    let status = normalizeProcessStatus(raw.status)
    let endedAt = typeof raw.endedAt === 'number' && Number.isFinite(raw.endedAt) ? raw.endedAt : null
    if (!active && status === 'running') {
      status = closedError ? 'error' : 'completed'
      endedAt = endedAt ?? endStamp
    }
    const startedAt = typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) ? raw.startedAt : 0
    const durationMs = endedAt !== null ? Math.max(0, endedAt - startedAt) : null
    rows.push({
      id: raw.id,
      kind,
      text: typeof raw.text === 'string' ? raw.text : '',
      detail: typeof raw.detail === 'string' ? raw.detail : null,
      result: typeof raw.result === 'string' ? raw.result : null,
      error: typeof raw.error === 'string' ? raw.error : null,
      toolName: typeof raw.toolName === 'string' ? raw.toolName : null,
      callId: typeof raw.callId === 'string' ? raw.callId : null,
      status,
      startedAt,
      endedAt,
      durationMs,
    })
  }
  return rows
}

export function pendingSubmissionsOf(snapshot: SessionSnapshotLike): readonly PendingLike[] {
  return Array.isArray(snapshot.pendingSubmissions) ? snapshot.pendingSubmissions : []
}

/** A round is active from the optimistic submission echo through the running turn. */
export function isSessionActive(snapshot: SessionSnapshotLike): boolean {
  return (
    snapshot.running === true ||
    pendingSubmissionsOf(snapshot).length > 0 ||
    snapshot.awaitingFirstTurn === true
  )
}

/** Collapse whitespace and cap a single-line preview by Unicode code points. */
export function previewText(value: unknown, limit = 72): string | null {
  if (typeof value !== 'string') return null
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (normalized === '') return null
  const chars = Array.from(normalized)
  if (chars.length <= limit) return normalized
  const cut = Math.max(1, limit - 1)
  return `${chars.slice(0, cut).join('').trimEnd()}…`
}

/** Extract a human message from a string / Error / PromptError-like object. */
export function textOfError(value: unknown): string | null {
  if (value == null) return null
  if (typeof value === 'string') return previewText(value, 140)
  if (value instanceof Error) return previewText(value.message, 140)
  if (typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.message === 'string') return previewText(record.message, 140)
  const nested = record.error
  if (typeof nested === 'string') return previewText(nested, 140)
  if (nested && typeof nested === 'object') {
    const inner = nested as Record<string, unknown>
    if (typeof inner.message === 'string') return previewText(inner.message, 140)
  }
  return null
}

export function lastOutlineEntry(
  outline: readonly OutlineEntryLike[] | null | undefined,
): OutlineEntryLike | null {
  if (!Array.isArray(outline) || outline.length === 0) return null
  const last = outline[outline.length - 1]
  if (!last || typeof last.turn !== 'number' || !Number.isFinite(last.turn)) return null
  return last
}

function lastOutlineTurn(outline: readonly OutlineEntryLike[] | null | undefined): number | null {
  return lastOutlineEntry(outline)?.turn ?? null
}

function validAnchor(value: number | undefined | null, now: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  if (value > now) return now
  if (now - value > ANCHOR_MAX_AGE_MS) return null
  return value
}

/** Earliest truthful anchor for a fresh round: an observed submission time or now. */
function initialAnchor(snapshot: SessionSnapshotLike, now: number): number {
  let anchor = now
  for (const pending of pendingSubmissionsOf(snapshot)) {
    const t = validAnchor(pending?.time, now)
    if (t !== null && t < anchor) anchor = t
  }
  return anchor
}

function freshRun(
  id: number,
  snapshot: SessionSnapshotLike,
  outlineTurn: number | null,
  now: number,
  restoredAnchor?: number | null,
): RunState {
  // A round observed before its turn/start keeps the previous outline turn as
  // baseline and adopts the next one without resetting the clock.
  const preTurn = snapshot.running !== true || snapshot.awaitingFirstTurn === true
  const restored = validAnchor(restoredAnchor, now)
  return {
    id,
    anchor: restored ?? initialAnchor(snapshot, now),
    baselineTurn: preTurn ? outlineTurn : null,
    adoptedTurn: preTurn ? null : outlineTurn,
    terminalAt: null,
    taskTimes: {},
  }
}

function sameTiming(a: TaskTiming | undefined, b: TaskTiming): boolean {
  return a !== undefined && a.startedAt === b.startedAt && a.completedAt === b.completedAt
}

function reconcileTaskTimes(
  previous: Readonly<Record<string, TaskTiming>>,
  todos: readonly TodoLike[] | null | undefined,
  now: number,
): Readonly<Record<string, TaskTiming>> {
  const next: Record<string, TaskTiming> = {}
  let changed = false
  const list = Array.isArray(todos) ? todos : []
  for (const item of list) {
    if (!item || typeof item.content !== 'string') continue
    const content = item.content
    const status = normalizeStatus(item.status)
    const before = previous[content]
    if (status === 'pending') {
      if (before !== undefined) changed = true
      continue
    }
    let after: TaskTiming
    if (status === 'in_progress') {
      // Reopening a completed task starts a new timing interval.
      const startedAt =
        before?.startedAt !== undefined && before.completedAt === undefined
          ? before.startedAt
          : now
      after = { startedAt }
    } else {
      // Completed directly from pending: we know when it finished, not when it started.
      after = before?.startedAt !== undefined
        ? { startedAt: before.startedAt, completedAt: before.completedAt ?? now }
        : { completedAt: before?.completedAt ?? now }
    }
    if (!sameTiming(before, after)) changed = true
    next[content] = after
  }
  // Removed entries also count as a change.
  if (!changed) {
    for (const key of Object.keys(previous)) {
      if (!(key in next)) {
        changed = true
        break
      }
    }
  }
  return changed ? next : previous
}

/**
 * Stateful run tracker. Feed it each observed input with a wall clock; it
 * returns the current or just-finished round, resetting only at real round
 * boundaries (or when a strictly newer outline turn begins while running).
 */
export class PulseTracker {
  private run: RunState | null = null
  private nextId = 1

  peek(): RunState | null {
    return this.run
  }

  hasRun(): boolean {
    return this.run !== null
  }

  observe(input: PulseInput, now: number, restoredAnchor?: number | null): RunState | null {
    const { snapshot, todos, outline } = input
    const active = isSessionActive(snapshot)
    const outlineTurn = lastOutlineTurn(outline)

    if (!active) {
      if (this.run && this.run.terminalAt === null) {
        this.run = { ...this.run, terminalAt: now }
      }
      return this.run
    }

    if (!this.run || this.run.terminalAt !== null) {
      this.run = freshRun(this.nextId++, snapshot, outlineTurn, now, restoredAnchor)
    } else if (
      this.run.adoptedTurn !== null &&
      outlineTurn !== null &&
      outlineTurn > this.run.adoptedTurn
    ) {
      // The host started and spent another turn without an idle frame between
      // rounds; this is a genuine new round, not the adoption of a pending one.
      this.run = freshRun(this.nextId++, snapshot, outlineTurn, now, restoredAnchor)
    } else if (
      this.run.adoptedTurn === null &&
      outlineTurn !== null &&
      (this.run.baselineTurn === null || outlineTurn > this.run.baselineTurn)
    ) {
      // The pending submission became the durable turn: adopt it, keep clock.
      this.run = { ...this.run, adoptedTurn: outlineTurn }
    }

    const taskTimes = reconcileTaskTimes(this.run.taskTimes, todos, now)
    if (taskTimes !== this.run.taskTimes) {
      this.run = { ...this.run, taskTimes }
    }
    return this.run
  }
}

export interface DeriveOptions {
  lingerMs?: number
  bottomBarHidden?: boolean
  /** Terminal key whose linger timer has already elapsed. */
  expiredKey?: string | null
  /** Terminal key explicitly closed by the user; hides the card even with tasks. */
  dismissedKey?: string | null
  /** Hover/focus hold: keep the terminal state visible past its deadline. */
  lingerPaused?: boolean
}

function toneOf(phase: PulsePhase): PulseTone {
  if (phase === 'done') return 'success'
  if (phase === 'error') return 'error'
  if (phase === 'partial') return 'partial'
  if (phase === 'waiting') return 'waiting'
  return 'active'
}

/**
 * Fold session snapshot + projections + tracked run into everything the UI
 * needs. Returns the `hidden` phase when there is nothing to show.
 */
export function derivePulseView(
  input: PulseInput,
  run: RunState | null,
  now: number,
  options: DeriveOptions = {},
): PulseView {
  const lingerMs = options.lingerMs ?? DEFAULT_LINGER_MS
  const bottomBarHidden = options.bottomBarHidden === true
  const { snapshot, status, todos, outline, process } = input
  const active = isSessionActive(snapshot)
  const list = Array.isArray(todos) ? todos : []
  const normalized = list.map((item, index) => ({
    key: `${index}:${typeof item?.content === 'string' ? item.content : ''}`,
    content: typeof item?.content === 'string' ? item.content : '',
    status: normalizeStatus(item?.status),
  }))
  // Timings are keyed by content; duplicates are not produced by todo_write,
  // but collapsing here keeps counts consistent with the timing map.
  const seen = new Set<string>()
  const unique = normalized.filter((item) => {
    if (item.content === '' || seen.has(item.content)) return false
    seen.add(item.content)
    return true
  })
  const total = unique.length
  const completed = unique.filter((item) => item.status === 'completed').length
  const inProgress = unique.filter((item) => item.status === 'in_progress').length
  const pending = total - completed - inProgress

  const outlineLast = lastOutlineEntry(outline)
  const promptAdopted = Boolean(
    outlineLast && run && run.adoptedTurn === outlineLast.turn,
  )
  const adoptedPrompt = promptAdopted ? previewText(outlineLast?.prompt ?? '', 72) : null
  const pendingList = pendingSubmissionsOf(snapshot)
  const pendingPreview = previewText(pendingList[pendingList.length - 1]?.text ?? '', 72)
  const promptPreview = adoptedPrompt ?? (active ? pendingPreview : null)
  const queuedCount = active && snapshot.running === true
    ? pendingList.filter((item) => item?.placement === 'queued').length
    : 0

  const errorText =
    textOfError(snapshot.lastAgentError) ??
    textOfError(snapshot.promptError) ??
    null
  const statusError =
    status?.completionFailed === true &&
    snapshot.lastAgentError == null &&
    snapshot.promptError == null &&
    snapshot.running !== true

  let phase: PulsePhase
  if (active) {
    if (status?.pendingInteraction != null && snapshot.running === true) {
      phase = 'waiting'
    } else if (snapshot.running === true) {
      if (total > 0) phase = completed === total ? 'finalizing' : 'running'
      else phase = 'running-generic'
    } else {
      phase = 'preparing'
    }
  } else if (!run || run.terminalAt === null) {
    phase = 'hidden'
  } else if (errorText !== null || statusError) {
    phase = 'error'
  } else if (total > 0 && completed < total) {
    phase = 'partial'
  } else {
    phase = 'done'
  }

  const terminal = phase === 'done' || phase === 'partial' || phase === 'error'
  const processSteps = normalizeProcessSteps(process, phase, run, now)
  const hasProcess = processSteps.length > 0
  const focusTaskContent =
    phase === 'running'
      ? unique.find((item) => item.status === 'in_progress')?.content ??
        unique.find((item) => item.status === 'pending')?.content ??
        null
      : null

  const tasks: TaskView[] = unique.map((item) => {
    const timing = run?.taskTimes[item.content] ?? null
    const durationMs =
      timing && timing.startedAt !== undefined && timing.completedAt !== undefined
        ? Math.max(0, timing.completedAt - timing.startedAt)
        : null
    return {
      content: item.content,
      status: item.status,
      timing,
      durationMs,
      focus: item.content === focusTaskContent,
    }
  })

  let focus: PulseFocus
  switch (phase) {
    case 'waiting':
      focus = { kind: 'waiting' }
      break
    case 'finalizing':
      focus = { kind: 'finalizing' }
      break
    case 'running':
      focus = focusTaskContent !== null
        ? { kind: 'task', text: focusTaskContent }
        : { kind: 'none' }
      break
    case 'partial':
      focus = { kind: 'partial', remaining: total - completed }
      break
    case 'error':
      focus = { kind: 'error', text: errorText }
      break
    case 'hidden':
      focus = { kind: 'none' }
      break
    default:
      focus = promptPreview !== null
        ? { kind: 'prompt', text: promptPreview }
        : { kind: 'none' }
      break
  }

  const anchor = run && active ? run.anchor : run?.anchor ?? null
  const terminalAt = terminal ? run?.terminalAt ?? null : null
  const terminalKey = terminalAt !== null && run ? `${run.id}:${terminalAt}` : null
  const dismissed = terminalKey !== null && options.dismissedKey === terminalKey
  let lingerExpired = false
  if (terminal && terminalAt !== null) {
    const due = terminalAt + Math.max(0, lingerMs)
    lingerExpired = options.expiredKey === terminalKey || (!options.lingerPaused && now >= due)
  }

  const cardVisible = !dismissed && (active || (terminal && (!lingerExpired || total > 0 || hasProcess)))
  const barVisible = !bottomBarHidden && !dismissed && (active || (terminal && !lingerExpired))

  return {
    now,
    phase,
    tone: toneOf(phase),
    active,
    terminal,
    total,
    completed,
    inProgress,
    pending,
    percent: total > 0 ? completed / total : null,
    tasks,
    processSteps,
    hasProcess,
    processCount: processSteps.length,
    focus,
    promptPreview,
    errorText,
    queuedCount,
    runId: run?.id ?? null,
    anchor,
    terminalAt,
    terminalKey: terminalKey ?? null,
    lingerExpired,
    cardVisible,
    barVisible,
  }
}

/** mm:ss under an hour, h:mm:ss above. */
export function formatClock(ms: number): string {
  if (!Number.isFinite(ms)) return '00:00'
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

/** Spoken / tooltip form of an elapsed duration. */
export function formatClockLong(ms: number, zh: boolean): string {
  if (!Number.isFinite(ms)) ms = 0
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  if (zh) {
    if (hours > 0) return `${hours} 小时 ${minutes} 分 ${seconds} 秒`
    if (minutes > 0) return `${minutes} 分 ${seconds} 秒`
    return `${seconds} 秒`
  }
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

/** Compact duration shown beside a finished task row. */
export function formatTaskDuration(ms: number, zh: boolean): string {
  if (!Number.isFinite(ms)) return zh ? '不足 1 秒' : '<1s'
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  if (zh) {
    if (hours > 0) return `${hours} 小时 ${minutes} 分`
    if (minutes > 0) return `${minutes} 分 ${seconds} 秒`
    return `${seconds} 秒`
  }
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

/** Wait time from first observation; elapsed wall clock for running tasks. */
export function elapsedSince(since: number | null | undefined, now: number, until?: number | null): number {
  if (typeof since !== 'number' || !Number.isFinite(since)) return 0
  const end = typeof until === 'number' && Number.isFinite(until) ? until : now
  return Math.max(0, end - since)
}
