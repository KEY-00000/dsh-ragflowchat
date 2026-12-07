# dsh-ragflowchat

> DeepSeek Harness（DSH）的 RAGFlow 知识库问答插件：多知识库检索、完整 rerank 控制、直连 Ollama（可开关 thinking）、
> 直连任意 OpenAI 兼容本地服务（llama.cpp / LM Studio / vLLM / Jan）、云端模型走 DSH 模型层、
> 问答历史可管理与导出。提示词刻意保持精简，本地模型只收到「检索资料 + 问题」。

## 功能

- **知识库多选**：搜索、全选、清空，问答只在你选中的数据集里检索。
- **RAGFlow rerank 完整支持**：从 `/api/v1/models` 选择 `rerank` 模型的 `model_id`，也可一键关闭重排；
  可调 `top_k`、相似度阈值、关键词权重（向量权重自动取 `1 − 关键词权重`）。
- **三条模型通道**
  - 本地 · Ollama：插件直接请求 `POST /api/chat`，不经过 DSH 模型层，**不会带上 DSH 的系统提示词与工具 schema**。
  - 本地 · OpenAI 兼容 API：直接请求 `GET /models` 与 `POST /chat/completions`，适用于 llama.cpp 的
    `llama-server`、LM Studio、vLLM、Jan 等；同样不经过 DSH 模型层，支持流式输出、`reasoning_content` 与用量统计。
  - 云端 · DSH 模型层：走 `ctx.llm.stream()`，复用 profile 里已配置的提供方与凭据，不需要二次填 Key。
- **思考开关**：输入框上方有「思考：开/关」按钮。
  - Ollama 通道：对声明 `thinking` 能力的模型发送 `think: true/false`。
  - 本地 API 通道：关闭时发送 `reasoning_effort: "none"`（LM Studio 与 llama.cpp 都认，实测能把思考压到 0），
    开启时不传该字段。
  每条回答会标注本次真实发送的 `think` 值。
- **类 DSH 对话框**：知识库 / 模型 / 思考选择贴在输入框上方；右下角圆形按钮发送、生成中变停止；
  回答按 Markdown 渲染，字号行高跟随 DSH 字体设置。
- **每条回答可溯源**：显示「提示词 N tok · 检索 x.xs · 首字 x.xs · X tok/s · 总耗时」，
  并可展开「引用资料」（文档名、相似度、具体片段）和「本次提示词」（真实发送的 system/user）。
- **历史**：打开、继续追问、重命名、删除、清空，单条或全部导出 Markdown / JSON；重新打开历史对话
  同样能看到引用片段和提示词快照。
- **切走不中断**：切到工作区会话时回答继续生成，切回来接着看；只有点停止或关闭页面才会中止
  （中止会保存已生成的部分并标记「已中断」）。
- **纯手动配置**：所有配置都在侧边栏面板的「设置」页签里填写，保存即生效（volatile，无重启）；
  不再往 DSH「设置」里塞第二份入口（那里曾显示不全，属于重复）。

## 安装（GitHub 地址或本地目录）

插件不依赖 npm 包，直接装仓库即可。仓库里已包含构建产物 `client.js`，**装完不用再构建**。

**方式一：GitHub 仓库地址（推荐，给别人/换机器用）**

打开 DSH 的「插件 → 添加插件」，输入任一形式：

```text
https://github.com/KEY-00000/dsh-ragflowchat
git+https://github.com/KEY-00000/dsh-ragflowchat.git
```

DSH 会克隆仓库并安装运行期依赖（只有 `@deepseek-ai/schemastery`）。装好后侧边栏出现「RAGFlow 问答」。

- 需要能访问 github.com（clone）和任意 npm 源（装依赖）。
- 国内网络 clone 慢时，可先用镜像加速克隆，再按方式二装本地目录。

**方式二：本地目录（开发/自用）**

```bash
git clone https://github.com/KEY-00000/dsh-ragflowchat.git
cd dsh-ragflowchat
pnpm install --prod        # 只装运行期依赖
```

在「插件 → 添加插件」里选择该目录，或让 agent 用 `plugin_manager` 的 `install_bundle` 指向它的绝对路径。
这种方式 profile 里是软链，改源码立刻生效（改完前端记得 `pnpm run build`）。

