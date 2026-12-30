import React, {
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { PulseController } from './controller'
import { getMessages, localeFromLang, type Messages, type PulseLang } from './i18n'
import {
  elapsedSince,
  formatClock,
  formatClockLong,
  formatTaskDuration,
  previewText,
  type ProcessStepView,
  type PulseInput,
  type PulsePhase,
  type PulseView,
  type TaskView,
} from './model'
import { injectStyles } from './styles'

export interface StandardPulseProps {
  sessionId?: string
  useSession?: (selector: (snapshot: any) => any) => any
  useSessionStatus?: (selector: (statuses: any) => any) => any
  useProjection?: (name: string, selector: (value: any) => any) => any
}

/* ------------------------------------------------------------------ icons */

function CheckPath({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.4 6.3 4.9 8.7 9.6 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DoneBadge({ size = 18 }: { size?: number }) {
  return (
    <svg className="tp-pop" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.2" fill="currentColor" />
      <path d="M6.2 10.2 8.6 12.6 13.6 7.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PauseBadge({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.2" fill="currentColor" />
      <rect x="7.2" y="6.5" width="2" height="7" rx="1" fill="#fff" />
      <rect x="10.8" y="6.5" width="2" height="7" rx="1" fill="#fff" />
    </svg>
  )
}

function AlertBadge({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.2" fill="currentColor" />
      <rect x="9.1" y="5.6" width="1.8" height="5.5" rx=".9" fill="#fff" />
      <circle cx="10" cy="13.5" r="1.05" fill="#fff" />
    </svg>
  )
}

function ChevronIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 6.2 8 10.2 12 6.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CloseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.2 4.2 11.8 11.8 M11.8 4.2 4.2 11.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function DotsIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3.4" cy="8" r="1.2" />
      <circle cx="8" cy="8" r="1.2" />
      <circle cx="12.6" cy="8" r="1.2" />
    </svg>
  )
}

function EyeOffIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.2 2.4 13.8 13.6 M6.4 4.3c.5-.15 1.05-.23 1.6-.23 3 0 5.1 2.3 6.2 3.93-.4.6-.98 1.35-1.74 2.03 M9 10.2a2.3 2.3 0 0 1-3.1-2.7 M4.2 5.4C3.1 6.25 2.35 7.25 2 8c1.1 1.63 3.2 3.93 6 3.93.7 0 1.36-.12 1.98-.34" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function EyeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 8c1.1-1.63 3.2-3.93 6-3.93S12.9 6.37 14 8c-1.1 1.63-3.2 3.93-6 3.93S3.1 9.63 2 8Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
      <circle cx="8" cy="8" r="1.9" stroke="currentColor" strokeWidth="1.35" />
    </svg>
  )
}

const ACTIVE_PHASES: ReadonlySet<PulsePhase> = new Set([
  'preparing',
  'running',
  'running-generic',
  'finalizing',
])

function StatusGlyph({ phase, compact = false }: { phase: PulsePhase; compact?: boolean }) {
  if (ACTIVE_PHASES.has(phase)) {
    return <span className={compact ? 'tp-spinner tp-spinner--sm' : 'tp-spinner'} aria-hidden="true" />
  }
  if (phase === 'waiting') {
    return <span className="tp-pause" aria-hidden="true"><i /><i /></span>
  }
  if (phase === 'done') return <DoneBadge size={compact ? 15 : 18} />
  if (phase === 'partial') return <PauseBadge size={compact ? 15 : 18} />
  if (phase === 'error') return <AlertBadge size={compact ? 15 : 18} />
  return <span className="tp-cap-dot" aria-hidden="true" />
}

/* --------------------------------------------------------------- text bits */

function isZh(lang: PulseLang): boolean {
  return lang === 'zh'
}

function phaseTitle(view: PulseView, msg: Messages): string {
  return view.phase in msg.title ? msg.title[view.phase as keyof Messages['title']] : ''
}

function roundElapsed(view: PulseView): number {
  if (view.anchor === null) return 0
  return view.terminalAt !== null
    ? elapsedSince(view.anchor, view.now, view.terminalAt)
    : elapsedSince(view.anchor, view.now)
}

