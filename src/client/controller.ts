import {
  DEFAULT_LINGER_MS,
  PulseTracker,
  derivePulseView,
  isSessionActive,
  lastOutlineEntry,
  pendingSubmissionsOf,
  type PulseInput,
  type PulseView,
  type RunState,
} from './model'
import {
  TabAnchorStore,
  readCollapsed,
  readPrefs,
  writeCollapsed,
  writePrefs,
  type Prefs,
  type StorageLike,
} from './storage'

export interface PulseControllerOptions {
  lingerMs?: number
  sessionStore?: StorageLike | null
  localStore?: StorageLike | null
  clock?: () => number
}

const TICK_MS = 250

function sameSnapshot(a: PulseInput['snapshot'], b: PulseInput['snapshot']): boolean {
  if (a === b) return true
  if (a.running !== b.running || a.awaitingFirstTurn !== b.awaitingFirstTurn) return false
  if (a.lastAgentError !== b.lastAgentError || a.promptError !== b.promptError) return false
  const pa = pendingSubmissionsOf(a)
  const pb = pendingSubmissionsOf(b)
  if (pa.length !== pb.length) return false
  for (let i = 0; i < pa.length; i++) {
    if (pa[i]?.text !== pb[i]?.text || pa[i]?.time !== pb[i]?.time || pa[i]?.placement !== pb[i]?.placement) {
      return false
    }
  }
  return true
}

function sameTodos(a: PulseInput['todos'], b: PulseInput['todos']): boolean {
  if (a === b) return true
  const la = a ?? []
  const lb = b ?? []
  if (la.length !== lb.length) return false
  for (let i = 0; i < la.length; i++) {
    if (la[i]?.content !== lb[i]?.content || la[i]?.status !== lb[i]?.status) return false
  }
  return true
}

function sameOutline(a: PulseInput['outline'], b: PulseInput['outline']): boolean {
  if (a === b) return true
  const la = a ?? []
  const lb = b ?? []
  if (la.length !== lb.length) return false
  const lastA = la[la.length - 1]
  const lastB = lb[lb.length - 1]
  return lastA?.turn === lastB?.turn && lastA?.prompt === lastB?.prompt
}

function sameStatus(a: PulseInput['status'], b: PulseInput['status']): boolean {
  if (a === b) return true
  return (
    a?.running === b?.running &&
    a?.pendingInteraction === b?.pendingInteraction &&
    a?.completionFailed === b?.completionFailed
  )
}

function sameProcess(a: PulseInput['process'], b: PulseInput['process']): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.turn !== b.turn || a.endedAt !== b.endedAt || a.outcome !== b.outcome || a.startedAt !== b.startedAt) return false
  const sa = a.steps ?? []
  const sb = b.steps ?? []
  if (sa === sb) return true
  if (sa.length !== sb.length) return false
  for (let i = 0; i < sa.length; i++) {
    const x = sa[i]
    const y = sb[i]
    if (
      x?.id !== y?.id ||
      x?.kind !== y?.kind ||
      x?.text !== y?.text ||
      x?.detail !== y?.detail ||
      x?.result !== y?.result ||
      x?.error !== y?.error ||
      x?.toolName !== y?.toolName ||
      x?.status !== y?.status ||
      x?.startedAt !== y?.startedAt ||
      x?.endedAt !== y?.endedAt
    ) {
      return false
    }
  }
  return true
}

/**
 * React-facing store around the pure tracker/view model. Owns the clock,
 * same-tab anchor persistence, terminal linger, preferences and subscriptions.
 * One controller belongs to one mounted progress surface.
 */
export class PulseController {
  private readonly tracker = new PulseTracker()
  private readonly listeners = new Set<() => void>()
  private readonly anchors: TabAnchorStore
  private readonly localStore: StorageLike | null | undefined
  private readonly clock: () => number
  private readonly holds = new Set<string>()
  private readonly lingerMs: number
  private input: PulseInput
  private sessionId: string
  private prefs: Prefs
  private _collapsed: boolean
  private run: RunState | null = null
  private _view: PulseView
  private expiredKey: string | null = null
  private dismissedKey: string | null = null
  private mounted = false
  private interval: ReturnType<typeof setInterval> | null = null
  private timeout: ReturnType<typeof setTimeout> | null = null

  constructor(initialInput: PulseInput, options: PulseControllerOptions = {}) {
    this.input = initialInput
    this.sessionId = initialInput.sessionId || 'session'
    this.lingerMs = options.lingerMs ?? DEFAULT_LINGER_MS
    this.clock = options.clock ?? (() => Date.now())
    this.anchors = new TabAnchorStore(options.sessionStore)
    this.localStore = options.localStore
    this.prefs = readPrefs(this.localStore)
    this._collapsed = readCollapsed(this.sessionId, this.localStore)
    this._view = derivePulseView(this.input, null, this.clock(), { lingerMs: this.lingerMs })
    this.compute(false)
  }

  get view(): PulseView {
    return this._view
  }

  get collapsed(): boolean {
    return this._collapsed
  }

  get bottomBarHidden(): boolean {
    return this.prefs.bottomBarHidden
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): PulseView => this._view

