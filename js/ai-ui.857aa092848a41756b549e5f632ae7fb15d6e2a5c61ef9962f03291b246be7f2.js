(() => {
  // <stdin>
  var TYPED = [
    "\u7528\u5927\u767D\u8BDD\u89E3\u91CA KV Cache",
    "\u5BF9\u6BD4 vLLM \u4E0E TensorRT-LLM",
    "\u8FD9\u7BC7\u8BB2\u4E86\u4EC0\u4E48\uFF1F\u7ED9\u6211 3 \u6761\u8981\u70B9",
    "How does beam search differ from sampling?"
  ];
  function bindTypewriter() {
    const node = document.getElementById("ai-typed");
    const input = document.getElementById("ai-hero-input");
    if (!node || !input) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      node.textContent = TYPED[0];
      return;
    }
    let li = 0;
    let ci = 0;
    let deleting = false;
    const tick = () => {
      const text = TYPED[li];
      if (!deleting) {
        ci++;
        node.textContent = text.slice(0, ci);
        if (ci >= text.length) {
          deleting = true;
          return setTimeout(tick, 2100);
        }
        return setTimeout(tick, 52 + Math.random() * 40);
      }
      ci--;
      node.textContent = text.slice(0, ci);
      if (ci <= 0) {
        deleting = false;
        li = (li + 1) % TYPED.length;
        return setTimeout(tick, 380);
      }
      return setTimeout(tick, 24);
    };
    setTimeout(tick, 900);
  }
  var revealIO = null;
  function revealObserver() {
    if (revealIO) return revealIO;
    revealIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          revealIO.unobserve(e.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    return revealIO;
  }
  function bindReveal(root = document) {
    const nodes = [...root.querySelectorAll(".ai-reveal")].filter((n) => !n.dataset.revealBound);
    if (!nodes.length) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      nodes.forEach((n) => {
        n.dataset.revealBound = "1";
        n.classList.add("is-in");
      });
      return;
    }
    const io = revealObserver();
    nodes.forEach((n, i) => {
      n.dataset.revealBound = "1";
      n.style.setProperty("--i", String(i % 8));
      io.observe(n);
    });
  }
  function unbindReveal(root) {
    if (!revealIO) return;
    root.querySelectorAll(".ai-reveal").forEach((n) => revealIO.unobserve(n));
  }
  function bindReadingProgress() {
    const article = document.querySelector("article.post, .post-content, main article");
    if (!article || document.getElementById("ai-progress")) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bar = document.createElement("div");
    bar.id = "ai-progress";
    bar.className = "ai-progress" + (reduced ? " no-anim" : "");
    document.body.appendChild(bar);
    const onScroll = () => {
      const rect = article.getBoundingClientRect();
      const total = article.scrollHeight - window.innerHeight;
      const done = Math.min(Math.max(-rect.top, 0), Math.max(total, 1));
      bar.style.width = `${done / Math.max(total, 1) * 100}%`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
  function bindTaxFilter() {
    const input = document.getElementById("ai-tax-filter");
    if (!input) return;
    const root = input.closest("main") || document;
    const items = [...root.querySelectorAll(".ai-tag-pill, .ai-series-card")];
    if (!items.length) return;
    const empty = root.querySelector(".ai-tax-empty");
    const apply = () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      for (const node of items) {
        const hay = `${node.dataset.term || ""} ${node.textContent || ""}`.toLowerCase();
        const hit = !q || hay.includes(q);
        node.hidden = !hit;
        if (hit) shown += 1;
      }
      if (empty) empty.hidden = shown > 0;
    };
    input.addEventListener("input", apply);
    apply();
  }
  function bindPagination() {
    const box = document.getElementById("ai-post-list");
    if (!box) return;
    const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const keyOf = (href) => {
      try {
        const u = new URL(href, location.href);
        return u.pathname + u.search;
      } catch (err) {
        return href;
      }
    };
    let currentKey = keyOf(location.href);
    async function load(url, { push = true, scroll = true } = {}) {
      if (box.dataset.loading === "1") return;
      box.dataset.loading = "1";
      box.classList.add("is-loading");
      box.setAttribute("aria-busy", "true");
      try {
        const res = await fetch(url, { headers: { "X-Requested-With": "ai-pager" }, cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const next = doc.getElementById("ai-post-list");
        if (!next) throw new Error("missing #ai-post-list");
        let applied = false;
        const apply = () => {
          if (applied) return;
          applied = true;
          unbindReveal(box);
          box.classList.remove("is-loading");
          box.removeAttribute("aria-busy");
          box.innerHTML = next.innerHTML;
          if (next.dataset.page) box.dataset.page = next.dataset.page;
          if (next.dataset.total) box.dataset.total = next.dataset.total;
          currentKey = keyOf(url);
          if (push) history.pushState({ aiPager: true }, "", url);
          if (doc.title) document.title = doc.title;
          bindReveal(box);
          if (scroll) box.querySelector("h3")?.focus({ preventScroll: true });
        };
        if (document.startViewTransition && !reduced()) {
          try {
            await document.startViewTransition(apply).finished;
          } catch (err) {
            apply();
          }
        } else {
          apply();
        }
        if (scroll) {
          const top = box.getBoundingClientRect().top + window.scrollY - 16;
          window.scrollTo({ top: Math.max(top, 0), behavior: reduced() ? "auto" : "smooth" });
        }
      } catch (err) {
        location.href = url;
      } finally {
        box.dataset.loading = "0";
        box.classList.remove("is-loading");
        box.removeAttribute("aria-busy");
      }
    }
    box.addEventListener("click", (ev) => {
      const a = ev.target instanceof Element ? ev.target.closest("a[data-page-link]") : null;
      if (!a || ev.defaultPrevented) return;
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (a.target && a.target !== "_self") return;
      let url;
      try {
        url = new URL(a.href, location.href);
      } catch (err) {
        return;
      }
      if (url.origin !== location.origin) return;
      ev.preventDefault();
      if (url.pathname + url.search === currentKey) return;
      load(url.href);
    });
    window.addEventListener("popstate", () => {
      if (keyOf(location.href) === currentKey) return;
      load(location.href, { push: false, scroll: false });
    });
  }
  function bindActiveNav() {
    const path = location.pathname.replace(/\/index\.html$/, "/");
    [...document.querySelectorAll(".menu-item a, nav a")].forEach((a) => {
      try {
        if (a.pathname === path || a.pathname !== "/" && path.startsWith(a.pathname)) a.classList.add("is-active");
      } catch (err) {
      }
    });
  }
  function boot() {
    if (typeof document === "undefined") return;
    const run = () => {
      bindTypewriter();
      bindReveal();
      bindReadingProgress();
      bindActiveNav();
      bindTaxFilter();
      bindPagination();
    };
    if (document.body) run();
    else document.addEventListener("DOMContentLoaded", run);
  }
  boot();
})();