function taskDurationText(task: TaskView, now: number, zh: boolean): string | null {
  if (task.status === 'in_progress' && task.timing?.startedAt !== undefined) {
    return formatClock(elapsedSince(task.timing.startedAt, now))
  }
  if (task.status === 'completed' && task.durationMs !== null) {
    return formatTaskDuration(task.durationMs, zh)
  }
  return null
}

interface FocusLine {
  text: string
  kind: 'prompt' | 'error' | 'hint'
}

function focusLine(
  view: PulseView,
  msg: Messages,
  collapsed: boolean,
): FocusLine | null {
  const focus = view.focus
  switch (view.phase) {
    case 'preparing':
      return focus.kind === 'prompt'
        ? { text: focus.text, kind: 'prompt' }
        : { text: msg.hintPreparing, kind: 'hint' }
    case 'running':
      if (collapsed && focus.kind === 'task') return { text: focus.text, kind: 'hint' }
      if (view.total === 0 && view.promptPreview) return { text: view.promptPreview, kind: 'prompt' }
      return view.total === 0 ? { text: msg.hintRunningGeneric, kind: 'hint' } : null
    case 'running-generic':
      return view.promptPreview
        ? { text: view.promptPreview, kind: 'prompt' }
        : { text: msg.hintRunningGeneric, kind: 'hint' }
    case 'waiting':
      return { text: msg.hintWaiting, kind: 'hint' }
    case 'finalizing':
      return { text: msg.hintFinalizing, kind: 'hint' }
    case 'done':
      return view.promptPreview
        ? { text: view.promptPreview, kind: 'prompt' }
        : { text: msg.hintDone, kind: 'hint' }
    case 'partial':
      return {
        text: focus.kind === 'partial' ? msg.hintPartial(focus.remaining) : msg.hintPartial(view.pending + view.inProgress),
        kind: 'hint',
      }
    case 'error':
      return focus.kind === 'error' && focus.text
        ? { text: focus.text, kind: 'error' }
        : { text: msg.hintError, kind: 'hint' }
    default:
      return null
  }
}

/* -------------------------------------------------------- automatic trace */

function processKindLabel(step: ProcessStepView, msg: Messages): string {
  if (step.kind === 'thinking') return msg.kindThinking
  if (step.kind === 'reply') return msg.kindReply
  if (step.kind === 'tool') return msg.kindTool
  return msg.kindError
}

function processPreview(step: ProcessStepView, msg: Messages): string {
  if (step.kind === 'thinking') {
    return previewText(step.text, 110) ?? (step.status === 'running' ? msg.thinkingLive : msg.thinkingWaiting)
  }
  if (step.kind === 'reply') {
    return previewText(step.text, 120) ?? msg.kindReply
  }
  if (step.kind === 'tool') {
    return previewText(step.detail ?? '', 110) ?? (step.status === 'running' ? msg.toolRunning : msg.toolNoArgs)
  }
  return previewText(step.text || step.detail || step.error || '', 110) ?? msg.kindError
}

function stepDurationText(step: ProcessStepView, now: number, zh: boolean): string | null {
  if (step.status === 'running') {
    return step.startedAt > 0 ? formatClock(elapsedSince(step.startedAt, now)) : null
  }
  return step.durationMs !== null ? formatTaskDuration(step.durationMs, zh) : null
}

function ProcessGlyph({ step }: { step: ProcessStepView }) {
  if (step.status === 'running') {
    return <span className="tp-spinner tp-spinner--sm tp-pstep-spinner" aria-hidden="true" />
  }
  if (step.status === 'error' || step.kind === 'error') {
    return <AlertBadge size={15} />
  }
  return (
    <span className={`tp-pstep-check tp-pstep-check--${step.kind}`} aria-hidden="true">
      <CheckPath size={9} />
    </span>
  )
}

interface ProcessRowProps {
  step: ProcessStepView
  expanded: boolean
  now: number
  active: boolean
  zh: boolean
  msg: Messages
  onToggle: () => void
}

