import { describe, expect, it } from 'vitest'
import {
  TASK_PULSE_PROCESS_KEY,
  TASK_PULSE_PROCESS_VERSION,
  applyTaskPulseProcess,
  emptyProcessState,
  serializeToolContent,
  taskPulseProcessProjection,
  type ProcessEventLike,
  type TaskPulseProcessState,
} from '../src/projection'

const T = 1_800_000_000_000

function fold(events: ProcessEventLike[], initial = emptyProcessState()): TaskPulseProcessState {
  return events.reduce((state, event) => applyTaskPulseProcess(state, event), initial)
}

function started(turn = 2, at = T): ProcessEventLike {
  return { type: 'turn/start', seq: 1, time: at, data: { turn } }
}

describe('TaskPulse process projection — turn lifecycle', () => {
  it('starts from an empty frozen state and exposes the registered contract', () => {
    const initial = taskPulseProcessProjection.init()
    expect(taskPulseProcessProjection.key).toBe(TASK_PULSE_PROCESS_KEY)
    expect(taskPulseProcessProjection.key).toBe('taskPulseProcess')
    expect(taskPulseProcessProjection.stateVersion).toBe(TASK_PULSE_PROCESS_VERSION)
    expect(taskPulseProcessProjection.wire.summary).toBe(false)
    expect(initial).toEqual({
      turn: null,
      startedAt: null,
      endedAt: null,
      outcome: null,
      steps: [],
      pending: null,
    })
    expect(Object.isFrozen(initial)).toBe(true)
    expect(taskPulseProcessProjection.wire.view(initial)).toBe(initial)
    expect(taskPulseProcessProjection.stateSchema.safeParse(initial).success).toBe(true)
  })

  it('ignores malformed, unknown and out-of-turn events without changing the state reference', () => {
    const running = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
    ])
    const ignored: ProcessEventLike[] = [
      { type: 'noise/event', time: T + 20, data: {} },
      { type: 'tool/call', time: T + 20, data: { turn: 1, callId: 'x', name: 'pwsh', arguments: '{}' } },
      { type: 'assistant/message', time: T + 20, data: { turn: 3, step: 1, message: { content: [] } } },
      { type: 'turn/start', time: T + 20, data: { turn: '2' } },
      { type: 'step/start', time: T + 20, data: { turn: 2, step: '1' } },
    ]
    let state = running
    for (const event of ignored) {
      state = applyTaskPulseProcess(state, event)
      expect(state).toBe(running)
    }
    // @ts-expect-error runtime guard: old or malformed persisted data must not throw
    expect(applyTaskPulseProcess(running, null)).toBe(running)
  })

  it('starts a fresh turn, clearing the previous turn and its pending pointer', () => {
    const first = fold([
      started(1, T),
      { type: 'assistant/message', time: T + 5, data: { turn: 1, step: 1, message: { content: [{ type: 'text', text: '旧回复' }] } } },
      { type: 'turn/end', time: T + 9, data: { turn: 1, reason: { kind: 'completed' } } },
    ])
    expect(first.outcome).toBe('completed')
    const second = applyTaskPulseProcess(first, started(2, T + 100))
    expect(second).toEqual({
      turn: 2,
      startedAt: T + 100,
      endedAt: null,
      outcome: null,
      steps: [],
      pending: null,
    })
    expect(first.steps).toHaveLength(1)
  })

  it('records step/start once as a running thinking row and clears the placeholder on commit', () => {
    const running = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
      { type: 'step/start', time: T + 11, data: { turn: 2, step: 1 } },
    ])
    expect(running.steps).toEqual([
      {
        id: 'thinking:2:1',
        kind: 'thinking',
        text: '',
        status: 'running',
        startedAt: T + 10,
        endedAt: null,
        turn: 2,
        step: 1,
      },
    ])
    expect(running.pending).toEqual({ turn: 2, step: 1, startedAt: T + 10 })

    const committed = applyTaskPulseProcess(running, {
      type: 'assistant/message',
      time: T + 400,
      data: { turn: 2, step: 1, message: { content: [{ type: 'reasoning', text: '先读文件。' }, { type: 'text', text: '马上处理。' }] } },
    })
    expect(committed.steps.map((row) => row.kind)).toEqual(['thinking', 'reply'])
    expect(committed.steps.map((row) => row.id)).toEqual(['reasoning:2:1:0', 'reply:2:1:1'])
    expect(committed.steps.every((row) => row.startedAt === T + 10 && row.endedAt === T + 400)).toBe(true)
    expect(committed.pending).toBeNull()

    // A duplicate step/start after the committed rows must not re-open the step.
    const late = applyTaskPulseProcess(committed, { type: 'step/start', time: T + 401, data: { turn: 2, step: 1 } })
    expect(late).toBe(committed)
  })

  it('closes a turn, flags unfinished work on non-completed outcomes and ignores a duplicate turn/end', () => {
    const errored = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
      { type: 'turn/end', time: T + 50, data: { turn: 2, reason: { kind: 'error', message: 'aborted' } } },
    ])
    expect(errored.outcome).toBe('error')
    expect(errored.endedAt).toBe(T + 50)
    expect(errored.pending).toBeNull()
    expect(errored.steps[0]).toMatchObject({
      status: 'error',
      endedAt: T + 50,
      error: 'Turn ended: error',
    })
    const again = applyTaskPulseProcess(errored, {
      type: 'turn/end',
      time: T + 60,
      data: { turn: 2, reason: { kind: 'completed' } },
    })
    expect(again).toBe(errored)
    const lateStart = applyTaskPulseProcess(errored, { type: 'step/start', time: T + 61, data: { turn: 2, step: 2 } })
    expect(lateStart).toBe(errored)
  })

  it('completes a running row on a completed turn/end and tolerates a turn/end without turn/start', () => {
    const done = fold([
      started(),
      { type: 'tool/call', time: T + 15, data: { turn: 2, step: 1, callId: 'c1', name: 'pwsh', arguments: '{"command":"dir"}' } },
      { type: 'turn/end', time: T + 90, data: { turn: 2, reason: { kind: 'completed' } } },
    ])
    expect(done.outcome).toBe('completed')
    expect(done.steps[0]).toMatchObject({ status: 'completed', endedAt: T + 90 })
    expect(done.steps[0]!.error).toBeUndefined()

    const orphan = fold([
      { type: 'turn/start', time: T, data: { turn: 9 } },
      { type: 'turn/start', time: T + 1, data: { turn: 8 } },
      { type: 'turn/end', time: T + 5, data: { turn: 9, reason: { kind: 'completed' } } },
    ])
    expect(orphan.turn).toBe(8)
    expect(orphan.steps).toHaveLength(0)
  })
})

