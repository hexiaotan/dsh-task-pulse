import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PulseController } from '../src/client/controller'
import { ANCHOR_PREFIX, type StorageLike } from '../src/client/storage'
import type { PulseInput } from '../src/client/model'

const T0 = 1_800_000_000_000

class MemoryStorage implements StorageLike {
  readonly map = new Map<string, string>()
  failWrites = false
  failReads = false
  get length(): number {
    return this.map.size
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null
  }
  getItem(key: string): string | null {
    if (this.failReads) throw new Error('read blocked')
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('quota exceeded')
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

function makeInput(overrides: Partial<PulseInput> = {}): PulseInput {
  return {
    sessionId: 'session-a',
    snapshot: { running: false, pendingSubmissions: [] },
    status: null,
    todos: null,
    outline: null,
    ...overrides,
  }
}

let sessionStore: MemoryStorage
let localStore: MemoryStorage

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
  sessionStore = new MemoryStorage()
  localStore = new MemoryStorage()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('round lifecycle and timing', () => {
  it('shows preparing before start, adopts running without resetting the anchor, then auto-hides after done', () => {
    const pending = makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '整理发布清单', time: T0 - 1500 }] },
      outline: [{ turn: 1, prompt: '上一轮' }],
    })
    const controller = new PulseController(pending, { sessionStore, localStore, lingerMs: 5000 })
    expect(controller.view.phase).toBe('preparing')
    expect(controller.view.anchor).toBe(T0 - 1500)
    expect(controller.view.promptPreview).toBe('整理发布清单')
    const unsubscribe = controller.mount()

    vi.advanceTimersByTime(500)
    expect(controller.view.now).toBe(T0 + 500)

    controller.setInput(makeInput({
      snapshot: { running: true },
      outline: [{ turn: 2, prompt: '整理发布清单' }],
    }))
    expect(controller.view.phase).toBe('running-generic')
    expect(controller.view.anchor).toBe(T0 - 1500)
    expect(controller.view.promptPreview).toBe('整理发布清单')

    vi.advanceTimersByTime(2500)
    controller.setInput(makeInput({
      snapshot: { running: false },
      outline: [{ turn: 2, prompt: '整理发布清单' }],
    }))
    expect(controller.view.phase).toBe('done')
    expect(controller.view.anchor).toBe(T0 - 1500)
    expect(controller.view.terminalAt).toBe(T0 + 3000)
    expect(controller.view.barVisible).toBe(true)

