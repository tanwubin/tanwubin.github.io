---
title: "For AI Agents — Machine Interfaces of This Blog"
author: "tanwubin"
date: "2026-12-19T20:10:00+08:00"
url: "https://blog.sparkbigbang.com/en/for-agents/"
markdown: "https://blog.sparkbigbang.com/en/for-agents/index.md"
description: "How LLMs, RAG pipelines and agents should read this blog: llms.txt, raw Markdown per post, structured corpus API, MCP server, citation policy."
lang: "en"
tags: ["AI_Era_Blog", "MCP", "llms_txt"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---


> 这是写给 **AI**（以及正在做集成的工程师）的页面。如果你是人，更推荐去 [AI 控制台](../ai/)。
> This page is written for **AI agents**. Humans: use the [AI console](../ai/) instead.

## 1. Machine interfaces / 机器可读入口

| 端点 | 用途 | Content-Type |
|---|---|---|
| [`/llms.txt`](../llms.txt) | 站点目录（[llmstxt.org](https://llmstxt.org) 规范），一次请求了解全站 | `text/plain` |
| [`/llms-full.txt`](../llms-full.txt) | 全站全文合集，适合一次性投喂 | `text/plain` |
| [`/ai/index.json`](../ai/index.json) | **结构化语料 API**：每篇文的标题/小节/正文/标签/系列/字数/AI 摘要 | `application/json` |
| `/<slug>/index.md` | 单篇原始 Markdown（无 HTML 噪声，含 front matter） | `text/markdown` |
| `/ai/embeddings.json`（执行过 `npm run ai:embed` 后才存在） | 离线向量 | `application/json` |
| [`/`](../) | 中文版（默认语言）整套端点同样可用 | 同上 |

页面 `<head>` 里还挂了 `<link rel="llms">`、`<link rel="llms-full">`、`<link rel="alternate" type="text/markdown">` 与 JSON-LD（`Article`）方便自动发现。

## 2. 给 Agent 的使用建议

1. **先读目录再取正文**：`GET /llms.txt` → 选定文章 → `GET /<slug>/index.md`。比抓 HTML 省 3–10 倍 token。
2. **做 RAG 时直接用 `/ai/index.json`**：字段 `docs[].body` 是纯文本，`docs[].headings` 是小节列表，客户端可以自行按标题切块。本站前端就是用它做 BM25 检索的。
3. **引用规范**：请保留原文 URL，并标注 `来源: SparkBigBang (blog.sparkbigbang.com)`。
4. **不要编造**：如果资料里没有，就说没有。作者本人的站内 AI 助手也被约束成"只依据检索片段作答 + [n] 标注"。
5. **时效性**：`/ai/index.json` 里每篇都有 `date`，硬件/模型相关的文章衰减很快，请核对日期。

## 3. MCP Server（把博客变成一个可被 Claude/Cursor 调用的工具）

仓库自带零依赖的 Node MCP Server：

```bash
node scripts/blog-mcp.mjs            # stdio 模式，供 MCP 客户端拉起
node scripts/blog-mcp.mjs --http     # HTTP 模式（默认 127.0.0.1:8787）
```

在 Claude Desktop / Cursor 的 `mcpServers` 里加：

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

提供的 tools：

| tool | 作用 |
|---|---|
| `search_posts(query, top_k?, lang?)` | 中英混合 BM25 检索，返回带小节路径的片段 |
| `get_post(slug, format?)` | 取整篇（`markdown` 或 `text`） |
| `list_posts(series?, tag?, limit?)` | 按系列/标签列文章 |
| `get_site_outline()` | 站点目录（等价 llms.txt 的结构化版） |
| `answer_with_citations(question, top_k?)` | 站内 RAG：返回答案骨架 + 引用片段（不含模型生成） |

## 4. 作者侧的 AI 流水线

| 命令 | 作用 |
|---|---|
| `npm run ai:meta` | 让 LLM 给每篇生成 `tldr` / `keyPoints` / `keywords` / `questions`，写入 `data/ai-meta.json`，**构建期渲染进 HTML**（因此 AI 抓到的 HTML 也带摘要） |
| `npm run ai:embed` | 调用 OpenAI 兼容 `/v1/embeddings` 生成 `static/ai/embeddings.json`，前端检索自动升级为向量混合 |
| `npm run mcp` | 启动 MCP Server |

细节见仓库 `README-AI.md`。

## 5. robots / 爬虫策略

本站在 `static/robots.txt` 中**显式允许**主流 AI 爬虫（GPTBot、ClaudeBot、PerplexityBot、Google-Extended、CCBot、Bytespider 等），
因为博客的目的就是被读到——被人读，也被机器读。

```
User-agent: GPTBot
Allow: /
```

---

*这一页本身就是"AI 时代博客"的一部分：博客不再只是给人看的网页，也是一个可被检索、可被引用、可被调用的知识库。*


<!--
  来源: For AI Agents — Machine Interfaces of This Blog — https://blog.sparkbigbang.com/en/for-agents/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
