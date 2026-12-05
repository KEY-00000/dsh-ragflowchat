/**
 * Regression test for the "switching panels must not kill the answer" behaviour:
 * start a slow stream, unmount the panel, keep feeding the stream, then remount
 * and check the finished turn is there.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import React from 'react'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://127.0.0.1:12562/',
  pretendToBeVisual: true,
})
const { window } = dom
globalThis.window = window
globalThis.document = window.document
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
for (const name of ['HTMLElement', 'HTMLTextAreaElement', 'HTMLInputElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent']) {
  globalThis[name] = window[name]
}
globalThis.getComputedStyle = window.getComputedStyle.bind(window)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')

const state = {
  config: {
    ragflowBaseUrl: 'http://127.0.0.1:9380', ragflowApiKeyRef: 'RAGFLOWCHAT_API_KEY',
    datasetIds: ['ds-a'], rerankId: '', topK: 6, similarityThreshold: 0.2, keywordsSimilarityWeight: 0.7,
    ollamaBaseUrl: 'http://127.0.0.1:11434', ollamaThink: false, modelRoute: 'ollama:qwen3.5:4b',
    temperature: 0.2, systemPrompt: 'sys', historyLimit: 100,
  },
  cached: true, timings: {}, prompts: { system: 'sys', default: 'sys', userTemplate: '…' },
  keyConfigured: true, datasets: [{ id: 'ds-a', name: 'KB', documentCount: 1 }], datasetsError: null,
  rerankModels: [], rerankError: null, ollamaModels: [{ name: 'qwen3.5:4b', thinking: false }], ollamaError: null,
  cloudProviders: [], cloudError: null, historyFile: 'C:/x/history.json',
}

const completed = {
  id: 'conv-live', title: '后台继续的问题', createdAt: '2026-12-05T13:00:00.000Z',
  updatedAt: '2026-12-05T13:00:00.000Z', model: 'ollama:qwen3.5:4b', kb: ['KB'],
  messages: [
    { role: 'user', content: '后台继续的问题', ts: '2026-12-05T13:00:00.000Z', sources: [] },
    { role: 'assistant', content: '后台继续生成完成的答案。', ts: '2026-12-05T13:00:00.000Z', model: 'ollama:qwen3.5:4b', usage: { inputTokens: 10, outputTokens: 6 } },
  ],
}

let streamController = null
const encoder = new TextEncoder()
const sse = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
const json = (value) => ({ ok: true, status: 200, json: async () => ({ ok: true, value }), text: async () => '{}' })

window.fetch = async (url) => {
  const target = String(url)
  if (target.includes('/ragflowchat/state')) return json(state)
  if (target.includes('/ragflowchat/history?id=')) {
    return json({ session: window.localStorage.getItem('dsh-ragflowchat:current-conversation') === 'conv-live' ? completed : null })
  }
  if (target.includes('/ragflowchat/history')) return json({ sessions: [], file: state.historyFile })
  if (target.includes('/ragflowchat/chat')) {
    return {
      ok: true,
      status: 200,
      body: new ReadableStream({
        start(controller) {
          streamController = controller
          controller.enqueue(encoder.encode(sse('meta', {
            conversationId: 'conv-live',
            model: { route: 'ollama:qwen3.5:4b', kind: 'ollama', model: 'qwen3.5:4b', thinking: false, think: null },
            sources: [],
            prompt: { system: 'sys', user: 'u' },
          })))
          controller.enqueue(encoder.encode(sse('delta', { text: '后台' })))
        },
      }),
      text: async () => '{}',
      json: async () => ({}),
    }
  }
  return json({})
}
globalThis.fetch = (...args) => window.fetch(...args)

window.__ModuleLoader__ = { load: (spec) => { window.__SPEC = spec } }
new Function('window', 'document', readFileSync(resolve(root, 'client.js'), 'utf8'))(window, window.document)
const mod = window.__SPEC.factory((name) => { if (name === 'react') return React; throw new Error(name) })
const registered = {}
mod.apply({
  effect: (fn) => fn(),
  locale: { register: () => () => {}, bind: () => (key) => key },
  remote: { settings: { describe: async () => ({ ok: true, value: { namespaces: [] } }), mutate: async () => ({ ok: true }) }, credentials: { set: async () => ({ ok: true }) } },
  slots: { inject: (name, callback) => { callback(); return () => {} }, register: (options, component) => { registered[options.name] = component; return () => {} } },
})

const container = document.getElementById('root')
const failures = []
const check = (label, condition) => { if (!condition) failures.push(label) }
const flush = async (ms = 20) => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) }) }
const click = async (node) => { await act(async () => { node.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) }); await flush() }

const panelNode = createRoot(container)
await act(async () => { panelNode.render(React.createElement(registered.main, { t: (key) => key, remote: {} })) })
await flush()

// send, then leave the panel before the stream finishes
const textarea = container.querySelector('.rc-inputwrap textarea')
const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
await act(async () => {
  setValue.call(textarea, '后台继续的问题')
  textarea.dispatchEvent(new window.Event('input', { bubbles: true }))
})
await flush()
await click(container.querySelector('.rc-inputwrap button.rc-send'))
check('stream started', Boolean(streamController))
check('first delta rendered', (container.textContent || '').includes('后台'))

// leave the panel (this used to abort the request)
await act(async () => { panelNode.unmount() })
await flush()

// the host keeps streaming; simulate the rest of the answer arriving now
await act(async () => {
  streamController.enqueue(encoder.encode(sse('delta', { text: '继续生成完成' })))
  streamController.enqueue(encoder.encode(sse('done', {
    conversationId: 'conv-live', title: '后台继续的问题',
    usage: { inputTokens: 10, outputTokens: 6 }, elapsedMs: 900, retrievalMs: 100, ttftMs: 100, modelMs: 800, tokensPerSecond: 7.5,
  })))
  streamController.close()
})
await flush(50)

check('conversation id remembered while unmounted', window.localStorage.getItem('dsh-ragflowchat:current-conversation') === 'conv-live')

// come back: the resumed conversation shows the finished answer
const remount = createRoot(container)
await act(async () => { remount.render(React.createElement(registered.main, { t: (key) => key, remote: {} })) })
await flush(60)
const text = container.textContent || ''
check('resumed conversation renders', text.includes('后台继续的问题'))
check('finished answer visible after returning', text.includes('后台继续生成完成的答案'))

console.log(failures.length ? `background test: ${failures.length} failure(s): ${failures.join(', ')}` : 'background test: the answer survives leaving the panel')
process.exit(failures.length ? 1 : 0)