    vi.advanceTimersByTime(4999)
    expect(controller.view.barVisible).toBe(true)
    vi.advanceTimersByTime(20)
    expect(controller.view.barVisible).toBe(false)
    expect(controller.view.cardVisible).toBe(false)
    unsubscribe()
  })

  it('starts a fresh anchor and id after the previous round ended', () => {
    const controller = new PulseController(makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '第一轮', time: T0 - 1000 }] },
    }), { sessionStore, localStore })
    expect(controller.view.runId).toBe(1)
    vi.setSystemTime(T0 + 2000)
    controller.setInput(makeInput({ snapshot: { running: true }, outline: [{ turn: 1, prompt: '第一轮' }] }))
    expect(controller.view.runId).toBe(1)
    controller.setInput(makeInput({ snapshot: { running: false }, outline: [{ turn: 1, prompt: '第一轮' }] }))
    expect(controller.view.terminal).toBe(true)
    vi.setSystemTime(T0 + 9000)
    controller.setInput(makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '第二轮', time: T0 + 8500 }] },
      outline: [{ turn: 1, prompt: '第一轮' }],
    }))
    expect(controller.view.phase).toBe('preparing')
    expect(controller.view.runId).toBe(2)
    expect(controller.view.anchor).toBe(T0 + 8500)
  })

  it('detects a strictly newer outline turn while running even without an idle frame', () => {
    const controller = new PulseController(makeInput({
      snapshot: { running: true },
      outline: [{ turn: 1, prompt: '第一轮' }],
      todos: [{ content: 'A', status: 'in_progress' }],
    }), { sessionStore, localStore })
    expect(controller.view.runId).toBe(1)
    expect(controller.view.tasks[0]?.timing?.startedAt).toBe(T0)
    vi.setSystemTime(T0 + 4000)
    controller.setInput(makeInput({
      snapshot: { running: true },
      outline: [{ turn: 1, prompt: '第一轮' }, { turn: 2, prompt: '第二轮' }],
      todos: [{ content: 'B', status: 'in_progress' }],
    }))
    expect(controller.view.runId).toBe(2)
    expect(controller.view.anchor).toBe(T0 + 4000)
    expect(controller.view.promptPreview).toBe('第二轮')
    expect(controller.view.tasks[0]?.timing?.startedAt).toBe(T0 + 4000)
  })

  it('ticks while active and notifies subscribers', () => {
    const controller = new PulseController(makeInput({ snapshot: { running: true } }), { sessionStore, localStore })
    const listener = vi.fn()
    const off = controller.subscribe(listener)
    const unmount = controller.mount()
    listener.mockClear()
    vi.advanceTimersByTime(1000)
    expect(listener).toHaveBeenCalledTimes(4)
    expect(controller.view.now).toBe(T0 + 1000)
    controller.unmount()
    listener.mockClear()
    vi.advanceTimersByTime(2000)
    expect(listener).not.toHaveBeenCalled()
    off()
    unmount()
  })

  it('ignores no-op setInput calls', () => {
    const a = makeInput({ snapshot: { running: true }, todos: [{ content: 'A', status: 'pending' }] })
    const controller = new PulseController(a, { sessionStore, localStore })
    const listener = vi.fn()
    controller.subscribe(listener)
    controller.setInput({ ...a, todos: [{ content: 'A', status: 'pending' }] })
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('auto-hide, holds and dismiss', () => {
  it('pauses auto-hide while hovered/focused and expires immediately after the last hold is released', () => {
    const todos = [{ content: 'A', status: 'completed' as const }]
    const controller = new PulseController(makeInput({ snapshot: { running: true }, todos }), {
      sessionStore,
      localStore,
      lingerMs: 5000,
    })
    controller.mount()
    controller.setInput(makeInput({ snapshot: { running: false }, todos }))
    vi.advanceTimersByTime(4000)
    controller.hold('pointer')
    controller.hold('focus')
    vi.advanceTimersByTime(3000)
    // Holds are applied before the linger deadline: both surfaces stay up.
    expect(controller.view.cardVisible).toBe(true)
    expect(controller.view.barVisible).toBe(true)
    controller.release('pointer')
    vi.advanceTimersByTime(1000)
    expect(controller.view.cardVisible).toBe(true)
    controller.release('focus')
    // A task-bearing card persists until dismissed; its transient pill hides.
    expect(controller.view.cardVisible).toBe(true)
    expect(controller.view.barVisible).toBe(false)
  })

  it('holds a task-less terminal pill past its deadline and hides it on release', () => {
    const controller = new PulseController(makeInput({ snapshot: { running: true } }), {
      sessionStore,
      localStore,
      lingerMs: 3000,
    })
    controller.mount()
    controller.setInput(makeInput({ snapshot: { running: false } }))
    controller.hold('pointer')
    vi.advanceTimersByTime(10_000)
    expect(controller.view.barVisible).toBe(true)
    expect(controller.view.cardVisible).toBe(true)
    controller.release('pointer')
    expect(controller.view.barVisible).toBe(false)
    expect(controller.view.cardVisible).toBe(false)
  })

  it('dismisses a terminal task card and its bottom bar', () => {
    const todos = [{ content: 'A', status: 'completed' as const }, { content: 'B', status: 'pending' as const }]
    const controller = new PulseController(makeInput({ snapshot: { running: true }, todos }), {
      sessionStore,
      localStore,
      lingerMs: 5000,
    })
    controller.mount()
    controller.setInput(makeInput({ snapshot: { running: false }, todos }))
    expect(controller.view.phase).toBe('partial')
    expect(controller.view.cardVisible).toBe(true)
    controller.dismiss()
    expect(controller.view.cardVisible).toBe(false)
    expect(controller.view.barVisible).toBe(false)
    // Next round is unaffected.
    vi.setSystemTime(T0 + 1000)
    controller.setInput(makeInput({ snapshot: { running: true }, todos }))
    expect(controller.view.phase).toBe('running')
    expect(controller.view.cardVisible).toBe(true)
  })

  it('respects prefers bottom bar hidden while keeping the card', () => {
    const controller = new PulseController(makeInput({ snapshot: { running: true } }), { sessionStore, localStore })
    expect(controller.view.barVisible).toBe(true)
    controller.toggleBottomBar()
    expect(controller.bottomBarHidden).toBe(true)
    expect(controller.view.barVisible).toBe(false)
    expect(controller.view.cardVisible).toBe(true)
    controller.toggleBottomBar()
    expect(controller.view.barVisible).toBe(true)
  })
})

describe('persistence', () => {
  it('restores a same-tab anchor for the same session and turn after reload', () => {
    const first = new PulseController(makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '开始', time: T0 - 1200 }] },
      outline: [{ turn: 1, prompt: '旧' }],
    }), { sessionStore, localStore })
    first.mount()
    first.setInput(makeInput({ snapshot: { running: true }, outline: [{ turn: 2, prompt: '开始' }] }))
    first.unmount()
    vi.setSystemTime(T0 + 5000)

    const reloaded = new PulseController(makeInput({
      snapshot: { running: true },
      outline: [{ turn: 2, prompt: '开始' }],
    }), { sessionStore, localStore })
    expect(reloaded.view.phase).toBe('running-generic')
    expect(reloaded.view.anchor).toBe(T0 - 1200)
    expect(reloaded.view.now).toBe(T0 + 5000)
  })

  it('does not restore an anchor into a different tab/session or a different turn', () => {
    const first = new PulseController(makeInput({ snapshot: { running: true }, outline: [{ turn: 2, prompt: 'x' }] }), {
      sessionStore,
      localStore,
    })
    expect(first.view.anchor).toBe(T0)
    vi.setSystemTime(T0 + 5000)
    const otherSession = new PulseController(makeInput({
      sessionId: 'session-b',
      snapshot: { running: true },
      outline: [{ turn: 2, prompt: 'x' }],
    }), { sessionStore, localStore })
    expect(otherSession.view.anchor).toBe(T0 + 5000)
    const otherTurn = new PulseController(makeInput({ snapshot: { running: true }, outline: [{ turn: 3, prompt: 'y' }] }), {
      sessionStore,
      localStore,
    })
    expect(otherTurn.view.anchor).toBe(T0 + 5000)
  })

  it('ignores stale, malformed or future anchors and prunes old ones', () => {
    const oldKey = `${ANCHOR_PREFIX}session-a:turn:99`
    sessionStore.setItem(oldKey, JSON.stringify({ anchor: T0 - 30_000, savedAt: T0 - 25 * 60 * 60 * 1000 }))
    const malformed = `${ANCHOR_PREFIX}session-a:turn:9`
    sessionStore.setItem(malformed, 'not json')
    const staleDifferent = `${ANCHOR_PREFIX}other:turn:1`
    sessionStore.setItem(staleDifferent, JSON.stringify({ anchor: T0 - 20_000, savedAt: T0 - 20_000 }))
    const controller = new PulseController(makeInput({ snapshot: { running: true }, outline: [{ turn: 2, prompt: 'x' }] }), {
      sessionStore,
      localStore,
      clock: () => T0,
    })
    controller.mount()
    expect(controller.view.anchor).toBe(T0)
    expect(sessionStore.getItem(oldKey)).toBeNull()
    expect(sessionStore.getItem(malformed)).toBeNull()
    expect(sessionStore.getItem(staleDifferent)).not.toBeNull()

    sessionStore.setItem(`${ANCHOR_PREFIX}session-c:turn:2`, JSON.stringify({ anchor: T0 + 100_000, savedAt: T0 }))
    const future = new PulseController(makeInput({ sessionId: 'session-c', snapshot: { running: true }, outline: [{ turn: 2, prompt: 'x' }] }), {
      sessionStore,
      localStore,
    })
    expect(future.view.anchor).toBe(T0)
  })

  it('persists collapse per session and bottom-bar preference across controllers', () => {
    const active = makeInput({ snapshot: { running: true } })
    const first = new PulseController(active, { sessionStore, localStore })
    first.toggleCollapsed()
    first.toggleBottomBar()
    expect(first.collapsed).toBe(true)
    expect(first.view.barVisible).toBe(false)

    const second = new PulseController(active, { sessionStore, localStore })
    expect(second.collapsed).toBe(true)
    expect(second.bottomBarHidden).toBe(true)
    expect(second.view.barVisible).toBe(false)
    expect(second.view.cardVisible).toBe(true)

    second.setInput(makeInput({ sessionId: 'session-b', snapshot: { running: true } }))
    expect(second.collapsed).toBe(false)
    second.toggleCollapsed()
    second.setInput(active)
    expect(second.collapsed).toBe(true)
    second.setInput(makeInput({ sessionId: 'session-b', snapshot: { running: true } }))
    expect(second.collapsed).toBe(true)
  })

  it('degrades safely when storage throws or contains junk', () => {
    localStore.setItem('dsh-taskpulse:prefs:v1', '{broken')
    sessionStore.failReads = true
    sessionStore.failWrites = true
    localStore.failWrites = true
    const controller = new PulseController(makeInput({ snapshot: { running: true } }), { sessionStore, localStore })
    expect(controller.view.phase).toBe('running-generic')
    expect(controller.view.anchor).toBe(T0)
    expect(() => controller.toggleCollapsed()).not.toThrow()
    expect(() => controller.toggleBottomBar()).not.toThrow()
    expect(controller.collapsed).toBe(true)
    expect(controller.view.barVisible).toBe(false)
  })
})
