import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import React from 'react'
import * as ReactDOM from 'react-dom'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8')

describe('built plugin artifacts', () => {
  it('host entry registers the taskPulseProcess session projection', async () => {
    // @ts-expect-error lib/index.js is a generated runtime artifact without a declaration file.
    const host = await import('../lib/index.js')
    expect(host.name).toBe('dsh-taskpulse')
    expect(host.inject).toEqual(['sessionProjections'])

    let registered: any = null
    let unregistered = false
    await host.apply({
      sessionProjections: {
        register(definition: unknown) {
          registered = definition
          return () => {
            unregistered = true
          }
        },
      },
    })
    expect(registered?.key).toBe('taskPulseProcess')
    expect(registered?.stateVersion).toBe(1)
    expect(registered?.wire?.summary).toBe(false)
    const initial = registered.init()
    expect(initial).toEqual({
      turn: null,
      startedAt: null,
      endedAt: null,
      outcome: null,
      steps: [],
      pending: null,
    })
    expect(registered.wire.view(initial)).toBe(initial)
    expect(registered.stateSchema.safeParse(initial).success).toBe(true)
    expect(unregistered).toBe(false)

    await expect(host.apply({})).rejects.toThrow('sessionProjections service is unavailable')
  })

  it('client bundle loads through the host module-loader envelope and registers the todo dock slot', () => {
    const code = read('../lib/client.js')
    let definition: any = null
    const fakeDocument = {
      defaultView: null as any,
      createElement(tag: string) {
        return {
          tagName: tag.toUpperCase(),
          attrs: new Map<string, string>(),
          textContent: '',
          parentNode: null as any,
          setAttribute(name: string, value: string) { this.attrs.set(name, value) },
          remove() {
            const parent = this.parentNode
            if (!parent) return
            const index = parent.children.indexOf(this)
            if (index >= 0) parent.children.splice(index, 1)
            this.parentNode = null
          },
        }
      },
      head: {
        children: [] as any[],
        appendChild(node: any) {
          node.parentNode = this
          this.children.push(node)
        },
        removeChild(node: any) {
          const index = this.children.indexOf(node)
          if (index >= 0) this.children.splice(index, 1)
          node.parentNode = null
          return node
        },
      },
    }
    fakeDocument.defaultView = fakeDocument
    const window = {
      document: fakeDocument,
      __ModuleLoader__: { load(next: any) { definition = next } },
    }
    vm.runInNewContext(code, { window, document: fakeDocument }, { filename: 'lib/client.js' })

    expect(definition?.id).toBe('dsh-taskpulse')
    const requested: string[] = []
    const exports = definition.factory((id: string) => {
      requested.push(id)
      if (id === 'react') return React
      if (id === 'react-dom') return ReactDOM
      throw new Error(`unexpected external module: ${id}`)
    })

    expect(requested).toEqual(['react', 'react-dom'])
    expect(typeof exports.TodoReplacement).toBe('function')
    expect(typeof exports.PulseSurface).toBe('function')
    expect(typeof exports.apply).toBe('function')

    const calls: any[] = []
    const effects: Array<{ label: string; dispose: () => void; cleanup: any }> = []
    exports.apply({
      effect(callback: () => any, label: string) {
        const dispose = callback()
        effects.push({ label, dispose, cleanup: null })
      },
      slots: {
        inject(name: string, callback: () => void) {
          calls.push(['inject', name])
          callback()
        },
        register(meta: unknown, component: unknown) {
          calls.push(['register', meta, component])
          return () => {}
        },
      },
    })
    expect(effects).toHaveLength(1)
    expect(effects[0]!.label).toBe('dsh-taskpulse: native feed filter')
    const style = fakeDocument.head.children[0]
    expect(style.tagName).toBe('STYLE')
    expect(style.attrs.has('data-dsh-taskpulse-native-filter')).toBe(true)
    expect(style.textContent).toContain('[data-chat-anchor-key^="call:"]')
    expect(style.textContent).toContain('[data-variant="think"]')
    effects[0]!.dispose()
    expect(fakeDocument.head.children).toHaveLength(0)
    expect(calls[0]).toEqual(['inject', 'conversation.input.dock'])
    expect(calls[1][1]).toEqual({
      name: 'conversation.input.dock',
      id: 'todo',
      order: 0,
      priority: -1,
    })
    expect(calls[1][2]).toBe(exports.TodoReplacement)
  })
})
