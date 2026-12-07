/**
 * dsh-ragflowchat — browser source.
 *
 * Built into `client.js` by `scripts/build.mjs`. Rendering details that must
 * match DSH:
 * - Markdown goes through react-markdown + remark-gfm (the same micromark
 *   engine family the shell uses) instead of a hand-written parser.
 * - Typography copies the shell's `--dsw-font-markdown-*` ladder and
 *   `--dsh-content-font-*` variables, so panel text follows the DSH font-size
 *   setting exactly.
 * - Popovers use the shell's hovercard surface tokens.
 */
import React from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const NS = 'ragflowchat'
/** Versioned locale namespace: a long-lived page can still hold an older
 * dictionary registered under a previous namespace, which would make new keys
 * render as raw ids. Bumping the suffix plus the local fallback below keeps
 * labels correct without a hard reload. */
const LOCALE_NS = 'ragflowchat.ui2'
const PANEL_ID = 'ragflowchat'

const DICT = {
  zh: {
    'panel.title': 'RAGFlow 问答',
    'tab.chat': '对话',
    'tab.history': '历史',
    'tab.settings': '设置',
    'common.refresh': '刷新',
    'common.save': '保存',
    'common.cancel': '取消',
    'common.delete': '删除',
    'common.open': '打开',
    'common.export': '导出',
    'common.loading': '加载中…',
    'common.auto': '自动',
    'chat.kb': '知识库',
    'chat.kb.none': '未选择知识库',
    'chat.think.off': '思考：关闭',
    'chat.think.on': '思考：开启',
    'chat.new': '新对话',
    'chat.delete': '删除对话',
    'chat.delete.title': '删除对话',
    'chat.delete.body': '「%s」：删除，不可恢复',
    'chat.delete.warn': '删除操作不可撤销，请确认后再继续。',
    'chat.delete.confirm': '确认删除',
    'chat.delete.none': '当前没有可删除的对话',
    'chat.delete.busy': '正在停止生成…',
    'chat.send': '发送',
    'chat.stop': '停止',
    'chat.placeholder': '输入问题，基于所选知识库回答…',
    'chat.empty.title': '开始一次知识库问答',
    'chat.empty.body': '先选择知识库与模型，然后输入问题。回答只依据检索到的资料。',
    'chat.stop.done': '已停止生成',
    'chat.thinking': '思考中',
    'chat.generating': '生成中',
    'chat.sources': '引用资料',
    'chat.reasoning': '思考过程',
    'chat.prompt': '本次提示词',
    'chat.timing.retrieval': '检索',
    'chat.timing.ttft': '首字',
    'chat.usage.prompt': '提示词',
    'chat.usage.speed': 'tok/s',
    'settings.conn.cached': '（缓存）',
    'chat.kb.all': '全选',
    'chat.kb.clear': '清空',
    'chat.kb.search': '搜索知识库',
    'chat.ollama': '本地 · Ollama',
    'chat.local': '本地 API',
    'chat.cloud': '云端 · DSH 模型层',
    'chat.no.model': '没有可用模型',
    'chat.md.failed': 'Markdown 渲染失败，已按纯文本显示。',
    'chat.interrupted': '已中断',
    'warn.noKey': '尚未配置 RAGFlow API Key，请在设置页填写。',
    'warn.noDataset': '尚未选择知识库，问答无法检索。',
    'warn.noModel': '没有可用模型：请确认 Ollama 已启动、本地 API 地址可访问，或 DSH 已配置云端模型。',
    'history.title': '问答历史',
    'history.empty': '还没有历史对话。',
    'history.count': '条对话',
    'history.clear': '清空全部',
    'history.clear.confirm': '确定清空全部历史对话？此操作不可撤销。',
    'history.export.all': '导出全部',
    'history.rename': '重命名',
    'history.file': '历史文件',
    'history.messages': '条消息',
    'settings.title': 'RAGFlow 问答设置',
    'settings.intro': '所有配置都在这里手动填写，保存后立即生效（无需重启）。',
    'settings.ragflow': 'RAGFlow 连接',
    'settings.baseUrl': '服务器地址',
    'settings.apiKey': 'API Key',
    'settings.apiKey.set': '已配置（不回显）',
    'settings.apiKey.unset': '未配置',
    'settings.apiKey.placeholder': '输入新的 API Key（留空则不修改）',
    'settings.datasets': '知识库（可多选）',
    'settings.rerank': 'Rerank 模型',
    'settings.rerank.desc': '来自 RAGFlow /api/v1/models 的 model_id；选「不使用」则关闭重排。',
    'settings.rerank.none': '不使用重排',
    'settings.topK': '召回条数 top_k',
    'settings.threshold': '相似度阈值',
    'settings.keywordWeight': '关键词权重',
    'settings.ollama': 'Ollama（本地）',
    'settings.ollama.desc': '插件直接访问 Ollama，不经过 DSH 模型层。',
    'settings.ollama.url': 'Ollama 地址',
    'settings.ollama.models': '已安装模型',
    'settings.ollama.think': '默认开启思考（think: true）',
    'settings.ollama.think.desc': '对支持 thinking 的模型（如 qwen3.5）发送 think 参数控制思考模式。',
    'settings.local': '本地 API（OpenAI 兼容）',
    'settings.local.desc': 'llama.cpp 的 llama-server、LM Studio、vLLM、Jan 等任何 OpenAI 兼容服务；插件直连，不经过 DSH 模型层。',
    'settings.local.url': 'API 地址（写到 /v1）',
    'settings.local.url.hint': '例如 LM Studio：http://127.0.0.1:1234/v1；llama-server：http://127.0.0.1:8080/v1',
    'settings.local.keyRef': 'API Key 凭据名（可留空）',
    'settings.local.keyRef.desc': '本地服务通常不校验 Key；需要时填 DSH 凭据名，不要在这里存明文。',
    'settings.local.think': '默认开启思考',
    'settings.local.think.desc': '关闭时请求带 reasoning_effort: "none"，LM Studio 与 llama.cpp 都支持；开启时用服务默认（思考最强）。不思考的模型会忽略该字段。',
    'settings.local.models': '可用模型',
    'settings.local.empty': '未连接，或该地址没有模型',
    'settings.model': '模型与采样',
    'settings.model.desc': '本地模型走 Ollama 或本地 API；云端模型走 DSH 模型层。输出长度沿用模型自身设置，插件不再限制。',
    'settings.model.route': '当前模型',
    'settings.temperature': 'temperature',
    'settings.temperature.desc': '越低越稳定；知识库问答建议 0.2–0.4。',
    'settings.prompt': '提示词',
    'settings.prompt.desc': '提示词很短：一条系统策略 + 检索资料 + 问题，不含 DSH 上下文。',
    'settings.prompt.system': '系统提示词',
    'settings.prompt.user': '用户消息模板（只读）',
    'settings.prompt.reset': '恢复默认',
    'settings.history': '历史与存储',
    'settings.history.limit': '最多保留对话数',
    'settings.saved': '已保存',
    'settings.saving': '保存中…',
    'settings.reloading': '读取中…',
    'settings.reload': '重新读取',
    'settings.check': '检测连接',
    'settings.check.title': '重新读取 RAGFlow / Ollama 的目录并显示连接状态',
    'settings.dirty': '有未保存的修改',
    'settings.connected': '连接正常',
    'settings.notConnected': '连接异常',
    'settings.auth.note': '提示：RAGFlow API 端口需可达（默认 9380 或反向代理）。',
  },
  en: {
    'panel.title': 'RAGFlow chat',
    'tab.chat': 'Chat',
    'tab.history': 'History',
    'tab.settings': 'Settings',
    'common.refresh': 'Refresh',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.open': 'Open',
    'common.export': 'Export',
    'common.loading': 'Loading…',
    'common.auto': 'Auto',
    'chat.kb': 'Knowledge base',
    'chat.kb.none': 'No dataset selected',
    'chat.think.off': 'Thinking: off',
    'chat.think.on': 'Thinking: on',
    'chat.new': 'New chat',
    'chat.delete': 'Delete chat',
    'chat.delete.title': 'Delete chat',
    'chat.delete.body': 'Delete "%s"? This cannot be undone.',
    'chat.delete.warn': 'Deleting a conversation is irreversible. Confirm to continue.',
    'chat.delete.confirm': 'Delete',
    'chat.delete.none': 'There is no conversation to delete',
    'chat.delete.busy': 'Stopping the answer…',
    'chat.send': 'Send',
    'chat.stop': 'Stop',
    'chat.placeholder': 'Ask a question against the selected datasets…',
    'chat.empty.title': 'Start a knowledge-base chat',
    'chat.empty.body': 'Pick datasets and a model, then ask. Answers use retrieved material only.',
    'chat.stop.done': 'Stopped',
    'chat.thinking': 'Thinking',
    'chat.generating': 'Generating',
    'chat.sources': 'Sources',
    'chat.reasoning': 'Reasoning',
    'chat.prompt': 'Prompt for this turn',
    'chat.timing.retrieval': 'retrieval',
    'chat.timing.ttft': 'first token',
    'chat.usage.prompt': 'prompt',
    'chat.usage.speed': 'tok/s',
    'settings.conn.cached': ' (cached)',
    'chat.kb.all': 'Select all',
    'chat.kb.clear': 'Clear',
    'chat.kb.search': 'Search datasets',
    'chat.ollama': 'Local · Ollama',
    'chat.local': 'Local API',
    'chat.cloud': 'Cloud · DSH model layer',
    'chat.no.model': 'No model available',
    'chat.md.failed': 'Markdown rendering failed; showing plain text.',
    'chat.interrupted': 'interrupted',
    'warn.noKey': 'RAGFlow API key is not configured yet. Fill it in Settings.',
    'warn.noDataset': 'No dataset selected, so nothing can be retrieved.',
    'warn.noModel': 'No model available: start Ollama, point the local API at a reachable server, or configure a cloud model in DSH.',
    'history.title': 'Chat history',
    'history.empty': 'No conversations yet.',
    'history.count': 'conversations',
    'history.clear': 'Clear all',
    'history.clear.confirm': 'Delete every conversation? This cannot be undone.',
    'history.export.all': 'Export all',
    'history.rename': 'Rename',
    'history.file': 'History file',
    'history.messages': 'messages',
    'settings.title': 'RAGFlow chat settings',
    'settings.intro': 'Everything is configured by hand here and applies immediately, without a restart.',
    'settings.ragflow': 'RAGFlow connection',
    'settings.baseUrl': 'Server URL',
    'settings.apiKey': 'API key',
    'settings.apiKey.set': 'Configured (hidden)',
    'settings.apiKey.unset': 'Not configured',
    'settings.apiKey.placeholder': 'Paste a new API key (leave empty to keep)',
    'settings.datasets': 'Datasets (multi-select)',
    'settings.rerank': 'Rerank model',
    'settings.rerank.desc': 'A model_id from RAGFlow /api/v1/models; choose None to disable reranking.',
    'settings.rerank.none': 'No rerank',
    'settings.topK': 'Recall size top_k',
    'settings.threshold': 'Similarity threshold',
    'settings.keywordWeight': 'Keyword weight',
    'settings.ollama': 'Ollama (local)',
    'settings.ollama.desc': 'The plugin calls Ollama directly, so DSH context never reaches the local model.',
    'settings.ollama.url': 'Ollama URL',
    'settings.ollama.models': 'Installed models',
    'settings.ollama.think': 'Thinking on by default (think: true)',
    'settings.ollama.think.desc': 'Sends the think flag to thinking-capable models such as qwen3.5.',
    'settings.local': 'Local API (OpenAI-compatible)',
    'settings.local.desc': 'Any OpenAI-compatible server: llama.cpp llama-server, LM Studio, vLLM, Jan. Called directly, never through the DSH model layer.',
    'settings.local.url': 'API base URL (up to /v1)',
    'settings.local.url.hint': 'e.g. LM Studio: http://127.0.0.1:1234/v1 — llama-server: http://127.0.0.1:8080/v1',
    'settings.local.keyRef': 'API key credential ref (optional)',
    'settings.local.keyRef.desc': 'Local servers usually ignore the key; if one is needed, name a DSH credential instead of pasting it here.',
    'settings.local.think': 'Thinking on by default',
    'settings.local.think.desc': 'Off sends reasoning_effort: "none", honoured by both LM Studio and llama.cpp; on keeps the server default (maximum thinking). Models that cannot think ignore the field.',
    'settings.local.models': 'Available models',
    'settings.local.empty': 'Not reachable, or the endpoint lists no models',
    'settings.model': 'Model and sampling',
    'settings.model.desc': 'Local models go through Ollama or the local API; cloud models go through the DSH model layer. Output length keeps the model setting.',
    'settings.model.route': 'Current model',
    'settings.temperature': 'temperature',
    'settings.temperature.desc': 'Lower is steadier; 0.2–0.4 suits knowledge-base answers.',
    'settings.prompt': 'Prompt',
    'settings.prompt.desc': 'The prompt stays tiny: one policy line, retrieved material, and the question.',
    'settings.prompt.system': 'System prompt',
    'settings.prompt.user': 'User message template (read-only)',
    'settings.prompt.reset': 'Restore default',
    'settings.history': 'History and storage',
    'settings.history.limit': 'Conversations to keep',
    'settings.saved': 'Saved',
    'settings.saving': 'Saving…',
    'settings.reloading': 'Reading…',
    'settings.reload': 'Reload',
    'settings.check': 'Check connection',
    'settings.check.title': 'Re-read the RAGFlow / Ollama catalogues and report the connection state',
    'settings.dirty': 'Unsaved changes',
    'settings.connected': 'Connected',
    'settings.notConnected': 'Connection problem',
    'settings.auth.note': 'Note: the RAGFlow API port must be reachable (9380, or a reverse proxy).',
  },
}

