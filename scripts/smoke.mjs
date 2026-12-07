/**
 * Headless smoke test for the browser half.
 *
 * Mounts the built `client.js` in jsdom with mocked host APIs, then walks every
 * view (chat, history, settings) and the composer. It exists because a plain
 * build check cannot catch a ReferenceError that only happens when a tab that
 * is rarely opened finally renders (that once blanked the whole panel).
 *
 *   pnpm run smoke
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

const failures = []
const errors = []
const originalError = console.error
console.error = (...args) => { errors.push(args.map((a) => (a && a.stack) || String(a)).join(' ')) }
window.addEventListener('error', (event) => errors.push(`window.error: ${event.message}`))

const state = {
  config: {
    ragflowBaseUrl: 'http://127.0.0.1:9380', ragflowApiKeyRef: 'RAGFLOWCHAT_API_KEY',
    datasetIds: ['ds-a'], rerankId: 'r1', topK: 6, similarityThreshold: 0.2, keywordsSimilarityWeight: 0.7,
    ollamaBaseUrl: 'http://127.0.0.1:11434', ollamaThink: false,
    localBaseUrl: 'http://127.0.0.1:1234/v1', localApiKeyRef: '', localThink: false,
    modelRoute: 'ollama:qwen3.5:4b',
    temperature: 0.2, systemPrompt: 'sys', historyLimit: 100,
  },
  cached: true,
  timings: { datasets: 18, rerank: 9, ollama: 14, local: 11, cloud: 0 },
  prompts: { system: 'sys', default: 'sys', userTemplate: '【资料】…' },
  keyConfigured: true,
  datasets: [{ id: 'ds-a', name: 'CPC_毛泽东文集', documentCount: 3 }],
  datasetsError: null,
  rerankModels: [{ id: 'r1', name: 'bge-reranker', provider: 'x' }],
  rerankError: null,
  ollamaModels: [{ name: 'qwen3.5:4b', thinking: true, parameterSize: '4.2B' }],
  ollamaError: null,
  localModels: [{ id: 'qwen3.5-4b', name: 'qwen3.5-4b', ownedBy: 'organization_owner' }],
  localError: null,
  cloudProviders: [{ id: 'deepseek-official', name: 'DeepSeek', models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }] }],
  cloudError: null,
  historyFile: 'C:/x/history.json',
}

const sessions = [
  { id: 'c1', title: '第一条', createdAt: '2026-12-05T12:00:00.000Z', updatedAt: '2026-12-05T12:00:00.000Z', messageCount: 2, model: 'ollama:qwen3.5:4b', kb: ['CPC_毛泽东文集'] },
  { id: 'c2', title: '第二条', createdAt: '2026-12-05T11:00:00.000Z', updatedAt: '2026-12-05T11:00:00.000Z', messageCount: 4, model: 'cloud:deepseek-official/deepseek-flash', kb: [] },
]

const json = (value) => ({ ok: true, status: 200, json: async () => ({ ok: true, value }), text: async () => '{}' })
const posted = []
window.fetch = async (url, init = {}) => {
  const target = String(url)
  if (target.includes('/ragflowchat/state')) return json(state)
  if (target.includes('/ragflowchat/history?id=')) return json({ session: sessions[0] })
  if (target.includes('/ragflowchat/history')) {
    if (String(init.method || '').toUpperCase() === 'POST') {
      posted.push(JSON.parse(init.body || '{}'))
      return json({ removed: 1 })
    }
    return json({ sessions, file: state.historyFile })
  }
  if (target.includes('/ragflowchat/chat')) {
    const encoder = new TextEncoder()
    const payload = [
      ['delta', { text: '你好' }],
      ['done', { conversationId: 'c1', title: '第一条', usage: { inputTokens: 10, outputTokens: 2 }, elapsedMs: 120, retrievalMs: 40, ttftMs: 10, modelMs: 100, tokensPerSecond: 20 }],
    ].map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join('')
    return { ok: true, status: 200, body: new ReadableStream({ start(c) { c.enqueue(encoder.encode(payload)); c.close() } }), text: async () => payload, json: async () => ({}) }
  }
  return json({})
}
globalThis.fetch = (...args) => window.fetch(...args)

window.__ModuleLoader__ = { load: (spec) => { window.__SPEC = spec } }
new Function('window', 'document', readFileSync(resolve(root, 'client.js'), 'utf8'))(window, window.document)
if (!window.__SPEC) throw new Error('client.js did not register a module')
const mod = window.__SPEC.factory((name) => {
  if (name === 'react') return React
  throw new Error(`unexpected require(${name})`)
})

const registered = {}
mod.apply({
  effect: (fn) => fn(),
  locale: { register: () => () => {}, bind: () => (key) => key },
  remote: {
    settings: {
      describe: async () => ({ ok: true, value: { namespaces: [{ ns: 'ragflowchat', revision: 1, value: state.config }] } }),
      mutate: async (ns, ops) => {
        for (const op of ops || []) state.config[op.path[0]] = op.value
        return { ok: true, value: {} }
      },
    },
    credentials: { set: async () => ({ ok: true }) },
  },
  slots: { inject: (name, callback) => { callback(); return () => {} }, register: (options, component) => { registered[options.name] = component; return () => {} } },
})

const check = (label, condition) => {
  if (!condition) failures.push(label)
}

const container = document.getElementById('root')
const rootNode = createRoot(container)
const flush = async () => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) }) }
const click = async (node) => {
  await act(async () => { node.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await flush()
}

await act(async () => { rootNode.render(React.createElement(registered.main, { t: (key) => key, remote: {} })) })
await flush()

// chat view + composer
check('chat view renders', (container.textContent || '').length > 0)
const composer = container.querySelector('.rc-inputwrap')
check('composer renders', Boolean(composer))
check('send button lives inside the composer', Boolean(composer && composer.querySelector('button.rc-send')))
check('send button is the round icon control', Boolean(composer && composer.querySelector('button.rc-send svg')) && composer.querySelector('button.rc-send').textContent.trim() === '')
check('hint row removed', !container.querySelector('.rc-hint'))

// knowledge-base popover
const kbChip = [...container.querySelectorAll('.rc-chip')].find((node) => (node.textContent || '').includes('知识库'))
check('kb chip renders', Boolean(kbChip))
if (kbChip) {
  await click(kbChip)
  check('kb popover opens', Boolean(container.querySelector('.rc-menu')))
  await click(kbChip)
}

// model popover: Ollama, local API and cloud groups all appear
const modelChip = [...container.querySelectorAll('.rc-chip')].find((node) => (node.textContent || '').includes('Ollama'))
check('model chip renders', Boolean(modelChip))
if (modelChip) {
  await click(modelChip)
  const menu = container.querySelector('.rc-menu')
  check('model popover opens', Boolean(menu))
  check('model popover lists the local API group', Boolean(menu) && (menu.textContent || '').includes('本地 API'))
  check('model popover lists the local model route', Boolean(menu) && (menu.textContent || '').includes('qwen3.5-4b'))
  // Switch to the local route: the composer must offer the thinking toggle there
  // too, defaulting to off (reasoning_effort: none).
  const localItem = [...container.querySelectorAll('.rc-menu .rc-item')].find((node) => (node.textContent || '').includes('qwen3.5-4b'))
  check('local model item exists', Boolean(localItem))
  if (localItem) {
    await click(localItem)
    await flush()
    await flush()
    const thinkChip = [...container.querySelectorAll('.rc-chip')].find((node) => (node.textContent || '').includes('思考'))
    check('thinking toggle appears for the local route', Boolean(thinkChip))
    check('local route defaults to thinking off', Boolean(thinkChip) && (thinkChip.textContent || '').includes('关闭'))
  }
}

// history view
const tabs = () => [...container.querySelectorAll('.rc-tab')]
const historyTab = tabs().find((node) => (node.textContent || '') === '历史')
check('history tab renders', Boolean(historyTab))
await click(historyTab)
check('history rows render', container.querySelectorAll('.rc-row').length === sessions.length)
check('history shows the connection-independent list', (container.textContent || '').includes('第一条'))

// settings view
const settingsTab = tabs().find((node) => (node.textContent || '') === '设置')
check('settings tab renders', Boolean(settingsTab))
await click(settingsTab)
check('settings form renders', container.querySelectorAll('.rc-settings input.rc-input').length >= 4)
check('settings shows datasets chips', container.querySelectorAll('.rc-sb, .rc-dsb').length >= 1)
check('settings shows the connection summary', Boolean(container.querySelector('.rc-conn')))
check('settings has the pinned action bar', Boolean(container.querySelector('.rc-settings-bar')))
check('settings shows the local API section', (container.textContent || '').includes('本地 API（OpenAI 兼容）'))
check('settings offers the local thinking toggle', (container.textContent || '').includes('reasoning_effort'))
check('settings lists the local model chip', [...container.querySelectorAll('.rc-dsb')].some((node) => (node.textContent || '').includes('qwen3.5-4b')))

// back to chat, then send one turn (history should refresh while mounted)
await click(tabs().find((node) => (node.textContent || '') === '对话'))
const textarea = container.querySelector('.rc-inputwrap textarea')
const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
await act(async () => {
  setValue.call(textarea, '测试问题')
  textarea.dispatchEvent(new window.Event('input', { bubbles: true }))
})
await flush()
const sendButton = container.querySelector('.rc-inputwrap button.rc-send')
await click(sendButton)
await flush()
check('answer appears in the transcript', (container.textContent || '').includes('你好'))

// delete the current conversation from the header: modal -> confirm -> reset
const trash = container.querySelector('.rc-head .rc-iconbtn')
check('delete control renders next to new chat', Boolean(trash))
check('delete control enabled for a live conversation', Boolean(trash) && !trash.disabled)
await click(trash)
check('delete confirmation opens', Boolean(container.querySelector('.rc-modal')))
check('confirmation warns it is irreversible', (container.textContent || '').includes('删除操作不可撤销'))
const confirmDelete = [...container.querySelectorAll('.rc-modal .rc-btn')].find((node) => node.className.includes('rc-danger-solid'))
check('confirmation has a destructive action', Boolean(confirmDelete))
await click(confirmDelete)
await flush(400)
check('delete request sent for the current conversation', posted.some((entry) => entry.action === 'delete' && entry.id === 'c1'))
check('panel resets after delete', !container.querySelector('.rc-modal') && !(container.textContent || '').includes('你好'))

// clearing all history also resets the panel
await click(tabs().find((node) => (node.textContent || '') === '历史'))
const clearAll = [...container.querySelectorAll('.rc-btn')].find((node) => (node.textContent || '').trim() === 'history.clear')
if (clearAll) {
  await click(clearAll)
  const confirmClear = [...container.querySelectorAll('.rc-btn')].find((node) => (node.textContent || '').trim() === 'history.clear' && node.className.includes('rc-danger'))
  if (confirmClear) await click(confirmClear)
  await flush(80)
  check('clear-all posts the clear action', posted.some((entry) => entry.action === 'clear'))
}

// DSH Settings must not carry a second copy of this plugin's settings page:
// the sidebar panel owns it, and the clipped copy was reported by users.
check('settings section is not registered', !registered['settings.section'])
check('settings section icon is not registered', !registered['settings.section.icon'])
await act(async () => { rootNode.unmount() })

console.error = originalError
for (const error of errors.slice(0, 5)) console.log('RUNTIME ERROR:', error.slice(0, 300))
console.log(failures.length === 0 ? `smoke: all checks passed (${container.querySelectorAll('*').length} nodes)` : `smoke: ${failures.length} failure(s):\n- ${failures.join('\n- ')}`)
process.exit(failures.length || errors.length ? 1 : 0)
