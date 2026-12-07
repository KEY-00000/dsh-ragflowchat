/**
 * HTTP surface for the plugin UI (same-origin routes registered on the DSH web
 * server). The browser half only renders; retrieval, model calls, and history
 * all live here.
 */
import { current, DEFAULT_SYSTEM_PROMPT } from './config.js'
import * as ragflow from './ragflow.js'
import * as ollama from './ollama.js'
import * as localApi from './openai.js'
import { buildRequest, USER_TEMPLATE_PREVIEW } from './prompt.js'
import { cloudCatalog, parseRoute, streamCloud } from './models.js'
import { HistoryStore, toMarkdown } from './history.js'

const MAX_BODY_BYTES = 512 * 1024
/** Model catalogues are cached briefly: the settings page polls the state. */
const MODEL_CACHE_MS = 30000
/** Keep the local model loaded between questions (Ollama's keep_alive). */
const OLLAMA_KEEP_ALIVE = '30m'

/** The prompt snapshot kept in history is bounded: the cards stay useful
 * without letting history.json grow by kilobytes per turn. */
const STORED_PROMPT_USER_CHARS = 3000

function storedPrompt(request) {
  return {
    system: request.system,
    user: request.userPrompt.length > STORED_PROMPT_USER_CHARS
      ? `${request.userPrompt.slice(0, STORED_PROMPT_USER_CHARS)}…`
      : request.userPrompt,
  }
}

/** Sources as stored in history: enough to reopen the cards later. */
function storedSources(chunks) {
  return chunks.map((chunk) => ({
    doc: chunk.doc,
    documentId: chunk.documentId,
    datasetId: chunk.datasetId,
    similarity: chunk.similarity,
    snippet: snippetOf(chunk.content),
  }))
}

/** One readable excerpt per retrieved chunk, for the source list in the UI. */
function snippetOf(content) {
  const text = String(content || '').replace(/\s+/g, ' ').trim()
  if (text.length <= 360) return text
  return `${text.slice(0, 360)}…`
}

function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms).unref?.()),
  ])
}

function message(error) {
  return error instanceof Error ? error.message : String(error)
}

function writeJson(res, status, body) {
  if (res.writableEnded) return
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

function ok(res, value) {
  writeJson(res, 200, { ok: true, value })
}

function fail(res, error, status = 500) {
  writeJson(res, status, { ok: false, error: { message: message(error) } })
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw.trim()) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('请求体不是合法 JSON'))
      }
    })
    req.on('error', reject)
  })
}

function sseStart(res) {
  // A peer that vanished mid-stream must never throw through the handler.
  res.on('error', () => {})
  res.socket?.setNoDelay?.(true)
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  })
  res.flushHeaders?.()
}