const STYLE = `
.rc-panel{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--dsw-font-markdown-base);overflow-wrap:anywhere}
.rc-head{display:flex;align-items:center;gap:12px;flex:0 0 auto;height:52px;padding:0 20px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.rc-brand{display:flex;align-items:center;gap:8px;font:var(--dsw-font-markdown-base-strong);white-space:nowrap}
.rc-tabs{display:flex;gap:4px;margin-left:6px}
.rc-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));padding:5px 12px;border-radius:var(--dsw-radius-sm);cursor:pointer}
.rc-tab:hover{background:var(--dsw-alias-bg-layer-2)}
.rc-tab[data-on=true]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.rc-spacer{flex:1}
.rc-body{display:flex;flex-direction:column;flex:1;min-height:0}
.rc-view{display:flex;flex-direction:column;flex:1;min-height:0}
.rc-view[data-hidden=true]{display:none}
.rc-msgs{display:flex;flex-direction:column;gap:16px;flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:14px 24px 10px}
.rc-turn{display:flex;flex-direction:column;gap:12px}
.rc-user{align-self:flex-end;max-width:78%;padding:10px 14px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-2);white-space:pre-wrap}
.rc-assistant{display:flex;flex-direction:column;gap:12px;align-self:stretch;min-width:0}
.rc-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-secondary)}
.rc-badge{padding:1px 7px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px)}
/* Markdown: the shell's own ladder and rhythm, applied to this subtree. */
.rc-md{min-width:0;overflow-wrap:anywhere;font:var(--dsw-font-markdown-base);color:var(--dsw-alias-label-primary)}
.rc-md strong{font-weight:600}
.rc-md h1{font:var(--dsw-font-markdown-h1);margin:32px 0 16px}
.rc-md h2{font:var(--dsw-font-markdown-h2);margin:32px 0 16px}
.rc-md h3{font:var(--dsw-font-markdown-h3);margin:32px 0 16px}
.rc-md h4{font:var(--dsw-font-markdown-h4);margin:16px 0}
.rc-md :where(h5,h6){font:var(--dsw-font-markdown-base-strong);margin:16px 0}
.rc-md :where(h1,h2,h3,h4,h5,h6) strong{font-weight:inherit}
.rc-md p{margin:16px 0}
.rc-md :where(ul,ol){margin:16px 0;padding-left:18px}
.rc-md li:not(:first-child){margin-top:6px}
.rc-md li>:where(ul,ol){margin-top:4px}
.rc-md li::marker{line-height:24px;color:var(--dsw-alias-label-secondary)}
.rc-md :where(ul,ol) ol{list-style-position:inside;padding-left:0}
.rc-md li>p{margin:8px 0}
.rc-md li>*:first-child{margin-top:0}
.rc-md li>*:last-child{margin-bottom:0}
.rc-md a{color:var(--dsw-alias-link, var(--dsw-alias-brand-primary));font-weight:500;text-decoration:none}
.rc-md a:focus{outline:none;text-decoration:underline dotted;text-underline-offset:3px}
.rc-md a:hover{text-decoration:underline dotted;text-underline-offset:3px}
.rc-md hr{display:block;border:none;height:.5px;margin:32px 0;background:var(--dsw-alias-border-l2)}
.rc-md blockquote{border-left:2px solid var(--dsw-alias-label-caption, var(--dsw-alias-border-l2));margin:16px 0 0;padding-left:14px;color:var(--dsw-alias-label-primary)}
.rc-md pre{margin:16px 0;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);overflow:auto;font-family:var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);font-size:var(--dsh-code-font-size,12.5px);line-height:1.55}
.rc-md pre code{font:inherit;background:none;border:0;padding:0}
.rc-md :not(pre)>code{display:inline-flex;align-items:center;box-sizing:border-box;font-family:var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);font-size:.875em;background-color:var(--dsw-alias-markdown-inline-code, var(--dsw-alias-bg-layer-2));border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);padding:0 5px}
.rc-md :where(h1,h2,h3,h4,h5,h6) code{font:inherit;font-family:var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)}
.rc-md :where(input[type=checkbox]){margin:0 8px 0 0;accent-color:var(--dsw-alias-label-secondary)}
.rc-md>*:first-child,.rc-md p:first-child{margin-top:0!important}
.rc-md>*:last-child,.rc-md p:last-child{margin-bottom:0!important}
.rc-md img{display:block;max-width:100%;height:auto;border-radius:var(--dsw-radius-md)}
.rc-table-scroll{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;margin:16px 0}
.rc-table-scroll table{border-collapse:collapse;width:max-content;max-width:max-content}
.rc-table-scroll th{text-align:start;padding:10px 16px;border-bottom:.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));font-weight:600;max-width:min(30vw,320px);min-width:100px}
.rc-table-scroll td{padding:10px 16px;border-bottom:.5px solid var(--dsw-alias-border-l2);max-width:min(30vw,320px);min-width:100px}
.rc-table-scroll th:first-child,.rc-table-scroll td:first-child{padding-left:0}
.rc-table-scroll td:last-child{padding-right:0}
.rc-src{font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-secondary)}
.rc-src>summary{cursor:pointer;outline-offset:2px;list-style:none}
.rc-src>summary::marker{content:''}
.rc-src>summary::before{content:'▸ ';font-size:10px}
.rc-src[open]>summary::before{content:'▾ '}
.rc-src-item{padding:8px 0 0 12px}
.rc-src-doc{color:var(--dsw-alias-label-primary)}
.rc-src-sim{margin-left:6px}
.rc-src-snip{margin:4px 0 0;padding:6px 10px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);white-space:pre-wrap;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(18px + var(--dsh-content-font-delta-secondary,0px))}
.rc-error{color:var(--dsw-alias-state-error-primary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))}
.rc-warnbox{display:flex;flex-direction:column;gap:2px;margin:0 0 8px;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(18px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-state-warn-primary)}
.rc-empty{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:40px;text-align:center;color:var(--dsw-alias-label-secondary)}
.rc-empty h2{margin:0;font:var(--dsw-font-markdown-base-strong);font-size:calc(var(--dsh-content-font-size,14px) + 2px);color:var(--dsw-alias-label-primary)}
.rc-empty p{margin:0;font:var(--dsw-font-markdown-base);max-width:460px}
.rc-composer{position:relative;z-index:6;flex:0 0 auto;padding:0 24px 16px;background:var(--dsw-alias-bg-base)}
.rc-pickerbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 0}
.rc-chip{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;max-width:340px;padding:4px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rc-chip:hover{background:var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-bg-layer-2))}
.rc-caret{color:var(--dsw-alias-label-secondary);font-size:10px}
/* Popover surface: shell hovercard background, radius and shadow. */
.rc-dropdown{position:relative;display:inline-flex;max-width:100%}
.rc-menu{position:absolute;bottom:calc(100% + 6px);left:0;box-sizing:border-box;min-width:max(320px, 100%);max-width:min(480px, calc(100vw - 40px));max-height:min(420px, 62vh);overflow:auto;overscroll-behavior:contain;padding:6px;background:var(--dsw-alias-bg-overlay);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg, var(--dsw-radius-md));box-shadow:var(--dsw-shadow-lv3);z-index:30}
.rc-item{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.rc-item:hover{background:var(--dsw-alias-bg-layer-2)}
.rc-item[data-on=true]{background:var(--dsw-alias-bg-layer-2)}
.rc-flex{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rc-sub{color:var(--dsw-alias-label-secondary);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px)}
.rc-group{padding:8px 10px 4px;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);color:var(--dsw-alias-label-secondary)}
.rc-menubar{display:flex;gap:6px;padding:2px 4px 6px}
.rc-search{box-sizing:border-box;width:100%;padding:5px 8px;font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);outline:none}
.rc-mini{font:inherit;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);padding:3px 8px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);cursor:pointer}
.rc-mini:hover{background:var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-bg-layer-2))}
.rc-inputwrap{display:flex;align-items:flex-end;gap:8px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1)}
.rc-inputwrap:focus-within{border-color:var(--dsw-alias-brand-primary)}
.rc-inputwrap textarea.rc-input{flex:1;min-height:44px;max-height:220px;resize:none;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;line-height:calc(24px + var(--dsh-content-font-delta,0px))}
.rc-send{flex:0 0 auto;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:999px;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);cursor:pointer}
.rc-send svg{width:17px;height:17px;display:block}
.rc-send:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}
.rc-send:disabled{background:var(--dsw-alias-button-primary-dimmed);color:var(--dsw-alias-label-secondary);cursor:default}
.rc-send.rc-stop{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border:.5px solid var(--dsw-alias-border-l2)}
.rc-page{flex:1;min-height:0;overflow-y:auto;padding:20px 24px 24px}
.rc-row{display:flex;align-items:center;gap:12px;margin-bottom:8px;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1)}
.rc-row-main{flex:1;min-width:0}
.rc-row-title{margin:0 0 2px;font:var(--dsw-font-markdown-base);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rc-row-sub{font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rc-btn{font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));padding:5px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;white-space:nowrap}
.rc-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.rc-btn.rc-primary{background:var(--dsw-alias-button-primary-fill);border-color:transparent;color:var(--dsw-alias-label-primary-foreground)}
.rc-btn.rc-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}
.rc-btn.rc-primary:disabled{background:var(--dsw-alias-button-primary-dimmed);color:var(--dsw-alias-label-secondary)}
.rc-btn.rc-danger{color:var(--dsw-alias-state-error-primary)}
.rc-btn:disabled{opacity:.45;cursor:default}
.rc-settings{display:flex;flex-direction:column;flex:1;min-height:0}
.rc-settings-scroll{display:flex;flex-direction:column;align-items:center;flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;padding:18px 24px 6px}
.rc-settings-bar{position:sticky;bottom:0;z-index:2;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;flex:0 0 auto;padding:10px 24px;border-top:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.rc-dirty{font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);color:var(--dsw-alias-state-warn-primary)}
.rc-iconbtn{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.rc-iconbtn svg{width:17px;height:17px;display:block}
.rc-iconbtn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.rc-iconbtn:disabled{opacity:.4;cursor:default}
.rc-modal-mask{position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:rgba(0,0,0,.32)}
.rc-modal{width:min(420px, calc(100vw - 48px));box-sizing:border-box;padding:20px 22px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-overlay);box-shadow:var(--dsw-shadow-lv3)}
.rc-modal h3{margin:0 0 10px;font:var(--dsw-font-markdown-base-strong);font-size:calc(var(--dsh-content-font-size,14px) + 1px);color:var(--dsw-alias-label-primary)}
.rc-modal-body{margin:0 0 12px;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-primary);word-break:break-word}
.rc-modal-warn{margin:0 0 16px;padding:8px 10px;border-radius:var(--dsw-radius-sm);background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);color:var(--dsw-alias-state-error-primary);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:18px}
.rc-modal-actions{display:flex;justify-content:flex-end;gap:8px}
.rc-btn.rc-danger-solid{background:var(--dsw-alias-state-error-primary);border-color:transparent;color:var(--dsw-alias-label-primary-foreground)}
.rc-btn.rc-danger-solid:hover:not(:disabled){background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 85%, black)}
.rc-conn{margin:0 0 12px;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(18px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-secondary)}
.rc-conn[data-ok=false]{color:var(--dsw-alias-state-warn-primary)}
.rc-sec{width:100%;max-width:720px;margin:0 0 26px}
.rc-sec h3{margin:0 0 4px;font:var(--dsw-font-markdown-base-strong);font-size:calc(var(--dsh-content-font-size,14px) + 1px)}
.rc-desc{margin:0 0 10px;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-secondary)}
.rc-field{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.rc-label{font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))}
.rc-settings input.rc-input,.rc-settings select.rc-select{box-sizing:border-box;width:100%;padding:7px 10px;font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);outline:none}
.rc-settings input.rc-input:focus-visible,.rc-settings select.rc-select:focus-visible,.rc-settings textarea.rc-input:focus-visible{border-color:var(--dsw-alias-brand-primary)}
.rc-settings textarea.rc-input{box-sizing:border-box;width:100%;min-height:96px;padding:8px 10px;line-height:calc(24px + var(--dsh-content-font-delta,0px));resize:vertical;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1)}
.rc-chipbox{display:flex;flex-wrap:wrap;gap:6px}
.rc-dsb{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:18px;cursor:pointer;color:var(--dsw-alias-label-secondary)}
.rc-dsb[data-on=true]{border-color:var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));color:var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));background:var(--dsw-alias-bg-layer-2)}
.rc-note{font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(18px + var(--dsh-content-font-delta-secondary,0px));color:var(--dsw-alias-label-secondary)}
.rc-ok{font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-state-success-primary)}
.rc-switch{display:inline-flex;align-items:center;gap:8px;font-size:var(--dsh-content-font-size-secondary,13px);cursor:pointer}
.rc-switch input{accent-color:var(--dsw-alias-brand-primary)}
.rc-preblock{white-space:pre-wrap;margin:0;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:1.6;color:var(--dsw-alias-label-secondary);font-family:inherit}
`

