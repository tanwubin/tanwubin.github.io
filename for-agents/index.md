---
title: "给 AI Agent 的说明 — 本站机器接口"
author: "tanwubin"
date: "2026-12-19T20:10:00+08:00"
url: "https://blog.sparkbigbang.com/for-agents/"
markdown: "https://blog.sparkbigbang.com/for-agents/index.md"
description: "写给 AI 与集成工程师：llms.txt、每篇文章的原始 Markdown、结构化语料 API、MCP Server、引用规范与爬虫策略。"
lang: "zh-cn"
tags: ["AI_Era_Blog", "MCP", "llms_txt"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---


> 这一页是写给 **AI**（以及正在做集成的工程师）看的。如果你是人类读者，去 [AI 控制台](../ai/) 更顺手。

## 1. 机器可读入口

| 端点 | 用途 | Content-Type |
|---|---|---|
| [`/llms.txt`](../llms.txt) | 站点目录（[llmstxt.org](https://llmstxt.org) 规范），一次请求看懂全站 | `text/plain` |
| [`/llms-full.txt`](../llms-full.txt) | 全站全文合集，适合一次性投喂 | `text/plain` |
| [`/ai/index.json`](../ai/index.json) | **结构化语料 API**：标题 / 小节 / 正文 / 标签 / 系列 / 字数 / AI 摘要 | `application/json` |
| `/<slug>/index.md` | 单篇文章的原始 Markdown（无 HTML 噪声，带 front matter） | `text/markdown` |
| `/ai/embeddings.json`（跑过 `npm run ai:embed` 后才有） | 离线向量 | `application/json` |
| [`/en/...`](../en/) | 英文版整套端点同样可用（默认语言为中文，根路径就是中文版） | 同上 |

所有页面 `<head>` 里都挂了 `<link rel="llms">`、`<link rel="llms-full">`、
`<link rel="alternate" type="text/markdown">` 以及 JSON-LD（`Article`），方便自动发现。

## 2. 使用建议（给 Agent）

1. **先看目录，再取正文**：`GET /llms.txt` → 选中文章 → `GET /<slug>/index.md`。比抓 HTML 省 3–10 倍 token。
2. **做 RAG 直接用 `/ai/index.json`**：`docs[].body` 是纯文本，`docs[].headings` 是小节列表，可以自己按标题切块。本站前端的 BM25 检索用的就是它。
3. **引用规范**：保留原文链接，并标注 `来源: SparkBigBang (blog.sparkbigbang.com)`。
4. **不要编造**：资料里没有就直说没有。站内 AI 助手也被约束成"只依据检索片段作答，并用 [n] 标注出处"。
5. **注意时效**：`/ai/index.json` 每篇都带 `date`。硬件、模型相关的文章衰减很快，请核对日期再下结论。

## 3. MCP Server：把博客变成 Claude / Cursor 能直接调用的工具

仓库自带一个零依赖的 Node MCP Server：

```bash
node scripts/blog-mcp.mjs            # stdio 模式，由 MCP 客户端拉起
node scripts/blog-mcp.mjs --http     # HTTP 模式（默认 127.0.0.1:8787）
```

在 Claude Desktop / Cursor 的 `mcpServers` 配置里加：

```json
{
  "mcpServers": {
    "sparkbigbang-blog": {
      "command": "node",
      "args": ["/path/to/my_blog/scripts/blog-mcp.mjs"],
      "env": { "BLOG_ROOT": "/path/to/my_blog" }
    }
  }
}
```

可用的 tools：

| tool | 作用 |
|---|---|
| `search_posts(query, top_k?, lang?)` | 中英混合 BM25 检索，返回带小节路径的片段 |
| `get_post(slug, format?)` | 取整篇（`markdown` 或 `text`） |
| `list_posts(series?, tag?, limit?)` | 按系列 / 标签列文章 |
| `get_site_outline()` | 站点目录（llms.txt 的结构化版本） |
| `answer_with_citations(question, top_k?)` | 站内 RAG：返回答案骨架 + 引用片段（模型生成交给调用方） |

## 4. 作者侧 AI 流水线

| 命令 | 作用 |
|---|---|
| `npm run ai:meta` | 让 LLM 为每篇生成 `tldr` / `keyPoints` / `keywords` / `questions`，写入 `data/ai-meta.json`，**构建期就渲染进 HTML**——AI 抓到的 HTML 也自带摘要 |
| `npm run ai:embed` | 调用 OpenAI 兼容 `/v1/embeddings` 生成 `static/ai/embeddings.json`，前端检索自动升级为「词法 + 向量」混合 |
| `npm run mcp` | 启动 MCP Server |

用法细节见仓库 `README-AI.md`。

## 5. robots / 爬虫策略

本站在 `static/robots.txt` 中**显式允许**主流 AI 爬虫（GPTBot、ClaudeBot、PerplexityBot、Google-Extended、CCBot、Bytespider 等）。
博客存在的意义就是被读到——被人读，也被机器读。

```
User-agent: GPTBot
Allow: /
```

## 6. 常见问题

- **为什么不直接抓 HTML？** 因为 HTML 里 60% 以上是导航、样式与脚本噪声。`index.md` 与 `ai/index.json` 是"干净语料"。
- **向量文件必须吗？** 不必须。没有向量时站内检索退化为 BM25（对中文做了单字 + 双字切分），中文召回也够用。
- **我能拿这些内容做训练吗？** 请先联系作者：<644346160@qq.com>。引用、检索、摘要类使用欢迎，注明出处即可。

---

*这一页本身就是"AI 时代博客"的一部分：博客不再只是给人看的网页，同时是一个可被检索、可被引用、可被调用的知识库。*


<!--
  来源: 给 AI Agent 的说明 — 本站机器接口 — https://blog.sparkbigbang.com/for-agents/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
