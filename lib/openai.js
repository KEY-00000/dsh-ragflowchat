/**
 * Generic OpenAI-compatible local endpoint.
 *
 * llama.cpp's `llama-server`, LM Studio, vLLM, Jan and Ollama's own `/v1` shim
 * all expose the same minimal surface this plugin needs: `GET /models` and a
 * streaming `POST /chat/completions`. Talking to them directly (like the Ollama
 * channel) keeps the tiny RAG prompt — retrieved material plus the question —
 * away from the DSH model layer.
 */

const LIST_TIMEOUT_MS = 8000
/** Refuse a stream that never ends instead of buffering it forever. */
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024
const MAX_ERROR_CHARS = 300

function message(error) {
  return error instanceof Error ? error.message : String(error)
}

function join(baseUrl, path) {
  return `${String(baseUrl || '').replace(/\/+$/, '')}${path}`
}

function authHeaders(apiKey) {
  const value = String(apiKey || '').trim()
  // Most local servers accept any value; only send one when configured.
  return value ? { Authorization: `Bearer ${value}` } : {}
}

async function readJson(response) {
  const text = await response.text().catch(() => '')
  try {
    return JSON.parse(text)
  } catch {
    return { raw: text.slice(0, MAX_ERROR_CHARS) }
  }
}

function errorDetail(payload) {
  if (!payload || typeof payload !== 'object') return ''
  const error = payload.error
  if (typeof error === 'string') return error
  if (error && typeof error.message === 'string') return error.message
  if (typeof payload.raw === 'string') return payload.raw
  return ''
}

function httpError(status, payload) {
  const detail = errorDetail(payload)
  return new Error(`本地 API HTTP ${status}${detail ? `：${detail}` : '：请求失败'}`)
}

function toUsage(usage) {
  return {
    inputTokens: Number(usage.prompt_tokens || usage.input_tokens || 0),
    outputTokens: Number(usage.completion_tokens || usage.output_tokens || 0),
  }
}

/** Models advertised by the endpoint. An empty base URL means "channel off". */
export async function listModels(baseUrl, apiKey, signal) {
  if (!baseUrl) return []
  let response
  try {
    response = await fetch(join(baseUrl, '/models'), {
      headers: { ...authHeaders(apiKey) },
      signal: signal || AbortSignal.timeout(LIST_TIMEOUT_MS),
    })
  } catch (error) {
    throw new Error(`无法连接本地 API（${baseUrl}）：${message(error)}`)
  }
  const payload = await readJson(response)
  if (!response.ok) throw httpError(response.status, payload)
  const list = Array.isArray(payload.data)
    ? payload.data
    : Array.isArray(payload.models)
      ? payload.models
      : []
  return list
    .map((item) => {
      const id = String((item && (item.id || item.name || item.model)) || '')
      return {
        id,
        name: String((item && (item.name || item.id)) || id),
        ownedBy: String((item && item.owned_by) || ''),
      }
    })
    .filter((item) => item.id)
}

/**
 * Stream one chat completion.
 * Yields `{ type: 'text' | 'reasoning', text }` and finally `{ type: 'usage', usage }`.
 */
export async function* chat(request) {
  const { baseUrl, apiKey, model, messages, temperature, reasoningEffort, signal } = request
  if (!baseUrl) throw new Error('本地 API 地址未配置')

  const body = {
    model,
    messages,
    stream: true,
    temperature,
    // Ask for a final usage chunk so the answer footer can show tok/s. Servers
    // that do not know the field ignore it; llama.cpp reports timings instead.
    stream_options: { include_usage: true },
  }
  // LM Studio and llama-server both special-case `none` into "do not think"
  // before rendering the chat template (llama.cpp maps it to
  // enable_thinking: false); other effort tiers are template-dependent.
  if (reasoningEffort) body.reasoning_effort = String(reasoningEffort)

  let response
  try {
    response = await fetch(join(baseUrl, '/chat/completions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(apiKey) },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal && signal.aborted) return
    throw new Error(`本地 API 请求失败（${baseUrl}）：${message(error)}`)
  }

  if (!response.ok || !response.body) {
    const payload = await readJson(response)
    throw httpError(response.status, payload)
  }

  // Some proxies ignore `stream: true` and answer with a single JSON document.
  const contentType = String(response.headers.get('content-type') || '')
  if (!contentType.includes('text/event-stream')) {
    const payload = await readJson(response)
    const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null
    const reply = choice && choice.message
    if (!reply) throw new Error(`本地 API 返回了无法解析的响应${errorDetail(payload) ? `：${errorDetail(payload)}` : ''}`)
    if (reply.reasoning_content) yield { type: 'reasoning', text: String(reply.reasoning_content) }
    if (reply.content) yield { type: 'text', text: String(reply.content) }
    if (payload.usage) yield { type: 'usage', usage: toUsage(payload.usage) }
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let received = 0
  let usage

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      received += value.byteLength
      if (received > MAX_RESPONSE_BYTES) throw new Error('本地 API 响应异常：超出大小上限')
      buffer += decoder.decode(value, { stream: true })

      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        newline = buffer.indexOf('\n')
        if (!line || line.startsWith(':') || !line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue

        let chunk
        try {
          chunk = JSON.parse(data)
        } catch {
          continue
        }
        if (chunk.error) throw new Error(`本地 API 错误：${errorDetail(chunk) || 'unknown'}`)

        const choice = Array.isArray(chunk.choices) ? chunk.choices[0] : null
        const delta = choice && choice.delta
        if (delta) {
          // LM Studio / vLLM use `reasoning_content`; llama.cpp's OpenAI shim
          // and some others use `reasoning`.
          if (delta.reasoning_content) yield { type: 'reasoning', text: String(delta.reasoning_content) }
          if (delta.reasoning) yield { type: 'reasoning', text: String(delta.reasoning) }
          if (delta.content) yield { type: 'text', text: String(delta.content) }
        }
        if (chunk.usage) usage = toUsage(chunk.usage)
        // llama.cpp reports timings instead of OpenAI usage; they are enough to
        // show the token rate in the answer footer.
        if (chunk.timings && Number(chunk.timings.predicted_n) > 0) {
          usage = {
            inputTokens: Number(chunk.timings.prompt_n || 0),
            outputTokens: Number(chunk.timings.predicted_n || 0),
          }
        }
      }
    }
  } finally {
    reader.cancel().catch(() => {})
  }

  if (usage) yield { type: 'usage', usage }
}