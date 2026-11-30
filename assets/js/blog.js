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

  window.addEventListener('langchange', function () {
    requestAnimationFrame(syncAll);
  });
  window.addEventListener('load', syncAll);
  syncAll();
})();
