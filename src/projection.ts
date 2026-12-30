/**
 * Pure session projection for the TaskPulse automatic process timeline.
 *
 * It folds only the active turn of one session log into structured rows:
 * thinking blocks, visible replies, tool calls and tool results. Payloads are
 * stored verbatim — this projection never redacts or truncates model content.
 */
import { array, enum as enumType, nullable, number, object, optional, string } from 'zod/mini'

export const TASK_PULSE_PROCESS_KEY = 'taskPulseProcess'
export const TASK_PULSE_PROCESS_VERSION = 1

export type ProcessStepKind = 'thinking' | 'reply' | 'tool' | 'error'
export type ProcessStepStatus = 'running' | 'completed' | 'error'

export interface ProcessStep {
  id: string
  kind: ProcessStepKind
  text: string
  detail?: string
  result?: string
  error?: string
  toolName?: string
  callId?: string
  status: ProcessStepStatus
  startedAt: number
  endedAt: number | null
  turn: number
  step: number
}

export interface ProcessPending {
  turn: number
  step: number
  startedAt: number
}

export interface TaskPulseProcessState {
  turn: number | null
  startedAt: number | null
  endedAt: number | null
  outcome: string | null
  steps: ProcessStep[]
  pending: ProcessPending | null
}

const stepSchema = object({
  id: string(),
  kind: enumType(['thinking', 'reply', 'tool', 'error']),
  text: string(),
  detail: optional(string()),
  result: optional(string()),
  error: optional(string()),
  toolName: optional(string()),
  callId: optional(string()),
  status: enumType(['running', 'completed', 'error']),
  startedAt: number(),
  endedAt: nullable(number()),
  turn: number(),
  step: number(),
})

const stateSchema = object({
  turn: nullable(number()),
  startedAt: nullable(number()),
  endedAt: nullable(number()),
  outcome: nullable(string()),
  steps: array(stepSchema),
  pending: nullable(
    object({
      turn: number(),
      step: number(),
      startedAt: number(),
    }),
  ),
})

/** Minimal structural event shape; avoids importing host runtime modules here. */
export interface ProcessEventLike {
  type: string
  seq?: number
  time: number
  data?: unknown
}

function isRecord(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === 'object'
}

export function emptyProcessState(): TaskPulseProcessState {
  return {
    turn: null,
    startedAt: null,
    endedAt: null,
    outcome: null,
    steps: [],
    pending: null,
  }
}

function placeholderId(turn: number, step: number): string {
  return `thinking:${turn}:${step}`
}

function serializeBlock(block: unknown): string | null {
  if (typeof block === 'string') return block
  if (!isRecord(block)) return block == null ? null : String(block)
  if (block.type === 'text' && typeof block.text === 'string') return block.text
  try {
    return JSON.stringify(block)
  } catch {
    return String(block)
  }
}

/** Keep tool output blocks intact: text verbatim, other blocks as complete JSON. */
export function serializeToolContent(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) {
    if (content == null) return ''
    try {
      return JSON.stringify(content)
    } catch {
      return String(content)
    }
  }
  const parts: string[] = []
  for (const block of content) {
    const part = serializeBlock(block)
    if (part !== null) parts.push(part)
  }
  return parts.join('\n')
}

interface AttemptSummary {
  text: string
  detail: string
}

function summarizeAttempt(stream: unknown): AttemptSummary {
  const reasoning: string[] = []
  const replies: string[] = []
  const calls: string[] = []
  if (Array.isArray(stream)) {
    for (const record of stream) {
      if (!isRecord(record)) continue
      if (record.type === 'reasoning-chunks' && Array.isArray(record.texts)) {
        const joined = record.texts.filter((part: unknown): part is string => typeof part === 'string').join('')
        if (joined !== '') reasoning.push(joined)
      } else if (record.type === 'text-chunks' && Array.isArray(record.texts)) {
        const joined = record.texts.filter((part: unknown): part is string => typeof part === 'string').join('')
        if (joined !== '') replies.push(joined)
      } else if (record.type === 'tool-call-chunks') {
        const name = typeof record.name === 'string' ? record.name : ''
        const args = Array.isArray(record.args)
          ? record.args.filter((part: unknown): part is string => typeof part === 'string').join('')
          : ''
        calls.push(`${name || 'tool'}(${args})`)
      } else if (record.type === 'chunk' && isRecord(record.chunk) && typeof record.chunk.error === 'string') {
        calls.push(record.chunk.error)
      }
    }
  }
  return {
    text: [...reasoning, ...replies].filter((part) => part !== '').join('\n\n'),
    detail: calls.join('\n'),
  }
}

