/**
 * Conversation history store.
 *
 * One small JSON document on disk, written atomically through a serial queue so
 * concurrent chats cannot corrupt it. The host owns history (not the browser),
 * which keeps the chat and the history page on one source of truth and makes
 * export a pure read.
 */
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const VERSION = 1
const MAX_MESSAGES_PER_SESSION = 400
/** Hard caps so one turn cannot blow up history.json. */
const MAX_QUESTION_CHARS = 4000
const MAX_ANSWER_CHARS = 20000

function clipText(value, limit) {
  const text = String(value || '')
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

export function defaultDataDir() {
  return path.join(os.homedir(), '.dsh', 'ragflowchat')
}

function nowIso() {
  return new Date().toISOString()
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function titleOf(question) {
  const text = String(question || '').replace(/\s+/g, ' ').trim()
  if (!text) return '新的对话'
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
}

export class HistoryStore {
  #dir
  #file
  #data = null
  #queue = Promise.resolve()
  #limit

  constructor(dir, limit) {
    this.#dir = dir || defaultDataDir()
    this.#file = path.join(this.#dir, 'history.json')
    this.#limit = limit
  }

  /** One store instance is shared by every request; only the cap changes. */
  setLimit(limit) {
    this.#limit = limit
  }

  get file() {
    return this.#file
  }

  async #load() {
    if (this.#data) return this.#data
    try {
      const raw = await fsp.readFile(this.#file, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.sessions)) {
        this.#data = { version: VERSION, sessions: parsed.sessions }
      }
    } catch {
      // Missing or unreadable document starts empty; a bad file is kept aside.
    }
    if (!this.#data) this.#data = { version: VERSION, sessions: [] }
    return this.#data
  }

  #serialize(operation) {
    const run = this.#queue.then(operation, operation)
    this.#queue = run.catch(() => {})
    return run
  }

  async #persist(data) {
    if (data.sessions.length > this.#limit) {
      data.sessions.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      data.sessions.length = this.#limit
    }
    await fsp.mkdir(this.#dir, { recursive: true })
    const temporary = `${this.#file}.${process.pid}.tmp`
    await fsp.writeFile(temporary, JSON.stringify(data, null, 2), 'utf8')
    await fsp.rename(temporary, this.#file)
  }

  async list() {
    const data = await this.#load()
    return data.sessions
      .slice()
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .map((session) => ({
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        messageCount: Array.isArray(session.messages) ? session.messages.length : 0,
        model: session.model || '',
        kb: Array.isArray(session.kb) ? session.kb : [],
      }))
  }

  async get(id) {
    const data = await this.#load()
    const session = data.sessions.find((item) => item.id === id)
    return session ? JSON.parse(JSON.stringify(session)) : null
  }

  async create({ title, model, kb }) {
    return this.#serialize(async () => {
      const data = await this.#load()
      const session = {
        id: newId(),
        title: title || '新的对话',
        createdAt: nowIso(),
        updatedAt: nowIso(),
        model: model || '',
        kb: Array.isArray(kb) ? kb : [],
        messages: [],
      }
      data.sessions.push(session)
      await this.#persist(data)
      return session.id
    })
  }

  /** Append one finished turn; creates the conversation when `id` is unknown. */
  async append(id, payload) {
    return this.#serialize(async () => {
      const data = await this.#load()
      let session = id ? data.sessions.find((item) => item.id === id) : undefined
      if (!session) {
        session = {
          id: newId(),
          title: titleOf(payload.question),
          createdAt: nowIso(),
          updatedAt: nowIso(),
          model: payload.model || '',
          kb: Array.isArray(payload.kb) ? payload.kb : [],
          messages: [],
        }
        data.sessions.push(session)
      }
      const stamp = nowIso()
      session.updatedAt = stamp
      if (payload.model) session.model = payload.model
      if (Array.isArray(payload.kb) && payload.kb.length) session.kb = payload.kb
      if (session.title === '新的对话' && payload.question) session.title = titleOf(payload.question)
      session.messages.push({
        role: 'user',
        content: clipText(payload.question, MAX_QUESTION_CHARS),
        ts: stamp,
        sources: Array.isArray(payload.sources) ? payload.sources : [],
      })
      session.messages.push({
        role: 'assistant',
        content: clipText(payload.answer, MAX_ANSWER_CHARS),
        ts: stamp,
        model: payload.model || '',
        usage: payload.usage || null,
        // Kept so reopening the conversation from history still shows the same
        // source snippets and the prompt that produced the answer.
        prompt: payload.prompt || null,
        interrupted: payload.interrupted ? true : undefined,
      })
      if (session.messages.length > MAX_MESSAGES_PER_SESSION) {
        session.messages = session.messages.slice(-MAX_MESSAGES_PER_SESSION)
      }
      await this.#persist(data)
      return { id: session.id, title: session.title }
    })
  }

  async rename(id, title) {
    return this.#serialize(async () => {
      const data = await this.#load()
      const session = data.sessions.find((item) => item.id === id)
      if (!session) throw new Error('找不到该对话')
      session.title = String(title || '').trim() || session.title
      session.updatedAt = nowIso()
      await this.#persist(data)
      return session.title
    })
  }

  async remove(id) {
    return this.#serialize(async () => {
      const data = await this.#load()
      const before = data.sessions.length
      data.sessions = data.sessions.filter((item) => item.id !== id)
      if (data.sessions.length === before) throw new Error('找不到该对话')
      await this.#persist(data)
      return before - data.sessions.length
    })
  }

  async clear() {
    return this.#serialize(async () => {
      const data = await this.#load()
      const removed = data.sessions.length
      data.sessions = []
      await this.#persist(data)
      return removed
    })
  }

  async all() {
    const data = await this.#load()
    return data.sessions.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  }
}

export function toMarkdown(session) {
  const lines = []
  lines.push(`# ${session.title || '对话'}`)
  lines.push('')
  lines.push(`- 创建时间：${session.createdAt}`)
  lines.push(`- 更新时间：${session.updatedAt}`)
  if (session.model) lines.push(`- 模型：${session.model}`)
  if (Array.isArray(session.kb) && session.kb.length) lines.push(`- 知识库：${session.kb.join('、')}`)
  for (const message of session.messages || []) {
    lines.push('')
    lines.push(message.role === 'assistant' ? '## 助手' : '## 用户')
    lines.push('')
    lines.push(String(message.content || ''))
    if (Array.isArray(message.sources) && message.sources.length) {
      lines.push('')
      lines.push('> 引用：')
      for (const source of message.sources) {
        lines.push(`> - ${source.doc}（相似度 ${Number(source.similarity || 0).toFixed(2)}）`)
      }
    }
  }
  lines.push('')
  return lines.join('\n')
}
