import { TodoReplacement, PulseSurface } from './TaskPulse'
import { installNativeFeedFilter } from './filter'

export const name = 'dsh-taskpulse'
export const inject = ['slots']

export function apply(ctx: any): void {
  // Fold native thinking/tool rows into TaskPulse's live process timeline, so
  // the transcript only shows the prompt and final answer. The disposer runs
  // automatically on plugin disable/uninstall.
  ctx.effect(() => installNativeFeedFilter(), 'dsh-taskpulse: native feed filter')

  // Replace the built-in `todo` entry at the same order. Lower priority wins,
  // so TaskPulse owns the existing dock seat above the composer.
  ctx.slots.inject('conversation.input.dock', () =>
    ctx.slots.register(
      {
        name: 'conversation.input.dock',
        id: 'todo',
        order: 0,
        priority: -1,
      },
      TodoReplacement,
    ),
  )
}

export { TodoReplacement, PulseSurface }