function turnMatches(state: TaskPulseProcessState, turn: unknown): turn is number {
  return typeof turn === 'number' && state.turn === turn
}

function replaceStep(state: TaskPulseProcessState, id: string, update: Partial<ProcessStep>): ProcessStep[] {
  return state.steps.map((step) => (step.id === id ? { ...step, ...update } : step))
}

/**
 * Pure fold. Returns the exact same state reference for every ignored event so
 * DSH's projection layer can skip change notifications.
 */
export function applyTaskPulseProcess(
  state: TaskPulseProcessState,
  event: ProcessEventLike,
): TaskPulseProcessState {
  if (!isRecord(event) || typeof event.type !== 'string') return state
  const at = typeof event.time === 'number' && Number.isFinite(event.time) ? event.time : 0
  const data = isRecord(event.data) ? event.data : {}

  switch (event.type) {
    case 'turn/start': {
      if (typeof data.turn !== 'number') return state
      return {
        turn: data.turn,
        startedAt: at,
        endedAt: null,
        outcome: null,
        steps: [],
        pending: null,
      }
    }

    case 'step/start': {
      if (!turnMatches(state, data.turn) || state.endedAt !== null) return state
      if (typeof data.step !== 'number') return state
      const id = placeholderId(data.turn, data.step)
      // A late duplicate after the committed message must not re-open the step.
      if (state.steps.some((step) => step.id === id || step.id.startsWith(`reasoning:${data.turn}:${data.step}:`) || step.id.startsWith(`reply:${data.turn}:${data.step}:`))) {
        return state
      }
      const row: ProcessStep = {
        id,
        kind: 'thinking',
        text: '',
        status: 'running',
        startedAt: at,
        endedAt: null,
        turn: data.turn,
        step: data.step,
      }
      return {
        ...state,
        steps: [...state.steps, row],
        pending: { turn: data.turn, step: data.step, startedAt: at },
      }
    }

    case 'assistant/message': {
      if (!turnMatches(state, data.turn) || typeof data.step !== 'number') return state
      const turn = data.turn
      const step = data.step
      const message = isRecord(data.message) ? data.message : {}
      const blocks: unknown[] = Array.isArray(message.content)
        ? message.content
        : typeof message.content === 'string'
          ? [{ type: 'text', text: message.content }]
          : []
      const placeholder = placeholderId(turn, step)
      const hasPlaceholder = state.steps.some((row) => row.id === placeholder)
      const startedAt = state.pending?.turn === turn && state.pending?.step === step
        ? state.pending.startedAt
        : at
      const additions: ProcessStep[] = []
      blocks.forEach((block, index) => {
        if (!isRecord(block)) return
        if (block.type === 'reasoning' && typeof block.text === 'string') {
          additions.push({
            id: `reasoning:${turn}:${step}:${index}`,
            kind: 'thinking',
            text: block.text,
            status: 'completed',
            startedAt,
            endedAt: at,
            turn,
            step,
          })
        } else if (block.type === 'text' && typeof block.text === 'string' && block.text !== '') {
          additions.push({
            id: `reply:${turn}:${step}:${index}`,
            kind: 'reply',
            text: block.text,
            status: 'completed',
            startedAt,
            endedAt: at,
            turn,
            step,
          })
        }
      })
      if (!hasPlaceholder && additions.length === 0 && state.pending === null) return state
      const kept = state.steps.filter((row) => row.id !== placeholder)
      return {
        ...state,
        steps: [...kept, ...additions],
        pending: null,
      }
    }

    case 'tool/call': {
      if (!turnMatches(state, data.turn) || state.endedAt !== null) return state
      const callId = typeof data.callId === 'string' ? data.callId : ''
      if (callId === '') return state
      const id = `tool:${callId}`
      if (state.steps.some((row) => row.id === id)) return state
      const name = typeof data.name === 'string' ? data.name : ''
      const row: ProcessStep = {
        id,
        kind: 'tool',
        text: name,
        detail: typeof data.arguments === 'string' ? data.arguments : String(data.arguments ?? ''),
        toolName: name,
        callId,
        status: 'running',
        startedAt: at,
        endedAt: null,
        turn: data.turn,
        step: typeof data.step === 'number' ? data.step : 0,
      }
      return { ...state, steps: [...state.steps, row] }
    }

    case 'tool/result': {
      if (!turnMatches(state, data.turn)) return state
      const message = isRecord(data.message) ? data.message : {}
      const callId = typeof message.toolCallId === 'string'
        ? message.toolCallId
        : typeof data.callId === 'string'
          ? data.callId
          : ''
      if (callId === '') return state
      const id = `tool:${callId}`
      const output = serializeToolContent(message.content)
      const errorReason = isRecord(data.error) && typeof data.error.reason === 'string'
        ? data.error.reason
        : isRecord(data.error) && typeof data.error.message === 'string'
          ? data.error.message
          : undefined
      const failed = message.isError === true || errorReason !== undefined
      const existing = state.steps.find((row) => row.id === id)
      if (existing) {
        if (existing.status !== 'running' && existing.result === output && existing.error === errorReason) return state
        return {
          ...state,
          steps: replaceStep(state, id, {
            status: failed ? 'error' : 'completed',
            endedAt: at,
            result: output,
            ...(errorReason !== undefined ? { error: errorReason } : {}),
          }),
        }
      }
      const row: ProcessStep = {
        id,
        kind: 'tool',
        text: '',
        detail: '',
        result: output,
        ...(errorReason !== undefined ? { error: errorReason } : {}),
        callId,
        status: failed ? 'error' : 'completed',
        startedAt: at,
        endedAt: at,
        turn: data.turn,
        step: typeof data.step === 'number' ? data.step : 0,
      }
      return { ...state, steps: [...state.steps, row] }
    }

    case 'assistant/attempt': {
      if (!turnMatches(state, data.turn) || typeof data.step !== 'number') return state
      const turn = data.turn
      const step = data.step
      const placeholder = placeholderId(turn, step)
      const summary = summarizeAttempt(data.stream)
      const row: ProcessStep = {
        id: `attempt:${turn}:${step}:${event.seq ?? state.steps.length}`,
        kind: 'error',
        text: summary.text,
        ...(summary.detail !== '' ? { detail: summary.detail } : {}),
        status: 'error',
        startedAt: state.pending?.turn === turn && state.pending?.step === step ? state.pending.startedAt : at,
        endedAt: at,
        turn,
        step,
      }
      return {
        ...state,
        steps: [...state.steps.filter((item) => item.id !== placeholder), row],
        pending: null,
      }
    }

    case 'turn/end': {
      if (typeof data.turn !== 'number') return state
      if (state.turn !== null && state.turn !== data.turn) return state
      const kind = isRecord(data.reason) && typeof data.reason.kind === 'string' ? data.reason.kind : 'completed'
      const base: TaskPulseProcessState = state.turn === null
        ? { ...emptyProcessState(), turn: data.turn, startedAt: at }
        : state
      if (base.endedAt !== null) return state
      const ok = kind === 'completed'
      const steps = base.steps.map((step) => {
        if (step.status !== 'running') return step
        return {
          ...step,
          status: ok ? 'completed' as const : 'error' as const,
          endedAt: at,
          ...(ok ? {} : { error: `Turn ended: ${kind}` }),
        }
      })
      return { ...base, steps, endedAt: at, outcome: kind, pending: null }
    }

    default:
      return state
  }
}

const EMPTY_STATE = Object.freeze(emptyProcessState()) as TaskPulseProcessState

/**
 * DSH session projection definition consumed by `ctx.sessionProjections.register`.
 * `view` returns the stored state directly, keeping referential identity stable.
 */
export const taskPulseProcessProjection = {
  key: TASK_PULSE_PROCESS_KEY,
  stateVersion: TASK_PULSE_PROCESS_VERSION,
  stateSchema,
  init: () => EMPTY_STATE,
  apply: (state: TaskPulseProcessState, event: ProcessEventLike) => applyTaskPulseProcess(state, event),
  wire: {
    viewSchema: stateSchema,
    view: (state: TaskPulseProcessState) => state,
    summary: false,
  },
} as const