function ProcessRow({ step, expanded, now, active, zh, msg, onToggle }: ProcessRowProps) {
  const label = processKindLabel(step, msg)
  const preview = processPreview(step, msg)
  const duration = stepDurationText(step, now, zh)
  const bodyId = `tp-step-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const showSpinner = step.status === 'running' && active

  const sections: Array<{ label: string; text: string; empty?: string; tone?: 'error' }> = []
  if (step.kind === 'thinking' || step.kind === 'reply') {
    sections.push({
      label: step.kind === 'thinking' ? msg.rawThinking : msg.rawReply,
      text: step.text,
    })
  } else if (step.kind === 'tool') {
    sections.push({ label: msg.rawArgs, text: step.detail ?? '', empty: msg.toolNoArgs })
    if (step.status !== 'running' || step.result !== null) {
      sections.push({ label: msg.rawResult, text: step.result ?? '', empty: msg.toolNoResult })
    }
  } else {
    const raw = [step.text, step.detail].filter((part) => part != null && part !== '').join('\n\n')
    sections.push({ label: msg.rawAttempt, text: raw, empty: msg.toolNoResult })
  }
  if (step.error != null && step.error !== '') {
    sections.push({ label: msg.rawError, text: step.error, tone: 'error' })
  }

  return (
    <li
      className={`tp-pstep tp-pstep--${step.kind} tp-pstep--${step.status}${expanded ? ' tp-pstep--open' : ''}`}
      data-dsh-task-pulse="step"
      data-step-kind={step.kind}
      data-step-status={step.status}
      data-step-id={step.id}
    >
      <button
        type="button"
        className="tp-pstep-toggle"
        aria-expanded={expanded}
        aria-controls={bodyId}
        title={expanded ? msg.collapseStep : msg.expandStep}
        onClick={onToggle}
      >
        <span className="tp-pstep-glyph"><ProcessGlyph step={step} /></span>
        <span className={`tp-pstep-kind tp-pstep-kind--${step.kind}`}>{label}</span>
        <span className="tp-pstep-main">
          {step.kind === 'tool' && (
            <code className="tp-pstep-tool">{step.toolName || 'tool'}</code>
          )}
          <span className={`tp-pstep-preview${showSpinner ? ' tp-pstep-preview--live' : ''}`}>{preview}</span>
        </span>
        {duration !== null && (
          <span className="tp-pstep-duration" title={step.status === 'running' ? duration : msg.taskDuration(duration)}>
            {duration}
          </span>
        )}
        <span className="tp-pstep-caret" aria-hidden="true"><ChevronIcon size={13} /></span>
      </button>
      {expanded && (
        <div className="tp-pstep-body" id={bodyId}>
          {sections.map((section, index) => (
            <div
              key={`${section.label}-${index}`}
              className={`tp-pstep-section${section.tone === 'error' ? ' tp-pstep-section--error' : ''}`}
            >
              <div className="tp-pstep-section-label">{section.label}</div>
              <pre className="tp-pstep-pre" tabIndex={0}>{section.text === '' ? section.empty ?? '' : section.text}</pre>
            </div>
          ))}
          {step.kind === 'tool' && step.status === 'running' && active && (
            <div className="tp-pstep-runninghint">
              <span className="tp-spinner tp-spinner--sm" aria-hidden="true" />
              <span>{msg.toolRunning}</span>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function ProcessTimeline({ view, msg, zh }: { view: PulseView; msg: Messages; zh: boolean }) {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const steps = view.processSteps
  const listRef = useRef<HTMLOListElement | null>(null)
  const latest = steps[steps.length - 1]
  const scrollSignal = latest
    ? `${steps.length}:${latest.id}:${latest.status}:${latest.text.length}:${latest.detail?.length ?? 0}:${latest.result?.length ?? 0}`
    : ''

  useEffect(() => {
    if (!view.active || !listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [scrollSignal, view.active])

  return (
    <section className="tp-process" data-dsh-task-pulse="process" aria-label={msg.processAria}>
      <div className="tp-process-head">
        <span className="tp-process-title">{msg.processTitle}</span>
        <span className="tp-process-count">{msg.stepCount(view.processCount)}</span>
        <span className={`tp-process-state${view.active ? ' tp-process-state--live' : ''}`}>
          <i aria-hidden="true" />
          {view.active ? msg.processLive : msg.processDone}
        </span>
      </div>
      <ol className="tp-process-list" ref={listRef}>
        {steps.map((step) => {
          const defaultExpanded = step.id === latest?.id && (step.kind === 'tool' || step.status === 'error')
          const expanded = overrides[step.id] ?? defaultExpanded
          return (
            <ProcessRow
              key={step.id}
              step={step}
              expanded={expanded}
              now={view.now}
              active={view.active}
              zh={zh}
              msg={msg}
              onToggle={() => setOverrides((previous) => ({ ...previous, [step.id]: !expanded }))}
            />
          )
        })}
      </ol>
    </section>
  )
}

/* ---------------------------------------------------------------- task card */

interface CardProps {
  view: PulseView
  msg: Messages
  zh: boolean
  collapsed: boolean
  bottomBarHidden: boolean
  onToggleCollapsed: () => void
  onDismiss: () => void
  onToggleBottomBar: () => void
}

function TaskCard(props: CardProps) {
  const { view, msg, zh, collapsed } = props
  if (!view.cardVisible) return null
  const title = phaseTitle(view, msg)
  const focus = focusLine(view, msg, collapsed)
  const elapsed = roundElapsed(view)
  const elapsedLong = formatClockLong(elapsed, zh)
  const progressVisible = view.total > 0 || view.active
  const indeterminate = view.active && view.total === 0
  const percent = view.percent === null ? 0 : Math.round(Math.max(0, Math.min(1, view.percent)) * 1000) / 10
  const hasBody = view.total > 0 || view.hasProcess
  const showBody = !collapsed && hasBody
  const toneClass = `tp-card--${view.tone}`

  return (
    <section
      className={`tp-card ${toneClass}`}
      data-dsh-task-pulse="card"
      data-phase={view.phase}
      data-tone={view.tone}
      aria-label={title}
    >
      <div className="tp-head">
        <span className="tp-glyph"><StatusGlyph phase={view.phase} /></span>
        <div className="tp-main">
          <div className="tp-titlerow">
            <span className="tp-title">{title}</span>
            {view.total > 0 && (
              <span className="tp-count" aria-label={msg.count(view.completed, view.total)}>
                {view.completed}/{view.total}
              </span>
            )}
            {view.total === 0 && view.hasProcess && (
              <span className="tp-count tp-count--steps" aria-label={msg.stepCount(view.processCount)}>
                {msg.stepCount(view.processCount)}
              </span>
            )}
            <span
              className={`tp-timer${view.active ? ' tp-timer--live' : ''}`}
              title={`${msg.timerLabel}：${elapsedLong}`}
              aria-label={`${msg.timerLabel} ${elapsedLong}`}
            >
              {formatClock(elapsed)}
            </span>
          </div>
          {focus && (
            <div className="tp-focusline">
              <span className="tp-focus-mark" aria-hidden="true" />
              <span className={`tp-focus-text tp-focus-text--${focus.kind}`}>{focus.text}</span>
            </div>
          )}
        </div>
        <div className="tp-actions">
          {hasBody && (
            <button
              type="button"
              className={`tp-iconbtn${collapsed ? ' tp-iconbtn--collapsed' : ''}`}
              aria-label={collapsed ? msg.expand : msg.collapse}
              aria-expanded={!collapsed}
              title={collapsed ? msg.expand : msg.collapse}
              onClick={props.onToggleCollapsed}
            >
              <ChevronIcon />
            </button>
          )}
          {view.terminal && (
            <button
              type="button"
              className="tp-iconbtn"
              aria-label={msg.dismiss}
              title={msg.dismiss}
              onClick={props.onDismiss}
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </div>

      {progressVisible && (
        <div
          className={`tp-progress${indeterminate ? ' tp-progress--indeterminate' : ''}${collapsed ? ' tp-progress--collapsed' : ''}`}
          role="progressbar"
          aria-label={msg.progressLabel}
          aria-valuemin={0}
          aria-valuemax={view.total > 0 ? view.total : undefined}
          aria-valuenow={view.total > 0 ? view.completed : undefined}
          aria-valuetext={view.total > 0 ? msg.count(view.completed, view.total) : title}
        >
          <span
            className="tp-progress-fill"
            style={indeterminate ? undefined : { width: `${percent}%` }}
          />
        </div>
      )}

      {showBody && (
        <>
          {view.total > 0 && (
            <ul className="tp-tasks" aria-label={title}>
              {view.tasks.map((task) => {
            const statusLabel =
              task.status === 'completed'
                ? msg.taskCompleted
                : task.status === 'in_progress'
                  ? msg.taskInProgress
                  : msg.taskPending
            const duration = taskDurationText(task, view.now, zh)
            return (
              <li
                key={task.content}
                className={`tp-task tp-task--${task.status}${task.focus ? ' tp-task--focus' : ''}`}
                data-status={task.status}
                data-focus={task.focus ? 'true' : undefined}
                aria-current={task.focus ? 'step' : undefined}
              >
                {task.status === 'completed' && (
                  <span className="tp-task-icon tp-task-icon--done tp-pop" aria-hidden="true">
                    <CheckPath size={11} />
                  </span>
                )}
                {task.status === 'in_progress' && (
                  <span className="tp-spinner tp-task-icon tp-task-icon--running" aria-hidden="true" />
                )}
                {task.status === 'pending' && (
                  <span className="tp-task-icon tp-task-icon--pending" aria-hidden="true" />
                )}
                <span className="tp-task-text">
                  <span className="tp-sr">{statusLabel}：</span>
                  {task.content}
                </span>
                {duration !== null && (
                  <span
                    className="tp-task-duration"
                    title={task.status === 'completed' ? msg.taskDuration(duration) : duration}
                  >
                    {duration}
                  </span>
                )}
              </li>
            )
              })}
            </ul>
          )}
          {view.hasProcess && <ProcessTimeline view={view} msg={msg} zh={zh} />}
        </>
      )}

      {hasBody && (
        <div className="tp-foot">
          <span className="tp-foot-text">{msg.liveHint}</span>
          {view.queuedCount > 0 && <span className="tp-queued">{msg.queued(view.queuedCount)}</span>}
          <button
            type="button"
            className="tp-foot-toggle"
            onClick={props.onToggleBottomBar}
            aria-pressed={props.bottomBarHidden}
          >
            {props.bottomBarHidden ? msg.showBar : msg.hideBar}
          </button>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ bottom capsule */

interface CapsuleProps {
  view: PulseView
  msg: Messages
  zh: boolean
  bottomBarHidden: boolean
  controller: PulseController
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
}

function BottomCapsule(props: CapsuleProps) {
  const { view, msg, zh, controller, menuOpen, setMenuOpen } = props
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const menuId = `tp-bar-menu-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const wrap = wrapRef.current
      if (wrap && event.target instanceof Node && !wrap.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        moreRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen, setMenuOpen])

  // If the pill disappears while hovered or focused (hidden from its menu,
  // dismissed, or the round changed), drop its holds so they never freeze a
  // later round's auto-hide.
  useEffect(() => {
    if (view.barVisible) return
    controller.release('bar-hover')
    controller.release('bar-focus')
  }, [view.barVisible, controller])

  if (!view.barVisible) return null
  const title = phaseTitle(view, msg)
  const elapsed = roundElapsed(view)
  const percent = view.percent === null ? 0 : Math.round(Math.max(0, Math.min(1, view.percent)) * 1000) / 10
  const indeterminate = view.active && view.total === 0

  return (
    <div
      ref={wrapRef}
      className="tp-capsule-wrap"
      data-dsh-task-pulse="bar"
      data-phase={view.phase}
      role="region"
      aria-label={msg.barRegion}
      onMouseEnter={() => controller.hold('bar-hover')}
      onMouseLeave={() => controller.release('bar-hover')}
      onFocusCapture={() => controller.hold('bar-focus')}
      onBlurCapture={(event) => {
        const next = event.relatedTarget
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          controller.release('bar-focus')
          setMenuOpen(false)
        }
      }}
    >
      {menuOpen && (
        <div className="tp-menu" id={menuId} role="menu">
          <button
            type="button"
            role="menuitem"
            className="tp-menu-item"
            onClick={() => {
              controller.toggleBottomBar()
              setMenuOpen(false)
            }}
          >
            {props.bottomBarHidden ? <EyeIcon /> : <EyeOffIcon />}
            {props.bottomBarHidden ? msg.showBar : msg.hideBar}
          </button>
        </div>
      )}
      <div className={`tp-capsule tp-bar-enter tp-capsule--${view.tone}`}>
        <button
          type="button"
          className="tp-capsule-main"
          title={msg.openCard}
          aria-expanded={!controller.collapsed}
          onClick={() => controller.expandCard()}
        >
          <span className="tp-cap-glyph"><StatusGlyph phase={view.phase} compact /></span>
          <span className="tp-cap-label">{title}</span>
          {(view.total > 0 || (view.active && view.hasProcess)) && (
            <span className="tp-cap-track" aria-hidden="true">
              <span
                className={`tp-cap-fill${indeterminate ? ' tp-cap-fill--indeterminate' : ''}`}
                style={indeterminate ? undefined : { width: `${percent}%` }}
              />
            </span>
          )}
          {view.total > 0 && (
            <span className="tp-cap-count" aria-label={msg.count(view.completed, view.total)}>
              {view.completed}/{view.total}
            </span>
          )}
          {view.total === 0 && view.hasProcess && (
            <span className="tp-cap-count tp-cap-count--steps" aria-label={msg.stepCount(view.processCount)}>
              {msg.stepCount(view.processCount)}
            </span>
          )}
          <span
            className="tp-cap-timer"
            title={`${msg.timerLabel}：${formatClockLong(elapsed, zh)}`}
            aria-label={`${msg.timerLabel} ${formatClockLong(elapsed, zh)}`}
          >
            {formatClock(elapsed)}
          </span>
        </button>
        <button
          ref={moreRef}
          type="button"
          className="tp-capsule-more"
          aria-label={msg.moreOptions}
          title={msg.moreOptions}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <DotsIcon />
        </button>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- surface */