  /** Update observed host state; no-op when nothing relevant changed. */
  setInput(next: PulseInput): void {
    const nextSession = next.sessionId || 'session'
    if (
      nextSession === this.sessionId &&
      sameSnapshot(this.input.snapshot, next.snapshot) &&
      sameTodos(this.input.todos, next.todos) &&
      sameOutline(this.input.outline, next.outline) &&
      sameStatus(this.input.status, next.status) &&
      sameProcess(this.input.process, next.process)
    ) {
      return
    }
    if (nextSession !== this.sessionId) {
      this.sessionId = nextSession
      this._collapsed = readCollapsed(nextSession, this.localStore)
    }
    this.input = next
    this.compute(true)
  }

  mount(): () => void {
    this.mounted = true
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility)
    }
    this.anchors.prune(this.clock())
    this.compute(true)
    return () => this.unmount()
  }

  unmount(): void {
    this.mounted = false
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility)
    }
    this.clearTimers()
  }

  toggleCollapsed(): void {
    this.setCollapsed(!this._collapsed)
  }

  setCollapsed(collapsed: boolean): void {
    if (collapsed === this._collapsed) return
    this._collapsed = collapsed
    writeCollapsed(this.sessionId, collapsed, this.localStore)
    // Re-derive so useSyncExternalStore sees a fresh snapshot and re-renders.
    this.compute(true)
  }

  expandCard(): void {
    this.setCollapsed(false)
  }

  toggleBottomBar(): void {
    this.prefs = { ...this.prefs, bottomBarHidden: !this.prefs.bottomBarHidden }
    writePrefs(this.prefs, this.localStore)
    this.compute(true)
  }

  /** Pause auto-hide while a terminal-state pill is hovered or focused. */
  hold(reason: string): void {
    this.holds.add(reason)
  }

  release(reason: string): void {
    if (this.holds.delete(reason)) this.compute(true)
  }

  dismiss(): void {
    if (!this._view.terminalKey) return
    this.dismissedKey = this._view.terminalKey
    this.compute(true)
  }

  private readonly onVisibility = (): void => {
    if (!this.mounted) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this.clearTimers()
      return
    }
    this.compute(true)
  }

  private candidateKey(): string {
    const snap = this.input.snapshot
    const pending = pendingSubmissionsOf(snap)
    const outlineTurn = lastOutlineEntry(this.input.outline)?.turn ?? 'none'
    if (pending.length > 0 || snap.awaitingFirstTurn === true) {
      const times = pending
        .map((item) => item?.time)
        .filter((time): time is number => typeof time === 'number' && Number.isFinite(time))
      const stamp = times.length > 0 ? Math.min(...times) : 'await'
      return `pending:${stamp}:${outlineTurn}`
    }
    return `turn:${outlineTurn}`
  }

  private compute(notify: boolean): void {
    const now = this.clock()
    const active = isSessionActive(this.input.snapshot)
    const openRun = this.tracker.peek()
    const startingFresh = active && (!openRun || openRun.terminalAt !== null)
    const restoredAnchor = startingFresh ? this.anchors.read(this.sessionId, this.candidateKey(), now) : null
    const run = this.tracker.observe(this.input, now, restoredAnchor)
    this.run = run

    if (run && active) {
      const key = run.adoptedTurn !== null ? `turn:${run.adoptedTurn}` : this.candidateKey()
      this.anchors.write(this.sessionId, key, run.anchor, now)
    }

    const nextLinger = derivePulseView(this.input, run, now, {
      lingerMs: this.lingerMs,
      bottomBarHidden: this.prefs.bottomBarHidden,
      expiredKey: this.expiredKey,
      dismissedKey: this.dismissedKey,
      lingerPaused: this.holds.size > 0,
    })
    if (
      nextLinger.terminalKey !== null &&
      nextLinger.lingerExpired &&
      this.expiredKey !== nextLinger.terminalKey &&
      this.holds.size === 0
    ) {
      // Time-based expiry becomes sticky for this terminal key so the next
      // render/schedule agrees on visibility.
      this.expiredKey = nextLinger.terminalKey
    }
    this._view = derivePulseView(this.input, run, now, {
      lingerMs: this.lingerMs,
      bottomBarHidden: this.prefs.bottomBarHidden,
      expiredKey: this.expiredKey,
      dismissedKey: this.dismissedKey,
      lingerPaused: this.holds.size > 0,
    })
    this.schedule()
    if (notify) this.emit()
  }

  private emit(): void {
    for (const listener of Array.from(this.listeners)) listener()
  }

  private clearTimers(): void {
    if (this.interval !== null) {
      clearInterval(this.interval)
      this.interval = null
    }
    if (this.timeout !== null) {
      clearTimeout(this.timeout)
      this.timeout = null
    }
  }

  private schedule(): void {
    this.clearTimers()
    if (!this.mounted) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    if (this._view.active) {
      this.interval = setInterval(() => this.compute(true), TICK_MS)
    } else if (
      this._view.terminal &&
      this._view.terminalKey !== null &&
      this._view.cardVisible &&
      !this._view.lingerExpired &&
      this.holds.size === 0
    ) {
      const due = (this._view.terminalAt ?? this._view.now) + this.lingerMs
      const delay = Math.max(0, due - this._view.now) + 16
      this.timeout = setTimeout(() => this.compute(true), delay)
    }
  }
}