// ------------------------------------------------------------------ helpers

async function api(path, init = {}) {
  const options = { ...init }
  if (!options.signal) options.signal = AbortSignal.timeout(20000)
  let response
  try {
    response = await fetch(path, options)
  } catch (error) {
    throw new Error(error && error.name === 'TimeoutError' ? `请求超时：${path}` : errorText(error))
  }
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!payload || payload.ok !== true) {
    const reason = (payload && payload.error && payload.error.message) || `HTTP ${response.status}`
    throw new Error(reason)
  }
  return payload.value
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Local dictionary used when the shell's dictionary lacks a key. */
const FALLBACK_DICT = { ...DICT.en, ...DICT.zh }

function pickT(value) {
  const translate = typeof value === 'function' ? value : null
  return (key) => {
    const hit = translate ? translate(key) : key
    if (hit !== undefined && hit !== null && hit !== '' && hit !== key) return hit
    return FALLBACK_DICT[key] || key
  }
}

function modelLabel(route, t) {
  const value = String(route || '')
  if (!value) return t('common.auto')
  if (value.startsWith('ollama:')) return `Ollama · ${value.slice(7)}`
  if (value.startsWith('cloud:')) {
    const rest = value.slice(6)
    const slash = rest.indexOf('/')
    return slash > 0 ? `${rest.slice(0, slash)} · ${rest.slice(slash + 1)}` : rest
  }
  return value
}

function groupSources(sources) {
  const groups = new Map()
  for (const source of sources || []) {
    const key = source.documentId || source.doc
    const hit = groups.get(key)
    if (!hit) {
      groups.set(key, {
        doc: source.doc || '未知文档',
        best: Number(source.similarity || 0),
        count: 1,
        snippets: source.snippet ? [source.snippet] : [],
      })
    } else {
      hit.count += 1
      hit.best = Math.max(hit.best, Number(source.similarity || 0))
      if (source.snippet && !hit.snippets.includes(source.snippet)) hit.snippets.push(source.snippet)
    }
  }
  return [...groups.values()].sort((a, b) => b.best - a.best)
}

/** The conversation currently on screen, so switching away and back resumes it. */
const CONVERSATION_KEY = 'dsh-ragflowchat:current-conversation'

function storeConversation(id) {
  try {
    window.localStorage.setItem(CONVERSATION_KEY, id)
  } catch {
    /* storage may be unavailable; the panel just starts empty */
  }
}

function readStoredConversation() {
  try {
    return window.localStorage.getItem(CONVERSATION_KEY)
  } catch {
    return null
  }
}

function clearStoredConversation() {
  try {
    window.localStorage.removeItem(CONVERSATION_KEY)
  } catch {
    /* ignore */
  }
}

function createConfigWriter(remote) {
  return async function write(patch) {
    const described = await remote.settings.describe()
    if (!described || described.ok !== true) {
      throw new Error((described && described.error && described.error.message) || '无法读取设置')
    }
    const view = described.value.namespaces.find((entry) => entry.ns === NS)
    if (!view) throw new Error('找不到 ragflowchat 设置命名空间')
    const ops = Object.entries(patch).map(([key, value]) => ({ op: 'set', path: [key], value }))
    let written = await remote.settings.mutate(NS, ops, view.revision)
    if (written && written.ok !== true && /conflict|revision/i.test(String((written.error && written.error.message) || ''))) {
      const fresh = await remote.settings.describe()
      const latest = fresh && fresh.ok === true ? fresh.value.namespaces.find((entry) => entry.ns === NS) : null
      if (latest) written = await remote.settings.mutate(NS, ops, latest.revision)
    }
    if (!written || written.ok !== true) {
      throw new Error((written && written.error && written.error.message) || '保存失败')
    }
    return written.value
  }
}