export interface PulseSurfaceProps {
  controller: PulseController
  lang: PulseLang
}

/** Presentational root, also used by tests and the preview harness. */
export function PulseSurface({ controller, lang }: PulseSurfaceProps) {
  useInsertionEffect(() => {
    injectStyles()
  }, [])
  useEffect(() => controller.mount(), [controller])

  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const msg = getMessages(lang)
  const zh = isZh(lang)
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const el = document.createElement('div')
    el.className = 'tp-portal'
    el.setAttribute('data-dsh-task-pulse', 'portal')
    document.body.appendChild(el)
    setPortalEl(el)
    return () => {
      el.remove()
    }
  }, [])

  useEffect(() => {
    if (!view.barVisible) setMenuOpen(false)
  }, [view.barVisible])

  // Collapsing/expanding happens outside the menu; only one menu can exist.
  useEffect(() => {
    if (!view.cardVisible && !view.barVisible) setMenuOpen(false)
  }, [view.cardVisible, view.barVisible])

  const card = (
    <TaskCard
      view={view}
      msg={msg}
      zh={zh}
      collapsed={controller.collapsed}
      bottomBarHidden={controller.bottomBarHidden}
      onToggleCollapsed={() => controller.toggleCollapsed()}
      onDismiss={() => controller.dismiss()}
      onToggleBottomBar={() => controller.toggleBottomBar()}
    />
  )
  const capsule = portalEl
    ? createPortal(
        <BottomCapsule
          view={view}
          msg={msg}
          zh={zh}
          bottomBarHidden={controller.bottomBarHidden}
          controller={controller}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />,
        portalEl,
      )
    : null

  return (
    <>
      {card}
      {capsule}
      {(view.cardVisible || view.barVisible) && (
        <span className="tp-sr" role="status" aria-live="polite">
          {phaseTitle(view, msg)}
        </span>
      )}
    </>
  )
}

