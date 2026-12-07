/**
 * Model routing.
 *
 * Local routes (`api:<model>`, plus legacy `ollama:<model>`) go straight to the
 * configured OpenAI-compatible endpoint (`lib/openai.js`). Ollama serves the same
 * protocol under /v1, so one client covers every local runtime.
 * Cloud routes go through the DSH model layer (`ctx.llm`), so the profile's
 * configured providers, credentials, and adapters are reused as-is.
 */

const OLLAMA_PREFIX = 'ollama:'
const API_PREFIX = 'api:'
const CLOUD_PREFIX = 'cloud:'

export function parseRoute(route) {
  const value = String(route || '')
  if (value.startsWith(OLLAMA_PREFIX)) {
    // Legacy route from the Ollama-only days: same endpoint, same client.
    return { kind: 'local', model: value.slice(OLLAMA_PREFIX.length) }
  }
  if (value.startsWith(API_PREFIX)) {
    const model = value.slice(API_PREFIX.length)
    return model ? { kind: 'local', model } : { kind: 'auto' }
  }
  if (value.startsWith(CLOUD_PREFIX)) {
    const rest = value.slice(CLOUD_PREFIX.length)
    const slash = rest.indexOf('/')
    if (slash > 0) {
      return { kind: 'cloud', provider: rest.slice(0, slash), model: rest.slice(slash + 1) }
    }
    return { kind: 'cloud', provider: rest, model: '' }
  }
  return { kind: 'auto' }
}

/** Providers and their advertised models, straight from the DSH model layer. */
export async function cloudCatalog(ctx) {
  const llm = ctx.get('llm')
  if (!llm) return []
  const providers = llm.listProviders()
  const catalog = []
  for (const provider of providers) {
    let models = []
    try {
      models = await llm.listModels(provider.id)
    } catch {
      models = []
    }
    catalog.push({
      id: provider.id,
      name: provider.name || provider.id,
      models: models.map((model) => ({
        id: model.id,
        name: model.name || model.id,
        description: model.description || '',
      })),
    })
  }
  return catalog
}

function toRequestMessages(messages, provider, model) {
  return messages.map((entry, index) => {
    const content = [{ type: 'text', text: String(entry.content || '') }]
    if (entry.role === 'assistant') {
      return {
        role: 'assistant',
        id: `ragflowchat-${index}`,
        content,
        source: { kind: 'model', provider, model },
        timestamp: Date.now(),
      }
    }
    return { role: 'user', content }
  })
}

/**
 * Stream one cloud completion through the DSH model layer.
 * Yields the same shapes as the Ollama client.
 */
export async function* streamCloud(request) {
  const { ctx, provider, model, system, messages, temperature, signal } = request
  const llm = ctx.get('llm')
  if (!llm) throw new Error('DSH 模型层不可用：请确认 profile 中已挂载 llm 服务')

  let usage
  const stream = llm.stream({
    provider,
    model,
    system,
    messages: toRequestMessages(messages, provider, model),
    temperature,
    signal,
  })

  for await (const chunk of stream) {
    if (!chunk || typeof chunk !== 'object') continue
    if (chunk.type === 'text-delta' && chunk.text) {
      yield { type: 'text', text: String(chunk.text) }
    } else if (chunk.type === 'reasoning-delta' && chunk.text) {
      yield { type: 'reasoning', text: String(chunk.text) }
    } else if (chunk.type === 'usage' && chunk.usage) {
      usage = { inputTokens: Number(chunk.usage.inputTokens || 0), outputTokens: Number(chunk.usage.outputTokens || 0) }
    } else if (chunk.type === 'finish') {
      const reason = chunk.reason || {}
      if (reason.kind === 'error') {
        throw new Error(`模型调用失败：${(reason.failure && reason.failure.message) || '未知错误'}`)
      }
      if (reason.kind === 'aborted') return
    }
  }
  if (usage) yield { type: 'usage', usage }
}