describe('TaskPulse process projection — full raw payloads', () => {
  const longThinking = '第一行推理\n  保留缩进与结尾空格   \n' + '长文本-'.repeat(1200) + '\n最后一行'
  const longReply = '完整回复：\n```ts\nconst π = "π";\n```\n' + '不加省略号。'.repeat(600)

  it('stores complete reasoning and reply blocks in source order without truncation or redaction', () => {
    const state = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
      {
        type: 'assistant/message',
        time: T + 300,
        data: {
          turn: 2,
          step: 1,
          message: {
            content: [
              { type: 'reasoning', text: longThinking },
              { type: 'text', text: '' },
              { type: 'text', text: longReply },
            ],
          },
        },
      },
    ])
    expect(state.steps).toHaveLength(2)
    expect(state.steps[0]).toMatchObject({ kind: 'thinking', text: longThinking, status: 'completed' })
    expect(state.steps[0]!.text).toHaveLength(longThinking.length)
    expect(state.steps[0]!.text.endsWith('最后一行')).toBe(true)
    expect(state.steps[1]).toMatchObject({ kind: 'reply', text: longReply, status: 'completed' })
    expect(state.steps[1]!.text).toBe(longReply)
    expect(state.pending).toBeNull()
  })

  it('supports a plain-string assistant message and drops an empty placeholder', () => {
    const state = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
      { type: 'assistant/message', time: T + 20, data: { turn: 2, step: 1, message: { content: '直接文本' } } },
    ])
    expect(state.steps).toHaveLength(1)
    expect(state.steps[0]).toMatchObject({ kind: 'reply', text: '直接文本', startedAt: T + 10, endedAt: T + 20 })
  })

  it('keeps tool names and raw arguments verbatim, then attaches the complete tool output', () => {
    const rawArgs = JSON.stringify({ command: 'Get-Content "a b.txt"\n  | Select-Object -First 3', note: '密码=raw-secret 中文' }, null, 2)
    const rawOutput = 'line one\n' + 'x'.repeat(20_000) + '\n  trailing space  \n最后一行\n'
    const withCall = fold([
      started(),
      { type: 'tool/call', time: T + 10, data: { turn: 2, step: 1, callId: 'call-1', name: 'pwsh', arguments: rawArgs } },
    ])
    expect(withCall.steps[0]).toMatchObject({
      id: 'tool:call-1',
      kind: 'tool',
      text: 'pwsh',
      toolName: 'pwsh',
      callId: 'call-1',
      detail: rawArgs,
      status: 'running',
      startedAt: T + 10,
      endedAt: null,
    })
    // Duplicate call events with the same callId are ignored by reference.
    expect(applyTaskPulseProcess(withCall, {
      type: 'tool/call', time: T + 11, data: { turn: 2, step: 1, callId: 'call-1', name: 'pwsh', arguments: 'other' },
    })).toBe(withCall)

    const withResult = applyTaskPulseProcess(withCall, {
      type: 'tool/result',
      time: T + 880,
      data: {
        turn: 2,
        step: 1,
        message: { role: 'tool', toolCallId: 'call-1', content: [{ type: 'text', text: rawOutput }] },
      },
    })
    expect(withResult.steps[0]).toMatchObject({
      status: 'completed',
      detail: rawArgs,
      result: rawOutput,
      endedAt: T + 880,
    })
    expect(withResult.steps[0]!.result).toHaveLength(rawOutput.length)
    expect(withResult.steps[0]!.result).toContain('trailing space  \n最后一行\n')

    // Re-delivery of the identical final result is ignored; a corrected output is applied.
    const duplicate = applyTaskPulseProcess(withResult, {
      type: 'tool/result', time: T + 900, data: { turn: 2, message: { toolCallId: 'call-1', content: rawOutput } },
    })
    expect(duplicate).toBe(withResult)
    const corrected = applyTaskPulseProcess(withResult, {
      type: 'tool/result', time: T + 910, data: { turn: 2, message: { toolCallId: 'call-1', content: '补发的完整输出' } },
    })
    expect(corrected.steps[0]!.result).toBe('补发的完整输出')
  })

  it('renders a failed tool result as an error row with both the output and the error reason', () => {
    const state = fold([
      started(),
      { type: 'tool/call', time: T + 10, data: { turn: 2, step: 1, callId: 'call-err', name: 'edit', arguments: '{"path":"x"}' } },
      {
        type: 'tool/result',
        time: T + 60,
        data: {
          turn: 2,
          step: 1,
          error: { reason: 'patch rejected: hunk not found' },
          message: { toolCallId: 'call-err', isError: true, content: 'full failure log\nline two' },
        },
      },
    ])
    expect(state.steps[0]).toMatchObject({
      kind: 'tool',
      status: 'error',
      endedAt: T + 60,
      result: 'full failure log\nline two',
      error: 'patch rejected: hunk not found',
    })
  })

  it('creates a standalone result row when no tool/call event was seen', () => {
    const state = fold([
      started(),
      {
        type: 'tool/result',
        time: T + 70,
        data: { turn: 2, step: 3, message: { toolCallId: 'orphan', content: [{ type: 'json', value: { ok: true, lines: [1, 2] } }] } },
      },
    ])
    expect(state.steps).toEqual([
      {
        id: 'tool:orphan',
        kind: 'tool',
        text: '',
        detail: '',
        result: '{"type":"json","value":{"ok":true,"lines":[1,2]}}',
        callId: 'orphan',
        status: 'completed',
        startedAt: T + 70,
        endedAt: T + 70,
        turn: 2,
        step: 3,
      },
    ])
    expect(taskPulseProcessProjection.stateSchema.safeParse(state).success).toBe(true)
  })

  it('keeps tool output blocks intact through serializeToolContent', () => {
    expect(serializeToolContent('  as-is\n')).toBe('  as-is\n')
    expect(serializeToolContent([
      { type: 'text', text: 'first\n' },
      null,
      { type: 'image', data: 'AAAA', mimeType: 'image/png' },
      'plain tail',
      42,
    ])).toBe('first\n\n{"type":"image","data":"AAAA","mimeType":"image/png"}\nplain tail\n42')
    expect(serializeToolContent({ exitCode: 1, stdout: 'raw' })).toBe('{"exitCode":1,"stdout":"raw"}')
    expect(serializeToolContent(undefined)).toBe('')
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    expect(serializeToolContent(cyclic)).toBe('[object Object]')
  })

  it('preserves a failed attempt stream as an error row instead of silently dropping it', () => {
    const state = fold([
      started(),
      { type: 'step/start', time: T + 10, data: { turn: 2, step: 1 } },
      {
        type: 'assistant/attempt',
        seq: 77,
        time: T + 120,
        data: {
          turn: 2,
          step: 1,
          stream: [
            { type: 'reasoning-chunks', texts: ['在半途中被', '打断的推理'] },
            { type: 'text-chunks', texts: ['已经写出的回复'] },
            { type: 'tool-call-chunks', name: 'pwsh', args: ['{"command":', '"whoami"}'] },
            { type: 'chunk', chunk: { error: 'upstream stream closed' } },
          ],
        },
      },
    ])
    expect(state.steps).toHaveLength(1)
    expect(state.steps[0]).toMatchObject({
      id: 'attempt:2:1:77',
      kind: 'error',
      status: 'error',
      startedAt: T + 10,
      endedAt: T + 120,
    })
    expect(state.steps[0]!.text).toContain('在半途中被打断的推理')
    expect(state.steps[0]!.text).toContain('已经写出的回复')
    expect(state.steps[0]!.detail).toContain('pwsh({"command":"whoami"})')
    expect(state.steps[0]!.detail).toContain('upstream stream closed')
    expect(state.pending).toBeNull()
  })
})
