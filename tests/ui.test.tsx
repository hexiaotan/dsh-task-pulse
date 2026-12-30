import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PulseController } from '../src/client/controller'
import { PulseSurface, TodoReplacement, buildInput, useLocale } from '../src/client/TaskPulse'
import type { ProcessStepLike, PulseInput } from '../src/client/model'

const T0 = 1_800_000_000_000

function makeInput(overrides: Partial<PulseInput> = {}): PulseInput {
  return buildInput({
    sessionId: 'session-ui',
    ...overrides,
  })
}

function setup(input: PulseInput, options: { lingerMs?: number } = {}) {
  const controller = new PulseController(input, {
    sessionStore: null,
    localStore: null,
    lingerMs: options.lingerMs ?? 5000,
  })
  const result = render(<PulseSurface controller={controller} lang="zh" />)
  return { controller, ...result }
}

function push(controller: PulseController, input: PulseInput) {
  act(() => controller.setInput(input))
}

function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

function cardEl(): HTMLElement | null {
  return document.querySelector('[data-dsh-task-pulse="card"]')
}

function barEl(): HTMLElement | null {
  return screen.queryByRole('region', { name: '任务进度条' })
}

function runningInput(todos: PulseInput['todos'], extra: Partial<PulseInput> = {}): PulseInput {
  return makeInput({
    snapshot: { running: true },
    outline: [{ turn: 2, prompt: '处理发布' }],
    todos,
    ...extra,
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('PulseSurface rendering', () => {
  it('shows the preparing card and bottom capsule with the pending prompt, timing and indeterminate progress', () => {
    setup(makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '整理本周发布清单', time: T0 - 1500 }] },
      outline: [{ turn: 1, prompt: '上一轮' }],
    }))

    const card = cardEl()
    expect(card).not.toBeNull()
    expect(card).toHaveAttribute('data-phase', 'preparing')
    expect(within(card!).getByText('任务准备中')).toBeInTheDocument()
    expect(within(card!).getByText('整理本周发布清单')).toBeInTheDocument()
    expect(within(card!).getByLabelText('本轮耗时 1 秒')).toHaveTextContent('00:01')

    const bar = barEl()
    expect(bar).not.toBeNull()
    expect(within(bar!).getByText('任务准备中')).toBeInTheDocument()
    expect(within(bar!).getByLabelText('本轮耗时 1 秒')).toHaveTextContent('00:01')
    expect(within(bar!).getByTitle('展开任务卡片')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('任务准备中')

    const progress = within(card!).getByRole('progressbar', { name: '任务进度' })
    expect(progress).toHaveClass('tp-progress--indeterminate')
    expect(progress).not.toHaveAttribute('aria-valuenow')
    expect(progress).not.toHaveAttribute('aria-valuemax')
    expect(progress.getAttribute('aria-valuetext')).toBe('任务准备中')
  })

  it('renders real task states, percentage, focused row and observed task durations', () => {
    const { controller } = setup(runningInput([
      { content: '核对源文件', status: 'in_progress' },
      { content: '整理发布说明', status: 'pending' },
      { content: '更新文档', status: 'pending' },
    ]))

    const card = cardEl()!
    expect(within(card).getByText('任务执行中')).toBeInTheDocument()
    expect(within(card).getByText('0/3')).toBeInTheDocument()
    expect(within(card).getByText('核对源文件')).toBeInTheDocument()
    expect(card.querySelectorAll('.tp-task')).toHaveLength(3)
    expect(card.querySelector('.tp-task--in_progress')).toHaveAttribute('data-focus', 'true')
    expect(card.querySelector('.tp-task--in_progress')).toHaveAttribute('aria-current', 'step')
    expect(card.querySelectorAll('[data-focus="true"]')).toHaveLength(1)
    // Only the running task has a live timer at first.
    expect(within(card).getByTitle('00:00')).toBeInTheDocument()

    const progress = within(card).getByRole('progressbar', { name: '任务进度' })
    expect(progress).toHaveAttribute('aria-valuemin', '0')
    expect(progress).toHaveAttribute('aria-valuemax', '3')
    expect(progress).toHaveAttribute('aria-valuenow', '0')
    expect(progress).toHaveAttribute('aria-valuetext', '0 / 3 项')
    expect((progress.querySelector('.tp-progress-fill') as HTMLElement).style.width).toBe('0%')

    tick(3000)
    expect(within(card).getByLabelText('本轮耗时 3 秒')).toHaveTextContent('00:03')
    expect(within(card).getByTitle('00:03')).toHaveTextContent('00:03')
    const bar = barEl()!
    expect(within(bar).getByLabelText('本轮耗时 3 秒')).toHaveTextContent('00:03')
    expect((bar.querySelector('.tp-cap-fill') as HTMLElement).style.width).toBe('0%')

    push(controller, runningInput([
      { content: '核对源文件', status: 'completed' },
      { content: '整理发布说明', status: 'in_progress' },
      { content: '更新文档', status: 'pending' },
    ]))
    const updated = cardEl()!
    expect(within(updated).getByText('1/3')).toBeInTheDocument()
    expect(updated.querySelectorAll('.tp-task')[0]).toHaveTextContent('3 秒')
    expect(updated.querySelectorAll('.tp-task')[0]).not.toHaveAttribute('data-focus')
    expect(updated.querySelectorAll('.tp-task')[1]).toHaveAttribute('data-status', 'in_progress')
    expect(updated.querySelectorAll('.tp-task')[1]).toHaveAttribute('data-focus', 'true')
    const progress2 = within(updated).getByRole('progressbar', { name: '任务进度' })
    expect(progress2).toHaveAttribute('aria-valuenow', '1')
    expect(progress2).toHaveAttribute('aria-valuetext', '1 / 3 项')
    expect((progress2.querySelector('.tp-progress-fill') as HTMLElement).style.width).toBe('33.3%')
    expect((barEl()!.querySelector('.tp-cap-fill') as HTMLElement).style.width).toBe('33.3%')
  })

  it('shows waiting and error states without inventing task completion', () => {
    const { controller } = setup(runningInput([
      { content: '写迁移脚本', status: 'in_progress' },
      { content: '跑回归测试', status: 'pending' },
    ]))
    push(controller, makeInput({
      snapshot: { running: true },
      status: { running: true, pendingInteraction: { kind: 'question' } },
      outline: [{ turn: 2, prompt: '处理发布' }],
      todos: [{ content: '写迁移脚本', status: 'in_progress' }, { content: '跑回归测试', status: 'pending' }],
    }))
    let card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'waiting')
    expect(within(card).getByText('等待你的确认')).toBeInTheDocument()
    expect(within(card).getByText('需要你确认或补充信息后才会继续')).toBeInTheDocument()
    expect(within(card).getByRole('progressbar', { name: '任务进度' })).toHaveAttribute('aria-valuenow', '0')

    push(controller, makeInput({
      snapshot: { running: false, lastAgentError: 'Rate limit exceeded' },
      outline: [{ turn: 2, prompt: '处理发布' }],
      todos: [{ content: '写迁移脚本', status: 'completed' }, { content: '跑回归测试', status: 'pending' }],
    }))
    card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'error')
    expect(within(card).getByText('执行中断')).toBeInTheDocument()
    expect(within(card).getByText('Rate limit exceeded')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: '关闭任务卡片' })).toBeInTheDocument()
  })

  it('switches to English from the host <html lang> and reacts to later locale changes', async () => {
    vi.useRealTimers()
    document.documentElement.lang = 'en-US'
    const controller = new PulseController(makeInput({ snapshot: { running: true } }), {
      sessionStore: null,
      localStore: null,
    })
    function Harness() {
      const lang = useLocale()
      return <PulseSurface controller={controller} lang={lang} />
    }
    render(<Harness />)
    expect(within(cardEl()!).getByText('Task in progress')).toBeInTheDocument()
    const englishBar = screen.getByRole('region', { name: 'Task progress bar' })
    expect(within(englishBar).getByText('Task in progress')).toBeInTheDocument()

    await act(async () => {
      document.documentElement.lang = 'zh-CN'
      await Promise.resolve()
    })
    expect(within(cardEl()!).getByText('任务执行中')).toBeInTheDocument()
    expect(within(barEl()!).getByText('任务执行中')).toBeInTheDocument()
  })
})