function formFromConfig(config) {
  if (!config) return null
  return {
    ragflowBaseUrl: config.ragflowBaseUrl || '',
    ragflowApiKeyRef: config.ragflowApiKeyRef || 'RAGFLOWCHAT_API_KEY',
    datasetIds: Array.isArray(config.datasetIds) ? config.datasetIds.slice() : [],
    rerankId: config.rerankId || '',
    topK: String(config.topK),
    similarityThreshold: String(config.similarityThreshold),
    keywordsSimilarityWeight: String(config.keywordsSimilarityWeight),
    ollamaBaseUrl: config.ollamaBaseUrl || '',
    ollamaThink: Boolean(config.ollamaThink),
    localBaseUrl: config.localBaseUrl || '',
    localApiKeyRef: config.localApiKeyRef || '',
    localThink: Boolean(config.localThink),
    modelRoute: config.modelRoute || '',
    temperature: String(config.temperature),
    systemPrompt: config.systemPrompt || '',
    historyLimit: String(config.historyLimit),
  }
}

function formToPatch(form) {
  return {
    ragflowBaseUrl: form.ragflowBaseUrl.trim(),
    ragflowApiKeyRef: form.ragflowApiKeyRef.trim() || 'RAGFLOWCHAT_API_KEY',
    datasetIds: form.datasetIds,
    rerankId: form.rerankId,
    topK: Number(form.topK) || 6,
    similarityThreshold: Number(form.similarityThreshold) || 0,
    keywordsSimilarityWeight: Number(form.keywordsSimilarityWeight) || 0,
    ollamaBaseUrl: form.ollamaBaseUrl.trim(),
    ollamaThink: Boolean(form.ollamaThink),
    localBaseUrl: form.localBaseUrl.trim(),
    localApiKeyRef: form.localApiKeyRef.trim(),
    localThink: Boolean(form.localThink),
    modelRoute: form.modelRoute || '',
    temperature: Number(form.temperature) || 0,
    systemPrompt: form.systemPrompt,
    historyLimit: Number(form.historyLimit) || 100,
  }
}

function sameShape(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

// ------------------------------------------------------------------ artwork

function PanelIcon({ size = 18 }) {
  // Same mark as icon.svg, drawn with currentColor so it follows the shell theme.
  return (
    <svg
      width={size} height={size} viewBox="0 0 32 32" fill="none"
      xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"
    >
      <g transform="rotate(-45 16 16)" stroke="currentColor" strokeLinecap="round" fill="none">
        <path d="M6 16h20" strokeWidth="4.4" />
        <path d="M6 22.6h13" strokeWidth="4.4" />
        <path d="M6 9.4h8.2" strokeWidth="4.4" />
      </g>
      <circle cx="9.4" cy="23.4" r="2.5" fill="currentColor" fillOpacity="0.55" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 19V5M12 5l-6 6M12 5l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M10 4h4M7 7l1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12M10 11v6M14 11v6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  )
}

// ------------------------------------------------------------------ markdown

class MarkdownBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="rc-md">
          <p className="rc-note">{this.props.fallbackText}</p>
          <p>{this.props.text}</p>
        </div>
      )
    }
    return this.props.children
  }
}

function MarkdownBody({ text, t }) {
  return (
    <MarkdownBoundary text={text} fallbackText={t('chat.md.failed')}>
      <div className="rc-md">
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
            table: ({ node, ...props }) => (
              <div className="rc-table-scroll">
                <table {...props} />
              </div>
            ),
            img: ({ node, ...props }) => <img {...props} loading="lazy" />,
          }}
        >
          {String(text || '')}
        </Markdown>
      </div>
    </MarkdownBoundary>
  )
}

// ------------------------------------------------------------------ dropdown

