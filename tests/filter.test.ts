import { describe, expect, it } from 'vitest'
import {
  NATIVE_FEED_FILTER_ATTR,
  NATIVE_FEED_FILTER_CSS,
  installNativeFeedFilter,
} from '../src/client/filter'

function fakeDocument() {
  const head = {
    children: [] as any[],
    appendChild(node: any) {
      node.parentNode = head
      head.children.push(node)
    },
    removeChild(node: any) {
      const index = head.children.indexOf(node)
      if (index >= 0) head.children.splice(index, 1)
      node.parentNode = null
      return node
    },
  }
  return {
    head,
    createElement(tag: string) {
      return {
        tagName: tag.toUpperCase(),
        attrs: new Map<string, string>(),
        textContent: '',
        parentNode: null as any,
        setAttribute(name: string, value: string) { this.attrs.set(name, value) },
      }
    },
  }
}

describe('native transcript filter', () => {
  it('targets only native tool-call rows and reasoning disclosures', () => {
    const rules = NATIVE_FEED_FILTER_CSS.split('\n')
    expect(rules).toEqual([
      '[data-chat-anchor-key^="call:"] { display: none !important; }',
      '[data-variant="think"] { display: none !important; }',
    ])
    expect(NATIVE_FEED_FILTER_CSS).not.toContain('data-dsh-task-pulse')
  })

  it('owns exactly one style element and removes only that element', () => {
    const doc = fakeDocument()
    const existing = { tagName: 'STYLE', parentNode: null as any }
    doc.head.children.push(existing)
    existing.parentNode = doc.head

    const restore = installNativeFeedFilter(doc as unknown as Document)
    expect(doc.head.children).toHaveLength(2)
    const installed = doc.head.children[1]
    expect(installed.tagName).toBe('STYLE')
    expect(installed.attrs.has(NATIVE_FEED_FILTER_ATTR)).toBe(true)
    expect(installed.textContent).toBe(NATIVE_FEED_FILTER_CSS)

    restore()
    expect(doc.head.children).toEqual([existing])
    restore()
    expect(doc.head.children).toEqual([existing])
  })

  it('is a no-op in non-DOM environments', () => {
    expect(() => installNativeFeedFilter(null)()).not.toThrow()
    expect(() => installNativeFeedFilter(undefined)()).not.toThrow()
  })
})