describe('interactions', () => {
  it('collapses and re-expands from either the card button or the bottom capsule', () => {
    setup(runningInput([
      { content: '核对源文件', status: 'in_progress' },
      { content: '整理发布说明', status: 'pending' },
    ]))
    const collapse = screen.getByRole('button', { name: '收起任务清单' })
    expect(collapse).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(collapse)

    let card = cardEl()!
    expect(card.querySelector('.tp-tasks')).toBeNull()
    expect(within(card).queryByText('核对源文件')).not.toBeNull() // focus line in compact mode
    expect(card.querySelector('.tp-focus-text')).toHaveTextContent('核对源文件')
    expect(within(card).getByRole('progressbar', { name: '任务进度' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: '展开任务清单' })).toHaveAttribute('aria-expanded', 'false')
    expect(within(barEl()!).getByTitle('展开任务卡片')).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(within(barEl()!).getByTitle('展开任务卡片'))
    card = cardEl()!
    expect(card.querySelectorAll('.tp-task')).toHaveLength(2)
    expect(within(card).getByRole('button', { name: '收起任务清单' })).toHaveAttribute('aria-expanded', 'true')
    expect(within(barEl()!).getByTitle('展开任务卡片')).toHaveAttribute('aria-expanded', 'true')
  })

  it('dismisses a terminal card with unfinished tasks and hides the bar', () => {
    const { controller } = setup(runningInput([
      { content: '核对源文件', status: 'completed' },
      { content: '整理发布说明', status: 'pending' },
    ]))
    push(controller, makeInput({
      snapshot: { running: false },
      outline: [{ turn: 2, prompt: '处理发布' }],
      todos: [{ content: '核对源文件', status: 'completed' }, { content: '整理发布说明', status: 'pending' }],
    }))
    expect(within(cardEl()!).getByText('已暂停，仍有待办')).toBeInTheDocument()
    expect(barEl()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '关闭任务卡片' }))
    expect(cardEl()).toBeNull()
    expect(barEl()).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('hides the bottom bar from its menu, shows it again from the card footer, and handles Escape', () => {
    setup(runningInput([
      { content: '核对源文件', status: 'in_progress' },
      { content: '整理发布说明', status: 'pending' },
    ]))
    const menuButton = within(barEl()!).getByRole('button', { name: '进度条选项' })
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(menuButton).toHaveFocus()

    fireEvent.click(menuButton)
    fireEvent.click(screen.getByRole('menuitem', { name: '隐藏底部进度条' }))
    expect(barEl()).toBeNull()
    const card = cardEl()!
    const show = within(card).getByRole('button', { name: '显示底部进度条' })
    expect(show).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(show)
    expect(barEl()).not.toBeNull()
    expect(within(cardEl()!).getByRole('button', { name: '隐藏底部进度条' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('pauses auto-hide while hovered and clears a task-less terminal pill on mouse leave', () => {
    const { controller } = setup(makeInput({ snapshot: { running: true } }), { lingerMs: 5000 })
    push(controller, makeInput({ snapshot: { running: false } }))
    expect(cardEl()).not.toBeNull()
    const bar = barEl()!
    fireEvent.mouseEnter(bar)
    tick(7000)
    expect(barEl()).not.toBeNull()
    expect(cardEl()).not.toBeNull()
    fireEvent.mouseLeave(barEl()!)
    expect(barEl()).toBeNull()
    expect(cardEl()).toBeNull()
  })

  it('does not leak a focus hold when the pill is hidden from its own menu', () => {
    const todos = [{ content: '核对源文件', status: 'in_progress' as const }]
    const { controller } = setup(runningInput(todos), { lingerMs: 4000 })
    const bar = barEl()!
    const menuButton = within(bar).getByRole('button', { name: '进度条选项' })
    act(() => {
      menuButton.focus()
    })
    fireEvent.click(menuButton)
    fireEvent.click(screen.getByRole('menuitem', { name: '隐藏底部进度条' }))
    expect(barEl()).toBeNull()
    push(controller, makeInput({ snapshot: { running: false }, outline: [{ turn: 2, prompt: '处理发布' }], todos }))
    expect(barEl()).toBeNull()
    // Hide the card's bar preference again so the terminal pill can return:
    fireEvent.click(within(cardEl()!).getByRole('button', { name: '显示底部进度条' }))
    expect(barEl()).not.toBeNull()
    tick(5000)
    expect(barEl()).toBeNull()
    expect(cardEl()).not.toBeNull() // task-bearing card persists after its pill
  })
})

describe('automatic execution trace', () => {
  const rawThinking = '完整思考：先核对文件，再执行命令。\n保留第二行与结尾空格   '
  const rawReply = '阶段回复：现在开始检查环境。'
  const rawArgs = '{\n  "command": "Get-ChildItem -Force",\n  "note": "完整原始参数，不截断"\n}'

  function processInput(
    steps: ProcessStepLike[],
    extra: Partial<PulseInput> = {},
  ): PulseInput {
    return runningInput([], {
      process: { turn: 2, startedAt: T0 - 6000, endedAt: null, outcome: null, steps },
      ...extra,
    })
  }

  function rawPreTexts(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll<HTMLPreElement>('pre.tp-pstep-pre')).map((node) => node.textContent ?? '')
  }

  it('lights up without todo tasks and shows thinking, reply and tool rows with live timing', () => {
    setup(processInput([
      {
        id: 'thinking:2:1', kind: 'thinking', text: rawThinking, status: 'completed',
        startedAt: T0 - 5000, endedAt: T0 - 3000, turn: 2, step: 1,
      },
      {
        id: 'reply:2:1', kind: 'reply', text: rawReply, status: 'completed',
        startedAt: T0 - 3000, endedAt: T0 - 2000, turn: 2, step: 1,
      },
      {
        id: 'tool:c1', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'c1',
        detail: rawArgs, status: 'running', startedAt: T0 - 1500, endedAt: null, turn: 2, step: 2,
      },
    ]))

    const card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'running-generic')
    expect(card).toHaveAttribute('data-dsh-task-pulse', 'card')
    expect(card.querySelector('.tp-count')).toHaveTextContent('3 步')
    const trace = within(card).getByRole('region', { name: '本轮执行过程' })
    expect(within(trace).getByText('执行过程')).toBeInTheDocument()
    expect(within(trace).getByText('实时')).toBeInTheDocument()
    expect(trace.querySelectorAll('[data-dsh-task-pulse="step"]')).toHaveLength(3)
    expect(trace.querySelector('.tp-process-state')).toHaveClass('tp-process-state--live')

    const rows = Array.from(trace.querySelectorAll<HTMLElement>('[data-dsh-task-pulse="step"]'))
    expect(rows.map((row) => row.getAttribute('data-step-kind'))).toEqual(['thinking', 'reply', 'tool'])
    expect(rows[0]).toHaveClass('tp-pstep--completed')
    expect(rows[2]).toHaveClass('tp-pstep--running')
    expect(rows[0]!.querySelector('.tp-pstep-kind')).toHaveTextContent('思考')
    expect(rows[1]!.querySelector('.tp-pstep-kind')).toHaveTextContent('回复')
    expect(rows[2]!.querySelector('.tp-pstep-kind')).toHaveTextContent('工具')
    expect(within(rows[2]!).getByText('pwsh')).toBeInTheDocument()
    expect(rows[0]!.querySelector('.tp-pstep-duration')).toHaveTextContent('2 秒')
    expect(rows[1]!.querySelector('.tp-pstep-duration')).toHaveTextContent('1 秒')
    expect(rows[2]!.querySelector('.tp-pstep-duration')).toHaveTextContent('00:01')

    // Earlier narration rows stay compact; the live tool row opens with the complete raw arguments.
    const thinkingToggle = rows[0]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')!
    const replyToggle = rows[1]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')!
    const toolToggle = rows[2]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')!
    expect(thinkingToggle).toHaveAttribute('aria-expanded', 'false')
    expect(replyToggle).toHaveAttribute('aria-expanded', 'false')
    expect(toolToggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(rows[0]!).queryByText(rawThinking)).toBeNull()
    expect(within(rows[2]!).getByText('原始参数')).toBeInTheDocument()
    expect(rawPreTexts(rows[2]!)).toContain(rawArgs)
    expect(within(rows[2]!).getByText('调用中，等待结果…')).toBeInTheDocument()

    fireEvent.click(thinkingToggle)
    expect(thinkingToggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(rows[0]!).getByText('思考原文')).toBeInTheDocument()
    expect(rawPreTexts(rows[0]!)).toContain(rawThinking)
    fireEvent.click(replyToggle)
    expect(within(rows[1]!).getByText('回复原文')).toBeInTheDocument()
    expect(rawPreTexts(rows[1]!)).toContain(rawReply)
    fireEvent.click(thinkingToggle)
    expect(within(rows[0]!).queryByText('思考原文')).toBeNull()
  })

  it('appends tool results and the next thinking step live, keeping user-opened narration and terminal history', () => {
    const toolArgs = '{"command":"Start-Sleep -Seconds 5"}'
    const toolOutput = '完整输出第一行\n' + 'result-'.repeat(500) + '\n完整输出最后一行'
    const { controller } = setup(processInput([
      {
        id: 'reply:2:1', kind: 'reply', text: rawReply, status: 'completed',
        startedAt: T0 - 3000, endedAt: T0 - 2000, turn: 2, step: 1,
      },
      {
        id: 'tool:c1', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'c1',
        detail: toolArgs, status: 'running', startedAt: T0 - 1500, endedAt: null, turn: 2, step: 2,
      },
    ]))
    fireEvent.click(cardEl()!.querySelectorAll<HTMLButtonElement>('.tp-pstep-toggle')[0]!)

    tick(4000)
    push(controller, processInput([
      {
        id: 'reply:2:1', kind: 'reply', text: rawReply, status: 'completed',
        startedAt: T0 - 3000, endedAt: T0 - 2000, turn: 2, step: 1,
      },
      {
        id: 'tool:c1', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'c1',
        detail: toolArgs, result: toolOutput, status: 'completed',
        startedAt: T0 - 1500, endedAt: T0 + 2500, turn: 2, step: 2,
      },
      {
        id: 'thinking:2:3', kind: 'thinking', text: '', status: 'running',
        startedAt: T0 + 3000, endedAt: null, turn: 2, step: 3,
      },
    ]))
    let trace = within(cardEl()!).getByRole('region', { name: '本轮执行过程' })
    let rows = Array.from(trace.querySelectorAll<HTMLElement>('[data-dsh-task-pulse="step"]'))
    expect(rows).toHaveLength(3)
    expect(rows[0]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')).toHaveAttribute('aria-expanded', 'true')
    expect(rawPreTexts(rows[0]!)).toContain(rawReply)
    expect(rows[1]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')).toHaveAttribute('aria-expanded', 'false')
    expect(rows[1]!.querySelector('.tp-pstep-duration')).toHaveTextContent('4 秒')
    expect(rows[2]).toHaveAttribute('data-step-status', 'running')
    expect(rows[2]!.querySelector('.tp-pstep-preview')).toHaveTextContent('正在思考…')
    expect(rows[2]!.querySelector('.tp-pstep-duration')).toHaveTextContent('00:01')
    expect(rows[2]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(rows[1]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')!)
    expect(rawPreTexts(rows[1]!)).toContain(toolOutput)
    expect(within(rows[1]!).queryByText('调用中，等待结果…')).toBeNull()

    tick(6000)
    expect(cardEl()!.querySelector('.tp-timer')).toHaveTextContent('00:10')

    // The turn closes: every running row closes truthfully, and the process-only card stays readable.
    push(controller, makeInput({
      snapshot: { running: false },
      outline: [{ turn: 2, prompt: '处理发布' }],
      process: {
        turn: 2, startedAt: T0 - 6000, endedAt: T0 + 8000, outcome: 'completed',
        steps: [
          {
            id: 'reply:2:1', kind: 'reply', text: rawReply, status: 'completed',
            startedAt: T0 - 3000, endedAt: T0 - 2000, turn: 2, step: 1,
          },
          {
            id: 'tool:c1', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'c1',
            detail: toolArgs, result: toolOutput, status: 'completed',
            startedAt: T0 - 1500, endedAt: T0 + 2500, turn: 2, step: 2,
          },
          {
            id: 'thinking:2:3', kind: 'thinking', text: '收尾前的完整思考', status: 'completed',
            startedAt: T0 + 3500, endedAt: T0 + 7600, turn: 2, step: 3,
          },
        ],
      },
    }))
    const card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'done')
    trace = within(card).getByRole('region', { name: '本轮执行过程' })
    expect(within(trace).getByText('已记录')).toBeInTheDocument()
    expect(trace.querySelector('.tp-process-state')).not.toHaveClass('tp-process-state--live')
    rows = Array.from(trace.querySelectorAll<HTMLElement>('[data-dsh-task-pulse="step"]'))
    expect(rows.map((row) => row.getAttribute('data-step-status'))).toEqual(['completed', 'completed', 'completed'])
    fireEvent.click(rows[2]!.querySelector<HTMLButtonElement>('.tp-pstep-toggle')!)
    expect(rawPreTexts(rows[2]!)).toContain('收尾前的完整思考')
    // The card survives beyond the terminal pill's linger window because it carries process history.
    tick(6000)
    expect(barEl()).toBeNull()
    expect(cardEl()).not.toBeNull()
    expect(cardEl()).toHaveAttribute('data-phase', 'done')
  })

  it('expands a failed tool and its complete raw output, error and arguments by default', () => {
    const rawOutput = 'stderr: permission denied\n' + 'stack-frame\n'.repeat(40)
    const { controller } = setup(processInput([
      {
        id: 'tool:bad', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'bad',
        detail: '{"command":"Remove-Item locked"}', result: rawOutput, error: 'Exit code 1',
        status: 'running', startedAt: T0 - 2200, endedAt: null, turn: 2, step: 1,
      },
    ]))
    push(controller, makeInput({
      snapshot: { running: false, lastAgentError: '工具执行失败' },
      outline: [{ turn: 2, prompt: '处理发布' }],
      process: {
        turn: 2, startedAt: T0 - 6000, endedAt: T0 - 200, outcome: 'error',
        steps: [{
          id: 'tool:bad', kind: 'tool', text: 'pwsh', toolName: 'pwsh', callId: 'bad',
          detail: '{"command":"Remove-Item locked"}', result: rawOutput, error: 'Exit code 1',
          status: 'error', startedAt: T0 - 2200, endedAt: T0 - 200, turn: 2, step: 1,
        }],
      },
    }))
    const card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'error')
    const row = card.querySelector<HTMLElement>('[data-dsh-task-pulse="step"]')!
    expect(row).toHaveClass('tp-pstep--error')
    expect(row.querySelector('.tp-pstep-kind')).toHaveTextContent('工具')
    expect(row.querySelector('.tp-pstep-toggle')).toHaveAttribute('aria-expanded', 'true')
    expect(within(row).getByText('原始参数')).toBeInTheDocument()
    expect(within(row).getByText('原始输出')).toBeInTheDocument()
    expect(within(row).getByText('错误')).toBeInTheDocument()
    expect(rawPreTexts(row)).toContain(rawOutput)
    expect(within(row).getByText('Exit code 1')).toBeInTheDocument()
    expect(within(card).getByText('工具执行失败')).toBeInTheDocument()
  })

  it('ignores a closed log from the previous turn while a new round is preparing', () => {
    setup(makeInput({
      snapshot: { running: false, pendingSubmissions: [{ text: '开始新任务', time: T0 - 500 }] },
      outline: [{ turn: 2, prompt: '旧任务' }],
      process: {
        turn: 2, startedAt: T0 - 30_000, endedAt: T0 - 10_000, outcome: 'completed',
        steps: [{ id: 'reply:2:1', kind: 'reply', text: '上一轮旧过程', status: 'completed', startedAt: T0 - 20_000, endedAt: T0 - 10_000 }],
      },
    }))
    const card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'preparing')
    expect(card.querySelector('[data-dsh-task-pulse="process"]')).toBeNull()
    expect(within(card).queryByText('上一轮旧过程')).toBeNull()
    expect(card.querySelector('.tp-count')).toBeNull()
  })
})

describe('host slot props', () => {
  it('TodoReplacement reads standard session, status and projection hooks', () => {
    document.documentElement.lang = 'zh-CN'
    const todos = [
      { content: '读取投影', status: 'in_progress' },
      { content: '渲染卡片', status: 'pending' },
    ]
    const outline = [{ turn: 3, prompt: '把进度条做出来' }]
    const statuses = new Map([['s-42', { running: true, pendingInteraction: null }]])
    const useSession = (selector: (snapshot: any) => any) =>
      selector({ running: true, pendingSubmissions: [], awaitingFirstTurn: false })
    const useSessionStatus = (selector: (map: any) => any) => selector(statuses)
    const useProjection = (name: string, selector: (value: any) => any) =>
      selector(name === 'todos' ? todos : name === 'turnOutline' ? outline : undefined)

    render(
      <TodoReplacement
        sessionId="s-42"
        useSession={useSession}
        useSessionStatus={useSessionStatus}
        useProjection={useProjection}
      />,
    )
    const card = cardEl()!
    expect(within(card).getByText('任务执行中')).toBeInTheDocument()
    expect(card.querySelectorAll('.tp-task')).toHaveLength(2)
    expect(within(card).getByText('0/2')).toBeInTheDocument()
    expect(barEl()).not.toBeNull()
  })

  it('TodoReplacement reads the turnOutline projection for the running prompt preview', () => {
    document.documentElement.lang = 'zh-CN'
    render(
      <TodoReplacement
        sessionId="s-outline"
        useSession={(selector) => selector({ running: true, pendingSubmissions: [], awaitingFirstTurn: false })}
        useSessionStatus={(selector) => selector(undefined)}
        useProjection={(name, selector) =>
          selector(name === 'turnOutline' ? [{ turn: 7, prompt: '把进度条做出来' }] : undefined)
        }
      />,
    )
    const card = cardEl()!
    expect(card).toHaveAttribute('data-phase', 'running-generic')
    expect(within(card).getByText('把进度条做出来')).toBeInTheDocument()
    expect(card.querySelector('.tp-focus-text')).toHaveClass('tp-focus-text--prompt')
    expect(card).toHaveTextContent('把进度条做出来')
  })

  it('TodoReplacement stays hidden with missing host state and handles a status map without the session', () => {
    document.documentElement.lang = 'zh-CN'
    const { rerender } = render(
      <TodoReplacement
        sessionId="missing"
        useSession={(selector) => selector({ running: false })}
        useSessionStatus={(selector) => selector(new Map())}
        useProjection={(_name, selector) => selector(undefined)}
      />,
    )
    expect(cardEl()).toBeNull()
    expect(barEl()).toBeNull()

    rerender(
      <TodoReplacement
        sessionId="s-1"
        useSession={(selector) => selector({ running: true, pendingSubmissions: [] })}
        useSessionStatus={(selector) => selector(new Map([['s-1', { running: true, pendingInteraction: { kind: 'approval' } }]]))}
        useProjection={(_name, selector) => selector(undefined)}
      />,
    )
    expect(cardEl()).toHaveAttribute('data-phase', 'waiting')
    expect(within(cardEl()!).getByText('等待你的确认')).toBeInTheDocument()
  })

  it('buildInput normalizes missing and malformed values', () => {
    const built = buildInput({ sessionId: 'x', snapshot: { running: 1 as never, pendingSubmissions: [] } })
    expect(built).toEqual({
      sessionId: 'x',
      snapshot: {
        running: false,
        pendingSubmissions: [],
        awaitingFirstTurn: false,
        lastAgentError: null,
        promptError: null,
      },
      status: null,
      todos: null,
      outline: null,
      process: null,
    })
  })
})
