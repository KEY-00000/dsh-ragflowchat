/**
 * Plugin configuration schema and live readers.
 *
 * Every field is `.volatile()`: the settings page writes them through the
 * DSH settings service and they take effect on the next request without
 * restarting the plugin.
 */
import z from '@deepseek-ai/schemastery'

/** Minimal, precise answer policy. Shown and editable in the settings page. */
export const DEFAULT_SYSTEM_PROMPT = '只依据【资料】回答，不补充资料外的知识；资料不足时说明缺什么。引用时写出文档名。'

/** Previous default, migrated on read so upgrades pick up the shorter prompt. */
const LEGACY_SYSTEM_PROMPT = [
  '你是知识库问答助手。',
  '只依据【资料】回答，不补充资料以外的知识；资料不足时直接说明缺少什么。',
  '回答简洁准确，引用时写明文档名，不要编造来源。',
].join('\n')

export const Config = z.object({
  // RAGFlow REST connection
  ragflowBaseUrl: z.string().default('http://127.0.0.1:9380').volatile(),
  ragflowApiKeyRef: z.string().default('RAGFLOWCHAT_API_KEY').volatile(),
  /** Selected datasets (multi-select). Empty means "not configured yet". */
  datasetIds: z.array(z.string()).default([]).volatile(),
  /** RAGFlow rerank model_id (UUID from /api/v1/models); empty disables rerank. */
  rerankId: z.string().default('').volatile(),
  topK: z.number().default(6).volatile(),
  similarityThreshold: z.number().default(0.2).volatile(),
  keywordsSimilarityWeight: z.number().default(0.7).volatile(),

  // Local models: one OpenAI-compatible endpoint. Ollama exposes the same API
  // under /v1, so llama.cpp llama-server, LM Studio, vLLM, Jan and Ollama all
  // share this single code path. Called directly by this plugin, so the tiny RAG
  // prompt never goes through the DSH model layer.
  /** Base URL up to and including `/v1`; empty disables local models. */
  localBaseUrl: z.string().default('').volatile(),
  /** Optional DSH credential ref for the endpoint (most local servers need none). */
  localApiKeyRef: z.string().default('').volatile(),
  /** false sends `reasoning_effort: "none"`; true keeps the server default. */
  localThink: z.boolean().default(false).volatile(),

  // Legacy Ollama fields: only read to migrate into the endpoint above.
  /** @deprecated use localBaseUrl */
  ollamaBaseUrl: z.string().default('').volatile(),
  /** @deprecated use localThink */
  ollamaThink: z.boolean().default(false).volatile(),

  // Model selection, shared by the chat page and the settings page
  /** '' (auto) | 'api:<model>' | 'cloud:<provider>/<model>' — legacy 'ollama:<model>' is accepted too. */
  modelRoute: z.string().default('').volatile(),
  temperature: z.number().default(0.3).volatile(),

  // Prompt
  systemPrompt: z.string().default(DEFAULT_SYSTEM_PROMPT).volatile(),

  // History
  historyLimit: z.number().default(100).volatile(),
})

/** Volatile config fields are getters; plain fields are values. */
export function read(value) {
  return value && typeof value.get === 'function' ? value.get() : value
}

function text(value, fallback) {
  const raw = read(value)
  return typeof raw === 'string' && raw.trim() ? raw : fallback
}

function num(value, fallback, min, max) {
  const n = Number(read(value))
  if (!Number.isFinite(n)) return fallback
  if (min !== undefined && n < min) return min
  if (max !== undefined && n > max) return max
  return n
}

/** Trimmed base URL with an explicit scheme; '' means "channel disabled". */
function baseUrl(value) {
  const raw = read(value)
  if (typeof raw !== 'string' || !raw.trim()) return ''
  const trimmed = raw.trim().replace(/\/+$/, '')
  // "127.0.0.1:11434" is what people type; assume http instead of failing later.
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`
}

/**
 * Base URL of an OpenAI-compatible endpoint: same as `baseUrl`, but a URL with
 * no path gets `/v1` appended because llama-server, LM Studio and vLLM all serve
 * their OpenAI surface there.
 */
function openAiBase(value) {
  const trimmed = baseUrl(value)
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (!url.pathname || url.pathname === '/') {
      url.pathname = '/v1'
      return url.toString().replace(/\/+$/, '')
    }
  } catch {
    // Still being typed, or not a full URL: keep it as-is so the page can say so.
  }
  return trimmed
}

/** The single local endpoint; a legacy `ollamaBaseUrl` still resolves to it. */
function localEndpoint(config) {
  const explicit = openAiBase(config.localBaseUrl)
  if (explicit) return explicit
  const legacy = baseUrl(config.ollamaBaseUrl)
  return legacy ? openAiBase(legacy) : ''
}

/** Snapshot of the live configuration, already normalized. */
export function current(config) {
  const datasets = read(config.datasetIds)
  return {
    ragflowBaseUrl: text(config.ragflowBaseUrl, 'http://127.0.0.1:9380').replace(/\/+$/, ''),
    ragflowApiKeyRef: text(config.ragflowApiKeyRef, 'RAGFLOWCHAT_API_KEY'),
    datasetIds: Array.isArray(datasets) ? datasets.map(String).filter(Boolean) : [],
    rerankId: text(config.rerankId, ''),
    topK: Math.round(num(config.topK, 6, 1, 50)),
    similarityThreshold: num(config.similarityThreshold, 0.2, 0, 1),
    keywordsSimilarityWeight: num(config.keywordsSimilarityWeight, 0.7, 0, 1),
    localBaseUrl: localEndpoint(config),
    localApiKeyRef: text(config.localApiKeyRef, ''),
    localThink: Boolean(read(config.localThink) || read(config.ollamaThink)),
    modelRoute: text(config.modelRoute, ''),
    temperature: num(config.temperature, 0.3, 0, 2),
    systemPrompt: migratePrompt(text(config.systemPrompt, DEFAULT_SYSTEM_PROMPT)),
    historyLimit: Math.round(num(config.historyLimit, 100, 1, 2000)),
  }
}

/** An untouched legacy prompt follows the new default instead of pinning it. */
function migratePrompt(value) {
  return value === LEGACY_SYSTEM_PROMPT ? DEFAULT_SYSTEM_PROMPT : value
}

