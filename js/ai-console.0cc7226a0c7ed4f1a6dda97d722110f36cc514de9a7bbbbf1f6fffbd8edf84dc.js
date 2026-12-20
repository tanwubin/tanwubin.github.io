(() => {
  // ns-hugo-imp:/Users/tanwubin/Projects/my_blog/assets/js/ai/core.js
  var CHUNK_VERSION = "v1";
  var SETTINGS_KEY = "aiera.settings";
  function lowerKeys(obj) {
    const out = {};
    if (obj && typeof obj === "object") {
      for (const k of Object.keys(obj)) out[String(k).toLowerCase()] = obj[k];
    }
    return out;
  }
  function baseConfig() {
    const el2 = typeof document === "undefined" ? null : document.getElementById("ai-config");
    let cfg = {};
    try {
      cfg = el2 ? JSON.parse(el2.textContent) : {};
    } catch (err) {
      console.warn("[ai] \u914D\u7F6E\u89E3\u6790\u5931\u8D25", err);
    }
    cfg = lowerKeys(cfg);
    cfg.urls = lowerKeys(cfg.urls || {});
    return cfg;
  }
  function resolveChatUrl(url) {
    let u = String(url || "").trim().replace(/\/+$/, "");
    if (!u) return "";
    if (/completions$/i.test(u)) return u;
    if (/\/chat$/i.test(u)) return `${u}/completions`;
    if (/\/v\d+$/i.test(u)) return `${u}/chat/completions`;
    const bare = u.replace(/^https?:\/\//i, "");
    if (!bare.includes("/")) return `${u}/v1/chat/completions`;
    return u;
  }
  function resolveEmbedUrl(url) {
    let u = String(url || "").trim().replace(/\/+$/, "");
    if (!u) return "";
    if (/embeddings$/i.test(u)) return u;
    if (/\/v\d+$/i.test(u)) return `${u}/embeddings`;
    const bare = u.replace(/^https?:\/\//i, "");
    if (!bare.includes("/")) return `${u}/v1/embeddings`;
    return u;
  }
  function baseUrlOf(endpoint) {
    const e = String(endpoint || "").trim();
    const m = /^(.*?\/v\d+)\//i.exec(e);
    if (m) return m[1];
    const base = e.replace(/\/(chat\/completions|completions|embeddings)$/i, "").replace(/\/+$/, "");
    if (!base) return "";
    return /\/v\d+$/i.test(base) ? base : `${base}/v1`;
  }
  function settings() {
    const cfg = baseConfig();
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    } catch (err) {
      saved = {};
    }
    const rawEmbed = Object.prototype.hasOwnProperty.call(saved, "embedEndpoint") ? saved.embedEndpoint : cfg.embedendpoint;
    return {
      endpoint: resolveChatUrl(saved.endpoint || cfg.endpoint || cfg.baseurl || ""),
      baseUrl: baseUrlOf(resolveChatUrl(saved.endpoint || cfg.endpoint || cfg.baseurl || "")),
      model: saved.model || cfg.model || "",
      // key 可以放 config.yaml（自建局域网模型很常见）；本机设置里清空过就以本机为准
      apiKey: saved.apiKey != null ? saved.apiKey : cfg.apikey || "",
      temperature: typeof saved.temperature === "number" ? saved.temperature : cfg.temperature ?? 0.3,
      maxTokens: Number(cfg.maxtokens || 1600),
      embedEndpoint: resolveEmbedUrl(rawEmbed || ""),
      embedModel: saved.embedModel || cfg.embedmodel || "",
      topK: cfg.topk || 6,
      maxContextChars: cfg.maxcontextchars || 12e3,
      // 0 = 不截断；默认 80000 字符，覆盖绝大多数文章
      fullContextChars: cfg.fullcontextchars != null ? Number(cfg.fullcontextchars) : 8e4,
      minScore: cfg.minscore ?? 0.02,
      enableEmbeddings: cfg.enableembeddings !== false,
      systemPrompt: cfg.systemprompt || "\u4F60\u662F\u7AD9\u5185 AI \u52A9\u624B\uFF0C\u53EA\u4F9D\u636E\u7ED9\u5B9A\u8D44\u6599\u56DE\u7B54\uFF0C\u5E76\u7528 [n] \u6807\u6CE8\u5F15\u7528\u6765\u6E90\u3002",
      urls: cfg.urls || {}
    };
  }
  function headersFor(st) {
    const h = { "Content-Type": "application/json" };
    if (st.apiKey) h.Authorization = `Bearer ${st.apiKey}`;
    return h;
  }
  function headingInfo(raw) {
    const m = /^(#{1,6})\s+(.*)$/.exec(raw);
    const text = String(m ? m[2] : raw).trim();
    let level = m ? m[1].length : 0;
    if (!level) {
      const num = /^(\d+(?:\.\d+)*)/.exec(text);
      level = num ? Math.min(6, num[1].split(".").length + 1) : 2;
    }
    return { text, level };
  }
  function chunkDoc(doc, opts = {}) {
    const size = opts.size || 900;
    const overlap = opts.overlap || 110;
    const raw = (doc.body || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    const headings = (doc.headings || []).map(headingInfo).filter((h) => h.text);
    const marks = [{ pos: 0, section: "" }];
    const trail = [];
    let cursor = 0;
    for (const h of headings) {
      const key = h.text.slice(0, Math.min(28, h.text.length));
      if (!key) continue;
      const at = raw.indexOf(key, cursor);
      if (at < 0) continue;
      while (trail.length && trail[trail.length - 1].level >= h.level) trail.pop();
      const path = [...trail.map((t) => t.text), h.text].slice(-3).join(" \u203A ");
      marks.push({ pos: at, section: path });
      trail.push(h);
      cursor = at + 1;
    }
    const chunks = [];
    const push = (text, start) => {
      const t = text.trim();
      if (t.length < 24) return;
      const m = [...marks].reverse().find((x) => x.pos <= start) || marks[0];
      chunks.push({
        i: chunks.length,
        slug: doc.slug,
        lang: doc.lang,
        title: doc.title,
        url: doc.url,
        section: m ? m.section : "",
        text: t
      });
    };
    let buf = "";
    let bufStart = 0;
    let pos = 0;
    for (const s of (raw || "").split(/(?<=[。！？；!?;\n])/)) {
      if (!s) continue;
      if (buf && buf.length + s.length > size) {
        push(buf, bufStart);
        const tail = buf.slice(-overlap);
        bufStart = pos - tail.length;
        buf = tail;
      }
      buf += s;
      pos += s.length;
      if (buf.length >= size * 1.6) {
        push(buf, bufStart);
        bufStart = pos;
        buf = "";
      }
    }
    if (buf) push(buf, bufStart);
    return chunks;
  }
  var STOP = new Set(
    "the a an and or of to in on for with is are was were be been this that it its as at by from how what why when where which can will not no do does did \u7684 \u4E86 \u548C \u4E0E \u53CA \u6216 \u662F \u5728 \u6709 \u4E5F \u5C31 \u90FD \u800C \u88AB \u628A \u8BA9 \u4ECE \u5230 \u5BF9 \u4E2D \u4E0A \u4E0B \u4E4B \u5176 \u4EE5 \u4E3A \u5417 \u5462 \u554A \u6211\u4EEC \u4F60 \u4ED6 \u5979 \u5B83 \u8FD9\u4E2A \u90A3\u4E2A \u53EF\u4EE5 \u4EC0\u4E48 \u600E\u4E48 \u5982\u4F55 \u4E3A\u4EC0\u4E48".split(/\s+/)
  );
  function tokenize(text) {
    const out = [];
    const lower = String(text || "").toLowerCase();
    for (const w of lower.match(/[a-z0-9][a-z0-9_.+#/-]{1,}/g) || []) if (!STOP.has(w)) out.push(w);
    for (const run of lower.match(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g) || []) {
      const chars = [...run];
      for (const c of chars) if (!STOP.has(c)) out.push(c);
      for (let i = 0; i + 1 < chars.length; i++) {
        const bg = chars[i] + chars[i + 1];
        if (!STOP.has(bg)) out.push(bg);
      }
    }
    return out;
  }
  var Corpus = class {
    constructor() {
      this.docs = [];
      this.chunks = [];
      this.postings = /* @__PURE__ */ new Map();
      this.avgdl = 1;
      this.embeddings = null;
      this.loaded = false;
      this._queryCache = /* @__PURE__ */ new Map();
    }
    async load(urls2) {
      if (this.loaded) return this;
      const res = await fetch(urls2.index, { cache: "no-cache" });
      if (!res.ok) throw new Error(`\u7D22\u5F15\u52A0\u8F7D\u5931\u8D25 HTTP ${res.status} (${urls2.index})`);
      const payload = await res.json();
      this.meta = payload;
      this.docs = payload.docs || [];
      this.chunks = [];
      for (const doc of this.docs) {
        for (const c of chunkDoc(doc)) {
          c.doc = doc;
          this.chunks.push(c);
        }
      }
      this._buildLexical();
      if (urls2.embeddings) {
        try {
          const r = await fetch(urls2.embeddings, { cache: "no-cache" });
          if (r.ok) {
            const data = await r.json();
            if (data && data.docs && data.chunkAlgorithm === CHUNK_VERSION) this.embeddings = data;
          }
        } catch (err) {
        }
      }
      this.loaded = true;
      return this;
    }
    _buildLexical() {
      this.postings = /* @__PURE__ */ new Map();
      let total = 0;
      this.chunks.forEach((chunk, ci) => {
        const tf = /* @__PURE__ */ new Map();
        const terms = tokenize(`${chunk.title} ${chunk.title} ${chunk.section} ${chunk.text}`);
        for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
        chunk.tf = tf;
        chunk.len = terms.length || 1;
        total += chunk.len;
        for (const t of tf.keys()) {
          let list = this.postings.get(t);
          if (!list) this.postings.set(t, list = []);
          list.push(ci);
        }
      });
      this.avgdl = this.chunks.length ? total / this.chunks.length : 1;
    }
    /** 混合检索：BM25（+ 可选向量余弦） */
    async search(query, opts = {}) {
      const topK = opts.topK || 8;
      const mode = opts.mode || "hybrid";
      const slug = opts.slug || "";
      const q = String(query || "").trim();
      if (!q) return [];
      const terms = [...new Set(tokenize(q))];
      if (!terms.length) return [];
      const k1 = 1.5;
      const b = 0.75;
      const N = this.chunks.length;
      const scores = /* @__PURE__ */ new Map();
      for (const t of terms) {
        const list = this.postings.get(t);
        if (!list || !list.length) continue;
        const idf = Math.log(1 + (N - list.length + 0.5) / (list.length + 0.5));
        for (const ci of list) {
          const chunk = this.chunks[ci];
          if (slug && chunk.slug !== slug) continue;
          const tf = chunk.tf.get(t);
          scores.set(ci, (scores.get(ci) || 0) + idf * (tf * (k1 + 1) / (tf + k1 * (1 - b + b * chunk.len / this.avgdl))));
        }
      }
      const qLower = q.toLowerCase();
      const firstWord = tokenize(q)[0] || "";
      for (const [ci, s] of [...scores]) {
        const c = this.chunks[ci];
        let boost = 1;
        const title = (c.title || "").toLowerCase();
        if (title && (qLower.includes(title) || firstWord && title.includes(firstWord))) boost += 0.8;
        const leaf = (c.section || "").split(" \u203A ").pop().toLowerCase();
        if (leaf && leaf.length > 1 && qLower.includes(leaf)) boost += 0.3;
        if (boost > 1) scores.set(ci, s * boost);
      }
      let lexMax = 0;
      for (const v of scores.values()) if (v > lexMax) lexMax = v;
      let vecScores = null;
      if (mode !== "keyword" && this.embeddings) {
        const qv = await this.queryVector(q);
        if (qv) {
          vecScores = /* @__PURE__ */ new Map();
          this.chunks.forEach((c, ci) => {
            if (slug && c.slug !== slug) return;
            const vec = (this.embeddings.docs[c.slug] || [])[c.i];
            if (vec) vecScores.set(ci, cosine(qv, vec));
          });
        }
      }
      const ranked = [];
      for (const [ci, lex] of scores.entries()) {
        const l = lexMax ? lex / lexMax : 0;
        const v = vecScores ? Math.max(0, vecScores.get(ci) || 0) : 0;
        const score = mode === "keyword" ? l : vecScores ? 0.55 * l + 0.45 * v : l;
        if (score > 0) ranked.push({ chunk: this.chunks[ci], score, lexical: l, vector: v });
      }
      if (!ranked.length && vecScores) {
        for (const [ci, v] of vecScores) {
          if (v <= 0.12) continue;
          if (slug && this.chunks[ci].slug !== slug) continue;
          ranked.push({ chunk: this.chunks[ci], score: v, lexical: 0, vector: v });
        }
      }
      return ranked.sort((a, b2) => b2.score - a.score).slice(0, topK);
    }
    /** 单篇文章的全部片段：不足 limit 全给，否则保留开头 + 均匀取样，供「只问本页」兜底 */
    pageChunks(slug, limit = 8) {
      const n = Math.max(1, limit || 8);
      const all = this.chunks.filter((c) => c.slug === slug);
      if (all.length) {
        let picked = all;
        if (all.length > n) {
          picked = [all[0]];
          const rest = n - 1;
          if (rest > 0) {
            const step = (all.length - 1) / rest;
            for (let i = 1; i <= rest; i++) {
              const c = all[Math.min(all.length - 1, Math.round(i * step))];
              if (!picked.includes(c)) picked.push(c);
            }
          }
        }
        return picked.map((chunk) => ({ chunk, score: 1, lexical: 0, vector: 0 }));
      }
      const doc = this.docs.find((d) => d.slug === slug);
      if (!doc) return [];
      const text = [doc.tldr || "", ...doc.keyPoints || [], doc.body || doc.description || ""].join("\n").trim();
      if (!text) return [];
      return [
        {
          chunk: { i: 0, slug, lang: doc.lang, title: doc.title, url: doc.url, section: "", text: text.slice(0, 6e3) },
          doc,
          score: 1,
          lexical: 0,
          vector: 0
        }
      ];
    }
    /** 在线求 query 向量（需配置 embedding 服务；否则返回 null 走纯词法） */
    async queryVector(query) {
      if (!this.embeddings) return null;
      if (this._queryCache.has(query)) return this._queryCache.get(query);
      const st = settings();
      if (!st.embedEndpoint) return null;
      try {
        const res = await fetch(st.embedEndpoint, {
          method: "POST",
          headers: headersFor(st),
          body: JSON.stringify({ model: st.embedModel || void 0, input: query })
        });
        if (!res.ok) return null;
        const data = await res.json();
        const vec = data && data.data && data.data[0] && data.data[0].embedding;
        if (!vec || vec.length !== this.embeddings.dim) return null;
        this._queryCache.set(query, vec);
        return vec;
      } catch (err) {
        return null;
      }
    }
    /** 相关文章：标签 / 系列 / 分类加权 */
    relatedTo(doc, limit = 4) {
      const tags = new Set(doc.tags || []);
      const series = new Set(doc.series || []);
      const cats = new Set(doc.categories || []);
      return this.docs.filter((d) => d.slug !== doc.slug).map((d) => {
        let s = 0;
        for (const t of d.tags || []) if (tags.has(t)) s += 2;
        for (const x of d.series || []) if (series.has(x)) s += 3;
        for (const c of d.categories || []) if (cats.has(c)) s += 1;
        return { doc: d, score: s };
      }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
    }
  };
  function cosine(a, b) {
    if (!a || !b) return 0;
    let dot = 0;
    let na = 0;
    let nb = 0;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  }
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function snippet(chunk, query, radius = 150) {
    const text = (chunk.text || "").replace(/\s+/g, " ");
    const terms = [...new Set(tokenize(query))].filter((t) => t.length > 1).sort((a, b) => b.length - a.length);
    let at = -1;
    for (const t of terms) {
      const idx = text.toLowerCase().indexOf(t);
      if (idx >= 0 && (at < 0 || idx < at)) at = idx;
    }
    if (at < 0) at = 0;
    const start = Math.max(0, at - 40);
    const end = Math.min(text.length, start + Math.round(radius * 1.5));
    let out = (start > 0 ? "\u2026" : "") + text.slice(start, end) + (end < text.length ? "\u2026" : "");
    for (const t of terms) {
      const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      out = out.replace(re, (m) => `\0${m}`);
    }
    return escapeHtml(out).replace(/\u0000/g, "<mark>").replace(/\u0001/g, "</mark>");
  }
  function buildContext(results, maxChars) {
    const limit = maxChars || 12e3;
    const used = [];
    const blocks = [];
    let total = 0;
    for (const r of results) {
      const c = r.chunk || r;
      const doc = r.doc || c.doc || {};
      const head = `[${used.length + 1}] ${c.title}${c.section ? " \u203A " + c.section : ""}
URL: ${doc.permalink || doc.url || c.url}`;
      let body = (c.text || "").replace(/\s+/g, " ").trim();
      const room = limit - total - head.length - 4;
      if (room < 120) break;
      if (body.length > room) body = `${body.slice(0, room)}\u2026`;
      total += head.length + body.length + 4;
      used.push({ n: used.length + 1, title: c.title, url: doc.permalink || doc.url || c.url, section: c.section });
      blocks.push(`${head}
${body}`);
    }
    return { text: blocks.join("\n\n---\n\n"), sources: used };
  }
  var markdownCache = /* @__PURE__ */ new Map();
  async function fetchMarkdown(url) {
    const u = String(url || "").trim();
    if (!u) throw new Error("\u7F3A\u5C11\u539F\u6587 Markdown \u5730\u5740");
    if (!markdownCache.has(u)) {
      const job = fetch(u, { cache: "no-cache" }).then(async (res) => {
        if (!res.ok) throw new Error(`\u539F\u6587\u83B7\u53D6\u5931\u8D25 HTTP ${res.status} (${u})`);
        return await res.text();
      });
      markdownCache.set(u, job);
      job.catch(() => markdownCache.delete(u));
    }
    return markdownCache.get(u);
  }
  function docMarkdownUrl(doc) {
    if (!doc) return "";
    const rel = String(doc.url || doc.permalink || "");
    if (!rel) return doc.mdUrl || "";
    try {
      const base = typeof location !== "undefined" ? location.origin : "http://localhost";
      const path = new URL(rel, base).pathname.replace(/\/?$/, "/");
      return `${path}index.md`;
    } catch (err) {
      return `${rel.replace(/\/?$/, "/")}index.md`;
    }
  }
  function buildFullContext(entries, maxChars) {
    const list = (Array.isArray(entries) ? entries : [entries]).filter((e) => e && (e.doc || e.markdown != null));
    const limit = Number(maxChars) > 0 ? Number(maxChars) : Infinity;
    const per = Number.isFinite(limit) ? Math.max(2e3, Math.floor(limit / Math.max(1, list.length))) : Infinity;
    const used = [];
    const blocks = [];
    let truncated = false;
    let totalChars = 0;
    list.forEach((entry, idx) => {
      const doc = entry.doc || entry;
      const raw = String(entry.markdown == null ? "" : entry.markdown);
      totalChars += raw.length;
      let body = raw;
      let cut = false;
      if (body.length > per) {
        body = body.slice(0, per);
        cut = true;
        truncated = true;
      }
      const n = idx + 1;
      const title = doc.title || doc.slug || "\u672A\u547D\u540D\u6587\u7AE0";
      const url = doc.permalink || doc.url || "";
      const head = `[${n}] ${title}\uFF08\u6574\u7BC7 Markdown${cut ? `\uFF1B\u5DF2\u622A\u65AD ${per}/${raw.length} \u5B57\u7B26` : `\uFF1B${raw.length} \u5B57\u7B26`}\uFF09
URL: ${url}`;
      used.push({ n, title, url, section: cut ? "\u6574\u7BC7 Markdown\uFF08\u5DF2\u622A\u65AD\uFF09" : "\u6574\u7BC7 Markdown" });
      blocks.push(`${head}

${body}${cut ? "\n\n\u2026\uFF08\u540E\u6587\u56E0 fullContextChars \u4E0A\u9650\u88AB\u622A\u65AD\uFF09" : ""}`);
    });
    return { text: blocks.join("\n\n---\n\n"), sources: used, truncated, totalChars, mode: "full" };
  }
  function pickReasoning(obj) {
    if (!obj) return "";
    return obj.reasoning || obj.reasoning_content || obj.reasoning_text || "";
  }
  function splitThinking(text) {
    const raw = String(text || "");
    const closed = /<\/think\s*>/i.exec(raw);
    if (closed) {
      return {
        reasoning: raw.slice(0, closed.index).replace(/<\|?think\|?>\s*/i, "").trim(),
        content: raw.slice(closed.index + closed[0].length).trim()
      };
    }
    const opened = /<\|?think\|?>\s*/i.exec(raw);
    if (opened) return { reasoning: raw.slice(opened.index + opened[0].length).trim(), content: "" };
    return { reasoning: "", content: raw.trim() };
  }
  function chatFetchError(err, st) {
    const name = err && err.name || "";
    const msg = err && err.message ? err.message : String(err);
    const cause = err && err.cause ? `${err.cause.code || ""} ${err.cause.message || ""}` : "";
    const blob = `${name} ${msg} ${cause}`;
    if (/AbortError/i.test(name) || /abort/i.test(msg)) return "\u5DF2\u505C\u6B62\u751F\u6210\u3002";
    if (/failed to fetch|fetch failed|networkerror|load failed|err_/i.test(blob) || /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|UND_ERR/i.test(blob)) {
      const base = st && (st.baseUrl || st.endpoint) || "\u6A21\u578B\u670D\u52A1";
      return `\u8FDE\u4E0D\u4E0A\u6A21\u578B\u670D\u52A1 ${base}\u3002\u5E38\u89C1\u539F\u56E0\uFF1A
1) \u670D\u52A1\u6CA1\u542F\u52A8\u6216\u4E0D\u5728\u540C\u4E00\u7F51\u7EDC\uFF08\u5148\u8BD5\u8BD5 ${base}/models\uFF09\uFF1B
2) \u7AD9\u70B9\u7528 https \u6253\u5F00\u800C\u6A21\u578B\u670D\u52A1\u662F http \u2014\u2014 \u6DF7\u5408\u5185\u5BB9\u4F1A\u88AB\u6D4F\u89C8\u5668\u62E6\uFF0C\u6539\u7528 http \u8BBF\u95EE\u672C\u7AD9\uFF0C\u6216\u7ED9\u670D\u52A1\u914D https\uFF1B
3) \u670D\u52A1\u7AEF\u6CA1\u5F00 CORS\uFF08vLLM \u9ED8\u8BA4\u653E\u884C\uFF1BOllama \u9700\u8981 OLLAMA_ORIGINS=* ollama serve\uFF09\u3002`;
    }
    return msg;
  }
  async function streamChat({ messages, onToken, onReasoning, signal, model, temperature, maxTokens } = {}) {
    const st = settings();
    if (!st.endpoint) throw new Error("\u672A\u914D\u7F6E\u6A21\u578B\u7AEF\u70B9\uFF1A\u70B9 AI \u9762\u677F\u53F3\u4E0A\u89D2\u300C\u8BBE\u7F6E\u300D\u586B\u5199 endpoint / model");
    let res;
    try {
      res = await fetch(st.endpoint, {
        method: "POST",
        headers: headersFor(st),
        body: JSON.stringify({
          model: model || st.model,
          temperature: temperature ?? st.temperature,
          stream: true,
          ...maxTokens ? { max_tokens: maxTokens } : {},
          messages
        }),
        signal
      });
    } catch (err) {
      throw new Error(chatFetchError(err, st));
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      let hint = "";
      if (res.status === 401 || res.status === 403) hint = "\n\u63D0\u793A\uFF1AAPI Key \u6CA1\u901A\u8FC7\u6821\u9A8C\uFF0C\u53BB\u300C\u8BBE\u7F6E\u300D\u91CC\u6539 Key\u3002";
      else if (res.status === 404) hint = `
\u63D0\u793A\uFF1A\u7AEF\u70B9\u4E0D\u5B58\u5728\uFF0C\u786E\u8BA4 base url\uFF08\u5F53\u524D\u63A8\u65AD\u4E3A ${st.baseUrl}\uFF09\u3002`;
      else if (res.status === 429) hint = "\n\u63D0\u793A\uFF1A\u5E76\u53D1\u8FC7\u9AD8\u6216\u8D85\u914D\u989D\uFF0C\u7A0D\u540E\u518D\u8BD5\u3002";
      throw new Error(`\u6A21\u578B\u670D\u52A1\u8FD4\u56DE HTTP ${res.status}\u3002${detail.slice(0, 220)}${hint}`);
    }
    let content = "";
    let reasoning = "";
    let finishReason = "";
    const emitContent = (delta) => {
      content += delta;
      if (onToken) onToken(delta, content);
    };
    const emitReasoning = (delta) => {
      reasoning += delta;
      if (onReasoning) onReasoning(delta, reasoning);
    };
    const ctype = res.headers.get("content-type") || "";
    if (!res.body || ctype.includes("application/json")) {
      const data = await res.json().catch(() => null);
      const msg = data && data.choices && data.choices[0] && data.choices[0].message || {};
      reasoning = pickReasoning(msg);
      content = msg.content || "";
      finishReason = data && data.choices && data.choices[0] && data.choices[0].finish_reason || "";
      if (reasoning && onReasoning) onReasoning(reasoning, reasoning);
      if (content && onToken) onToken(content, content);
      return finishThinking({ content, reasoning, finishReason, onToken });
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let pending = "";
    let rawAll = "";
    for (; ; ) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() || "";
      for (const line of lines) {
        rawAll += line;
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const payload = t.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const ch = json.choices && json.choices[0] || {};
          if (ch.finish_reason) finishReason = ch.finish_reason;
          const src = ch.delta || ch.message || {};
          const piece = typeof src.content === "string" ? src.content : "";
          if (piece) emitContent(piece);
          const think = pickReasoning(src);
          if (think) emitReasoning(think);
        } catch (err) {
        }
      }
    }
    if (!content && !reasoning && rawAll.trim()) {
      try {
        const json = JSON.parse(rawAll.trim());
        const msg = json.choices && json.choices[0] && json.choices[0].message || {};
        content = msg.content || "";
        reasoning = pickReasoning(msg) || rawAll.trim();
        if (content && onToken) onToken(content, content);
      } catch (err) {
        content = rawAll.trim();
      }
    }
    return finishThinking({ content, reasoning, finishReason, onToken });
  }
  function finishThinking({ content, reasoning, finishReason, onToken }) {
    let c = content || "";
    let r = reasoning || "";
    const sp = splitThinking(c);
    if (sp.reasoning) {
      r = r || sp.reasoning;
      c = sp.content;
    }
    if (!c && r) c = r;
    if (!c) c = "(\u7A7A\u56DE\u7B54\uFF1A\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u5185\u5BB9\uFF0C\u53EF\u80FD\u662F\u7AEF\u70B9\u5F02\u5E38\u6216\u88AB\u622A\u65AD)";
    if (c !== content && onToken) onToken(c, c);
    return { content: c, reasoning: r, finishReason: finishReason || "" };
  }
  function safeHref(raw) {
    const u = String(raw || "").trim();
    if (/^(https?:|mailto:|#|\/)/i.test(u)) return u;
    return "#";
  }
  function renderInline(raw) {
    const slots = [];
    const stash = (html) => {
      slots.push(html);
      return `\0${slots.length - 1}`;
    };
    let s = String(raw == null ? "" : raw);
    s = s.replace(/`([^`\n]+)`/g, (_m, code) => stash(`<code class="ai-inline-code">${escapeHtml(code)}</code>`));
    s = s.replace(
      /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
      (_m, alt, href, title) => stash(
        `<img class="ai-img" src="${escapeHtml(safeHref(href))}" alt="${escapeHtml(alt || "")}"${title ? ` title="${escapeHtml(title)}"` : ""} loading="lazy">`
      )
    );
    s = s.replace(
      /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
      (_m, label, href, title) => stash(
        `<a href="${escapeHtml(safeHref(href))}"${title ? ` title="${escapeHtml(title)}"` : ""} target="_blank" rel="noopener">${renderInline(label)}</a>`
      )
    );
    s = s.replace(/https?:\/\/[^\s<>"'`]+/g, (match) => {
      let url = match;
      let tail = "";
      while (/[.,;:!?)\]}'"。，；：！？、）】》]$/.test(url)) {
        tail = url.slice(-1) + tail;
        url = url.slice(0, -1);
      }
      if (!url) return match;
      return stash(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a>`) + tail;
    });
    s = escapeHtml(s);
    s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_\n]+)__/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|[^_\w])_([^_\n]+)_(?![\w_])/g, "$1<em>$2</em>").replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
    s = s.replace(/\[(\d+)\]/g, '<sup class="ai-cite">[$1]</sup>');
    return s.replace(/\u0000(\d+)\u0001/g, (_m, i) => slots[Number(i)] || "");
  }
  function splitTableRow(row) {
    const s = String(row || "").trim().replace(/^\|/, "").replace(/\|$/, "");
    const cells = [];
    let cur = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === "\\" && i + 1 < s.length) {
        const next = s[i + 1];
        cur += next === "|" ? "|" : `\\${next}`;
        i++;
      } else if (ch === "|") {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }
  function isTableStart(lines, i) {
    const head = lines[i];
    const sep = lines[i + 1];
    if (!head || !sep || !head.includes("|") || !sep.includes("-")) return false;
    return /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(sep);
  }
  function renderTable(lines, start) {
    const headers = splitTableRow(lines[start]);
    const seps = splitTableRow(lines[start + 1]);
    const aligns = seps.map((c) => /^:.*:$/.test(c) ? "center" : /:$/.test(c) ? "right" : /^:/.test(c) ? "left" : "");
    let html = `<div class="ai-table-wrap"><table><thead><tr>${headers.map((c, idx) => `<th${aligns[idx] ? ` style="text-align:${aligns[idx]}"` : ""}>${renderInline(c)}</th>`).join("")}</tr></thead><tbody>`;
    let i = start + 2;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim() || !line.includes("|")) break;
      if (/^\s*(`{3,}|~{3,})/.test(line)) break;
      const cells = splitTableRow(line);
      html += `<tr>${headers.map((_h, idx) => `<td${aligns[idx] ? ` style="text-align:${aligns[idx]}"` : ""}>${renderInline(cells[idx] || "")}</td>`).join("")}</tr>`;
      i++;
    }
    html += `</tbody></table></div>`;
    return { html, next: i };
  }
  function renderList(lines, start) {
    let html = "";
    const stack = [];
    let i = start;
    const closeTop = () => {
      const top = stack.pop();
      if (top.liOpen) html += "</li>";
      html += `</${top.tag}>`;
    };
    while (i < lines.length) {
      const line = lines[i];
      const m = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      if (!m) {
        if (!line.trim()) {
          const next = lines[i + 1];
          if (next && /^\s*(?:[-*+]|\d+[.)])\s+/.test(next)) {
            i++;
            continue;
          }
          break;
        }
        if (/^\s+/.test(line) && stack.length && stack[stack.length - 1].liOpen) {
          html += `<br>${renderInline(line.trim())}`;
          i++;
          continue;
        }
        break;
      }
      const indent = m[1].replace(/\t/g, "    ").length;
      const tag = /^\d/.test(m[2]) ? "ol" : "ul";
      const startNum = tag === "ol" ? parseInt(m[2], 10) || 1 : 1;
      while (stack.length && stack[stack.length - 1].indent > indent) closeTop();
      while (stack.length && stack[stack.length - 1].indent === indent && stack[stack.length - 1].tag !== tag) closeTop();
      const top = stack[stack.length - 1];
      if (!top || top.indent < indent) {
        html += `<${tag}${tag === "ol" && startNum !== 1 ? ` start="${startNum}"` : ""}>`;
        stack.push({ indent, tag, liOpen: false });
      } else if (top.liOpen) {
        html += "</li>";
        top.liOpen = false;
      }
      const cur = stack[stack.length - 1];
      let content = m[3];
      if (tag === "ul") content = content.replace(/^\[([ xX])\]\s+/, (_x, c) => c.toLowerCase() === "x" ? "\u2611 " : "\u2610 ");
      html += `<li>${renderInline(content)}`;
      cur.liOpen = true;
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (!l.trim()) break;
        if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(l)) break;
        if (/^\s+/.test(l)) {
          html += `<br>${renderInline(l.trim())}`;
          i++;
          continue;
        }
        break;
      }
    }
    while (stack.length) closeTop();
    return { html, next: i };
  }
  function renderBlocks(lines) {
    const out = [];
    let para = [];
    const flushPara = () => {
      if (para.length) {
        out.push(`<p>${para.map(renderInline).join("<br>")}</p>`);
        para = [];
      }
    };
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const fence = line.match(/^\s*(`{3,}|~{3,})\s*([^\s`]*)(?:\s+[^`]*)?$/);
      if (fence) {
        flushPara();
        const marker = fence[1][0];
        const minLen = fence[1].length;
        const lang = fence[2] || "";
        const code = [];
        const closeRe = new RegExp(`^\\s*${marker === "`" ? "`" : "~"}{${minLen},}\\s*$`);
        i++;
        while (i < lines.length && !closeRe.test(lines[i])) {
          code.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        const rawCode = code.join("\n");
        out.push(
          `<div class="ai-code"><div class="ai-code-head"><span class="ai-code-lang">${escapeHtml(lang || "code")}</span><button type="button" class="ai-code-copy" data-copy-code="${escapeHtml(rawCode)}">\u590D\u5236</button></div><pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ""}>${escapeHtml(rawCode)}</code></pre></div>`
        );
        continue;
      }
      if (isTableStart(lines, i)) {
        flushPara();
        const res = renderTable(lines, i);
        out.push(res.html);
        i = res.next;
        continue;
      }
      if (/^\s{0,3}>\s?/.test(line)) {
        flushPara();
        const quoted = [];
        while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
          quoted.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
          i++;
        }
        out.push(`<blockquote>${renderBlocks(quoted)}</blockquote>`);
        continue;
      }
      if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
        flushPara();
        out.push("<hr>");
        i++;
        continue;
      }
      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (heading) {
        flushPara();
        const lv = heading[1].length;
        out.push(`<h${lv} class="ai-h ai-h${lv}">${renderInline(heading[2])}</h${lv}>`);
        i++;
        continue;
      }
      if (/^\s{0,3}(?:[-*+]|\d+[.)])\s+/.test(line)) {
        flushPara();
        const res = renderList(lines, i);
        out.push(res.html);
        i = res.next;
        continue;
      }
      if (!line.trim()) {
        flushPara();
        i++;
        continue;
      }
      para.push(line.trim());
      i++;
    }
    flushPara();
    return out.join("\n");
  }
  function renderAnswer(text) {
    return renderBlocks(String(text == null ? "" : text).replace(/\r\n?/g, "\n").split("\n"));
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }
  function toast(msg) {
    let el2 = document.querySelector(".ai-toast");
    if (!el2) {
      el2 = document.createElement("div");
      el2.className = "ai-toast";
      document.body.appendChild(el2);
    }
    el2.textContent = msg;
    el2.classList.add("show");
    clearTimeout(el2._t);
    el2._t = setTimeout(() => el2.classList.remove("show"), 2600);
  }
  var sharedCorpusInstance = null;
  async function getCorpus(urls2) {
    if (!sharedCorpusInstance) sharedCorpusInstance = new Corpus();
    if (!sharedCorpusInstance.loaded) await sharedCorpusInstance.load(urls2);
    return sharedCorpusInstance;
  }

  // <stdin>
  var state = {
    query: "",
    mode: "hybrid",
    results: [],
    selected: /* @__PURE__ */ new Set(),
    cursor: -1,
    // ↑/↓ 在结果列表里的游标
    history: [],
    controller: null,
    corpus: null
  };
  var el = (sel, root = document) => root.querySelector(sel);
  var els = (sel, root = document) => [...root.querySelectorAll(sel)];
  function stickToBottom(node) {
    if (!node) return;
    const prev = node.style.scrollBehavior;
    node.style.scrollBehavior = "auto";
    node.scrollTop = node.scrollHeight;
    node.style.scrollBehavior = prev;
  }
  function urls() {
    const box = el("#ai-console");
    return { index: box?.dataset.index, embeddings: box?.dataset.embeddings || null };
  }
  async function kb() {
    if (!state.corpus) state.corpus = await getCorpus(urls());
    return state.corpus;
  }
  function paintMeta() {
    const box = el("#ai-meta");
    if (!box) return;
    const st = settings();
    if (!state.corpus || !state.corpus.loaded) {
      box.textContent = "\u6B63\u5728\u52A0\u8F7D\u7AD9\u5185\u8BED\u6599\u2026";
      return;
    }
    const m = state.corpus.meta || {};
    const stats = m.stats || {};
    const parts = [
      `${stats.posts || state.corpus.docs.length} \u7BC7`,
      `${(stats.words || 0).toLocaleString()} \u8BCD`,
      `${state.corpus.chunks.length} \u4E2A\u68C0\u7D22\u5757`,
      state.corpus.embeddings ? `\u5411\u91CF\u7D22\u5F15 \u2713 ${state.corpus.embeddings.dim}d / ${state.corpus.embeddings.model || "custom"}` : "\u5411\u91CF\u7D22\u5F15 \u2717\uFF08\u5F53\u524D\u4E3A BM25 \u8BCD\u6CD5\u68C0\u7D22\uFF09",
      st.endpoint ? `\u751F\u6210\u6A21\u578B ${st.model}` : "\u751F\u6210\u6A21\u578B\u672A\u914D\u7F6E"
    ];
    box.textContent = parts.join(" \xB7 ");
  }
  async function runSearch() {
    const box = el("#ai-results");
    if (!box) return;
    const input = el("#ai-q");
    state.query = (input?.value || "").trim();
    if (!state.query) {
      box.innerHTML = '<p class="ai-hint">\u8F93\u5165\u95EE\u9898\u6216\u5173\u952E\u8BCD\uFF0C\u56DE\u8F66\u5373\u53EF\u3002\u652F\u6301\u4E2D\u82F1\u6587\u6DF7\u8F93\uFF0C\u4F8B\u5982 <code>\u6607\u817E GX10 \u5E76\u884C\u63A8\u7406</code>\u3001<code>backpropagation weights</code>\u3002</p>';
      state.results = [];
      state.selected.clear();
      paintActions();
      return;
    }
    box.innerHTML = '<p class="ai-hint">\u68C0\u7D22\u4E2D\u2026</p>';
    try {
      const c = await kb();
      state.results = await c.search(state.query, { topK: 24, mode: state.mode });
      state.selected = new Set(state.results.slice(0, settings().topK).map((_, i) => i));
      state.cursor = -1;
      if (!state.results.length) {
        box.innerHTML = `<p class="ai-hint">\u6CA1\u6709\u627E\u5230\u4E0E\u300C${escapeHtml(state.query)}\u300D\u76F8\u5173\u7684\u5185\u5BB9\u3002\u53EF\u4EE5\u6362\u4E2A\u8BF4\u6CD5\uFF0C\u6216\u5230 <a href="/for-agents/">Agent \u63A5\u53E3</a> \u76F4\u63A5\u62C9\u53D6\u5168\u91CF\u8BED\u6599\u3002</p>`;
        return;
      }
      box.innerHTML = state.results.map((r, i) => {
        const c2 = r.chunk;
        const on = state.selected.has(i);
        return `<li class="ai-hit${on ? " on" : ""}${i === state.cursor ? " is-cursor" : ""}" data-i="${i}">
          <label class="ai-hit-check"><input type="checkbox" data-i="${i}" ${on ? "checked" : ""} title="\u52FE\u9009\u540E\u4F5C\u4E3A\u56DE\u7B54\u4E0A\u4E0B\u6587" /></label>
          <div class="ai-hit-main">
            <a class="ai-hit-title" href="${escapeHtml(c2.url)}">${escapeHtml(c2.title)}</a>
            <div class="ai-hit-sec">${escapeHtml(c2.section || "\u6B63\u6587")} <span class="ai-score" title="lexical ${r.lexical.toFixed(2)} / vector ${(r.vector || 0).toFixed(2)}">score ${r.score.toFixed(3)}</span></div>
            <p class="ai-hit-snip">${snippet(c2, state.query)}</p>
          </div>
          <div class="ai-hit-side">
            <button data-ask="${escapeHtml(state.query)}">\u95EE AI</button>
            <button data-only="${escapeHtml(c2.slug)}">\u53EA\u770B\u8FD9\u7BC7</button>
          </div>
        </li>`;
      }).join("");
      bindHits();
    } catch (err) {
      box.innerHTML = `<p class="ai-hint ai-error">\u68C0\u7D22\u5931\u8D25\uFF1A${escapeHtml(err.message)}</p>`;
    }
    paintMeta();
    paintActions();
  }
  function bindHits() {
    els("#ai-results input[type=checkbox]").forEach(
      (cb) => cb.addEventListener("change", () => {
        const i = Number(cb.dataset.i);
        cb.checked ? state.selected.add(i) : state.selected.delete(i);
        cb.closest("li").classList.toggle("on", cb.checked);
        paintActions();
      })
    );
    els("#ai-results [data-ask]").forEach(
      (b) => b.addEventListener("click", () => {
        const input = el("#ai-ask-input");
        if (input) {
          input.value = b.dataset.ask;
          input.focus();
        }
      })
    );
    els("#ai-results [data-only]").forEach(
      (b) => b.addEventListener("click", async () => {
        const c = await kb();
        const doc = c.docs.find((d) => d.slug === b.dataset.only);
        if (!doc) return;
        location.href = doc.url + "?ask=" + encodeURIComponent(state.query || doc.title);
      })
    );
  }
  function selectedResults() {
    const picked = [...state.selected].map((i) => state.results[i]).filter(Boolean);
    return picked.length ? picked : state.results.slice(0, settings().topK);
  }
  function moveCursor(delta) {
    if (!state.results.length) return;
    const n = state.results.length;
    state.cursor = state.cursor < 0 ? delta > 0 ? 0 : n - 1 : (state.cursor + delta + n) % n;
    els("#ai-results .ai-hit").forEach((node, i) => node.classList.toggle("is-cursor", i === state.cursor));
    els("#ai-results .ai-hit")[state.cursor]?.scrollIntoView({ block: "nearest" });
  }
  function paintActions() {
    const box = el("#ai-context-count");
    if (!box) return;
    const fullOn = !!el("#ai-full-docs")?.checked;
    box.textContent = fullOn ? `\u6574\u7BC7\u539F\u6587\u6A21\u5F0F \xB7 \u5DF2\u9009 ${state.selected.size} \u6BB5\uFF08\u5C06\u6309\u6587\u7AE0\u53BB\u91CD\u53D1\u9001\u5B8C\u6574 Markdown\uFF09` : `\u5DF2\u9009 ${state.selected.size} \u6BB5\u4F5C\u4E3A\u4E0A\u4E0B\u6587`;
  }
  async function fullContextFor(results) {
    const docs = [];
    const seen = /* @__PURE__ */ new Set();
    for (const r of results || []) {
      const doc = r.doc || r.chunk?.doc || r;
      const key = doc?.slug || doc?.url;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      docs.push(doc);
      if (docs.length >= 8) break;
    }
    if (!docs.length) return null;
    const fetched = await Promise.all(
      docs.map(async (doc) => {
        try {
          return { doc, markdown: await fetchMarkdown(docMarkdownUrl(doc)) };
        } catch (err) {
          return null;
        }
      })
    );
    const entries = fetched.filter(Boolean);
    if (!entries.length) return null;
    return buildFullContext(entries, settings().fullContextChars);
  }
  function paintChat() {
    const box = el("#ai-chat");
    if (!box) return;
    if (!state.history.length) {
      box.innerHTML = `<div class="ai-empty"><p class="ai-empty-title">\u5148\u68C0\u7D22\uFF0C\u518D\u63D0\u95EE</p>
      <p>\u5DE6\u4FA7\u52FE\u9009\u7684\u539F\u6587\u7247\u6BB5\u4F1A\u4F5C\u4E3A\u4E0A\u4E0B\u6587\u5582\u7ED9\u6A21\u578B\uFF1B\u4E5F\u53EF\u4EE5\u5728\u4E0B\u65B9\u8F93\u5165\u6846\u76F4\u63A5\u95EE\u3002\u6CA1\u914D\u7F6E\u672C\u5730\u6A21\u578B\u65F6\uFF0C\u53EF\u4EE5\u590D\u5236\u5DE6\u4FA7\u539F\u6587\u7247\u6BB5\u3002</p></div>`;
      return;
    }
    box.innerHTML = state.history.map((m, idx) => {
      if (m.role === "user") return `<div class="ai-msg user" style="--i:${idx}"><div class="ai-bubble">${escapeHtml(m.content)}</div></div>`;
      const cites = (m.sources || []).map((s) => `<a class="ai-src" href="${escapeHtml(s.url)}" title="${escapeHtml(s.section || "")}">[${s.n}] ${escapeHtml(s.title)}</a>`).join("");
      const think = m.reasoning ? `<details class="ai-think"><summary>\u{1F4AD} \u601D\u8003\u8FC7\u7A0B\uFF08${m.reasoning.length} \u5B57\uFF09</summary><pre>${escapeHtml(m.reasoning)}</pre></details>` : "";
      const body = m.error ? `<pre class="ai-error">${escapeHtml(m.content)}</pre>` : `${think}<div class="ai-answer">${renderAnswer(m.content)}</div>`;
      return `<div class="ai-msg bot${m.error ? " is-error" : ""}" style="--i:${idx}"><div class="ai-bubble">${body}
        ${cites ? `<div class="ai-sources">${cites}</div>` : ""}</div>
        <div class="ai-msg-tools"><button data-copy-answer="${escapeHtml(m.content)}">\u590D\u5236\u56DE\u7B54</button></div></div>`;
    }).join("");
    box.scrollTop = box.scrollHeight;
  }
  async function askHere() {
    const input = el("#ai-ask-input");
    const question = (input?.value || "").trim();
    if (!question) return;
    input.value = "";
    const st = settings();
    state.history.push({ role: "user", content: question });
    state.history.push({ role: "assistant", content: "", reasoning: "", sources: [] });
    paintChat();
    const answer = state.history[state.history.length - 1];
    const bubble = el("#ai-chat").lastElementChild?.querySelector(".ai-bubble");
    if (bubble) {
      bubble.innerHTML = '<details class="ai-think" open hidden><summary></summary><pre></pre></details><div class="ai-answer"></div>';
    }
    const thinkEl = bubble?.querySelector(".ai-think");
    const thinkSummary = thinkEl?.querySelector("summary");
    const thinkPre = thinkEl?.querySelector("pre");
    const answerEl = bubble?.querySelector(".ai-answer");
    let followThink = true;
    thinkPre?.addEventListener(
      "scroll",
      () => {
        followThink = thinkPre.scrollHeight - thinkPre.scrollTop - thinkPre.clientHeight < 28;
      },
      { passive: true }
    );
    const renderStream = () => {
      if (!bubble || !answerEl) return;
      const sp = splitThinking(answer.content || "");
      const think = answer.reasoning || sp.reasoning;
      const content = sp.content;
      if (thinkEl) {
        thinkEl.hidden = !think;
        if (think) {
          const label = `\u{1F4AD} \u601D\u8003\u8FC7\u7A0B\uFF08${think.length} \u5B57${content ? "" : " \xB7 \u751F\u6210\u4E2D\u2026"}\uFF09`;
          if (thinkSummary.textContent !== label) thinkSummary.textContent = label;
          if (thinkPre.textContent !== think) {
            thinkPre.textContent = think;
            if (followThink) thinkPre.scrollTop = thinkPre.scrollHeight;
          }
        }
      }
      const body = content ? renderAnswer(content) : '<span class="ai-dots"><i></i><i></i><i></i></span> \u68C0\u7D22\u5E76\u751F\u6210\u4E2D\u2026';
      answerEl.innerHTML = `${body}${content ? '<span class="ai-caret"></span>' : ""}`;
      stickToBottom(el("#ai-chat"));
    };
    renderStream();
    const btn = el("#ai-ask-send");
    try {
      const c = await kb();
      let results = selectedResults();
      if (!results.length) results = await c.search(question, { topK: st.topK, mode: state.mode });
      const fullOn = !!el("#ai-full-docs")?.checked;
      let ctx = null;
      let ctxLabel = "\u3010\u7AD9\u5185\u539F\u6587\u7247\u6BB5\u3011";
      let fullHint = "";
      if (fullOn) {
        ctx = await fullContextFor(results);
        if (ctx) {
          ctxLabel = "\u3010\u7AD9\u5185\u539F\u6587\uFF08\u6574\u7BC7 Markdown\uFF0C\u975E\u7247\u6BB5\u68C0\u7D22\uFF09\u3011";
          fullHint = "\n\n\u672C\u6B21\u4E0A\u4E0B\u6587\u662F\u6240\u9009\u6587\u7AE0\u5BF9\u5E94\u7684\u6574\u7BC7 Markdown \u539F\u6587\uFF08\u4E0D\u662F\u7247\u6BB5\u68C0\u7D22\u7ED3\u679C\uFF09\u3002";
          if (ctx.truncated) toast(`\u539F\u6587\u5171 ${ctx.totalChars} \u5B57\u7B26\uFF0C\u8D85\u8FC7 fullContextChars=${st.fullContextChars}\uFF0C\u5DF2\u622A\u65AD\u53D1\u9001`);
        } else {
          toast("\u6574\u7BC7\u539F\u6587\u83B7\u53D6\u5931\u8D25\uFF0C\u5DF2\u9000\u56DE\u7247\u6BB5\u68C0\u7D22");
        }
      }
      if (!ctx) ctx = buildContext(results, st.maxContextChars);
      answer.sources = ctx.sources;
      const recent = state.history.slice(0, -2).filter((m) => m.role === "user" && m.content || m.role === "assistant" && m.content && !m.error).slice(-6).map((m) => ({ role: m.role, content: m.content }));
      const messages = [
        {
          role: "system",
          content: `${st.systemPrompt}

\u672C\u6B21\u53EF\u5F15\u7528\u7684\u8D44\u6599\u7F16\u53F7\uFF1A${ctx.sources.map((s) => `[${s.n}] ${s.title}`).join("\uFF1B") || "\uFF08\u65E0\uFF09"}${fullHint}`
        },
        ...recent,
        { role: "user", content: `${ctxLabel}
${ctx.text || "\uFF08\u672A\u68C0\u7D22\u5230\u76F8\u5173\u5185\u5BB9\uFF09"}

\u3010\u6211\u7684\u95EE\u9898\u3011
${question}` }
      ];
      if (btn) {
        btn.textContent = "\u505C\u6B62";
        btn.classList.add("ai-stop");
      }
      state.controller = new AbortController();
      let frame = 0;
      const schedulePaint = () => {
        if (frame) return;
        const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(fn, 60);
        frame = raf(() => {
          frame = 0;
          renderStream();
        });
      };
      const out = await streamChat({
        messages,
        signal: state.controller.signal,
        onToken: (_d, acc) => {
          answer.content = acc;
          schedulePaint();
        },
        onReasoning: (_d, acc) => {
          answer.reasoning = acc;
          schedulePaint();
        },
        maxTokens: st.maxTokens
      });
      answer.content = out.content || "(\u7A7A\u56DE\u7B54)";
      answer.reasoning = out.reasoning || "";
    } catch (err) {
      const stopped = /^已停止生成/.test(String(err && err.message ? err.message : err));
      if (stopped && (answer.content || answer.reasoning)) {
        answer.stopped = true;
        const sp = splitThinking(answer.content || answer.reasoning || "");
        if (!answer.reasoning && sp.reasoning) answer.reasoning = sp.reasoning;
        answer.content = sp.content || answer.content || answer.reasoning;
      } else {
        answer.error = true;
        answer.content = `${err && err.message ? err.message : err}`;
      }
    } finally {
      if (btn) {
        btn.textContent = "\u63D0\u95EE";
        btn.classList.remove("ai-stop");
      }
      state.controller = null;
      paintChat();
      paintMeta();
    }
  }
  function bindConsole() {
    const fullToggle = el("#ai-full-docs");
    if (fullToggle) fullToggle.addEventListener("change", paintActions);
    const chatBox = el("#ai-chat");
    if (chatBox)
      chatBox.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-copy-answer],[data-copy-code]");
        if (!btn) return;
        ev.preventDefault();
        await copyText(btn.dataset.copyCode !== void 0 ? btn.dataset.copyCode : btn.dataset.copyAnswer || "");
        toast(btn.dataset.copyCode !== void 0 ? "\u4EE3\u7801\u5DF2\u590D\u5236" : "\u5DF2\u590D\u5236\u56DE\u7B54");
      });
    const q = el("#ai-q");
    if (q) {
      q.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          moveCursor(ev.key === "ArrowDown" ? 1 : -1);
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          if (state.cursor >= 0 && state.results[state.cursor]) {
            location.href = state.results[state.cursor].chunk.url;
            return;
          }
          runSearch();
        } else if (ev.key === "Escape") {
          ev.stopPropagation();
          const had = !!q.value;
          q.value = "";
          q.blur();
          state.cursor = -1;
          runSearch();
          if (had) toast("\u5DF2\u6E05\u7A7A\u641C\u7D22");
        }
      });
    }
    const askInputPre = el("#ai-ask-input");
    if (askInputPre)
      askInputPre.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && !ev.shiftKey) {
          ev.stopPropagation();
          askInputPre.value = "";
          askInputPre.blur();
        }
      });
    const searchBtn = el("#ai-search-btn");
    if (searchBtn) searchBtn.addEventListener("click", runSearch);
    els("#ai-modes button").forEach(
      (b) => b.addEventListener("click", () => {
        state.mode = b.dataset.mode;
        els("#ai-modes button").forEach((x) => x.classList.toggle("on", x === b));
        runSearch();
      })
    );
    const askInput = el("#ai-ask-input");
    if (askInput)
      askInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.shiftKey) {
          ev.preventDefault();
          askHere();
        }
      });
    const askBtn = el("#ai-ask-send");
    if (askBtn)
      askBtn.addEventListener("click", () => {
        if (state.controller) {
          state.controller.abort();
          return;
        }
        askHere();
      });
    const copyAll = el("#ai-copy-context");
    if (copyAll)
      copyAll.addEventListener("click", async () => {
        const st = settings();
        const results = selectedResults();
        let ctx = null;
        if (el("#ai-full-docs")?.checked) ctx = await fullContextFor(results);
        const text = ctx ? ctx.text : buildContext(results, st.maxContextChars).text;
        await copyText(`\u95EE\u9898\uFF1A${state.query || "(\u65E0)"}

${text}`);
        toast(ctx ? "\u5DF2\u590D\u5236\u6574\u7BC7\u539F\u6587 Markdown" : "\u5DF2\u590D\u5236\u52FE\u9009\u7684\u539F\u6587\u7247\u6BB5");
      });
    const clear = el("#ai-clear-chat");
    if (clear)
      clear.addEventListener("click", () => {
        state.history = [];
        paintChat();
      });
    const reload = el("#ai-reload");
    if (reload)
      reload.addEventListener("click", () => {
        state.corpus = null;
        location.reload();
      });
  }
  function boot() {
    if (!el("#ai-console")) return;
    bindConsole();
    paintChat();
    paintMeta();
    const params = new URLSearchParams(location.search);
    const preset = params.get("q") || params.get("ask");
    if (preset) {
      const input = el("#ai-q");
      if (input) input.value = preset;
      runSearch().then(() => {
        if (params.get("ask")) {
          const a = el("#ai-ask-input");
          if (a) {
            a.value = preset;
            askHere();
          }
        }
      });
    } else {
      kb().then(paintMeta).catch((err) => {
        const box = el("#ai-meta");
        if (box) box.textContent = `\u8BED\u6599\u52A0\u8F7D\u5931\u8D25\uFF1A${err.message}`;
      });
    }
  }
  boot();
})();
