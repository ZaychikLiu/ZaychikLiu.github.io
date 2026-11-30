// 博客阅读增强：阅读进度、时长估算、灯箱缩放与完整图注、上下篇导读、代码/BibTeX/锚点复制
(function () {
  /* 1. 顶部阅读进度条 */
  var progressBar = document.createElement('div');
  progressBar.className = 'blog-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  function updateProgress() {
    var y = window.scrollY || window.pageYOffset;
    var max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    var ratio = Math.min(Math.max(y / max, 0), 1);
    progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  window.addEventListener('load', updateProgress);
  updateProgress();

  function currentLang() {
    return document.documentElement.lang === 'zh-CN' || document.documentElement.lang === 'zh' ? 'zh' : 'en';
  }

  /* Toast 提示 */
  var toastTimer = null;
  var toastEl = document.createElement('div');
  toastEl.className = 'copy-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  toastEl.hidden = true;
  document.body.appendChild(toastEl);

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-open');
      toastTimer = setTimeout(function () { toastEl.hidden = true; }, 180);
    }, 1500);
  }

  /* 2. 中英双语阅读时长估算（仅当服务端未预计算 data-read-en 时动态补充，适配早期随笔） */
  var metaEl = document.querySelector('.post-meta');
  var readingSpan = null;
  if (metaEl && !metaEl.hasAttribute('data-read-en')) {
    readingSpan = document.createElement('span');
    readingSpan.id = 'reading-time';
    metaEl.appendChild(readingSpan);
  }

  function updateReadingTime() {
    if (!readingSpan) return;
    var lang = currentLang();
    var activeBody = document.querySelector('.post-body[data-lang-content="' + lang + '"]');
    if (!activeBody) activeBody = document.querySelector('.post-body:not([hidden])');
    if (!activeBody) return;

    var clone = activeBody.cloneNode(true);
    clone.querySelectorAll('.katex-mathml, .katex-html, svg, script, style').forEach(function (el) {
      el.remove();
    });
    var text = (clone.textContent || '').trim();
    if (lang === 'zh') {
      var cjkCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
      var latinWords = text.replace(/[\u4e00-\u9fff]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
      var minsZh = Math.max(1, Math.round((cjkCount + latinWords * 1.5) / 360));
      readingSpan.textContent = ' · 约 ' + minsZh + ' 分钟阅读';
    } else {
      var words = text.split(/\s+/).filter(Boolean).length;
      var minsEn = Math.max(1, Math.round(words / 220));
      readingSpan.textContent = ' · ~' + minsEn + ' min read';
    }
  }

  /* 3. 文章配图灯箱（短标题 + 1×/Fit 缩放 + 完整图注与外链） */
  var lightbox = document.createElement('dialog');
  lightbox.className = 'lightbox-modal';
  lightbox.setAttribute('aria-label', 'Figure inspection');
  lightbox.innerHTML =
    '<div class="lightbox-head">' +
    '<span id="blog-lightbox-title" class="lightbox-title"></span>' +
    '<div class="lightbox-actions">' +
    '<button type="button" id="blog-lightbox-zoom" class="lightbox-zoom-btn" aria-pressed="false">1× Actual</button>' +
    '<button type="button" class="qr-close" data-blog-lightbox-close aria-label="Close">×</button>' +
    '</div>' +
    '</div>' +
    '<div id="blog-lightbox-body" class="lightbox-body">' +
    '<img id="blog-lightbox-img" src="" alt="">' +
    '</div>' +
    '<div id="blog-lightbox-caption" class="lightbox-caption"></div>';
  document.body.appendChild(lightbox);

  var lbImg = document.getElementById('blog-lightbox-img');
  var lbBody = document.getElementById('blog-lightbox-body');
  var lbTitle = document.getElementById('blog-lightbox-title');
  var lbCaption = document.getElementById('blog-lightbox-caption');
  var lbZoom = document.getElementById('blog-lightbox-zoom');
  var lbClose = lightbox.querySelector('[data-blog-lightbox-close]');
  var zoomed = false;

  function setZoom(state) {
    zoomed = Boolean(state);
    if (lbBody) lbBody.classList.toggle('is-zoomed', zoomed);
    if (lbZoom) {
      var zh = currentLang() === 'zh';
      lbZoom.setAttribute('aria-pressed', String(zoomed));
      lbZoom.textContent = zoomed ? (zh ? '适应窗口' : 'Fit screen') : (zh ? '1× 原图' : '1× Actual');
    }
  }

  if (lbZoom) {
    lbZoom.addEventListener('click', function () {
      setZoom(!zoomed);
    });
  }
  if (lbImg) {
    lbImg.addEventListener('click', function () {
      setZoom(!zoomed);
    });
  }
  if (lbClose) {
    lbClose.addEventListener('click', function () {
      lightbox.close();
    });
  }
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', function () {
    setZoom(false);
  });

  function extractShortTitle(img) {
    var fig = img.closest('figure');
    var cap = fig ? fig.querySelector('figcaption') : null;
    if (cap) {
      var strong = cap.querySelector('strong');
      if (strong && strong.textContent) return strong.textContent.trim();
    }
    return currentLang() === 'zh' ? '原论文插图' : 'Paper figure';
  }

  if (typeof lightbox.showModal === 'function') {
    document.querySelectorAll('.post-body img').forEach(function (img) {
      img.addEventListener('click', function () {
        if (!lbImg || !lbTitle) return;
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt || 'Article figure';
        lbTitle.textContent = extractShortTitle(img);
        if (lbCaption) {
          var fig = img.closest('figure');
          var cap = fig ? fig.querySelector('figcaption') : null;
          if (cap) {
            lbCaption.innerHTML = cap.innerHTML;
            lbCaption.hidden = false;
          } else if (img.alt) {
            lbCaption.textContent = img.alt;
            lbCaption.hidden = false;
          } else {
            lbCaption.innerHTML = '';
            lbCaption.hidden = true;
          }
        }
        setZoom(false);
        if (!lightbox.open) lightbox.showModal();
      });
    });
  }

  /* 4. 按专栏/类别分流的上/下一篇导读卡片 */
  var posts = [
      {
          "slug": "beyond-vision",
          "series": "essays",
          "zh": "Vision之外",
          "en": "Beyond Vision"
      },
      {
          "slug": "rethinking-vision-centric",
          "series": "essays",
          "zh": "警惕 Vision Centric",
          "en": "Rethinking Vision-Centricity"
      },
      {
          "slug": "3d-as-interface",
          "series": "essays",
          "zh": "3D更应该定位为交互手段而非通用智能",
          "en": "3D as an Interaction Interface Rather Than General Intelligence"
      },
      {
          "slug": "millennium-prize",
          "series": "essays",
          "zh": "0.6B模型能解决千禧年难题吗？",
          "en": "Can a 0.6B Model Solve the Millennium Prize?"
      },
      {
          "slug": "llm-as-unified-model",
          "series": "essays",
          "zh": "为什么 LLM 才是真正的统一模型，以及三个仍值得投入的方向",
          "en": "Why LLMs Are the Real Unified Model (and Three Directions Still Worth Exploring)"
      },
      {
          "slug": "modern-decoder-block",
          "series": "llm-arch",
          "zh": "现代 LLM 为什么收敛成这套结构：Pre-Norm、RMSNorm、SwiGLU 与 GQA",
          "en": "Why Modern LLMs Converged on Pre-Norm, RMSNorm, SwiGLU, and GQA"
      },
      {
          "slug": "rope-math-and-long-context",
          "series": "llm-arch",
          "zh": "RoPE 旋转位置编码的推导与长上下文边界",
          "en": "Rotary Position Embeddings: Derivation and Long-Context Limits"
      },
      {
          "slug": "beyond-rope-nope-conv-kda",
          "series": "llm-arch",
          "zh": "拿掉 RoPE 之后靠什么记位置：NoPE、因果短卷积与 KDA",
          "en": "What Replaces RoPE? Implicit Position in NoPE, Short Conv, and KDA"
      },
      {
          "slug": "why-transformers-can-loop",
          "series": "llm-arch",
          "zh": "Transformer 为什么能循环：残差流子空间与 TC⁰/NC¹ 深度边界",
          "en": "Why Transformers Can Loop: Orthogonal Residual Streams and Circuit Depth"
      },
      {
          "slug": "adaptive-halting-act-to-pondernet",
          "series": "llm-arch",
          "zh": "自适应停机为什么难训：从 ACT 梯度陷阱到 PonderNet",
          "en": "Why Adaptive Halting Is Hard to Train: From ACT to PonderNet"
      },
      {
          "slug": "training-stable-loop-models",
          "series": "llm-arch",
          "zh": "深层循环 Transformer 怎么训稳：范数膨胀、Sandwich Norm 与 TBPTT",
          "en": "Keeping Deep Looped Transformers Stable: Norm Growth, Sandwich Norm, and TBPTT"
      },
      {
          "slug": "are-loop-models-worth-it",
          "series": "llm-arch",
          "zh": "循环模型在等算力下真的更划算吗：Huginn、Ouro 与 SMELT",
          "en": "Are Looped Transformers Worth It at Equal Compute? Huginn, Ouro, and SMELT"
      },
      {
          "slug": "llm-memory-arithmetic-and-loop-bandwidth",
          "series": "llm-arch",
          "zh": "大模型推理显存算术：TP/EP 分片、KV 交叉点与循环解码带宽",
          "en": "Memory Arithmetic for LLM Serving: TP/EP, KV Crossover, and Looped Decode"
      },
      {
          "slug": "prefill-activations-and-chunked-io",
          "series": "llm-arch",
          "zh": "32K Prefill 的显存峰值从哪来，以及 Chunked Prefill 的访存代价",
          "en": "Where 32K Prefill Memory Spikes Come From—and the I/O Tax of Chunked Prefill"
      },
      {
          "slug": "dynamic-compute-roofline-scheduling",
          "series": "llm-arch",
          "zh": "为什么跳过计算在 GPU 上难提速：Roofline 拐点、MoD、CDB 与空专家",
          "en": "Why Token Skipping Fails on GPUs: The Roofline Ridge, MoD, CDB, and Null Experts"
      },
      {
          "slug": "kv-efficient-architectures-and-loop-cache",
          "series": "llm-arch",
          "zh": "跨层与跨轮怎么共享 KV Cache：SWA、YOCO、PLT 与 FlashLoop",
          "en": "Sharing KV Cache Across Depth and Loops: SWA, YOCO, PLT, and FlashLoop"
      },
      {
          "slug": "external-lookup-memory-ple-engram",
          "series": "llm-arch",
          "zh": "用外部查表代替 FFN 记忆：PLE、STEM、Engram 与 PCIe 预取边界",
          "en": "Offloading FFN Memorization to Lookup Tables: PLE, STEM, Engram, and PCIe Prefetch"
      }
  ];

  var path = location.pathname || '';
  var curPost = null;
  for (var i = 0; i < posts.length; i++) {
    if (path.indexOf(posts[i].slug) !== -1) {
      curPost = posts[i];
      break;
    }
  }

  var seriesPosts = curPost
    ? posts.filter(function (p) { return p.series === curPost.series; })
    : [];
  var curIdx = curPost ? seriesPosts.indexOf(curPost) : -1;

  var foot = document.querySelector('footer.foot');
  var navEl = null;
  if (curIdx !== -1 && foot && foot.parentNode) {
    navEl = document.createElement('nav');
    navEl.className = 'post-nav';
    navEl.setAttribute('aria-label', 'Essay navigation');
    foot.parentNode.insertBefore(navEl, foot);
  }

  var trackNames = {
    'llm-arch': { zh: 'LLM 架构', en: 'LLM Architecture' },
    'systems': { zh: '系统与渲染', en: 'Systems & Rendering' },
    'essays': { zh: '随笔', en: 'Essays' }
  };

  function renderPostNav() {
    if (!navEl || curIdx === -1) return;
    var lang = currentLang();
    var suffix = lang === 'zh' ? '?lang=zh' : '';
    var catSuffix = lang === 'zh' ? '&lang=zh' : '';
    var prev = curIdx > 0 ? seriesPosts[curIdx - 1] : null;
    var next = curIdx < seriesPosts.length - 1 ? seriesPosts[curIdx + 1] : null;

    var html = '';
    if (prev) {
      html +=
        '<a class="post-nav-card is-prev" href="../' + prev.slug + '/' + suffix + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '← 上一篇' : '← Previous') + '</span>' +
        '<span class="post-nav-title">' + prev[lang] + '</span>' +
        '</a>';
    } else if (curPost && trackNames[curPost.series]) {
      html +=
        '<a class="post-nav-card is-prev" href="../../?cat=' + encodeURIComponent(curPost.series) + catSuffix + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '← 分类目录' : '← Category Index') + '</span>' +
        '<span class="post-nav-title">' + trackNames[curPost.series][lang] + '</span>' +
        '</a>';
    } else {
      html += '<span class="post-nav-spacer" aria-hidden="true"></span>';
    }

    if (next) {
      html +=
        '<a class="post-nav-card is-next" href="../' + next.slug + '/' + suffix + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '下一篇 →' : 'Next →') + '</span>' +
        '<span class="post-nav-title">' + next[lang] + '</span>' +
        '</a>';
    } else if (curPost && trackNames[curPost.series]) {
      html +=
        '<a class="post-nav-card is-next" href="../../?cat=' + encodeURIComponent(curPost.series) + catSuffix + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '分类目录 →' : 'Category Index →') + '</span>' +
        '<span class="post-nav-title">' + trackNames[curPost.series][lang] + '</span>' +
        '</a>';
    } else {
      html += '<span class="post-nav-spacer" aria-hidden="true"></span>';
    }

    navEl.innerHTML = html;
  }

  /* 5. 代码块复制（兼容预渲染 .code-wrap 与早期随笔裸 <pre>） */
  function bindCopyBtn(btn, getText, getIdleLabel) {
    btn.addEventListener('click', function () {
      var text = getText();
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () {
          var zh = currentLang() === 'zh';
          btn.textContent = zh ? '已复制 ✓' : 'Copied ✓';
          btn.classList.add('is-copied');
          setTimeout(function () {
            btn.textContent = getIdleLabel();
            btn.classList.remove('is-copied');
          }, 1600);
        }).catch(function () {});
      }
    });
  }

  document.querySelectorAll('.post-body pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (!code || !pre.parentNode) return;
    if (pre.parentElement && pre.parentElement.classList.contains('code-wrap')) {
      var existingBtn = pre.parentElement.querySelector('.code-copy-btn');
      if (existingBtn) {
        bindCopyBtn(
          existingBtn,
          function () { return code.textContent || ''; },
          function () { return currentLang() === 'zh' ? '复制' : 'Copy'; }
        );
      }
      return;
    }
    var wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = currentLang() === 'zh' ? '复制' : 'Copy';
    btn.setAttribute('aria-label', 'Copy code');
    bindCopyBtn(
      btn,
      function () { return code.textContent || ''; },
      function () { return currentLang() === 'zh' ? '复制' : 'Copy'; }
    );
    wrap.appendChild(btn);
  });

  /* 6. BibTeX 引用复制 */
  document.querySelectorAll('.bibtex-copy-btn').forEach(function (btn) {
    var box = btn.closest('.bibtex-box');
    var code = box ? box.querySelector('pre code') : null;
    if (!code) return;
    bindCopyBtn(
      btn,
      function () { return code.textContent || ''; },
      function () { return currentLang() === 'zh' ? '复制 BibTeX' : 'Copy BibTeX'; }
    );
  });

  /* 7. 小节 # 锚点复制与轻提示 */
  document.querySelectorAll('.heading-anchor').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var href = a.getAttribute('href') || '';
      if (window.history && typeof window.history.replaceState === 'function') {
        history.replaceState(null, '', location.pathname + location.search + href);
      }
      var target = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var fullUrl = location.origin + location.pathname + location.search + href;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(fullUrl).then(function () {
          showToast(currentLang() === 'zh' ? '已复制本节链接' : 'Section link copied');
        }).catch(function () {});
      }
    });
  });

  function syncAll() {
    updateReadingTime();
    renderPostNav();
    updateProgress();
  }

  /* 8. 站内全文与标签快速搜索弹层（#blog-search-modal，支持 ⌘K / / 快捷键） */
  (function initBlogSearch() {
    var rootPrefix = location.pathname.indexOf('/blog/2026/') !== -1 ? '../../../' : '';
    var cssLink = document.querySelector('link[href*="style.css"]');
    var verMatch = cssLink ? cssLink.getAttribute('href').match(/v=([0-9a-zA-Z]+)/) : null;
    var verQuery = verMatch ? ('?v=' + verMatch[1]) : '';
    var indexUrl = rootPrefix + 'assets/data/blog-search.json' + verQuery;
    var indexData = null;
    var indexPromise = null;
    var isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
    var kbdText = isMac ? '⌘K' : 'Ctrl K';

    var SEARCH_ICON =
      '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">' +
      '<circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.45"/>' +
      '<path d="M10.5 10.5L13.5 13.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';

    var searchCrumb = document.createElement('button');
    searchCrumb.type = 'button';
    searchCrumb.className = 'blog-search-crumb';
    searchCrumb.innerHTML =
      SEARCH_ICON +
      '<span class="blog-search-crumb-lbl"></span>' +
      '<kbd class="blog-search-crumb-kbd">' + kbdText + '</kbd>';

    var crumbs = document.querySelector('.crumbs');
    var themeToggle = document.getElementById('theme-toggle');
    if (crumbs) {
      if (themeToggle && themeToggle.parentNode === crumbs) {
        crumbs.insertBefore(searchCrumb, themeToggle);
      } else {
        crumbs.appendChild(searchCrumb);
      }
    }

    var sideSearchBtns = [];
    document.querySelectorAll('.toc-side').forEach(function (rail) {
      var head = rail.querySelector('.toc-side-head');
      if (!head) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toc-search-btn';
      btn.innerHTML = SEARCH_ICON + '<span class="toc-search-lbl"></span><kbd>/</kbd>';
      rail.insertBefore(btn, head.nextSibling);
      sideSearchBtns.push(btn);
    });

    var dialog = document.createElement('dialog');
    dialog.id = 'blog-search-modal';
    dialog.className = 'blog-search-modal';
    dialog.setAttribute('aria-label', 'Search blog');
    dialog.innerHTML =
      '<div class="bsm-header">' +
        SEARCH_ICON +
        '<input id="bsm-input" class="bsm-input" type="text" autocomplete="off" spellcheck="false">' +
        '<button type="button" id="bsm-clear" class="bsm-clear" hidden>×</button>' +
        '<button type="button" class="bsm-esc" data-bsm-close>ESC</button>' +
      '</div>' +
      '<div id="bsm-body" class="bsm-body"></div>' +
      '<div class="bsm-foot"><span id="bsm-hint"></span><a id="bsm-archive-link" href="../../"></a></div>';
    document.body.appendChild(dialog);

    var inputEl = document.getElementById('bsm-input');
    var clearEl = document.getElementById('bsm-clear');
    var bodyEl = document.getElementById('bsm-body');
    var hintEl = document.getElementById('bsm-hint');
    var archiveEl = document.getElementById('bsm-archive-link');
    var closeBtn = dialog.querySelector('[data-bsm-close]');
    var activeIdx = 0;

    function esc(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function hl(txt, terms) {
      var out = esc(txt);
      terms.forEach(function (t) {
        var clean = t.replace(/^#/, '');
        if (!clean || clean.length < 2) return;
        var re = new RegExp('(' + clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
        out = out.replace(re, '<mark>$1</mark>');
      });
      return out;
    }

    function resolveHref(relUrl, secId) {
      var base = /^https?:\/\//.test(relUrl) ? relUrl : (rootPrefix + relUrl);
      return secId ? (base + '#' + secId) : base;
    }

    function ensureIndex() {
      if (indexData) return Promise.resolve(indexData);
      if (indexPromise) return indexPromise;
      indexPromise = fetch(indexUrl)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (data && data.posts) {
            data.posts.forEach(function (p) {
              p._tagsLower = (p.tags || []).map(function (t) { return t.toLowerCase(); });
              p._meta = [
                p.title_en, p.title_zh, p.summary_en, p.summary_zh,
                (p.tags || []).join(' '), (p.topics || []).join(' '), p.keywords || ''
              ].join(' ').toLowerCase();
              p._allSecs = (p.sections_en || []).concat(p.sections_zh || []).map(function (s) {
                return s.heading + ' ' + s.text;
              }).join(' ').toLowerCase();
            });
            indexData = data;
          }
          return indexData;
        })
        .catch(function () { return null; });
      return indexPromise;
    }

    function findMatch(p, terms, zh) {
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i];
        if (t.charAt(0) === '#') {
          var tk = t.slice(1);
          if (tk && !p._tagsLower.some(function (tg) { return tg.indexOf(tk) !== -1; })) return null;
        } else if (p._meta.indexOf(t) === -1 && p._allSecs.indexOf(t) === -1) {
          return null;
        }
      }
      var score = 0;
      var titleBlob = (p.title_en + ' ' + p.title_zh).toLowerCase();
      terms.forEach(function (t) {
        var k = t.replace(/^#/, '');
        if (!k) return;
        if (p._tagsLower.indexOf(k) !== -1) score += 12;
        if (titleBlob.indexOf(k) !== -1) score += 10;
        if (p._meta.indexOf(k) !== -1) score += 4;
      });
      var secs = (zh ? p.sections_zh : p.sections_en) || p.sections_en || [];
      var secHit = null;
      for (var j = 0; j < secs.length; j++) {
        var hay = (secs[j].heading + ' ' + secs[j].text).toLowerCase();
        var ok = terms.every(function (t) {
          var k = t.replace(/^#/, '');
          return !k || hay.indexOf(k) !== -1;
        });
        if (ok) {
          secHit = secs[j];
          score += 3;
          break;
        }
      }
      return { post: p, score: score, section: secHit };
    }

    function updateActiveItem(items) {
      items.forEach(function (el, idx) {
        el.classList.toggle('is-selected', idx === activeIdx);
        if (idx === activeIdx && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'nearest' });
        }
      });
    }

    function renderModalBody() {
      var zh = currentLang() === 'zh';
      var q = (inputEl.value || '').trim();
      if (clearEl) clearEl.hidden = !q;

      if (archiveEl) {
        archiveEl.textContent = zh ? '打开完整文章归档 →' : 'Open full blog archive →';
        archiveEl.href = '../../' + (q ? ('?q=' + encodeURIComponent(q) + (zh ? '&lang=zh' : '')) : (zh ? '?lang=zh' : ''));
      }

      if (!indexData) {
        bodyEl.innerHTML = '<div class="bsm-status">' + (zh ? '正在加载搜索索引…' : 'Loading search index…') + '</div>';
        return;
      }

      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      activeIdx = 0;

      if (!terms.length) {
        var tagsHtml = (indexData.featured_tags || []).map(function (ft) {
          return '<button type="button" class="bsm-tag-pill" data-bsm-tag="' + esc(ft.tag) + '">#' + esc(ft.tag) + ' <span>' + ft.count + '</span></button>';
        }).join('');
        var recentsHtml = (indexData.posts || []).slice(0, 6).map(function (p) {
          var title = zh ? p.title_zh : p.title_en;
          var url = zh ? p.url_zh : p.url_en;
          return (
            '<a class="bsm-item" href="' + esc(resolveHref(url, '')) + '">' +
              '<div class="bsm-item-top"><span class="bsm-item-title">' + esc(title) + '</span><span class="bsm-item-date">' + esc(p.date_ym) + '</span></div>' +
              '<div class="bsm-item-meta">' + (p.tags || []).slice(0, 4).map(function (t) { return '<span>#' + esc(t) + '</span>'; }).join('') + '</div>' +
            '</a>'
          );
        }).join('');
        bodyEl.innerHTML =
          '<div class="bsm-section-lbl">' + (zh ? '按标签筛选' : 'Browse by Tag') + '</div>' +
          '<div class="bsm-tag-cloud">' + tagsHtml + '</div>' +
          '<div class="bsm-section-lbl">' + (zh ? '最新文章' : 'Recent Posts') + '</div>' +
          '<div class="bsm-results">' + recentsHtml + '</div>';
      } else {
        var matches = [];
        (indexData.posts || []).forEach(function (p) {
          var m = findMatch(p, terms, zh);
          if (m) matches.push(m);
        });
        matches.sort(function (a, b) { return b.score - a.score; });

        if (!matches.length) {
          bodyEl.innerHTML = '<div class="bsm-status">' + (zh ? '未找到匹配的文章或小节。试试 #LoopLM、MoE、GDN、RoPE。' : 'No matching posts or sections. Try #LoopLM, MoE, GDN, RoPE.') + '</div>';
          return;
        }
        var itemsHtml = matches.map(function (m) {
          var p = m.post;
          var title = zh ? p.title_zh : p.title_en;
          var url = zh ? p.url_zh : p.url_en;
          var secHtml = '';
          if (m.section) {
            secHtml = '<div class="bsm-item-sec">§ ' + hl(m.section.heading, terms) + '</div>';
          }
          var sumTxt = zh ? p.summary_zh : p.summary_en;
          return (
            '<a class="bsm-item" href="' + esc(resolveHref(url, m.section ? m.section.id : '')) + '">' +
              '<div class="bsm-item-top"><span class="bsm-item-title">' + hl(title, terms) + '</span><span class="bsm-item-date">' + esc(p.date_ym) + '</span></div>' +
              secHtml +
              '<div class="bsm-item-desc">' + hl(sumTxt, terms) + '</div>' +
              '<div class="bsm-item-meta">' + (p.tags || []).slice(0, 5).map(function (t) { return '<span>#' + hl(t, terms) + '</span>'; }).join('') + '</div>' +
            '</a>'
          );
        }).join('');
        bodyEl.innerHTML = '<div class="bsm-results">' + itemsHtml + '</div>';
      }

      var rendered = Array.prototype.slice.call(bodyEl.querySelectorAll('.bsm-item'));
      updateActiveItem(rendered);

      bodyEl.querySelectorAll('[data-bsm-tag]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          inputEl.value = '#' + btn.getAttribute('data-bsm-tag');
          renderModalBody();
          inputEl.focus();
        });
      });
    }

    function openSearch(prefill) {
      syncSearchLabels();
      if (typeof prefill === 'string') inputEl.value = prefill;
      renderModalBody();
      if (typeof dialog.showModal === 'function' && !dialog.open) {
        dialog.showModal();
      }
      inputEl.focus();
      inputEl.select();
      ensureIndex().then(function () {
        if (dialog.open) renderModalBody();
      });
    }

    function syncSearchLabels() {
      var zh = currentLang() === 'zh';
      searchCrumb.setAttribute('aria-label', zh ? '搜索博客文章' : 'Search blog posts');
      searchCrumb.setAttribute('title', (zh ? '搜索文章 ' : 'Search posts ') + kbdText);
      searchCrumb.querySelector('.blog-search-crumb-lbl').textContent = zh ? '搜索' : 'Search';
      sideSearchBtns.forEach(function (b) {
        b.setAttribute('aria-label', zh ? '搜索文章与标签' : 'Search posts and tags');
        b.querySelector('.toc-search-lbl').textContent = zh ? '搜索文章 / 标签…' : 'Search notes & tags…';
      });
      if (inputEl) {
        inputEl.placeholder = zh ? '搜索标题、正文小节或 #标签（如 #LoopLM、MoE、GDN）…' : 'Search titles, sections, or #tags (e.g. #LoopLM, MoE, GDN)…';
      }
      if (hintEl) {
        hintEl.textContent = zh ? '↑↓ 选择 · Enter 跳转 · Esc 关闭 · 支持 #标签' : '↑↓ Navigate · Enter Open · Esc Close · Try #tag';
      }
    }

    searchCrumb.addEventListener('click', function () { openSearch(); });
    sideSearchBtns.forEach(function (b) { b.addEventListener('click', function () { openSearch(); }); });
    if (closeBtn) closeBtn.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    if (clearEl) {
      clearEl.addEventListener('click', function () {
        inputEl.value = '';
        renderModalBody();
        inputEl.focus();
      });
    }
    inputEl.addEventListener('input', renderModalBody);
    inputEl.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(bodyEl.querySelectorAll('.bsm-item'));
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % items.length;
        updateActiveItem(items);
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + items.length) % items.length;
        updateActiveItem(items);
      } else if (e.key === 'Enter' && items.length && items[activeIdx]) {
        e.preventDefault();
        location.href = items[activeIdx].getAttribute('href');
        dialog.close();
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialog.open) dialog.close();
        else openSearch();
        return;
      }
      var t = document.activeElement && document.activeElement.tagName;
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT') {
        e.preventDefault();
        openSearch();
      }
    });

    window.addEventListener('langchange', function () {
      syncSearchLabels();
      if (dialog.open) renderModalBody();
    });
    syncSearchLabels();
  })();

  window.addEventListener('langchange', function () {
    requestAnimationFrame(syncAll);
  });
  window.addEventListener('load', syncAll);
  syncAll();
})();
