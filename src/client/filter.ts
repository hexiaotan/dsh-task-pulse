/**
 * Native transcript rows that duplicate TaskPulse's live process timeline.
 *
 * DSH marks each native tool-call row with `data-chat-anchor-key="call:…"` and
 * each reasoning disclosure with `data-variant="think"`.  Hiding those two
 * stable hooks leaves the user's prompt, the final answer and all metadata
 * untouched.  TaskPulse still receives the raw events and renders them in its
 * own card — including tool arguments, output, errors and elapsed time.
 *
 * The filter is a single owned <style> element: disabling or uninstalling the
 * plugin removes it and restores the native transcript immediately.
 */
export const NATIVE_FEED_FILTER_CSS = [
  '[data-chat-anchor-key^="call:"] { display: none !important; }',
  '[data-variant="think"] { display: none !important; }',
].join('\n')

export const NATIVE_FEED_FILTER_ATTR = 'data-dsh-taskpulse-native-filter'

export function installNativeFeedFilter(
  doc: Document | null | undefined = typeof document === 'undefined' ? null : document,
): () => void {
  if (!doc?.head) return () => {}

  const style = doc.createElement('style')
  style.setAttribute(NATIVE_FEED_FILTER_ATTR, '')
  style.textContent = NATIVE_FEED_FILTER_CSS
  doc.head.appendChild(style)

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    if (style.parentNode) style.parentNode.removeChild(style)
  }
}