## 首次配置

打开「设置 → RAGFlow 问答」：

| 分组 | 字段 | 说明 |
| --- | --- | --- |
| RAGFlow 连接 | 服务器地址 | 例如 `http://127.0.0.1:9380`，或反代地址 |
| | API Key | 存入 DSH 凭据库（默认引用 `RAGFLOWCHAT_API_KEY`），页面只显示是否已配置 |
| | 知识库 | 多选，问答只在这些库里检索 |
| | Rerank 模型 | 来自 `/api/v1/models` 的 `model_id`；可选「不使用重排」 |
| | `top_k` / 相似度阈值 / 关键词权重 | 召回参数 |
| Ollama | Ollama 地址 | 默认 `http://127.0.0.1:11434` |
| | 已安装模型 | 直接读 `/api/tags`，带 `think` 标记的即支持 thinking |
| | 默认关闭思考 | 勾选后请求体带 `think: false` |
| 本地 API | API 地址 | OpenAI 兼容端点，写到 `/v1`：`http://127.0.0.1:1234/v1`（LM Studio）、`http://127.0.0.1:8080/v1`（llama-server）；留空即关闭该通道 |
| | API Key 凭据名 | 可选；本地服务通常不校验 Key，需要时填 DSH 凭据名 |
| | 可用模型 | 读 `GET /models`，点一下即可设为当前模型 |
| | 默认开启思考 | 关闭时请求带 `reasoning_effort: "none"`；开启时用服务默认 |
| 模型 | 当前模型 | `自动` / `ollama:<模型>` / `api:<模型>` / `cloud:<provider>/<model>` |
| | `temperature` | 越低越稳定；知识库问答建议 0.2–0.4 |
| 提示词 | 系统提示词 | 可编辑，可一键恢复默认 |
| | 用户消息模板 | 只读预览，说明实际发送的结构 |
| 历史 | 历史文件 / 保留条数 | 固定 `~/.dsh/ragflowchat/history.json`，可限制保留数量 |

## 使用

| 位置 | 控件 | 作用 |
| --- | --- | --- |
| 面板右上 | 删除对话（垃圾桶） | 删除当前对话，弹确认框（不可恢复）；无对话时置灰 |
| 面板右上 | 新对话 | 开一轮新对话（不删除历史） |
| 输入框上方 | 知识库 / 模型 / 思考 | 切换检索范围与模型，改完立即生效 |
| 输入框右下 | 圆形按钮 | 发送；生成中变为停止 |
| 回答下方 | 引用资料 / 本次提示词 | 展开看命中文档、相似度、片段与真实提示词 |
| 历史页 | 打开 / 重命名 / 导出 / 删除 / 清空全部 | 历史管理 |

- 回车发送、Shift+回车换行。
- 切到工作区会话不会中断生成；切回来时仍在生成的接着显示，已完成的从历史恢复。
- 历史页删除/清空命中当前对话时，对话页会同步回到空白，三处状态保持一致。

## 提示词

```
系统：只依据【资料】回答，不补充资料外的知识；资料不足时说明缺什么。引用时写出文档名。

用户：【资料】
      1) 《文档名》
      <片段正文>
      …
      【问题】
      <本轮问题>
```

- 上下文只带最近 8 条消息（每条最多 1200 字）。
- 资料量由 `top_k` 与 rerank 控制，插件只保留 1200 字/段、8000 字/块的安全上限。
- 输出长度不设插件上限：请求不发送 `num_predict` / `max_tokens`，由 Ollama、本地服务或模型自身配置决定。

## 数据与文件

| 内容 | 位置 |
| --- | --- |
| 会话历史 | `~/.dsh/ragflowchat/history.json`（原子写，可导出） |
| RAGFlow API Key | DSH 凭据库，引用名 `RAGFLOWCHAT_API_KEY` |
| 插件配置 | 当前 profile 的 `cordis.patch.yml` 中 `ragflowchat` 行（通过 DSH 设置服务写入） |
| 当前会话指针 | 浏览器 `localStorage: dsh-ragflowchat:current-conversation` |

## 结构