function Dropdown({ trigger, children }) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef(null)

  React.useEffect(() => {
    if (!open) return undefined
    function onPointer(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onPointer, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={ref} className="rc-dropdown">
      {trigger(open, () => setOpen(!open))}
      {open ? <div className="rc-menu" role="menu">{children(() => setOpen(false))}</div> : null}
    </div>
  )
}

function knowledgeState(state) {
  const config = (state && state.config) || {}
  const all = (state && state.datasets) || []
  const selected = new Set(config.datasetIds || [])
  const names = all.filter((item) => selected.has(item.id)).map((item) => item.name)
  return { all, selected, names }
}

function KnowledgePicker({ t, state, onToggle }) {
  const [query, setQuery] = React.useState('')
  const { all, selected } = knowledgeState(state)
  const needle = query.trim().toLowerCase()
  const filtered = all.filter((item) => !needle || item.name.toLowerCase().includes(needle))
  return (
    <div>
      <div className="rc-menubar">
        <input
          className="rc-search"
          placeholder={t('chat.kb.search')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="rc-menubar">
        <button type="button" className="rc-mini" onClick={() => onToggle(all.map((item) => item.id))}>{t('chat.kb.all')}</button>
        <button type="button" className="rc-mini" onClick={() => onToggle([])}>{t('chat.kb.clear')}</button>
      </div>
      {state && state.datasetsError
        ? <div className="rc-item" data-on="false"><span className="rc-sub">{state.datasetsError}</span></div>
        : null}
      {filtered.length
        ? filtered.map((item) => (
          <label key={item.id} className="rc-item" data-on={selected.has(item.id) ? 'true' : 'false'}>
            <input
              type="checkbox"
              checked={selected.has(item.id)}
              onChange={() => {
                const next = new Set(selected)
                if (next.has(item.id)) next.delete(item.id)
                else next.add(item.id)
                onToggle([...next])
              }}
            />
            <span className="rc-flex">{item.name}</span>
            <span className="rc-sub">{String(item.documentCount || 0)}</span>
          </label>
        ))
        : <div className="rc-item" data-on="false"><span className="rc-sub">{t('chat.kb.none')}</span></div>}
    </div>
  )
}

function endpointHost(url) {
  try {
    return new URL(url).host
  } catch {
    return String(url || '')
  }
}

function ModelPicker({ t, state, value, onPick }) {
  const ollamaModels = (state && state.ollamaModels) || []
  const localModels = (state && state.localModels) || []
  const localUrl = (state && state.config && state.config.localBaseUrl) || ''
  const providers = (state && state.cloudProviders) || []
  const rows = []
  if (ollamaModels.length) {
    rows.push(<div key="g-ollama" className="rc-group">{t('chat.ollama')}</div>)
    for (const model of ollamaModels) {
      const route = `ollama:${model.name}`
      rows.push(
        <button
          key={route} type="button" className="rc-item" data-on={value === route ? 'true' : 'false'}
          onClick={() => onPick(route)}
        >
          <span className="rc-flex">{model.name}</span>
          <span className="rc-sub">{model.thinking ? `think · ${model.parameterSize || ''}` : (model.parameterSize || '')}</span>
        </button>,
      )
    }
  }
  if (localModels.length) {
    rows.push(<div key="g-local" className="rc-group">{`${t('chat.local')} · ${endpointHost(localUrl)}`}</div>)
    for (const model of localModels) {
      const route = `api:${model.id}`
      rows.push(
        <button
          key={route} type="button" className="rc-item" data-on={value === route ? 'true' : 'false'}
          onClick={() => onPick(route)}
        >
          <span className="rc-flex">{model.name}</span>
          <span className="rc-sub">{model.ownedBy || 'openai-compatible'}</span>
        </button>,
      )
    }
  }
  for (const provider of providers) {
    if (!provider.models || !provider.models.length) continue
    rows.push(<div key={`g-${provider.id}`} className="rc-group">{`${t('chat.cloud')} · ${provider.name}`}</div>)
    for (const model of provider.models) {
      const route = `cloud:${provider.id}/${model.id}`
      rows.push(
        <button
          key={route} type="button" className="rc-item" data-on={value === route ? 'true' : 'false'}
          onClick={() => onPick(route)}
        >
          <span className="rc-flex">{model.name}</span>
          <span className="rc-sub">{provider.id}</span>
        </button>,
      )
    }
  }
  if (!rows.length) rows.push(<div key="empty" className="rc-item" data-on="false"><span className="rc-sub">{t('chat.no.model')}</span></div>)
  return (
    <div>
      <button type="button" className="rc-item" data-on={!value ? 'true' : 'false'} onClick={() => onPick('')}>
        <span className="rc-flex">{t('common.auto')}</span>
        <span className="rc-sub">ollama → local → cloud</span>
      </button>
      {rows}
    </div>
  )
}

function Warnings({ t, state }) {
  if (!(state && state.config)) return null
  const messages = []
  if (!state.keyConfigured) messages.push(t('warn.noKey'))
  if (!(state.config.datasetIds || []).length) messages.push(t('warn.noDataset'))
  const hasModel = ((state.ollamaModels || []).length > 0)
    || ((state.localModels || []).length > 0)
    || (state.cloudProviders || []).some((provider) => (provider.models || []).length > 0)
  if (!hasModel) messages.push(t('warn.noModel'))
  if (!messages.length) return null
  return <div className="rc-warnbox">{messages.map((text, index) => <div key={index}>{text}</div>)}</div>
}

function SourceList({ t, sources }) {
  const groups = groupSources(sources)
  if (!groups.length) return null
  const total = (sources || []).length
  return (
    <details className="rc-src">
      <summary>{`${t('chat.sources')} · ${total} 段 / ${groups.length} 篇`}</summary>
      {groups.map((group, index) => (
        <div key={index} className="rc-src-item">
          <div>
            <span className="rc-src-doc">{`${index + 1}. ${group.doc}`}</span>
            <span className="rc-src-sim">{`相似度 ${group.best.toFixed(2)}${group.count > 1 ? ` · ${group.count} 段` : ''}`}</span>
          </div>
          {group.snippets.map((snippet, snippetIndex) => (
            <div key={snippetIndex} className="rc-src-snip">{snippet}</div>
          ))}
        </div>
      ))}
    </details>
  )
}

// ------------------------------------------------------------------ chat

/**
 * The in-flight turn lives outside the component so switching panels does not
 * cancel it: the request keeps streaming into this object, and returning to the
 * panel re-attaches to whatever is still running (DSH behaves the same way —
 * leaving a conversation does not stop the model).
 */
const live = {
  turn: null,
  conversationId: null,
  abort: null,
  listeners: new Set(),
}

let notifyPending = false

/** Coalesce chunk updates: one render per ~40ms instead of per token. */
function notifyLive() {
  if (notifyPending) return
  notifyPending = true
  setTimeout(() => {
    notifyPending = false
    for (const listener of live.listeners) listener()
  }, 40)
}

function subscribeLive(listener) {
  live.listeners.add(listener)
  return () => {
    live.listeners.delete(listener)
  }
}

function ChatView({ t, state, updateConfig, initial, onConversation }) {
  const [turns, setTurns] = React.useState([])
  const [draft, setDraft] = React.useState('')
  const [conversationId, setConversationId] = React.useState(null)
  const [, bump] = React.useState(0)
  const listRef = React.useRef(null)
  const inputRef = React.useRef(null)
  const stickRef = React.useRef(true)
  const loadedRef = React.useRef(null)
  const mountedRef = React.useRef(true)

  // Re-render whenever the shared live turn changes (including after remount).
  React.useEffect(() => {
    const unsubscribe = subscribeLive(() => bump((value) => value + 1))
    return () => {
      mountedRef.current = false
      unsubscribe()
    }
  }, [])

  // Resumed conversations, plus a still-running turn that belongs to them.
  React.useEffect(() => {
    if (!initial || loadedRef.current === initial.id) return
    loadedRef.current = initial.id
    const next = []
    let pending = null
    for (const message of initial.messages || []) {
      if (message.role === 'user') {
        pending = { id: `u-${next.length}`, question: message.content, answer: '', sources: message.sources || [], model: null }
        next.push(pending)
      } else if (pending) {
        pending.answer = message.content
        pending.model = message.model ? { route: message.model } : null
        // Reopened conversations keep the same cards the live turn showed.
        pending.prompt = message.prompt || null
        pending.usage = message.usage || null
        pending.interrupted = Boolean(message.interrupted)
        pending = null
      }
    }
    if (live.turn && !next.some((turn) => turn.id === live.turn.id)) next.push(live.turn)
    setTurns(next)
    setConversationId(initial.id)
    // A finished live turn is already part of the next render only once.
    if (live.turn && !live.turn.pending) live.turn = null
  }, [initial])

  // Fresh mount without a conversation: still show a turn that is streaming.
  React.useEffect(() => {
    if (initial || !live.turn) return
    setTurns((prev) => (prev.some((turn) => turn.id === live.turn.id) ? prev : [...prev, live.turn]))
  }, [initial])

  React.useEffect(() => {
    const node = listRef.current
    if (!node || !stickRef.current) return
    node.scrollTop = node.scrollHeight
  }, [turns, live.turn && live.turn.answer])

  React.useEffect(() => {
    const node = inputRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(220, node.scrollHeight)}px`
  }, [draft])

  function onScroll() {
    const node = listRef.current
    if (!node) return
    stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80
  }

  const streaming = Boolean(live.turn && live.turn.pending)
  const turnList = live.turn && !turns.some((turn) => turn.id === live.turn.id)
    ? [...turns, live.turn]
    : turns

  function send() {
    const question = draft.trim()
    if (!question || streaming) return
    setDraft('')
    stickRef.current = true
    const turn = {
      id: `t-${Date.now()}`,
      question,
      answer: '',
      reasoning: '',
      sources: [],
      model: null,
      pending: true,
      error: null,
    }
    live.turn = turn
    live.abort = new AbortController()
    setTurns((prev) => [...prev, turn])

    // Kept so deleting the conversation can wait for the partial save.
    live.finished = streamChat({
      body: { question, conversationId },
      signal: live.abort.signal,
      onEvent(event, data) {
        if (event === 'meta') {
          if (data.conversationId && mountedRef.current) setConversationId(data.conversationId)
          turn.sources = data.sources || []
          turn.model = data.model
          turn.prompt = data.prompt
        } else if (event === 'delta') {
          turn.answer += data.text
        } else if (event === 'reasoning') {
          turn.reasoning = (turn.reasoning || '') + data.text
        } else if (event === 'done') {
          turn.pending = false
          turn.elapsedMs = data.elapsedMs
          turn.retrievalMs = data.retrievalMs
          turn.ttftMs = data.ttftMs
          turn.modelMs = data.modelMs
          turn.tokensPerSecond = data.tokensPerSecond
          turn.usage = data.usage
          // Only adopt the id while this turn is still the live one: starting a
          // new chat meanwhile must not re-point the panel at the old conversation.
          if (data.conversationId && live.turn === turn) {
            storeConversation(data.conversationId)
            if (mountedRef.current) setConversationId(data.conversationId)
            if (mountedRef.current && onConversation) onConversation(data.conversationId)
          }
          // History owns the finished turn now.
          if (live.turn === turn) live.turn = null
        } else if (event === 'error') {
          turn.pending = false
          turn.error = data.message
          if (live.turn === turn) live.turn = null
        }
        notifyLive()
      },
    }).catch((error) => {
      const stopped = error && error.name === 'AbortError'
      turn.pending = false
      turn.error = stopped ? t('chat.stop.done') : errorText(error)
      if (live.turn === turn) live.turn = null
      notifyLive()
    }).finally(() => {
      live.abort = null
      live.finished = null
      // A stream that ends without done/error (proxy cut, non-SSE reply) must
      // not leave the composer stuck in "generating".
      if (turn.pending) {
        turn.pending = false
        if (!turn.error) turn.error = t('chat.stop.done')
        if (live.turn === turn) live.turn = null
      }
      notifyLive()
    })
  }

  function stop() {
    if (live.abort) live.abort.abort()
  }

  function newChat() {
    setTurns([])
    setConversationId(null)
    setDraft('')
    stickRef.current = true
    clearStoredConversation()
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) {
      event.preventDefault()
      send()
    }
  }

  const selectedRoute = (state && state.config && state.config.modelRoute) || ''
  const localRoute = selectedRoute.startsWith('api:')
  const targetOllama = selectedRoute.startsWith('ollama:') ? selectedRoute.slice(7) : ''
  const targetModel = targetOllama ? ((state && state.ollamaModels) || []).find((model) => model.name === targetOllama) : null
  // The local channel cannot advertise a thinking capability, so the toggle is
  // always offered there: `reasoning_effort: none` is a no-op for models that do
  // not think, and it is the only field both LM Studio and llama.cpp honour.
  const thinkingCapable = localRoute || Boolean(targetModel && targetModel.thinking)
  const thinkOn = localRoute
    ? Boolean(state && state.config && state.config.localThink)
    : Boolean(state && state.config && state.config.ollamaThink)
  const toggleThink = () => updateConfig(localRoute ? { localThink: !thinkOn } : { ollamaThink: !thinkOn })
  const { names, selected } = knowledgeState(state)
  const kbLabel = selected.size
    ? `${t('chat.kb')}（${names.slice(0, 2).join('、')}${names.length > 2 ? ` +${names.length - 2}` : ''}）`
    : t('chat.kb.none')

  return (
    <div className="rc-body">
      <div className="rc-msgs" ref={listRef} onScroll={onScroll}>
        {turnList.length
          ? turnList.map((turn) => (
            <div key={turn.id} className="rc-turn">
              <div className="rc-user">{turn.question}</div>
              <div className="rc-assistant">
                <div className="rc-meta">
                  <span>{modelLabel(turn.model && turn.model.route, t)}</span>
                  {turn.model && (turn.model.kind === 'ollama' || turn.model.kind === 'local') && turn.model.thinking
                    ? <span className="rc-badge">{turn.model.think ? t('chat.think.on') : t('chat.think.off')}</span>
                    : null}
                  {turn.pending ? <span>{turn.answer ? t('chat.generating') : t('chat.thinking')}</span> : null}
                  {turn.interrupted ? <span className="rc-badge">{t('chat.interrupted')}</span> : null}
                  {turn.usage && turn.usage.inputTokens ? <span>{`${t('chat.usage.prompt')} ${turn.usage.inputTokens} tok`}</span> : null}
                  {turn.retrievalMs ? <span>{`${t('chat.timing.retrieval')} ${(turn.retrievalMs / 1000).toFixed(1)}s`}</span> : null}
                  {turn.ttftMs ? <span>{`${t('chat.timing.ttft')} ${(turn.ttftMs / 1000).toFixed(1)}s`}</span> : null}
                  {turn.tokensPerSecond
                    ? <span>{`${turn.tokensPerSecond} ${t('chat.usage.speed')}`}</span>
                    : null}
                  {turn.elapsedMs ? <span>{`${(turn.elapsedMs / 1000).toFixed(1)}s`}</span> : null}
                </div>
                {turn.reasoning
                  ? (
                    <details className="rc-src">
                      <summary>{t('chat.reasoning')}</summary>
                      <div className="rc-src-snip">{turn.reasoning}</div>
                    </details>
                  )
                  : null}
                {turn.answer ? <MarkdownBody text={turn.answer} t={t} /> : null}
                {turn.pending && !turn.answer ? <div className="rc-meta">…</div> : null}
                <SourceList t={t} sources={turn.sources} />
                {turn.prompt
                  ? (
                    <details className="rc-src">
                      <summary>{t('chat.prompt')}</summary>
                      <pre className="rc-src-snip" style={{ marginTop: '6px' }}>
                        {[
                          `model: ${turn.model && turn.model.route ? turn.model.route : '-'}`,
                          `think: ${turn.model && turn.model.think === true ? 'true' : turn.model && turn.model.think === false ? 'false' : '—'}`,
                          '',
                          '[system]',
                          (turn.prompt.system || '—'),
                          '',
                          '[user]',
                          (turn.prompt.user || '—'),
                        ].join('\n')}
                      </pre>
                    </details>
                  )
                  : null}
                {turn.error ? <div className="rc-error">{turn.error}</div> : null}
              </div>
            </div>
          ))
          : (
            <div className="rc-empty">
              <PanelIcon size={32} />
              <h2>{t('chat.empty.title')}</h2>
              <p>{t('chat.empty.body')}</p>
              <Warnings t={t} state={state} />
            </div>
          )}
      </div>

      <div className="rc-composer">
        <Warnings t={t} state={state} />
        <div className="rc-pickerbar">
          <Dropdown
            trigger={(open, toggle) => (
              <button type="button" className="rc-chip" onClick={toggle} aria-expanded={open}>
                <span>{kbLabel}</span>
                <span className="rc-caret">▾</span>
              </button>
            )}
          >
            {() => <KnowledgePicker t={t} state={state} onToggle={(ids) => updateConfig({ datasetIds: ids })} />}
          </Dropdown>
          <Dropdown
            trigger={(open, toggle) => (
              <button type="button" className="rc-chip" onClick={toggle} aria-expanded={open}>
                <span>{modelLabel(selectedRoute, t)}</span>
                <span className="rc-caret">▾</span>
              </button>
            )}
          >
            {(close) => (
              <ModelPicker
                t={t} state={state} value={selectedRoute}
                onPick={(route) => { updateConfig({ modelRoute: route }); close() }}
              />
            )}
          </Dropdown>
          {thinkingCapable
            ? (
              <button
                type="button" className="rc-chip" title={t('settings.ollama.think.desc')}
                onClick={toggleThink}
              >
                {thinkOn ? t('chat.think.on') : t('chat.think.off')}
              </button>
            )
            : null}
        </div>
        <div className="rc-inputwrap">
          <textarea
            ref={inputRef}
            className="rc-input"
            placeholder={t('chat.placeholder')}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
          />
          {streaming
            ? <button type="button" className="rc-send rc-stop" title={t('chat.stop')} aria-label={t('chat.stop')} onClick={stop}><StopIcon /></button>
            : <button type="button" className="rc-send" title={t('chat.send')} aria-label={t('chat.send')} disabled={!draft.trim()} onClick={send}><SendIcon /></button>}
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ history

function HistoryView({ t, onOpen, version, onDeleted, onCleared }) {
  const [sessions, setSessions] = React.useState(null)
  const [error, setError] = React.useState(null)
  const [busy, setBusy] = React.useState(false)
  const [file, setFile] = React.useState('')
  const [editingId, setEditingId] = React.useState(null)
  const [editingTitle, setEditingTitle] = React.useState('')
  const [confirmId, setConfirmId] = React.useState(null)
  const [confirmClear, setConfirmClear] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const value = await api('/ragflowchat/history')
      setSessions(value.sessions || [])
      setFile(value.file || '')
      setError(null)
    } catch (failure) {
      setError(errorText(failure))
    }
  }, [])

  React.useEffect(() => { void load() }, [load, version])

  async function mutate(action, extra) {
    setBusy(true)
    try {
      await api('/ragflowchat/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      await load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  function commitRename() {
    const id = editingId
    const title = editingTitle.trim()
    setEditingId(null)
    if (!id || !title) return
    void mutate('rename', { id, title })
  }

  const count = sessions ? sessions.length : 0

  function renderRow(session) {
    const editing = editingId === session.id
    const confirming = confirmId === session.id
    return (
      <div key={session.id} className="rc-row">
        <div className="rc-row-main">
          {editing
            ? (
              <input
                className="rc-input"
                value={editingTitle}
                autoFocus
                onChange={(event) => setEditingTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitRename()
                  if (event.key === 'Escape') setEditingId(null)
                }}
              />
            )
            : <div className="rc-row-title">{session.title}</div>}
          <div className="rc-row-sub">
            {[
              new Date(session.updatedAt).toLocaleString(),
              `${session.messageCount} ${t('history.messages')}`,
              session.model ? modelLabel(session.model, t) : '',
              (session.kb || []).join('、'),
            ].filter(Boolean).join(' · ')}
          </div>
        </div>
        {editing
          ? (
            <>
              <button type="button" className="rc-btn rc-primary" disabled={busy} onClick={commitRename}>{t('common.save')}</button>
              <button type="button" className="rc-btn" onClick={() => setEditingId(null)}>{t('common.cancel')}</button>
            </>
          )
          : confirming
            ? (
              <>
                <button
                  type="button" className="rc-btn rc-danger" disabled={busy}
                  onClick={() => {
            setConfirmId(null)
            void mutate('delete', { id: session.id }).then(() => { if (onDeleted) onDeleted(session.id) })
          }}
                >
                  {t('common.delete')}
                </button>
                <button type="button" className="rc-btn" onClick={() => setConfirmId(null)}>{t('common.cancel')}</button>
              </>
            )
            : (
              <>
                <button type="button" className="rc-btn" onClick={() => onOpen(session.id)}>{t('common.open')}</button>
                <button type="button" className="rc-btn" onClick={() => { setConfirmId(null); setEditingId(session.id); setEditingTitle(session.title) }}>{t('history.rename')}</button>
                <button
                  type="button" className="rc-btn"
                  onClick={() => download(`/ragflowchat/export?id=${encodeURIComponent(session.id)}&format=md`, `ragflowchat-${session.id}.md`, setError)}
                >
                  {`${t('common.export')} MD`}
                </button>
                <button
                  type="button" className="rc-btn"
                  onClick={() => download(`/ragflowchat/export?id=${encodeURIComponent(session.id)}&format=json`, `ragflowchat-${session.id}.json`, setError)}
                >
                  JSON
                </button>
                <button type="button" className="rc-btn rc-danger" onClick={() => setConfirmId(session.id)}>{t('common.delete')}</button>
              </>
            )}
      </div>
    )
  }

  return (
    <div className="rc-body">
      <div className="rc-pickerbar" style={{ padding: '10px 24px', borderBottom: '.5px solid var(--dsw-alias-border-l1)' }}>
        <strong style={{ font: 'var(--dsw-font-markdown-base-strong)' }}>{t('history.title')}</strong>
        <span className="rc-note">{`${count} ${t('history.count')}`}</span>
        <span className="rc-spacer" />
        <button type="button" className="rc-btn" onClick={() => void load()}>{t('common.refresh')}</button>
        <button
          type="button" className="rc-btn" disabled={!count}
          onClick={() => download('/ragflowchat/export?format=md', 'ragflowchat-all.md', setError)}
        >
          {`${t('history.export.all')} MD`}
        </button>
        <button
          type="button" className="rc-btn" disabled={!count}
          onClick={() => download('/ragflowchat/export?format=json', 'ragflowchat-all.json', setError)}
        >
          {`${t('history.export.all')} JSON`}
        </button>
        {confirmClear
          ? (
            <>
              <button
                type="button" className="rc-btn rc-danger" disabled={busy} title={t('history.clear.confirm')}
                onClick={() => {
              setConfirmClear(false)
              void mutate('clear', {}).then(() => { if (onCleared) onCleared() })
            }}
              >
                {t('history.clear')}
              </button>
              <button type="button" className="rc-btn" onClick={() => setConfirmClear(false)}>{t('common.cancel')}</button>
            </>
          )
          : (
            <button type="button" className="rc-btn rc-danger" disabled={!count || busy} onClick={() => setConfirmClear(true)}>
              {t('history.clear')}
            </button>
          )}
      </div>
      <div className="rc-page">
        {error ? <div className="rc-error">{error}</div> : null}
        {file ? <div className="rc-note" style={{ marginBottom: '12px' }}>{`${t('history.file')}：${file}`}</div> : null}
        {sessions === null
          ? <div className="rc-note">{t('common.loading')}</div>
          : sessions.length === 0
            ? <div className="rc-note">{t('history.empty')}</div>
            : sessions.map(renderRow)}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ settings

function SettingsView({ t, state, reload, remote }) {
  const [form, setForm] = React.useState(() => formFromConfig(state && state.config))
  const [base, setBase] = React.useState(() => formFromConfig(state && state.config))
  const [keyValue, setKeyValue] = React.useState('')
  const [status, setStatus] = React.useState(null)
  const [saving, setSaving] = React.useState(false)
  const [reloading, setReloading] = React.useState(false)
  const writeRef = React.useRef(null)
  if (!writeRef.current && remote) writeRef.current = createConfigWriter(remote)

  const formRef = React.useRef(form)
  formRef.current = form
  const baseRef = React.useRef(base)
  baseRef.current = base

  // Adopt server values only when the form has no pending edits, so a reload
  // (chat chip change, another section, refresh) never discards typing.
  React.useEffect(() => {
    const next = formFromConfig(state && state.config)
    if (!next) return
    const previous = baseRef.current
    if (!previous) {
      setBase(next)
      setForm(next)
      return
    }
    if (sameShape(next, previous)) return
    const untouched = sameShape(formRef.current, previous)
    if (untouched) setForm(next)
    setBase(next)
  }, [state])

  const dirty = Boolean(base) && !sameShape(form, base)

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function save() {
    if (!writeRef.current || saving) return
    const snapshot = formToPatch(form)
    setSaving(true)
    setStatus({ kind: 'busy', text: t('settings.saving') })
    try {
      try {
        await writeRef.current(snapshot)
      } catch (first) {
        if (!/conflict|revision/i.test(errorText(first))) throw first
        // Another surface wrote meanwhile: describe() inside the writer already
        // re-reads the revision, so one retry converges instead of failing.
        await writeRef.current(snapshot)
      }
      const nextKey = keyValue.trim()
      if (nextKey) {
        const saved = await remote.credentials.set(snapshot.ragflowApiKeyRef, nextKey)
        if (!saved || saved.ok !== true) {
          throw new Error((saved && saved.error && saved.error.message) || '保存 API Key 失败')
        }
        setKeyValue('')
      }
      const adopted = formFromConfig({ ...(state && state.config), ...snapshot })
      setBase(adopted)
      setForm(adopted)
      setStatus({ kind: 'ok', text: `${t('settings.saved')} · ${new Date().toLocaleTimeString()}` })
      // Refresh read-only catalogues in the background; never block the button.
      if (reload) void reload(true).catch(() => {})
    } catch (failure) {
      setStatus({ kind: 'error', text: errorText(failure) })
    } finally {
      setSaving(false)
    }
  }

  async function reread() {
    if (!reload || reloading) return
    setReloading(true)
    setStatus({ kind: 'busy', text: t('settings.reloading') })
    try {
      await reload(true)
      setStatus({ kind: 'ok', text: t('settings.connected') })
    } catch (failure) {
      setStatus({ kind: 'error', text: errorText(failure) })
    } finally {
      setReloading(false)
    }
  }

  if (!form) return <div className="rc-page"><div className="rc-note">{t('common.loading')}</div></div>

  const datasets = (state && state.datasets) || []
  const selected = new Set(form.datasetIds || [])
  const rerankModels = (state && state.rerankModels) || []
  const ollamaModels = (state && state.ollamaModels) || []
  const localModels = (state && state.localModels) || []
  const cloudProviders = (state && state.cloudProviders) || []
  const groups = [
    ...(ollamaModels.length
      ? [{ label: t('chat.ollama'), models: ollamaModels.map((model) => ({ id: `ollama:${model.name}`, name: model.name })) }]
      : []),
    ...(localModels.length
      ? [{ label: t('chat.local'), models: localModels.map((model) => ({ id: `api:${model.id}`, name: model.name })) }]
      : []),
    ...cloudProviders
      .filter((provider) => (provider.models || []).length)
      .map((provider) => ({
        label: `${t('chat.cloud')} · ${provider.name}`,
        models: provider.models.map((model) => ({ id: `cloud:${provider.id}/${model.id}`, name: model.name })),
      })),
  ]

  const ms = (value) => (typeof value === 'number' ? ` ${(value / 1000).toFixed(1)}s` : '')
  const timings = (state && state.timings) || {}
  const connParts = []
  if (state && state.keyConfigured) connParts.push(`RAGFlow ${datasets.length} 个知识库${ms(timings.datasets)}`)
  if (ollamaModels.length) connParts.push(`Ollama ${ollamaModels.length} 个模型${ms(timings.ollama)}`)
  if (localModels.length) connParts.push(`本地 API ${localModels.length} 个模型${ms(timings.local)}`)
  if (cloudProviders.length) connParts.push(`云端 ${cloudProviders.length} 个提供方${ms(timings.cloud)}`)
  if (state && state.cached) connParts.push(t('settings.conn.cached'))
  const connErrors = [state && state.datasetsError, state && state.rerankError, state && state.ollamaError, state && state.localError, state && state.cloudError].filter(Boolean)

  return (
    <div className="rc-settings">
      <div className="rc-settings-scroll">
        <div className="rc-sec">
          <h3>{t('settings.ragflow')}</h3>
          <p className="rc-desc">{t('settings.intro')}</p>
          <p className="rc-conn" data-ok={connErrors.length ? 'false' : 'true'}>
            {connErrors.length ? connErrors.join(' · ') : (connParts.length ? connParts.join(' · ') : t('settings.notConnected'))}
          </p>
          <div className="rc-field">
            <div className="rc-label">{t('settings.baseUrl')}</div>
            <input className="rc-input" value={form.ragflowBaseUrl} onChange={(event) => set('ragflowBaseUrl', event.target.value)} />
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.apiKey')}</div>
            <div className="rc-note">
              {`${state && state.keyConfigured ? t('settings.apiKey.set') : t('settings.apiKey.unset')} · ${form.ragflowApiKeyRef}`}
            </div>
            <input
              className="rc-input" type="password" value={keyValue}
              placeholder={t('settings.apiKey.placeholder')}
              onChange={(event) => setKeyValue(event.target.value)}
            />
          </div>
          <div className="rc-field">
            <div className="rc-label">{`${t('settings.datasets')}（${form.datasetIds.length}）`}</div>
            <div className="rc-chipbox">
              {datasets.length
                ? datasets.map((item) => (
                  <label key={item.id} className="rc-dsb" data-on={selected.has(item.id) ? 'true' : 'false'}>
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      onChange={() => {
                        const next = new Set(selected)
                        if (next.has(item.id)) next.delete(item.id)
                        else next.add(item.id)
                        set('datasetIds', [...next])
                      }}
                    />
                    {item.name}
                  </label>
                ))
                : <span className="rc-note">{t('chat.kb.none')}</span>}
            </div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.rerank')}</div>
            <select className="rc-select" value={form.rerankId} onChange={(event) => set('rerankId', event.target.value)}>
              <option value="">{t('settings.rerank.none')}</option>
              {rerankModels.map((model) => (
                <option key={model.id} value={model.id}>{`${model.name} · ${model.provider || ''}`}</option>
              ))}
              {form.rerankId && !rerankModels.some((model) => model.id === form.rerankId)
                ? <option value={form.rerankId}>{`${form.rerankId}（当前）`}</option>
                : null}
            </select>
            <div className="rc-note">{t('settings.rerank.desc')}</div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.topK')}</div>
            <input className="rc-input" type="number" min="1" max="50" value={form.topK} onChange={(event) => set('topK', event.target.value)} />
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.threshold')}</div>
            <input
              className="rc-input" type="number" min="0" max="1" step="0.05" value={form.similarityThreshold}
              onChange={(event) => set('similarityThreshold', event.target.value)}
            />
            <div className="rc-note">0–1；提高更严格，降低召回更多</div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.keywordWeight')}</div>
            <input
              className="rc-input" type="number" min="0" max="1" step="0.05" value={form.keywordsSimilarityWeight}
              onChange={(event) => set('keywordsSimilarityWeight', event.target.value)}
            />
            <div className="rc-note">全文权重；向量权重 = 1 − 该值</div>
          </div>
        </div>

        <div className="rc-sec">
          <h3>{t('settings.ollama')}</h3>
          <p className="rc-desc">{t('settings.ollama.desc')}</p>
          <div className="rc-field">
            <div className="rc-label">{t('settings.ollama.url')}</div>
            <input className="rc-input" value={form.ollamaBaseUrl} onChange={(event) => set('ollamaBaseUrl', event.target.value)} />
          </div>
          <div className="rc-field">
            <div className="rc-label">{`${t('settings.ollama.models')}（${ollamaModels.length}）`}</div>
            <div className="rc-chipbox">
              {ollamaModels.map((model) => (
                <span
                  key={model.name} className="rc-dsb"
                  data-on={form.modelRoute === `ollama:${model.name}` ? 'true' : 'false'}
                >
                  {`${model.name}${model.thinking ? ' · think' : ''}`}
                </span>
              ))}
            </div>
          </div>
          <div className="rc-field">
            <label className="rc-switch">
              <input
                type="checkbox" checked={form.ollamaThink}
                onChange={(event) => set('ollamaThink', event.target.checked)}
              />
              {t('settings.ollama.think')}
            </label>
            <div className="rc-note">{t('settings.ollama.think.desc')}</div>
          </div>
        </div>

        <div className="rc-sec">
          <h3>{t('settings.local')}</h3>
          <p className="rc-desc">{t('settings.local.desc')}</p>
          <div className="rc-field">
            <div className="rc-label">{t('settings.local.url')}</div>
            <input
              className="rc-input" value={form.localBaseUrl} placeholder="http://127.0.0.1:1234/v1"
              onChange={(event) => set('localBaseUrl', event.target.value)}
            />
            <div className="rc-note">{t('settings.local.url.hint')}</div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.local.keyRef')}</div>
            <input
              className="rc-input" value={form.localApiKeyRef} placeholder="LOCAL_API_KEY"
              onChange={(event) => set('localApiKeyRef', event.target.value)}
            />
            <div className="rc-note">{t('settings.local.keyRef.desc')}</div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{`${t('settings.local.models')}（${localModels.length}）`}</div>
            <div className="rc-chipbox">
              {localModels.length
                ? localModels.map((model) => (
                  <button
                    key={model.id} type="button" className="rc-dsb"
                    style={{ background: 'transparent', font: 'inherit' }}
                    data-on={form.modelRoute === `api:${model.id}` ? 'true' : 'false'}
                    onClick={() => set('modelRoute', `api:${model.id}`)}
                  >
                    {model.name}
                  </button>
                ))
                : <span className="rc-note">{t('settings.local.empty')}</span>}
            </div>
            {state && state.localError ? <div className="rc-note">{state.localError}</div> : null}
          </div>
          <div className="rc-field">
            <label className="rc-switch">
              <input
                type="checkbox" checked={form.localThink}
                onChange={(event) => set('localThink', event.target.checked)}
              />
              {t('settings.local.think')}
            </label>
            <div className="rc-note">{t('settings.local.think.desc')}</div>
          </div>
        </div>

        <div className="rc-sec">
          <h3>{t('settings.model')}</h3>
          <p className="rc-desc">{t('settings.model.desc')}</p>
          <div className="rc-field">
            <div className="rc-label">{t('settings.model.route')}</div>
            <select className="rc-select" value={form.modelRoute} onChange={(event) => set('modelRoute', event.target.value)}>
              <option value="">{t('common.auto')}</option>
              {groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.temperature')}</div>
            <input
              className="rc-input" type="number" min="0" max="2" step="0.1" value={form.temperature}
              onChange={(event) => set('temperature', event.target.value)}
            />
            <div className="rc-note">{t('settings.temperature.desc')}</div>
          </div>
        </div>

        <div className="rc-sec">
          <h3>{t('settings.prompt')}</h3>
          <p className="rc-desc">{t('settings.prompt.desc')}</p>
          <div className="rc-field">
            <div className="rc-label">{t('settings.prompt.system')}</div>
            <textarea
              className="rc-input" rows={4} value={form.systemPrompt}
              onChange={(event) => set('systemPrompt', event.target.value)}
            />
            <div>
              <button
                type="button" className="rc-mini"
                onClick={() => set('systemPrompt', (state && state.prompts && state.prompts.default) || '')}
              >
                {t('settings.prompt.reset')}
              </button>
            </div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.prompt.user')}</div>
            <pre className="rc-preblock">{(state && state.prompts && state.prompts.userTemplate) || ''}</pre>
          </div>
        </div>

        <div className="rc-sec">
          <h3>{t('settings.history')}</h3>
          <div className="rc-field">
            <div className="rc-label">{t('history.file')}</div>
            <div className="rc-note">{(state && state.historyFile) || ''}</div>
          </div>
          <div className="rc-field">
            <div className="rc-label">{t('settings.history.limit')}</div>
            <input
              className="rc-input" type="number" min="1" max="2000" value={form.historyLimit}
              onChange={(event) => set('historyLimit', event.target.value)}
            />
          </div>
          <p className="rc-note" style={{ marginTop: '8px' }}>{t('settings.auth.note')}</p>
        </div>
      </div>

      <div className="rc-settings-bar">
        <button
          type="button" className="rc-btn rc-primary"
          disabled={saving || (!dirty && !keyValue.trim())}
          onClick={() => void save()}
        >
          {saving ? t('settings.saving') : t('common.save')}
        </button>
        <button
          type="button" className="rc-btn" title={t('settings.check.title')}
          disabled={saving || reloading} onClick={() => void reread()}
        >
          {reloading ? t('settings.reloading') : t('settings.check')}
        </button>
        {dirty && !saving ? <span className="rc-dirty">{t('settings.dirty')}</span> : null}
        {status
          ? (
            <span className={status.kind === 'error' ? 'rc-error' : status.kind === 'busy' ? 'rc-note' : 'rc-ok'}>
              {status.text}
            </span>
          )
          : null}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ styles

/**
 * Insert the stylesheet once per page. Rendering a <style> element inside the
 * panel re-parsed the whole sheet and forced a style recalculation every time
 * the shell switched back to this panel.
 */
function ensureStyle() {
  if (typeof document === 'undefined' || !document.head) return () => {}
  const existing = document.getElementById('dsh-ragflowchat-style')
  if (existing) return () => {}
  const node = document.createElement('style')
  node.id = 'dsh-ragflowchat-style'
  node.textContent = STYLE
  document.head.appendChild(node)
  return () => {
    node.remove()
  }
}

function ConfirmDialog({ t, title, body, busy, onCancel, onConfirm }) {
  React.useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onCancel])

  return (
    <div
      className="rc-modal-mask" role="presentation"
      onClick={(event) => { if (event.target === event.currentTarget) onCancel() }}
    >
      <div className="rc-modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        {body ? <p className="rc-modal-body">{body}</p> : null}
        <p className="rc-modal-warn">{t('chat.delete.warn')}</p>
        <div className="rc-modal-actions">
          <button type="button" className="rc-btn" onClick={onCancel}>{t('common.cancel')}</button>
          <button type="button" className="rc-btn rc-danger-solid" disabled={busy} onClick={onConfirm}>
            {busy ? t('chat.delete.busy') : t('chat.delete.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ panel

function Panel({ t, remote }) {
  const [tab, setTab] = React.useState('chat')
  const [state, setState] = React.useState(null)
  const [error, setError] = React.useState(null)
  const [session, setSession] = React.useState(null)
  const [chatKey, setChatKey] = React.useState(0)
  const [historyMounted, setHistoryMounted] = React.useState(false)
  const [historyVersion, setHistoryVersion] = React.useState(0)
  const [currentId, setCurrentId] = React.useState(null)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const panelRef = React.useRef(null)

  // Definite panel height: the transcript must scroll whatever box the shell
  // gives this entry.
  React.useEffect(() => {
    function fit() {
      const node = panelRef.current
      if (!node) return
      const available = Math.round(window.innerHeight - node.getBoundingClientRect().top)
      node.style.height = available > 240 ? `${available}px` : ''
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const reload = React.useCallback(async (force) => {
    try {
      const value = await api(`/ragflowchat/state${force ? '?fresh=1' : ''}`)
      setState(value)
      setError(null)
      return value
    } catch (failure) {
      setError(errorText(failure))
      throw failure
    }
  }, [])

  React.useEffect(() => { void reload(false).catch(() => {}) }, [reload])

  // Reopening the panel resumes the conversation that was on screen; without
  // this the transcript vanished whenever the shell switched to a Session.
  React.useEffect(() => {
    const last = readStoredConversation()
    if (!last) return
    let cancelled = false
    api(`/ragflowchat/history?id=${encodeURIComponent(last)}`)
      .then((value) => {
        if (cancelled) return
        if (!value.session) {
          clearStoredConversation()
          return
        }
        setSession(value.session)
        setCurrentId(value.session.id)
        setChatKey((prev) => prev + 1)
      })
      .catch(() => { clearStoredConversation() })
    return () => { cancelled = true }
  }, [])

  function rememberConversation(id) {
    storeConversation(id)
    setCurrentId(id)
    setHistoryVersion((prev) => prev + 1)
  }

  /** Drop the conversation on screen: used by delete and by clearing history. */
  function forgetCurrent() {
    clearStoredConversation()
    setSession(null)
    setCurrentId(null)
    setChatKey((prev) => prev + 1)
    setTab('chat')
  }

  async function deleteCurrent() {
    setDeleting(true)
    try {
      // Stop a running answer and let its partial save land before deleting,
      // otherwise the append recreates the conversation after the delete.
      if (live.abort) live.abort.abort()
      if (live.finished) await live.finished.catch(() => {})
      if (currentId) {
        await api('/ragflowchat/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', id: currentId }),
        })
      }
      forgetCurrent()
      setHistoryVersion((prev) => prev + 1)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  const updateConfig = React.useCallback(async (patch) => {
    if (!remote) return
    setState((prev) => (prev ? { ...prev, config: { ...prev.config, ...patch } } : prev))
    try {
      await createConfigWriter(remote)(patch)
      setError(null)
    } catch (failure) {
      setError(errorText(failure))
    }
    void reload(true).catch(() => {})
  }, [remote, reload])

  const openSession = React.useCallback(async (id) => {
    try {
      const value = await api(`/ragflowchat/history?id=${encodeURIComponent(id)}`)
      setSession(value.session)
      storeConversation(id)
      setCurrentId(id)
      setChatKey((prev) => prev + 1)
      setTab('chat')
    } catch (failure) {
      setError(errorText(failure))
    }
  }, [])

  function openTab(key) {
    if (key === 'history') setHistoryMounted(true)
    setTab(key)
  }

  function newChat() {
    if (live.abort) live.abort.abort()
    live.turn = null
    clearStoredConversation()
    setSession(null)
    setCurrentId(null)
    setChatKey((prev) => prev + 1)
    setTab('chat')
  }

  return (
    <div className="rc-panel" ref={panelRef} data-fit="viewport">
      <div className="rc-head">
        <div className="rc-brand"><PanelIcon size={18} />{t('panel.title')}</div>
        <div className="rc-tabs" role="tablist">
          {['chat', 'history', 'settings'].map((key) => (
            <button
              key={key} type="button" className="rc-tab" role="tab"
              data-on={tab === key ? 'true' : 'false'} aria-selected={tab === key}
              onClick={() => openTab(key)}
            >
              {t(`tab.${key}`)}
            </button>
          ))}
        </div>
        <span className="rc-spacer" />
        {error ? <span className="rc-error">{error}</span> : null}
        <button
          type="button" className="rc-iconbtn"
          title={currentId ? t('chat.delete') : t('chat.delete.none')}
          aria-label={t('chat.delete')}
          disabled={!currentId || deleting}
          onClick={() => setConfirmDelete(true)}
        >
          <TrashIcon />
        </button>
        <button type="button" className="rc-btn" onClick={newChat}>{t('chat.new')}</button>
      </div>

      <div className="rc-view" data-hidden={tab === 'chat' ? 'false' : 'true'}>
        <ChatView
          key={chatKey} t={t} state={state}
          updateConfig={updateConfig} initial={session}
          onConversation={rememberConversation}
        />
      </div>
      <div className="rc-view" data-hidden={tab === 'history' ? 'false' : 'true'}>
        {historyMounted
          ? (
            <HistoryView
              t={t} onOpen={openSession} version={historyVersion}
              onDeleted={(id) => { if (id === currentId) forgetCurrent() }}
              onCleared={() => { forgetCurrent(); setHistoryVersion((prev) => prev + 1) }}
            />
          )
          : null}
      </div>
      <div className="rc-view" data-hidden={tab === 'settings' ? 'false' : 'true'}>
        <SettingsView t={t} state={state} reload={reload} remote={remote} />
      </div>

      {confirmDelete
        ? (
          <ConfirmDialog
            t={t}
            title={t('chat.delete.title')}
            body={t('chat.delete.body').replace('%s', (session && session.title) || (live.turn && live.turn.question) || '')}
            busy={deleting}
            onCancel={() => { if (!deleting) setConfirmDelete(false) }}
            onConfirm={() => { void deleteCurrent() }}
          />
        )
        : null}
    </div>
  )
}

// ------------------------------------------------------------------ transport

async function streamChat({ body, signal, onEvent }) {
  const response = await fetch('/ragflowchat/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '')
    throw new Error(text.slice(0, 300) || `HTTP ${response.status}`)
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let split = buffer.indexOf('\n\n')
    while (split >= 0) {
      const block = buffer.slice(0, split)
      buffer = buffer.slice(split + 2)
      let event = 'message'
      let data = ''
      for (const line of block.split('\n')) {
        if (line.startsWith('event: ')) event = line.slice(7).trim()
        else if (line.startsWith('data: ')) data += line.slice(6)
      }
      if (data) {
        let payload
        try {
          payload = JSON.parse(data)
        } catch {
          payload = null
        }
        if (payload) onEvent(event, payload)
      }
      split = buffer.indexOf('\n\n')
    }
  }
}

function download(path, filename, onError) {
  fetch(path)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.blob()
    })
    .then((blob) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    })
    .catch((error) => { if (onError) onError(errorText(error)) })
}

// ------------------------------------------------------------------ plugin

const plugin = {
  inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.credentials'],
  apply(ctx) {
    ctx.effect(() => ensureStyle(), 'ragflowchat: stylesheet')
    const bound = ctx.locale && typeof ctx.locale.bind === 'function'
      ? ctx.locale.bind(LOCALE_NS)
      : (key) => key
    const translate = (key) => {
      const hit = bound(key)
      return hit === key || hit === undefined || hit === null ? (FALLBACK_DICT[key] || key) : hit
    }
    if (ctx.locale && typeof ctx.locale.register === 'function') {
      ctx.effect(() => {
        try {
          return ctx.locale.register(LOCALE_NS, { zh: DICT.zh, en: DICT.en })
        } catch {
          const disposers = []
          try { disposers.push(ctx.locale.register(LOCALE_NS, 'zh', DICT.zh)) } catch { /* optional */ }
          try { disposers.push(ctx.locale.register(LOCALE_NS, 'en', DICT.en)) } catch { /* optional */ }
          return () => {
            for (const dispose of disposers) {
              if (typeof dispose === 'function') dispose()
            }
          }
        }
      }, 'ragflowchat: dictionaries')
    }

    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
      locale: LOCALE_NS,
      inject: () => ({ remote: ctx.remote }),
    }, (props) => <Panel {...props} t={pickT(props.t)} />))

    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 40,
      label: () => translate('panel.title'),
      locale: LOCALE_NS,
    }, (props) => <PanelIcon size={props && props.size} />))

    // No `settings.section` registration on purpose: this plugin ships its own
    // settings tab inside the sidebar panel, so a second copy in DSH Settings
    // would only repeat it (and rendered clipped).
  },
}

export default plugin
