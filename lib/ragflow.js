/**
 * RAGFlow REST client: datasets, rerank models, retrieval.
 * All calls use the API key resolved from the DSH credential store.
 */

const TIMEOUT_MS = 20000

export async function readKey(ctx, ref) {
  let hit
  try {
    hit = await ctx.credentials.resolve(ref)
  } catch (error) {
    throw new Error(`读取凭据 ${ref} 失败：${message(error)}`)
  }
  if (!hit || !hit.value) {
    throw new Error(`凭据 ${ref} 未配置：请先在设置页填写 RAGFlow API Key`)
  }
  return String(hit.value)
}

function message(error) {
  return error instanceof Error ? error.message : String(error)
}

async function request(cfg, key, path, init = {}) {
  const url = `${cfg.ragflowBaseUrl}${path}`
  let response
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        ...(init.headers || {}),
      },
      // Caller signals (the chat abort controller) must still be bounded: a
      // hung RAGFlow would otherwise keep the answer stuck in "retrieving".
      signal: init.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(TIMEOUT_MS)])
        : AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    throw new Error(`无法连接 RAGFlow（${cfg.ragflowBaseUrl}）：${message(error)}`)
  }
  const raw = await response.text()
  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    payload = undefined
  }
  if (!response.ok) {
    throw new Error(`RAGFlow HTTP ${response.status}：${(payload && payload.message) || raw.slice(0, 200)}`)
  }
  if (!payload || typeof payload.code !== 'number') {
    throw new Error(`RAGFlow 返回了非 JSON 响应：${raw.slice(0, 200)}`)
  }
  if (payload.code !== 0) {
    throw new Error(`RAGFlow 错误 ${payload.code}：${payload.message || '未知错误'}`)
  }
  return payload.data === undefined ? payload : payload.data
}

/** Every dataset the API key can see, paged defensively. */
export async function listDatasets(cfg, key, signal) {
  const seen = new Map()
  for (let page = 1; page <= 20; page += 1) {
    const data = await request(cfg, key, `/api/v1/datasets?page=${page}&page_size=100`, { method: 'GET', signal })
    const list = Array.isArray(data) ? data : (data && Array.isArray(data.datasets) ? data.datasets : [])
    for (const item of list) {
      if (!item || !item.id) continue
      seen.set(String(item.id), {
        id: String(item.id),
        name: String(item.name || item.id),
        documentCount: Number(item.document_count || 0),
        chunkCount: Number(item.chunk_count || 0),
      })
    }
    if (list.length < 100) break
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
}

/** Rerank models offered by this RAGFlow instance (model_id is what retrieval wants). */
export async function listRerankModels(cfg, key, signal) {
  const data = await request(cfg, key, '/api/v1/models', { method: 'GET', signal })
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : [])
  const models = []
  for (const item of list) {
    const types = Array.isArray(item.model_type) ? item.model_type : []
    if (!types.includes('rerank')) continue
    if (!item.model_id) continue
    models.push({
      id: String(item.model_id),
      name: String(item.name || item.model_id),
      provider: String(item.provider_name || ''),
      instance: String(item.instance_name || ''),
    })
  }
  return models
}

/**
 * Retrieval over the selected datasets.
 * `rerank_id` must be the model_id UUID, which is why the settings page offers
 * the list from /api/v1/models instead of a free-text field.
 */
export async function retrieve(cfg, key, question, signal) {
  if (!cfg.datasetIds.length) {
    throw new Error('未选择知识库：请先在设置页选择至少一个数据集')
  }
  const body = {
    question,
    dataset_ids: cfg.datasetIds,
    page: 1,
    page_size: cfg.topK,
    similarity_threshold: cfg.similarityThreshold,
    keywords_similarity_weight: cfg.keywordsSimilarityWeight,
    vector_similarity_weight: Math.round((1 - cfg.keywordsSimilarityWeight) * 100) / 100,
  }
  if (cfg.rerankId) body.rerank_id = cfg.rerankId
  const data = await request(cfg, key, '/api/v1/retrieval', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
  const chunks = data && Array.isArray(data.chunks) ? data.chunks : []
  return chunks.map((chunk) => ({
    doc: String(chunk.document_keyword || chunk.document_name || ''),
    datasetId: String(chunk.dataset_id || chunk.kb_id || ''),
    documentId: String(chunk.document_id || chunk.doc_id || ''),
    similarity: Number(chunk.similarity || 0),
    termSimilarity: Number(chunk.term_similarity || 0),
    vectorSimilarity: Number(chunk.vector_similarity || 0),
    content: String(chunk.content || '').trim(),
  })).filter((chunk) => chunk.content)
}
