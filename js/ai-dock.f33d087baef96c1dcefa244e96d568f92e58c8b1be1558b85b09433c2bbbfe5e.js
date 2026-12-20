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
  function saveSettings(patch) {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    } catch (err) {
      saved = {};
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...saved, ...patch }));
  }
  function resetSettings() {
    localStorage.removeItem(SETTINGS_KEY);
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
    async load(urls) {
      if (this.loaded) return this;
      const res = await fetch(urls.index, { cache: "no-cache" });
      if (!res.ok) throw new Error(`\u7D22\u5F15\u52A0\u8F7D\u5931\u8D25 HTTP ${res.status} (${urls.index})`);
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
      if (urls.embeddings) {
        try {
          const r = await fetch(urls.embeddings, { cache: "no-cache" });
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
  function buildAskPrompt(question, results, st, opts = {}) {
    const full = !!opts.full;
    const ctx = opts.ctx || buildContext(results, st.maxContextChars);
    return [
      `\u6211\u5728\u9605\u8BFB\u535A\u5BA2\u300A${st.urls.sitetitle || st.urls.siteTitle || "SparkBigBang"}\u300B\uFF0C\u8BF7\u57FA\u4E8E\u4E0B\u9762\u7684${full ? "\u6574\u7BC7\u539F\u6587 Markdown" : "\u539F\u6587\u7247\u6BB5"}\u56DE\u7B54\u6211\u7684\u95EE\u9898\u3002`,
      "\u8981\u6C42\uFF1A\u53EA\u4F9D\u636E\u8D44\u6599\u4F5C\u7B54\uFF1B\u5728\u5F15\u7528\u5904\u6807\u6CE8 [n]\uFF1B\u8D44\u6599\u4E0D\u8DB3\u65F6\u76F4\u63A5\u8BF4\u660E\u6CA1\u6709\u76F8\u5173\u5185\u5BB9\uFF1B\u6280\u672F\u672F\u8BED\u4FDD\u7559\u82F1\u6587\uFF1B\u6700\u540E\u5217\u51FA\u53C2\u8003\u6587\u7AE0\u6807\u9898\u4E0E\u94FE\u63A5\u3002",
      "",
      `\u6211\u7684\u95EE\u9898\uFF1A${question}`,
      "",
      full ? "\u3010\u6574\u7BC7\u539F\u6587 Markdown\u3011" : "\u3010\u68C0\u7D22\u5230\u7684\u539F\u6587\u7247\u6BB5\u3011",
      ctx.text || "\uFF08\u65E0\u68C0\u7D22\u7ED3\u679C\uFF0C\u8BF7\u76F4\u63A5\u8BF4\u660E\u535A\u5BA2\u4E2D\u6CA1\u6709\u76F8\u5173\u5185\u5BB9\uFF09"
    ].join("\n");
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
  async function probeModels({ baseUrl, apiKey, signal } = {}) {
    const st = settings();
    const base = baseUrl || st.baseUrl;
    if (!base) return { ok: false, models: [], error: "\u6CA1\u6709\u53EF\u7528\u7684 base url" };
    const key = apiKey != null ? apiKey : st.apiKey;
    const t0 = Date.now();
    try {
      const res = await fetch(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {}, signal });
      const latencyMs = Date.now() - t0;
      if (!res.ok) return { ok: false, models: [], latencyMs, error: `HTTP ${res.status}\uFF08${base}/models\uFF09` };
      const data = await res.json().catch(() => null);
      const models = Array.isArray(data && data.data) ? data.data.map((m) => m.id).filter(Boolean) : [];
      return { ok: true, models, latencyMs, base };
    } catch (err) {
      return { ok: false, models: [], latencyMs: Date.now() - t0, error: chatFetchError(err, { baseUrl: base, endpoint: base }) };
    }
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
  async function getCorpus(urls) {
    if (!sharedCorpusInstance) sharedCorpusInstance = new Corpus();
    if (!sharedCorpusInstance.loaded) await sharedCorpusInstance.load(urls);
    return sharedCorpusInstance;
  }

  // <stdin>
  var corpus = { loaded: false, docs: [], chunks: [], embeddings: null };
  var history = [];
  var controller = null;
  var el = (id) => document.getElementById(id);
  function stickToBottom(node) {
    if (!node) return;
    const prev = node.style.scrollBehavior;
    node.style.scrollBehavior = "auto";
    node.scrollTop = node.scrollHeight;
    node.style.scrollBehavior = prev;
  }
  function pageContext() {
    const dock = el("ai-dock");
    return {
      slug: dock?.dataset.slug || "",
      title: dock?.dataset.title || document.title,
      url: dock?.dataset.url || location.href,
      md: dock?.dataset.md || "",
      isPost: dock?.dataset.post === "true"
    };
  }
  async function ensureCorpus() {
    const dock = el("ai-dock");
    corpus = await getCorpus({ index: dock?.dataset.index, embeddings: dock?.dataset.embeddings || null });
    return corpus;
  }
  var netState = "idle";
  function statusLine() {
    const st = settings();
    const bits = [corpus.loaded ? `\u{1F4DA} ${corpus.docs.length} \u7BC7 / ${corpus.chunks.length} \u5757` : "\u7D22\u5F15\u672A\u52A0\u8F7D"];
    bits.push(corpus.embeddings ? `\u5411\u91CF \u2713 ${corpus.embeddings.dim}d` : "\u5411\u91CF \u2717 \u5173\u952E\u8BCD");
    const host = (st.baseUrl || st.endpoint || "").replace(/^https?:\/\//, "");
    bits.push(st.endpoint ? `\u{1F9E0} ${st.model || "\u9ED8\u8BA4\u6A21\u578B"} @ ${host}` : "\u672A\u914D\u7F6E\u6A21\u578B");
    if (netState === "ok") bits.push("\u8FDE\u901A \u2713");
    else if (netState === "bad") bits.push("\u8FDE\u901A \u2717");
    return bits.join(" \xB7 ");
  }
  function paintStatus() {
    const box = el("ai-status");
    if (!box) return;
    box.textContent = statusLine();
    box.dataset.state = netState;
  }
  function paintMessages() {
    const list = el("ai-messages");
    if (!list) return;
    const st = settings();
    if (!history.length) {
      list.innerHTML = `<div class="ai-empty">
      <p class="ai-empty-title">\u4F60\u597D\uFF0C\u6211\u662F\u300A${escapeHtml(st.urls.sitetitle || st.urls.siteTitle || "\u672C\u7AD9")}\u300B\u7684 AI \u52A9\u624B</p>
      <p>\u56DE\u7B54\u53EA\u57FA\u4E8E\u7AD9\u5185\u8BED\u6599\uFF0C\u5E76\u9644\u53EF\u70B9\u51FB\u7684\u51FA\u5904\u3002\u6CA1\u63A5\u672C\u5730\u6A21\u578B\u65F6\uFF0C\u53EF\u4EE5\u300C\u590D\u5236 Prompt\u300D\u5E26\u8D70\u7ED9\u4F60\u4E60\u60EF\u7684\u5927\u6A21\u578B\u3002</p>
      <div class="ai-suggest">
        <button data-ai-ask="\u8FD9\u4E2A\u535A\u5BA2\u90FD\u5199\u4E86\u4EC0\u4E48\uFF1F">\u8FD9\u4E2A\u535A\u5BA2\u90FD\u5199\u4E86\u4EC0\u4E48\uFF1F</button>
        <button data-ai-ask="\u7528\u4E09\u53E5\u8BDD\u603B\u7ED3\u6700\u8FD1\u7684\u6587\u7AE0">\u7528\u4E09\u53E5\u8BDD\u603B\u7ED3\u6700\u8FD1\u7684\u6587\u7AE0</button>
        <button data-ai-ask="\u6709\u54EA\u4E9B\u503C\u5F97\u52A8\u624B\u5B9E\u8DF5\u7684\u9879\u76EE\uFF1F">\u6709\u54EA\u4E9B\u503C\u5F97\u52A8\u624B\u5B9E\u8DF5\u7684\u9879\u76EE\uFF1F</button>
      </div>
    </div>`;
      return;
    }
    list.innerHTML = history.map((m, idx) => {
      if (m.role === "user") return `<div class="ai-msg user" style="--i:${idx}"><div class="ai-bubble">${escapeHtml(m.content)}</div></div>`;
      const cites = (m.sources || []).map((s) => `<a class="ai-src" href="${escapeHtml(s.url)}" title="${escapeHtml(s.section || "")}">[${s.n}] ${escapeHtml(s.title)}</a>`).join("");
      const think = m.reasoning ? `<details class="ai-think"><summary>\u{1F4AD} \u601D\u8003\u8FC7\u7A0B\uFF08${m.reasoning.length} \u5B57\uFF09</summary><pre>${escapeHtml(m.reasoning)}</pre></details>` : "";
      const body = m.error ? `<pre class="ai-error">${escapeHtml(m.content)}</pre>` : `${think}<div class="ai-answer">${renderAnswer(m.content)}</div>`;
      return `<div class="ai-msg bot${m.error ? " is-error" : ""}" style="--i:${idx}">
        <div class="ai-bubble">${body}${cites ? `<div class="ai-sources">${cites}</div>` : ""}</div>
        <div class="ai-msg-tools"><button data-copy-answer="${escapeHtml(m.content)}">\u590D\u5236</button><button data-ai-retry="${idx}">\u91CD\u8BD5</button></div>
      </div>`;
    }).join("");
    list.scrollTop = list.scrollHeight;
  }
  async function ask(question, opts = {}) {
    if (!question || !question.trim()) return;
    const input = el("ai-input");
    if (input) input.value = "";
    openDock();
    history.push({ role: "user", content: question });
    history.push({ role: "assistant", content: "", reasoning: "", sources: [] });
    paintMessages();
    const answer = history[history.length - 1];
    const bubble = el("ai-messages")?.lastElementChild?.querySelector(".ai-bubble");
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
      const body = content ? renderAnswer(content) : '<span class="ai-dots"><i></i><i></i><i></i></span> \u68C0\u7D22\u7AD9\u5185\u8BED\u6599\u5E76\u601D\u8003\u4E2D\u2026';
      answerEl.innerHTML = `${body}${content ? '<span class="ai-caret"></span>' : ""}`;
      stickToBottom(el("ai-messages"));
    };
    renderStream();
    const st = settings();
    const sendBtn = el("ai-send");
    try {
      const kb = await ensureCorpus();
      const pageCtx = pageContext();
      const scope = el("ai-scope-page");
      const fullBox = el("ai-full-page");
      const topK = st.topK || 6;
      const fullPage = pageCtx.isPost && (opts.full || fullBox && fullBox.checked);
      const scopeToPage = pageCtx.isPost && (opts.scope || scope && scope.checked || fullPage);
      let ctx = null;
      let ctxLabel = "\u3010\u7AD9\u5185\u539F\u6587\u7247\u6BB5\u3011";
      let fullHint = "";
      if (fullPage) {
        const mdUrl = pageCtx.md || `${location.pathname.replace(/\/?$/, "/")}index.md`;
        try {
          const md = await fetchMarkdown(mdUrl);
          ctx = buildFullContext([{ doc: { title: pageCtx.title, url: pageCtx.url }, markdown: md }], st.fullContextChars);
          ctxLabel = "\u3010\u7AD9\u5185\u539F\u6587\uFF08\u6574\u7BC7 Markdown\uFF0C\u975E\u7247\u6BB5\u68C0\u7D22\uFF09\u3011";
          fullHint = "\n\n\u672C\u6B21\u4E0A\u4E0B\u6587\u662F\u5F53\u524D\u6587\u7AE0\u7684\u6574\u7BC7 Markdown \u539F\u6587\uFF08\u4E0D\u662F\u7247\u6BB5\u68C0\u7D22\u7ED3\u679C\uFF09\u3002";
          if (ctx.truncated) toast(`\u539F\u6587\u5171 ${ctx.totalChars} \u5B57\u7B26\uFF0C\u8D85\u8FC7 fullContextChars=${st.fullContextChars}\uFF0C\u5DF2\u622A\u65AD\u53D1\u9001`);
        } catch (err) {
          toast("\u6574\u7BC7 Markdown \u83B7\u53D6\u5931\u8D25\uFF0C\u5DF2\u9000\u56DE\u672C\u9875\u68C0\u7D22\u7247\u6BB5");
        }
      }
      if (!ctx) {
        let results;
        if (scopeToPage) {
          results = await kb.search(question, { topK: topK * 2, mode: opts.mode || "hybrid", slug: pageCtx.slug });
          if (results.length < topK) {
            const seen = new Set(results.map((r) => r.chunk.i));
            for (const r of kb.pageChunks(pageCtx.slug, topK)) {
              if (results.length >= topK) break;
              if (seen.has(r.chunk.i)) continue;
              results.push(r);
              seen.add(r.chunk.i);
            }
          }
          results = results.slice(0, topK);
        } else {
          results = await kb.search(question, { topK: topK * 3, mode: opts.mode || "hybrid" });
          results = results.slice(0, topK);
        }
        ctx = buildContext(results, st.maxContextChars);
      }
      answer.sources = ctx.sources;
      const recent = history.slice(0, -2).filter((m) => m.role === "user" && m.content || m.role === "assistant" && m.content && !m.error).slice(-6).map((m) => ({ role: m.role, content: m.content }));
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
      if (sendBtn) {
        sendBtn.textContent = "\u505C\u6B62";
        sendBtn.classList.add("ai-stop");
      }
      controller = new AbortController();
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
        signal: controller.signal,
        onToken: (_delta, acc) => {
          answer.content = acc;
          schedulePaint();
        },
        onReasoning: (_delta, acc) => {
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
        answer.content = `${err && err.message ? err.message : err}

\u53EF\u4EE5\u5148\u300C\u590D\u5236 Prompt \u5E26\u8D70\u300D\u628A\u95EE\u9898\u548C\u7AD9\u5185\u8D44\u6599\u5E26\u5230\u4EFB\u610F\u5927\u6A21\u578B\u3002`;
      }
    } finally {
      if (sendBtn) {
        sendBtn.textContent = "\u53D1\u9001";
        sendBtn.classList.remove("ai-stop");
      }
      controller = null;
      paintMessages();
      paintStatus();
      attachFallbackCopy(question);
    }
  }
  function attachFallbackCopy(question) {
    const lastMsg = el("ai-messages").lastElementChild?.querySelector(".ai-msg-tools");
    if (!lastMsg) return;
    const btn = document.createElement("button");
    btn.textContent = "\u590D\u5236 Prompt \u5E26\u8D70";
    btn.onclick = async () => {
      const kb = await ensureCorpus().catch(() => null);
      const results = kb ? await kb.search(question, { topK: settings().topK }) : [];
      await copyText(buildAskPrompt(question, results, settings()));
      toast("Prompt \u5DF2\u590D\u5236");
    };
    lastMsg.appendChild(btn);
  }
  var lastFocused = null;
  function openDock() {
    const panel = el("ai-panel");
    const fab = el("ai-fab");
    if (!panel) return;
    lastFocused = document.activeElement;
    panel.hidden = false;
    panel.classList.add("open");
    if (fab) fab.classList.add("active");
    fab?.setAttribute("aria-expanded", "true");
    paintStatus();
    const input = el("ai-input");
    if (input) setTimeout(() => input.focus(), 30);
    probeStatusOnce();
  }
  function closeDock() {
    const panel = el("ai-panel");
    const fab = el("ai-fab");
    if (panel) {
      panel.hidden = true;
      panel.classList.remove("open");
    }
    if (fab) {
      fab.classList.remove("active");
      fab.setAttribute("aria-expanded", "false");
    }
    if (lastFocused && typeof lastFocused.focus === "function") {
      try {
        lastFocused.focus();
      } catch (err) {
      }
    }
  }
  var probedOnce = false;
  async function probeStatusOnce() {
    if (probedOnce) return;
    const st = settings();
    if (!st.baseUrl) return;
    probedOnce = true;
    const probe = await probeModels({ baseUrl: st.baseUrl });
    netState = probe.ok ? "ok" : "bad";
    if (probe.ok) fillModelList(probe.models);
    paintStatus();
  }
  function toggleSettings(show) {
    const box = el("ai-settings");
    if (!box) return;
    box.hidden = show === void 0 ? !box.hidden : !show;
    if (!box.hidden) {
      const st = settings();
      const f = settingsForm();
      f.endpoint.value = st.endpoint;
      f.model.value = st.model;
      f.apiKey.value = st.apiKey;
      f.embedEndpoint.value = st.embedEndpoint;
      f.embedModel.value = st.embedModel;
    }
  }
  function settingsForm() {
    return {
      endpoint: el("ai-cfg-endpoint"),
      model: el("ai-cfg-model"),
      apiKey: el("ai-cfg-key"),
      embedEndpoint: el("ai-cfg-embed"),
      embedModel: el("ai-cfg-embed-model")
    };
  }
  var paletteItems = [];
  var paletteCursor = 0;
  var paletteOpen = false;
  function openPalette() {
    const box = el("ai-palette");
    if (!box) return;
    box.hidden = false;
    paletteOpen = true;
    const input = el("ai-palette-input");
    if (input) {
      input.value = "";
      setTimeout(() => input.focus(), 20);
    }
    renderPalette("");
  }
  function closePalette() {
    const box = el("ai-palette");
    if (box) box.hidden = true;
    const input = el("ai-palette-input");
    if (input && document.activeElement === input) input.blur();
    paletteItems = [];
    paletteCursor = 0;
    paletteOpen = false;
  }
  async function renderPalette(query) {
    const list = el("ai-palette-results");
    if (!list) return;
    const u = settings().urls || {};
    const cmds = [
      { kind: "cmd", label: "\u{1F4AC} \u6253\u5F00 AI \u52A9\u624B\u9762\u677F", run: () => (closePalette(), openDock()) },
      { kind: "cmd", label: "\u{1F9ED} \u6253\u5F00 AI \u63A7\u5236\u53F0\uFF08\u68C0\u7D22 + \u95EE\u7B54\uFF09", run: () => location.href = u.console || "/ai/" },
      {
        kind: "cmd",
        label: `\u{1F916} \u5728 AI \u63A7\u5236\u53F0\u63D0\u95EE\uFF1A${query || "\u2026"}`,
        hidden: !(query || "").trim(),
        run: () => location.href = `${u.console || "/ai/"}?q=${encodeURIComponent(query)}`
      },
      { kind: "cmd", label: "\u{1F4C4} \u5168\u7AD9 llms.txt\uFF08\u7ED9 LLM \u7684\u76EE\u5F55\uFF09", run: () => window.open(u.llms || "/llms.txt", "_blank") },
      { kind: "cmd", label: "\u{1F9EC} \u7ED3\u6784\u5316\u8BED\u6599 ai/index.json", run: () => window.open(u.index || "/ai/index.json", "_blank") },
      { kind: "cmd", label: "\u{1F50C} Agent / MCP \u63A5\u5165\u8BF4\u660E", run: () => location.href = u.agents || "/for-agents/" },
      { kind: "cmd", label: "\u{1F3F7}\uFE0F \u6807\u7B7E\u4E91", run: () => location.href = u.tags || "/tags/" },
      { kind: "cmd", label: "\u{1F4DA} \u7CFB\u5217", run: () => location.href = u.series || "/series/" }
    ].filter((c) => !c.hidden);
    let hits = [];
    if ((query || "").trim()) {
      try {
        const kb = await ensureCorpus();
        const seen = /* @__PURE__ */ new Set();
        hits = (await kb.search(query, { topK: 8 })).filter((r) => seen.has(r.chunk.slug) ? false : seen.add(r.chunk.slug)).map((r) => ({
          kind: "doc",
          label: r.chunk.title,
          sub: r.chunk.section || r.chunk.doc?.description || "",
          run: () => location.href = r.chunk.url
        }));
      } catch (err) {
        hits = [{ kind: "doc", label: `\u26A0\uFE0F \u7D22\u5F15\u52A0\u8F7D\u5931\u8D25\uFF1A${err.message}`, run: () => {
        } }];
      }
    }
    paletteItems = [...hits, ...cmds];
    paletteCursor = 0;
    list.innerHTML = paletteItems.map(
      (it, i) => `<li class="${i === paletteCursor ? "on" : ""}" data-idx="${i}">
           <span class="ai-p-kind">${it.kind === "doc" ? "\u6587\u7AE0" : "\u547D\u4EE4"}</span>
           <span class="ai-p-label">${escapeHtml(it.label)}</span>
           ${it.sub ? `<span class="ai-p-sub">${escapeHtml(it.sub)}</span>` : ""}
         </li>`
    ).join("");
  }
  function movePalette(delta) {
    if (!paletteItems.length) return;
    paletteCursor = (paletteCursor + delta + paletteItems.length) % paletteItems.length;
    [...el("ai-palette-results").children].forEach((li, i) => li.classList.toggle("on", i === paletteCursor));
  }
  function bindGlobalActions() {
    document.addEventListener("click", async (ev) => {
      const t = ev.target.closest("[data-ai-ask],[data-ai-action],[data-copy-answer],[data-copy-code],[data-ai-retry]");
      if (!t) return;
      const st = settings();
      if (t.dataset.aiRetry !== void 0) {
        ev.preventDefault();
        const i = Number(t.dataset.aiRetry);
        let question2 = "";
        for (let k = i - 1; k >= 0; k--) {
          if (history[k] && history[k].role === "user") {
            question2 = history[k].content;
            break;
          }
        }
        if (!question2) return toast("\u627E\u4E0D\u5230\u539F\u59CB\u95EE\u9898");
        history = history.slice(0, Math.max(0, i - 1));
        paintMessages();
        ask(question2);
        return;
      }
      if (t.dataset.copyAnswer !== void 0) {
        ev.preventDefault();
        await copyText(t.dataset.copyAnswer);
        toast("\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F");
        return;
      }
      if (t.dataset.copyCode !== void 0) {
        ev.preventDefault();
        await copyText(t.dataset.copyCode);
        toast("\u4EE3\u7801\u5DF2\u590D\u5236");
        return;
      }
      if (t.dataset.aiAsk) {
        ev.preventDefault();
        ask(t.dataset.aiAsk, { scope: t.dataset.scope === "page", full: t.dataset.full === "true" });
        return;
      }
      const action = t.dataset.aiAction;
      if (!action) return;
      ev.preventDefault();
      const question = t.dataset.question || "";
      if (action === "ask") {
        ask(question, { scope: t.dataset.scope === "page", full: t.dataset.full === "true" });
      } else if (action === "copy-cite") {
        await copyText(`${pageContext().title}
${pageContext().url}
\u6765\u6E90: ${st.urls.sitetitle || st.urls.siteTitle || "SparkBigBang"}`);
        toast("\u5F15\u7528\u683C\u5F0F\u5DF2\u590D\u5236");
      } else if (action === "use-local") {
        const cfg = baseConfig();
        const f = settingsForm();
        if (f.endpoint) f.endpoint.value = cfg.endpoint || "";
        if (f.model) f.model.value = cfg.model || "";
        if (f.embedEndpoint) f.embedEndpoint.value = cfg.embedendpoint || "";
        if (f.embedModel) f.embedModel.value = cfg.embedmodel || "";
        if (f.apiKey && cfg.apikey) f.apiKey.value = cfg.apikey;
        toast("\u5DF2\u6309\u7AD9\u70B9\u9ED8\u8BA4\u914D\u7F6E\uFF08\u672C\u673A vLLM\uFF09\u586B\u597D\u8868\u5355\uFF0C\u70B9\u300C\u4FDD\u5B58\u300D\u751F\u6548");
      } else if (action === "test-endpoint" || action === "probe-models") {
        const label = t.textContent;
        t.textContent = "\u68C0\u6D4B\u4E2D\u2026";
        t.disabled = true;
        const cur = settings();
        const probe = await probeModels({ baseUrl: cur.baseUrl });
        if (probe.ok) {
          netState = "ok";
          fillModelList(probe.models);
          const f = settingsForm();
          if (f.model && !f.model.value && probe.models.length) f.model.value = probe.models[0];
          t.textContent = action === "probe-models" ? `\u2713 ${probe.models.length} \u4E2A\u6A21\u578B` : `\u2713 \u8FDE\u901A ${probe.latencyMs}ms`;
          toast(`\u7AEF\u70B9\u53EF\u7528\uFF1A${cur.baseUrl}\uFF08${probe.latencyMs}ms \xB7 ${probe.models.length} \u4E2A\u6A21\u578B\uFF09`);
        } else {
          netState = "bad";
          t.textContent = "\u2717 \u4E0D\u53EF\u8FBE";
          toast(String(probe.error).slice(0, 180));
        }
        paintStatus();
        setTimeout(() => {
          t.textContent = label;
          t.disabled = false;
        }, 4e3);
      }
    });
  }
  function fillModelList(models) {
    const list = document.getElementById("ai-model-list");
    if (!list || !Array.isArray(models)) return;
    list.innerHTML = models.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("");
  }
  function bindDock() {
    const fab = el("ai-fab");
    if (fab) fab.addEventListener("click", () => el("ai-panel")?.classList.contains("open") ? closeDock() : openDock());
    const closeBtn = el("ai-close");
    if (closeBtn) closeBtn.addEventListener("click", closeDock);
    const settingsBtn = el("ai-settings-btn");
    if (settingsBtn) settingsBtn.addEventListener("click", () => toggleSettings());
    const saveBtn = el("ai-save-settings");
    if (saveBtn)
      saveBtn.addEventListener("click", () => {
        const f = settingsForm();
        saveSettings({
          endpoint: f.endpoint.value.trim(),
          model: f.model.value.trim(),
          apiKey: f.apiKey.value.trim(),
          embedEndpoint: f.embedEndpoint.value.trim(),
          embedModel: f.embedModel.value.trim()
        });
        toast("\u5DF2\u4FDD\u5B58\u5230\u672C\u673A\u6D4F\u89C8\u5668\uFF08localStorage\uFF0C\u4E0D\u4F1A\u4E0A\u4F20\uFF09");
        toggleSettings(false);
        paintStatus();
      });
    const resetBtn = el("ai-reset-settings");
    if (resetBtn)
      resetBtn.addEventListener("click", () => {
        resetSettings();
        toast("\u5DF2\u6062\u590D config.yaml \u9ED8\u8BA4\u503C");
        toggleSettings(true);
        paintStatus();
      });
    const fullBox = el("ai-full-page");
    const scopeBox = el("ai-scope-page");
    if (fullBox && scopeBox) {
      fullBox.addEventListener("change", () => {
        if (fullBox.checked) scopeBox.checked = true;
      });
    }
    const clearBtn = el("ai-clear");
    if (clearBtn)
      clearBtn.addEventListener("click", () => {
        history = [];
        paintMessages();
      });
    const send = el("ai-send");
    if (send)
      send.addEventListener("click", () => {
        if (controller) {
          controller.abort();
          return;
        }
        ask(el("ai-input") ? el("ai-input").value : "");
      });
    const input = el("ai-input");
    if (input)
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.shiftKey) {
          ev.preventDefault();
          ask(input.value);
        }
      });
  }
  function bindPalette() {
    const input = el("ai-palette-input");
    if (!input) return;
    let timer = null;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      const v = input.value;
      timer = setTimeout(() => renderPalette(v), 120);
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        movePalette(1);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        movePalette(-1);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const item = paletteItems[paletteCursor];
        if (item) item.run();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closePalette();
      }
    });
    el("ai-palette-results")?.addEventListener("click", (ev) => {
      const li = ev.target.closest("li[data-idx]");
      if (li) paletteItems[Number(li.dataset.idx)]?.run();
    });
    el("ai-palette")?.addEventListener("click", (ev) => {
      if (ev.target.id === "ai-palette") closePalette();
    });
    el("ai-palette-close")?.addEventListener("click", () => closePalette());
  }
  function handleEscape(ev) {
    for (const fn of typeof window !== "undefined" && window.BlogAIEscapeHooks || []) {
      try {
        if (fn(ev)) return true;
      } catch (err) {
      }
    }
    const paletteBox = el("ai-palette");
    if (paletteOpen || paletteBox && !paletteBox.hidden) {
      closePalette();
      return true;
    }
    const settingsBox = el("ai-settings");
    if (settingsBox && !settingsBox.hidden) {
      toggleSettings(false);
      return true;
    }
    const panel = el("ai-panel");
    if (panel && !panel.hidden) {
      closeDock();
      return true;
    }
    const a = document.activeElement;
    if (a && /input|textarea|select/i.test(a.tagName || "")) {
      if (a.value) a.value = "";
      a.blur();
      return true;
    }
    return false;
  }
  function bindShortcuts() {
    document.addEventListener("keydown", (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && String(ev.key).toLowerCase() === "k") {
        ev.preventDefault();
        paletteOpen ? closePalette() : openPalette();
        return;
      }
      if (ev.key === "Escape") {
        if (handleEscape(ev)) {
          ev.preventDefault();
          ev.stopPropagation();
        }
        return;
      }
      const typing = /input|textarea/i.test(document.activeElement?.tagName || "");
      if (!typing && ev.key === "/") {
        ev.preventDefault();
        openPalette();
      }
    });
    document.addEventListener("keyup", (ev) => {
      if (ev.key !== "Escape" && ev.key !== "Esc") return;
      const box = el("ai-palette");
      if (paletteOpen || box && !box.hidden) {
        ev.preventDefault();
        closePalette();
      }
    });
    const hero = el("ai-hero-input");
    if (hero)
      hero.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          ask(hero.value);
        } else if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          const had = !!hero.value;
          hero.value = "";
          hero.blur();
          if (had) toast("\u5DF2\u6E05\u7A7A\u8F93\u5165");
        }
      });
  }
  function sharedCorpus() {
    return ensureCorpus();
  }
  function boot() {
    if (typeof document === "undefined") return;
    if (!el("ai-dock")) return;
    bindGlobalActions();
    bindDock();
    bindPalette();
    bindShortcuts();
    paintMessages();
    paintStatus();
    if (pageContext().isPost) ensureCorpus().then(paintStatus).catch(() => {
    });
    if (typeof window !== "undefined") {
      window.BlogAIEscapeHooks = window.BlogAIEscapeHooks || [];
      window.BlogAI = Object.assign(window.BlogAI || {}, {
        ask,
        openDock,
        closeDock,
        openPalette,
        closePalette,
        handleEscape,
        ensureCorpus
      });
    }
    const q = new URLSearchParams(location.search).get("ask");
    if (q) ask(q);
  }
  boot();
})();
