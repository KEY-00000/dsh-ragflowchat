/**
 * Prompt assembly.
 *
 * Kept deliberately small: one short system policy plus the retrieved material
 * and the question. No DSH system prompt, no tool schemas, no session context —
 * that is the whole point of this plugin for local models.
 */

/** Safety caps only: retrieval size is controlled by top_k and the reranker. */
const MAX_CHUNK_CHARS = 1200
const MAX_CONTEXT_CHARS = 8000
/** Transcript turns kept for follow-up questions. */
const MAX_HISTORY_MESSAGES = 8
const MAX_HISTORY_CHARS = 1200

export const USER_TEMPLATE_PREVIEW = [
  '【资料】',
  '{{1) 《文档名》 + 片段正文，按 top_k / rerank 结果}}',
  '',
  '【问题】',
  '{{用户本轮问题}}',
].join('\n')

function clip(text, limit) {
  const value = String(text || '').trim()
  if (value.length <= limit) return value
  return `${value.slice(0, limit)}…`
}

/** Numbered, budgeted retrieved material. */
export function formatContext(chunks) {
  if (!chunks || !chunks.length) return '（无检索结果）'
  const lines = []
  let used = 0
  let index = 0
  for (const chunk of chunks) {
    const block = `${index + 1}) 《${chunk.doc || '未知文档'}》\n${clip(chunk.content, MAX_CHUNK_CHARS)}`
    if (used + block.length > MAX_CONTEXT_CHARS) break
    used += block.length
    index += 1
    lines.push(block)
  }
  return lines.join('\n\n')
}

export function buildUserPrompt(chunks, question) {
  return `【资料】\n${formatContext(chunks)}\n\n【问题】\n${String(question || '').trim()}`
}

/**
 * Full request for one turn.
 * `history` is the stored transcript (user/assistant pairs) of this conversation.
 */
export function buildRequest({ systemPrompt, chunks, question, history }) {
  const messages = []
  const previous = Array.isArray(history) ? history.slice(-MAX_HISTORY_MESSAGES) : []
  for (const entry of previous) {
    const role = entry.role === 'assistant' ? 'assistant' : 'user'
    const content = clip(entry.content, MAX_HISTORY_CHARS)
    if (content) messages.push({ role, content })
  }
  const userPrompt = buildUserPrompt(chunks, question)
  messages.push({ role: 'user', content: userPrompt })
  return {
    system: String(systemPrompt || '').trim(),
    messages,
    userPrompt,
  }
}