/* ------------------------------------------------------- host integration */

const NO_SESSION = { running: false, pendingSubmissions: [], awaitingFirstTurn: false, lastAgentError: null, promptError: null }

function useFallbackSession(selector: (snapshot: any) => any): any {
  return selector(NO_SESSION)
}

function useFallbackStatus(selector: (statuses: any) => any): any {
  return selector(undefined)
}

function useFallbackProjection(_name: string, selector: (value: any) => any): any {
  return selector(undefined)
}

/** Read DSH's active UI language; the host mirrors it on `<html lang>`. */
export function useLocale(): PulseLang {
  const read = () =>
    typeof document === 'undefined' ? 'en' : localeFromLang(document.documentElement.lang)
  const [lang, setLang] = useState<PulseLang>(read)
  useEffect(() => {
    if (typeof document === 'undefined') return
    const el = document.documentElement
    setLang(localeFromLang(el.lang))
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => setLang(localeFromLang(el.lang)))
    observer.observe(el, { attributes: true, attributeFilter: ['lang'] })
    return () => observer.disconnect()
  }, [])
  return lang
}

function ConnectedPulse(props: StandardPulseProps) {
  const sessionId = typeof props.sessionId === 'string' && props.sessionId !== '' ? props.sessionId : 'session'
  const useSession = props.useSession ?? useFallbackSession
  const useSessionStatus = props.useSessionStatus ?? useFallbackStatus
  const useProjection = props.useProjection ?? useFallbackProjection

  const session = useSession((snapshot: any) => snapshot)
  const status = useSessionStatus((statuses: any) =>
    statuses && typeof statuses.get === 'function' ? statuses.get(sessionId) : undefined,
  )
  const todos = useProjection('todos', (value: any) => value)
  const outline = useProjection('turnOutline', (value: any) => value)
  const process = useProjection('taskPulseProcess', (value: any) => value)

  const input = useMemo<PulseInput>(
    () => ({
      sessionId,
      snapshot: {
        running: session?.running === true,
        pendingSubmissions: Array.isArray(session?.pendingSubmissions) ? session.pendingSubmissions : [],
        awaitingFirstTurn: session?.awaitingFirstTurn === true,
        lastAgentError: session?.lastAgentError ?? null,
        promptError: session?.promptError ?? null,
      },
      status: status ?? null,
      todos: Array.isArray(todos) ? todos : null,
      outline: Array.isArray(outline) ? outline : null,
      process: process && typeof process === 'object' && Array.isArray(process.steps) ? process : null,
    }),
    [sessionId, session, status, todos, outline, process],
  )

  const controllerRef = useRef<PulseController | null>(null)
  if (controllerRef.current === null) controllerRef.current = new PulseController(input)
  const controller = controllerRef.current
  useLayoutEffect(() => {
    controller.setInput(input)
  }, [controller, input])
  const lang = useLocale()
  return <PulseSurface controller={controller} lang={lang} />
}

/**
 * Slot component for `conversation.input.dock` with a higher priority than the
 * built-in `todo` entry, so it owns the same position above the composer.
 */
export function TodoReplacement(props: StandardPulseProps) {
  return <ConnectedPulse {...props} />
}

/** Small helper for tests/preview: build a connected input from plain parts. */
export function buildInput(parts: Partial<PulseInput> & { sessionId?: string }): PulseInput {
  const snapshot = parts.snapshot ?? {}
  return {
    sessionId: parts.sessionId ?? 'preview',
    snapshot: {
      running: snapshot.running === true,
      pendingSubmissions: snapshot.pendingSubmissions ?? [],
      awaitingFirstTurn: snapshot.awaitingFirstTurn === true,
      lastAgentError: snapshot.lastAgentError ?? null,
      promptError: snapshot.promptError ?? null,
    },
    status: parts.status ?? null,
    todos: parts.todos ?? null,
    outline: parts.outline ?? null,
    process: parts.process ?? null,
  }
}
