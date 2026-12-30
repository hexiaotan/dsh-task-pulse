/**
 * Small, failure-tolerant persistence helpers. Everything here degrades to a
 * no-op when storage is unavailable (private mode, full quota, SSR, tests).
 */

export const ANCHOR_PREFIX = 'dsh-taskpulse:anchor:'
export const PREFS_KEY = 'dsh-taskpulse:prefs:v1'
export const COLLAPSE_PREFIX = 'dsh-taskpulse:collapsed:v1:'

const ANCHOR_MAX_AGE_MS = 24 * 60 * 60 * 1000

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  key?(index: number): string | null
  readonly length?: number
}

export interface Prefs {
  bottomBarHidden: boolean
}

function safeGet(storage: StorageLike | null | undefined, key: string): string | null {
  if (!storage) return null
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage: StorageLike | null | undefined, key: string, value: string): void {
  if (!storage) return
  try {
    storage.setItem(key, value)
  } catch {
    // Quota or disabled storage: timers simply stop surviving reloads.
  }
}

function safeRemove(storage: StorageLike | null | undefined, key: string): void {
  if (!storage) return
  try {
    storage.removeItem(key)
  } catch {
    // ignore
  }
}

function defaultSessionStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

function defaultLocalStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/**
 * Tab-scoped run anchors. Reloading the same tab mid-task restores the clock;
 * a new tab or a later day starts from first observation instead.
 */
export class TabAnchorStore {
  private readonly memory = new Map<string, { anchor: number; savedAt: number }>()
  private readonly storage: StorageLike | null
  private readonly maxAgeMs: number

  constructor(storage: StorageLike | null = defaultSessionStorage(), maxAgeMs = ANCHOR_MAX_AGE_MS) {
    this.storage = storage
    this.maxAgeMs = maxAgeMs
  }

  private rawKey(sessionId: string, key: string): string {
    return `${ANCHOR_PREFIX}${sessionId}:${key}`
  }

  /** Returns a valid anchor, or null when absent, stale, malformed or in the future. */
  read(sessionId: string, key: string, now = Date.now()): number | null {
    const rawKey = this.rawKey(sessionId, key)
    let parsed: unknown
    const text = safeGet(this.storage, rawKey)
    if (text !== null) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
    } else {
      parsed = this.memory.get(rawKey) ?? null
    }
    if (!parsed || typeof parsed !== 'object') return null
    const record = parsed as { anchor?: unknown; savedAt?: unknown }
    if (typeof record.anchor !== 'number' || !Number.isFinite(record.anchor)) return null
    if (typeof record.savedAt === 'number' && now - record.savedAt > this.maxAgeMs) {
      safeRemove(this.storage, rawKey)
      return null
    }
    if (record.anchor > now + 1000) return null
    if (now - record.anchor > this.maxAgeMs) return null
    return Math.min(record.anchor, now)
  }

  write(sessionId: string, key: string, anchor: number, now = Date.now()): void {
    if (!Number.isFinite(anchor)) return
    const rawKey = this.rawKey(sessionId, key)
    const record = { anchor: Math.min(anchor, now), savedAt: now }
    this.memory.set(rawKey, record)
    safeSet(this.storage, rawKey, JSON.stringify(record))
  }

  /** Drop anchor entries older than the validity window. */
  prune(now = Date.now()): void {
    const storage = this.storage
    if (!storage) return
    const stale: string[] = []
    try {
      const count = storage.length ?? 0
      for (let i = 0; i < count; i++) {
        const key = storage.key?.(i) ?? null
        if (!key || !key.startsWith(ANCHOR_PREFIX)) continue
        try {
          const record = JSON.parse(storage.getItem(key) ?? 'null') as { savedAt?: unknown } | null
          if (!record || typeof record.savedAt !== 'number' || now - record.savedAt > this.maxAgeMs) stale.push(key)
        } catch {
          stale.push(key)
        }
      }
    } catch {
      // ignore enumeration failures
    }
    for (const key of stale) safeRemove(storage, key)
  }
}

export function readPrefs(storage: StorageLike | null = defaultLocalStorage()): Prefs {
  const fallback: Prefs = { bottomBarHidden: false }
  const text = safeGet(storage, PREFS_KEY)
  if (text === null) return fallback
  try {
    const parsed = JSON.parse(text) as { bottomBarHidden?: unknown }
    return { bottomBarHidden: parsed.bottomBarHidden === true }
  } catch {
    return fallback
  }
}

export function writePrefs(prefs: Prefs, storage: StorageLike | null = defaultLocalStorage()): void {
  safeSet(storage, PREFS_KEY, JSON.stringify({ bottomBarHidden: prefs.bottomBarHidden }))
}

export function readCollapsed(
  sessionId: string,
  storage: StorageLike | null = defaultLocalStorage(),
): boolean {
  return safeGet(storage, `${COLLAPSE_PREFIX}${sessionId}`) === '1'
}

export function writeCollapsed(
  sessionId: string,
  collapsed: boolean,
  storage: StorageLike | null = defaultLocalStorage(),
): void {
  const key = `${COLLAPSE_PREFIX}${sessionId}`
  if (collapsed) safeSet(storage, key, '1')
  else safeRemove(storage, key)
}
