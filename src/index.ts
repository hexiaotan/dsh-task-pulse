/**
 * Host-side entry. TaskPulse contributes one incremental session projection so
 * the browser can render this turn's thinking, tool calls and outputs live.
 * All other state still comes from DSH's own snapshot and projections.
 */
import { taskPulseProcessProjection } from './projection'

export { taskPulseProcessProjection } from './projection'
export { TASK_PULSE_PROCESS_KEY, TASK_PULSE_PROCESS_VERSION } from './projection'
export type { ProcessStep, TaskPulseProcessState } from './projection'

export const name = 'dsh-taskpulse'

/** Cordis waits for this service before calling apply(). */
export const inject = ['sessionProjections'] as const

interface ProjectionRegistryLike {
  register(definition: typeof taskPulseProcessProjection): unknown
}

export async function apply(ctx: { sessionProjections?: ProjectionRegistryLike } | unknown): Promise<void> {
  const registry = (ctx as { sessionProjections?: ProjectionRegistryLike } | null | undefined)?.sessionProjections
  if (!registry || typeof registry.register !== 'function') {
    throw new Error('dsh-taskpulse: sessionProjections service is unavailable')
  }
  await registry.register(taskPulseProcessProjection)
}
