export type PulseLang = 'zh' | 'en'

export interface Messages {
  title: {
    preparing: string
    waiting: string
    finalizing: string
    running: string
    'running-generic': string
    done: string
    partial: string
    error: string
  }
  hintPreparing: string
  hintRunningGeneric: string
  hintWaiting: string
  hintFinalizing: string
  hintDone: string
  hintError: string
  hintPartial: (remaining: number) => string
  count: (completed: number, total: number) => string
  collapse: string
  expand: string
  dismiss: string
  moreOptions: string
  hideBar: string
  showBar: string
  openCard: string
  timerLabel: string
  progressLabel: string
  barRegion: string
  taskPending: string
  taskInProgress: string
  taskCompleted: string
  taskDuration: (duration: string) => string
  queued: (count: number) => string
  liveHint: string
  processTitle: string
  processLive: string
  processDone: string
  processAria: string
  stepCount: (count: number) => string
  kindThinking: string
  kindReply: string
  kindTool: string
  kindError: string
  thinkingLive: string
  thinkingWaiting: string
  toolRunning: string
  toolNoArgs: string
  toolNoResult: string
  rawThinking: string
  rawReply: string
  rawArgs: string
  rawResult: string
  rawError: string
  rawAttempt: string
  expandStep: string
  collapseStep: string
}

export const zh: Messages = {
  title: {
    preparing: '任务准备中',
    waiting: '等待你的确认',
    finalizing: '正在整理结果',
    running: '任务执行中',
    'running-generic': '任务执行中',
    done: '任务完成',
    partial: '已暂停，仍有待办',
    error: '执行中断',
  },
  hintPreparing: '已收到指令，正在启动本轮任务…',
  hintRunningGeneric: '正在处理，任务清单将在写入后出现…',
  hintWaiting: '需要你确认或补充信息后才会继续',
  hintFinalizing: '清单已全部勾选，正在整理最终答复…',
  hintDone: '本轮任务已完成',
  hintError: '执行中断，展开可查看任务进度',
  hintPartial: (remaining) => `还有 ${remaining} 项未完成，本轮未全部勾选`,
  count: (completed, total) => `${completed} / ${total} 项`,
  collapse: '收起任务清单',
  expand: '展开任务清单',
  dismiss: '关闭任务卡片',
  moreOptions: '进度条选项',
  hideBar: '隐藏底部进度条',
  showBar: '显示底部进度条',
  openCard: '展开任务卡片',
  timerLabel: '本轮耗时',
  progressLabel: '任务进度',
  barRegion: '任务进度条',
  taskPending: '待处理',
  taskInProgress: '进行中',
  taskCompleted: '已完成',
  taskDuration: (duration) => `耗时 ${duration}`,
  queued: (count) => `已排队 ${count} 条追加指令`,
  liveHint: '进度实时更新，卡片随本轮任务自动出现和收起',
  processTitle: '执行过程',
  processLive: '实时',
  processDone: '已记录',
  processAria: '本轮执行过程',
  stepCount: (count) => `${count} 步`,
  kindThinking: '思考',
  kindReply: '回复',
  kindTool: '工具',
  kindError: '失败',
  thinkingLive: '正在思考…',
  thinkingWaiting: '等待模型返回…',
  toolRunning: '调用中，等待结果…',
  toolNoArgs: '（无参数）',
  toolNoResult: '（无输出）',
  rawThinking: '思考原文',
  rawReply: '回复原文',
  rawArgs: '原始参数',
  rawResult: '原始输出',
  rawError: '错误',
  rawAttempt: '失败尝试的原始输出',
  expandStep: '展开这一步的完整内容',
  collapseStep: '收起这一步的完整内容',
}

export const en: Messages = {
  title: {
    preparing: 'Preparing task',
    waiting: 'Waiting for your input',
    finalizing: 'Finalizing results',
    running: 'Task in progress',
    'running-generic': 'Task in progress',
    done: 'Task complete',
    partial: 'Paused with open tasks',
    error: 'Turn interrupted',
  },
  hintPreparing: 'Prompt received — starting this round…',
  hintRunningGeneric: 'Working on it — the checklist appears once tasks are written…',
  hintWaiting: 'Continuing after you confirm or answer',
  hintFinalizing: 'Every task is checked — composing the final answer…',
  hintDone: 'This round is complete',
  hintError: 'Turn interrupted — expand to review task progress',
  hintPartial: (remaining) => `${remaining} task${remaining === 1 ? '' : 's'} still open — this round did not finish them all`,
  count: (completed, total) => `${completed} / ${total} tasks`,
  collapse: 'Collapse task list',
  expand: 'Expand task list',
  dismiss: 'Dismiss task card',
  moreOptions: 'Progress bar options',
  hideBar: 'Hide bottom progress bar',
  showBar: 'Show bottom progress bar',
  openCard: 'Open task card',
  timerLabel: 'Round elapsed time',
  progressLabel: 'Task progress',
  barRegion: 'Task progress bar',
  taskPending: 'Pending',
  taskInProgress: 'In progress',
  taskCompleted: 'Completed',
  taskDuration: (duration) => `${duration} elapsed`,
  queued: (count) => `${count} queued follow-up${count === 1 ? '' : 's'}`,
  liveHint: 'Progress updates live; the card appears and clears with each round',
  processTitle: 'Execution trace',
  processLive: 'LIVE',
  processDone: 'Recorded',
  processAria: 'Execution trace for this turn',
  stepCount: (count) => `${count} step${count === 1 ? '' : 's'}`,
  kindThinking: 'Thinking',
  kindReply: 'Reply',
  kindTool: 'Tool',
  kindError: 'Failed',
  thinkingLive: 'Thinking…',
  thinkingWaiting: 'Waiting for the model…',
  toolRunning: 'Running — waiting for the result…',
  toolNoArgs: '(no arguments)',
  toolNoResult: '(no output)',
  rawThinking: 'Raw thinking',
  rawReply: 'Raw reply',
  rawArgs: 'Raw arguments',
  rawResult: 'Raw output',
  rawError: 'Error',
  rawAttempt: 'Raw output of the failed attempt',
  expandStep: 'Expand full content of this step',
  collapseStep: 'Collapse full content of this step',
}

export function getMessages(lang: PulseLang): Messages {
  return lang === 'zh' ? zh : en
}

/** DSH syncs `<html lang>`; any zh-* locale gets Chinese, everything else English. */
export function localeFromLang(lang: string | null | undefined): PulseLang {
  return /^zh\b/i.test(lang ?? '') ? 'zh' : 'en'
}