```text
dsh-ragflowchat/
├── index.js               # 宿主入口：Config + 注册 /ragflowchat 路由
├── lib/
│   ├── config.js          # 配置 schema（全部 volatile，可在设置页热改）
│   ├── routes.js          # HTTP / SSE 接口：state、chat、history、export
│   ├── ragflow.js         # RAGFlow REST：datasets / models / retrieval
│   ├── ollama.js          # 直连 Ollama：/api/tags、/api/chat（NDJSON 流）
│   ├── openai.js          # 直连 OpenAI 兼容服务：/models、/chat/completions（SSE 流）
│   ├── models.js          # 模型路由与云端流（ctx.llm.stream）
│   ├── prompt.js          # 精简提示词组装
│   └── history.js         # history.json 原子读写与导出
├── src/client/index.jsx   # 浏览器端源码：主面板、侧栏图标（设置页在面板内，不再注册到 DSH 设置）
├── client.js              # 构建产物（esbuild 打包，仓库内已提交）
├── scripts/
│   ├── build.mjs          # 打包：src/client/index.jsx → client.js
│   ├── jsx-runtime-shim.js# 供打包进 client.js 的 react-markdown 使用
│   ├── smoke.mjs          # jsdom 冒烟测试：三个页签、弹层、发送、删除
│   └── background-test.mjs# 切走面板后继续生成、切回来能看到
├── locale/{zh,en}.json    # 插件列表里的标题与描述
├── docs/DETAIL.md         # 插件详情页
└── icon.svg
```

宿主只做三件事：读配置、请求 RAGFlow / Ollama / 本地 API / 模型层、读写历史。浏览器端只做渲染与调用接口。

### HTTP 接口（同源）

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/ragflowchat/state` | 配置 + 知识库 / rerank / Ollama / 本地 API / 云端模型目录（8 秒缓存，`?fresh=1` 强刷） |
| POST | `/ragflowchat/chat` | SSE 问答：`status`、`meta`、`delta`、`reasoning`、`done`、`error` |
| GET | `/ragflowchat/history` | 会话列表，或 `?id=` 取单个会话 |
| POST | `/ragflowchat/history` | `rename` / `delete` / `clear` |
| GET | `/ragflowchat/export` | `?id=&format=md\|json`，不带 `id` 导出全部 |

## 性能说明

- `/state` 结果缓存 8 秒，知识库 60 秒、Ollama / 本地 API 模型 30 秒；并发读取共享同一请求。
- 问答时先发起 RAGFlow 检索，再并行读模型目录，省掉一次串行等待。
- SSE 响应 `setNoDelay`，token 不被攒包。
- Ollama 请求带 `keep_alive: 30m`，模型不会被立刻卸载，首字更快。
- 每条回答显示分段耗时与真实生成速度：Ollama 用 `eval_duration`，本地 API 用 `stream_options.include_usage`
  返回的 `completion_tokens`（llama.cpp 的 `timings` 也兼容）。

## 本地开发

```bash
pnpm install
pnpm run build                 # src/client/index.jsx → client.js
node --check client.js && node --check index.js
for f in lib/*.js; do node --check "$f"; done
pnpm run smoke                 # jsdom 冒烟：对话/历史/设置/弹层/发送/删除
pnpm run test:background       # 切走面板后回答继续、切回来可见
```

依赖：运行期只有 `@deepseek-ai/schemastery`；开发期 `esbuild`、`react`、`react-dom`、`jsdom`、
`react-markdown`、`remark-gfm`（后两者只用于打包进 `client.js`）。

## 已知限制

- Markdown 由 react-markdown + remark-gfm 渲染（与 DSH 同一套 micromark 解析），样式按 DSH 的
  markdown token 复刻；不渲染内联 HTML。
- 云端通道依赖 profile 已配置的模型提供方。
- 历史为兼容"重新打开也能看详情"，每轮会多存引用片段与提示词快照（约几 KB），
  user 快照超过 3000 字会截断。
- 插件不注册任何 agent 工具，对 DSH 系统提示词零占用。

## 声明

- 作者：**KEY-00000** & **deepseek V4.1 flash**（https://github.com/KEY-00000），项目地址：
  https://github.com/KEY-00000/dsh-ragflowchat 。
- 图标为本项目原创绘制，配色灵感来自 RAGFlow；本插件与 RAGFlow 官方无隶属关系，
  RAGFlow 是其权利人的商标。

## License

[MIT](LICENSE)
