/**
 * Direct Ollama access.
 *
 * This plugin talks to Ollama itself so it never inherits the DSH model layer's
 * prompt assembly: a local model receives the retrieved material and the
 * question, nothing else. Thinking models get an explicit `think` flag.
 */

const LIST_TIMEOUT_MS = 8000
const MAX_RESPONSE_BYTES = 200 * 1024

function message(error) {
  return error instanceof Error ? error.message : String(error)
}

async function readJson(response) {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    return { raw: text.slice(0, 200) }
  }
}

/** Installed Ollama models with their thinking capability. */
export async function listModels(baseUrl, signal) {
  let response
  try {
    response = await fetch(`${baseUrl}/api/tags`, { signal: signal || AbortSignal.timeout(LIST_TIMEOUT_MS) })
  } catch (error) {
    throw new Error(`无法连接 Ollama（${baseUrl}）：${message(error)}`)
  }
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(`Ollama HTTP ${response.status}：${(payload && payload.error) || '请求失败'}`)
  }
  const list = Array.isArray(payload.models) ? payload.models : []
  return list.map((item) => {
    const capabilities = Array.isArray(item.capabilities) ? item.capabilities : []
    return {
      name: String(item.name || item.model || ''),
      size: Number(item.size || 0),
      parameterSize: String((item.details && item.details.parameter_size) || ''),
      contextLength: Number((item.details && item.details.context_length) || 0),
      thinking: capabilities.includes('thinking'),
      capabilities,
    }
  }).filter((item) => item.name)
}

/**
 * Stream one Ollama chat completion.
 * Yields `{ type: 'text' | 'reasoning', text }` and finally `{ type: 'usage', usage }`.
 */
export async function* chat(request) {
  const { baseUrl, model, think, messages, temperature, keepAlive, signal } = request
  // No num_predict: the model keeps the output budget configured in Ollama
  // itself (num_ctx / model defaults) instead of a plugin-side ceiling.
  const body = {
    model,
    messages,
    stream: true,
    options: { temperature },
  }
  if (think !== undefined) body.think = Boolean(think)
  // Keep the model resident between questions: the first token after a cold
  // load is dominated by Ollama loading weights from disk.
  if (keepAlive) body.keep_alive = keepAlive

  let response
  try {
    response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal && signal.aborted) return
    throw new Error(`Ollama 请求失败（${baseUrl}）：${message(error)}`)
  }

  if (!response.ok || !response.body) {
    const payload = await readJson(response)
    throw new Error(`Ollama HTTP ${response.status}：${(payload && payload.error) || '请求失败'}`)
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
      if (received > MAX_RESPONSE_BYTES) throw new Error('Ollama 响应异常：超出大小上限')
      buffer += decoder.decode(value, { stream: true })
      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (line) {
          const chunk = parseLine(line)
          if (chunk) {
            if (chunk.error) throw new Error(`Ollama 错误：${chunk.error}`)
            if (chunk.message && chunk.message.thinking) {
              yield { type: 'reasoning', text: String(chunk.message.thinking) }
            }
            if (chunk.message && chunk.message.content) {
              yield { type: 'text', text: String(chunk.message.content) }
            }
            if (chunk.done) {
              usage = {
                inputTokens: Number(chunk.prompt_eval_count || 0),
                outputTokens: Number(chunk.eval_count || 0),
                evalDurationMs: chunk.eval_duration ? Math.round(Number(chunk.eval_duration) / 1e6) : undefined,
              }
            }
          }
        }
        newline = buffer.indexOf('\n')
      }
    }
    const tail = buffer.trim()
    if (tail) {
      const chunk = parseLine(tail)
      if (chunk && chunk.message && chunk.message.content) {
        yield { type: 'text', text: String(chunk.message.content) }
      }
    }
  } finally {
    reader.cancel().catch(() => {})
  }

  if (usage) yield { type: 'usage', usage }
}

function parseLine(line) {
  try {
    return JSON.parse(line)
  } catch {
    return null
  }
}