function sseSend(res, event, data) {
  if (res.writableEnded || res.destroyed) return
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

function sseEnd(res) {
  if (res.writableEnded) return
  res.end()
}

/** Ollama model list with a short cache; also tells us the thinking capability. */
function makeOllamaCache() {
  let at = 0
  let list = []
  return async function models(baseUrl, signal) {
    if (Date.now() - at < MODEL_CACHE_MS) return list
    list = await ollama.listModels(baseUrl, signal)
    at = Date.now()
    return list
  }
}

/** OpenAI-compatible model list with the same short cache, keyed by base URL. */
function makeLocalCache() {
  let at = 0
  let baseUrl = ''
  let list = []
  return async function models(url, apiKey, signal) {
    if (!url) return []
    if (url === baseUrl && Date.now() - at < MODEL_CACHE_MS) return list
    list = await localApi.listModels(url, apiKey, signal)
    at = Date.now()
    baseUrl = url
    return list
  }
}

function pickAutoRoute(ollamaModels, localModels, cloudProviders) {
  if (ollamaModels.length) return { kind: 'ollama', route: `ollama:${ollamaModels[0].name}`, model: ollamaModels[0].name }
  if (localModels.length) return { kind: 'local', route: `api:${localModels[0].id}`, model: localModels[0].id }
  for (const provider of cloudProviders) {
    if (provider.models.length) {
      return {
        kind: 'cloud',
        route: `cloud:${provider.id}/${provider.models[0].id}`,
        provider: provider.id,
        model: provider.models[0].id,
      }
    }
  }
  return null
}

async function resolveTarget(cfg, ollamaModels, localModels, cloudProviders) {
  const parsed = parseRoute(cfg.modelRoute)
  if (parsed.kind === 'ollama') {
    const hit = ollamaModels.find((item) => item.name === parsed.model)
    return { kind: 'ollama', route: cfg.modelRoute, model: parsed.model, thinking: Boolean(hit && hit.thinking) }
  }
  if (parsed.kind === 'local') {
    const hit = localModels.find((item) => item.id === parsed.model)
    if (hit) return { kind: 'local', route: cfg.modelRoute, model: parsed.model, thinking: false }
    // Model gone (renamed or the endpoint changed): fall back to auto.
  }
  if (parsed.kind === 'cloud' && parsed.provider && parsed.model) {
    const provider = cloudProviders.find((entry) => entry.id === parsed.provider)
    if (provider && provider.models.some((entry) => entry.id === parsed.model)) {
      return { kind: 'cloud', route: cfg.modelRoute, provider: parsed.provider, model: parsed.model, thinking: false }
    }
    // Provider or model gone (renamed, signed out): fall back to auto.
  }
  const auto = pickAutoRoute(ollamaModels, localModels, cloudProviders)
  if (!auto) throw new Error('没有可用模型：请选择 Ollama 模型、本地 API 模型或云端模型')
  if (auto.kind === 'ollama') {
    const hit = ollamaModels.find((item) => item.name === auto.model)
    return { ...auto, thinking: Boolean(hit && hit.thinking) }
  }
  return { ...auto, thinking: false }
}

export function createHandlers(ctx, config) {
  const ollamaModels = makeOllamaCache()
  const localModels = makeLocalCache()
  let stateCache = { at: 0, value: null }
  let stateInflight = null
  let datasetCache = { at: 0, list: [] }

  const historyStore = new HistoryStore(undefined, current(config).historyLimit)

  function store() {
    // One instance for the whole plugin: its serial queue and in-memory document
    // are what make concurrent writes safe.
    historyStore.setLimit(current(config).historyLimit)
    return historyStore
  }

  /** Optional API key for the local endpoint; most local servers need none. */
  async function localApiKey(cfg) {
    if (!cfg.localApiKeyRef || !ctx.credentials) return ''
    try {
      const hit = await ctx.credentials.resolve(cfg.localApiKeyRef)
      return hit && hit.value ? String(hit.value) : ''
    } catch {
      return ''
    }
  }

  async function state(force = false) {
    if (!force && stateCache.value && Date.now() - stateCache.at < 8000) {
      return { ...stateCache.value, cached: true }
    }
    if (stateInflight) return stateInflight
    stateInflight = collectState().finally(() => { stateInflight = null })
    return stateInflight
  }

  async function collectState(force) {
    const cfg = current(config)
    const timings = {}
    const timed = async (key, run) => {
      const started = Date.now()
      try {
        return await run()
      } finally {
        timings[key] = Date.now() - started
      }
    }
    const value = {
      config: cfg,
      cached: false,
      timings,
      prompts: { system: cfg.systemPrompt, default: DEFAULT_SYSTEM_PROMPT, userTemplate: USER_TEMPLATE_PREVIEW },
      keyConfigured: false,
      datasets: [],
      datasetsError: null,
      rerankModels: [],
      rerankError: null,
      ollamaModels: [],
      ollamaError: null,
      localModels: [],
      localError: null,
      cloudProviders: [],
      cloudError: null,
      historyFile: store().file,
    }
    let key = ''
    try {
      key = await ragflow.readKey(ctx, cfg.ragflowApiKeyRef)
      value.keyConfigured = true
    } catch (error) {
      value.datasetsError = message(error)
    }
    const tasks = []
    if (key) {
      tasks.push(timed('datasets', () => ragflow.listDatasets(cfg, key))
        .then((list) => { value.datasets = list })
        .catch((error) => { value.datasetsError = message(error) }))
      tasks.push(timed('rerank', () => ragflow.listRerankModels(cfg, key))
        .then((list) => { value.rerankModels = list })
        .catch((error) => { value.rerankError = message(error) }))
    }
    tasks.push(timed('ollama', () => (cfg.ollamaBaseUrl ? ollamaModels(cfg.ollamaBaseUrl) : []))
      .then((list) => { value.ollamaModels = list })
      .catch((error) => { value.ollamaError = message(error) }))
    const localKey = await localApiKey(cfg)
    tasks.push(timed('local', () => (cfg.localBaseUrl ? localModels(cfg.localBaseUrl, localKey) : []))
      .then((list) => { value.localModels = list })
      .catch((error) => { value.localError = message(error) }))
    // Provider catalogues cost one round trip each; cap the wait so a slow
    // provider reports instead of making the connection check appear to hang.
    tasks.push(timed('cloud', () => withTimeout(cloudCatalog(ctx), 6000, []))
      .then((list) => { value.cloudProviders = list })
      .catch((error) => { value.cloudError = message(error) }))
    await Promise.all(tasks)
    if (key && value.datasets.length) datasetCache = { at: Date.now(), list: value.datasets }
    stateCache = { at: Date.now(), value }
    return value
  }

  async function chat(req, res) {
    const body = await readBody(req)
    const question = String(body.question || '').trim()
    if (!question) throw new Error('问题不能为空')
    const cfg = current(config)

    // Load the existing conversation for follow-up context (host owns history).
    const history = store()
    const existing = body.conversationId ? await history.get(String(body.conversationId)) : null

    sseStart(res)
    const controller = new AbortController()
    const startedAt = Date.now()
    let closed = false
    const onClose = () => {
      closed = true
      controller.abort()
    }
    res.on('close', onClose)

    // Declared outside the try so an aborted stream can still persist what was
    // produced before the client went away.
    let target = null
    let chunks = []
    let request = null
    let kbNames = []
    let answer = ''
    let reasoningChars = 0
    let usage = null
    let ttftMs = null
    let streamStarted = 0

    const saveTurn = async (interrupted) => {
      if (!answer.trim()) return null
      try {
        return await history.append(existing ? existing.id : null, {
          question,
          answer,
          model: target ? target.route : '',
          kb: kbNames,
          sources: storedSources(chunks),
          usage,
          prompt: request ? storedPrompt(request) : null,
          interrupted,
        })
      } catch {
        return null
      }
    }

    try {
      const key = await ragflow.readKey(ctx, cfg.ragflowApiKeyRef)
      // Retrieval is the slow leg: start it before the catalogue reads instead
      // of after them, and let the dataset-name lookup overlap it too.
      sseSend(res, 'status', { stage: 'retrieving' })
      const retrieveStarted = Date.now()
      const retrieval = ragflow.retrieve(cfg, key, question, controller.signal)
      // Started early so it overlaps the catalogue reads; if the later awaits
      // never run (target resolution fails) this promise must not surface as an
      // unhandled rejection and take the host down.
      retrieval.catch(() => {})
      const namesLookup = datasetNames(cfg, key)
      const localKey = await localApiKey(cfg)
      const [models, locals, providers] = await Promise.all([
        cfg.ollamaBaseUrl ? ollamaModels(cfg.ollamaBaseUrl).catch(() => []) : [],
        cfg.localBaseUrl ? localModels(cfg.localBaseUrl, localKey).catch(() => []) : [],
        cloudCatalog(ctx).catch(() => []),
      ])
      target = await resolveTarget(cfg, models, locals, providers)
      chunks = await retrieval
      const retrievalMs = Date.now() - retrieveStarted
      if (closed) return

      request = buildRequest({
        systemPrompt: cfg.systemPrompt,
        chunks,
        question,
        history: existing ? existing.messages : [],
      })
      kbNames = await namesLookup
      const thinkFlag = target.kind === 'ollama' && target.thinking
        ? cfg.ollamaThink
        : target.kind === 'local' ? cfg.localThink : null
      sseSend(res, 'meta', {
        conversationId: existing ? existing.id : null,
        model: {
          route: target.route,
          kind: target.kind,
          provider: target.provider || null,
          model: target.model,
          thinking: target.kind === 'local' ? true : Boolean(target.thinking),
          think: thinkFlag,
        },
        sources: chunks.map((chunk) => ({
          doc: chunk.doc,
          documentId: chunk.documentId,
          datasetId: chunk.datasetId,
          similarity: chunk.similarity,
          snippet: snippetOf(chunk.content),
        })),
        prompt: { system: request.system, user: request.userPrompt },
        kb: kbNames,
      })

      streamStarted = Date.now()
      const think = target.kind === 'ollama' && target.thinking ? cfg.ollamaThink : undefined
      const stream = target.kind === 'ollama'
        ? ollama.chat({
          baseUrl: cfg.ollamaBaseUrl,
          model: target.model,
          think,
          messages: [
            ...(request.system ? [{ role: 'system', content: request.system }] : []),
            ...request.messages,
          ],
          temperature: cfg.temperature,
          keepAlive: OLLAMA_KEEP_ALIVE,
          signal: controller.signal,
        })
        : target.kind === 'local'
          ? localApi.chat({
            baseUrl: cfg.localBaseUrl,
            apiKey: localKey,
            model: target.model,
            messages: [
              ...(request.system ? [{ role: 'system', content: request.system }] : []),
              ...request.messages,
            ],
            temperature: cfg.temperature,
            reasoningEffort: cfg.localThink ? undefined : 'none',
            signal: controller.signal,
          })
          : streamCloud({
            ctx,
            provider: target.provider,
            model: target.model,
            system: request.system,
            messages: request.messages,
            temperature: cfg.temperature,
            signal: controller.signal,
          })

      for await (const chunk of stream) {
        if (closed) break
        if (ttftMs === null && (chunk.type === 'text' || chunk.type === 'reasoning')) {
          ttftMs = Date.now() - streamStarted
        }
        if (chunk.type === 'usage') {
          usage = chunk.usage
        } else if (chunk.type === 'text') {
          answer += chunk.text
          sseSend(res, 'delta', { text: chunk.text })
        } else if (chunk.type === 'reasoning') {
          reasoningChars += chunk.text.length
          sseSend(res, 'reasoning', { text: chunk.text })
        }
      }

      if (closed || controller.signal.aborted) {
        // Leaving the panel (or pressing stop) must not lose the turn: keep the
        // partial answer so the conversation still exists in history.
        await saveTurn(true)
        sseEnd(res)
        return
      }
      if (!answer.trim()) {
        throw new Error(reasoningChars
          ? '模型只输出了思考内容，没有给出答案：请关闭思考模式后重试'
          : '模型没有返回内容')
      }

      const modelMs = Date.now() - streamStarted
      const generationMs = usage && usage.evalDurationMs
        ? usage.evalDurationMs
        : Math.max(0, modelMs - (ttftMs || 0))
      const tokensPerSecond = usage && usage.outputTokens && generationMs > 0
        ? Math.round((usage.outputTokens / (generationMs / 1000)) * 10) / 10
        : null

      const saved = await history.append(existing ? existing.id : null, {
        question,
        answer,
        model: target.route,
        kb: kbNames,
        sources: storedSources(chunks),
        usage,
        prompt: storedPrompt(request),
      })
      sseSend(res, 'done', {
        conversationId: saved.id,
        title: saved.title,
        usage,
        elapsedMs: Date.now() - startedAt,
        retrievalMs,
        ttftMs,
        modelMs,
        tokensPerSecond,
      })
    } catch (error) {
      // An abort surfaces as a throw from the model stream: persist the partial
      // answer here too, otherwise switching panels mid-answer loses the turn.
      if (controller.signal.aborted) await saveTurn(true)
      if (!closed) {
        sseSend(res, 'error', { message: controller.signal.aborted ? '已停止生成' : message(error) })
      }
    } finally {
      res.off('close', onClose)
      sseEnd(res)
    }
  }

  async function datasetNames(cfg, key) {
    const ids = new Set(cfg.datasetIds)
    if (!ids.size) return []
    try {
      const fresh = datasetCache.list.length && Date.now() - datasetCache.at < 60000
      const list = fresh ? datasetCache.list : await ragflow.listDatasets(cfg, key)
      return list.filter((item) => ids.has(item.id)).map((item) => item.name)
    } catch {
      return [...ids]
    }
  }

  async function handleHistory(req, res, url) {
    const method = String(req.method || 'GET').toUpperCase()
    const history = store()
    if (method === 'GET') {
      const id = url.searchParams.get('id')
      if (id) {
        const session = await history.get(id)
        if (!session) throw new Error('找不到该对话')
        return ok(res, { session })
      }
      return ok(res, { sessions: await history.list(), file: history.file })
    }
    const body = await readBody(req)
    const action = String(body.action || '')
    if (action === 'rename') {
      return ok(res, { title: await history.rename(String(body.id || ''), String(body.title || '')) })
    }
    if (action === 'delete') {
      return ok(res, { removed: await history.remove(String(body.id || '')) })
    }
    if (action === 'clear') {
      return ok(res, { removed: await history.clear() })
    }
    throw new Error(`未知历史操作：${action}`)
  }

  async function handleExport(req, res, url) {
    const history = store()
    const id = url.searchParams.get('id')
    const format = String(url.searchParams.get('format') || 'md')
    if (id) {
      const session = await history.get(id)
      if (!session) throw new Error('找不到该对话')
      if (format === 'json') {
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="ragflowchat-${id}.json"`,
        })
        res.end(JSON.stringify(session, null, 2))
        return
      }
      res.writeHead(200, {
        'content-type': 'text/markdown; charset=utf-8',
        'content-disposition': `attachment; filename="ragflowchat-${id}.md"`,
      })
      res.end(toMarkdown(session))
      return
    }
    const sessions = await history.all()
    if (format === 'md') {
      const body = sessions.map((session) => toMarkdown(session)).join('\n\n---\n\n')
      res.writeHead(200, {
        'content-type': 'text/markdown; charset=utf-8',
        'content-disposition': 'attachment; filename="ragflowchat-all.md"',
      })
      res.end(body)
      return
    }
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="ragflowchat-all.json"',
    })
    res.end(JSON.stringify({ version: 1, sessions }, null, 2))
  }

  return async function route(req, res) {
    const url = new URL(req.url || '/', 'http://dsh.internal')
    const path = url.pathname.replace(/\/+$/, '') || '/ragflowchat'
    const method = String(req.method || 'GET').toUpperCase()
    try {
      if (path === '/ragflowchat/state' && method === 'GET') {
        const force = url.searchParams.get('fresh') === '1'
        return ok(res, await state(force))
      }
      if (path === '/ragflowchat/chat' && method === 'POST') {
        return await chat(req, res)
      }
      if (path === '/ragflowchat/history') {
        return await handleHistory(req, res, url)
      }
      if (path === '/ragflowchat/export' && method === 'GET') {
        return await handleExport(req, res, url)
      }
      return fail(res, new Error(`没有该路由：${method} ${path}`), 404)
    } catch (error) {
      return fail(res, error)
    }
  }
}
