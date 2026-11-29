// 博客阅读增强：顶部阅读进度细线、中英阅读时长估算、配图灯箱放大、文末上下篇导读
(function () {
  /* 1. 顶部 1px 阅读进度条 */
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
  updateProgress();

  /* 2. 中英双语阅读时长估算 */
  var metaEl = document.querySelector('.post-meta');
  var readingSpan = null;
  if (metaEl) {
    readingSpan = document.createElement('span');
    readingSpan.id = 'reading-time';
    metaEl.appendChild(readingSpan);
  }

  function currentLang() {
    return document.documentElement.lang === 'zh-CN' || document.documentElement.lang === 'zh' ? 'zh' : 'en';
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

  /* 3. 文章配图灯箱 */
  var lightbox = document.createElement('dialog');
  lightbox.className = 'lightbox-modal';
  lightbox.setAttribute('aria-label', 'Figure inspection');
  lightbox.innerHTML =
    '<div class="lightbox-head">' +
    '<span id="blog-lightbox-title" class="lightbox-title"></span>' +
    '<button type="button" class="qr-close" data-blog-lightbox-close aria-label="Close">×</button>' +
    '</div>' +
    '<div class="lightbox-body">' +
    '<img id="blog-lightbox-img" src="" alt="">' +
    '</div>';
  document.body.appendChild(lightbox);

  var lbImg = document.getElementById('blog-lightbox-img');
  var lbTitle = document.getElementById('blog-lightbox-title');
  var lbClose = lightbox.querySelector('[data-blog-lightbox-close]');

  if (lbClose) {
    lbClose.addEventListener('click', function () {
      lightbox.close();
    });
  }
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox) lightbox.close();
  });

  if (typeof lightbox.showModal === 'function') {
    document.querySelectorAll('.post-body img').forEach(function (img) {
      img.addEventListener('click', function () {
        if (!lbImg || !lbTitle) return;
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt || 'Article figure';
        lbTitle.textContent = img.alt || 'Figure preview';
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
          "zh": "现代 Decoder Block 拆解：Pre-Norm、RMSNorm、SwiGLU 与 GQA",
          "en": "Pre-Norm, RMSNorm, SwiGLU, and GQA: Inside a Modern Decoder Block"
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
          "zh": "无显式位置编码的注意力：NoPE、因果短卷积与 KDA",
          "en": "Attention Without Positional Encodings: NoPE, Short Convolutions, and KDA"
      },
      {
          "slug": "why-transformers-can-loop",
          "series": "llm-arch",
          "zh": "循环 Transformer 的残差流机制与电路深度边界",
          "en": "Residual Streams and Circuit Depth in Looped Transformers"
      },
      {
          "slug": "adaptive-halting-act-to-pondernet",
          "series": "llm-arch",
          "zh": "自适应停机机制：从 ACT 梯度缺陷到 PonderNet",
          "en": "Adaptive Halting in Neural Networks: From ACT to PonderNet"
      },
      {
          "slug": "training-stable-loop-models",
          "series": "llm-arch",
          "zh": "深层循环 Transformer 的范数膨胀、Sandwich Norm 与 TBPTT",
          "en": "Pre-Norm Growth, Sandwich Norm, and TBPTT in Deep Looped Transformers"
      },
      {
          "slug": "are-loop-models-worth-it",
          "series": "llm-arch",
          "zh": "循环 Transformer 的等算力评测：Huginn、Ouro 与 SMELT",
          "en": "Evaluating Looped Transformers at Equal Compute: Huginn, Ouro, and SMELT"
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
          "zh": "长上下文 Prefill 激活峰值与 Chunked Prefill 的访存代价",
          "en": "Prefill Activation Memory and Chunked Prefill I/O"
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
          "zh": "从 SWA、YOCO 到 PLT 与 FlashLoop：跨层与跨轮的 KV 共享机制",
          "en": "From SWA and YOCO to PLT and FlashLoop: Sharing KV Across Depth and Loops"
      },
      {
          "slug": "external-lookup-memory-ple-engram",
          "series": "llm-arch",
          "zh": "PLE、STEM 与 Engram：将静态记忆卸载至外部查表",
          "en": "PLE, STEM, and Engram: Offloading Memorization to Static Lookup Tables"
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
    'llm-arch': { zh: 'LLM 架构', en: 'LLM Architecture' }
  };

  function renderPostNav() {
    if (!navEl || curIdx === -1) return;
    var lang = currentLang();
    var suffix = lang === 'zh' ? '?lang=zh' : '';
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
        '<a class="post-nav-card is-prev" href="../../?cat=' + encodeURIComponent(curPost.series) + '">' +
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
        '<a class="post-nav-card is-next" href="../../?cat=' + encodeURIComponent(curPost.series) + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '分类目录 →' : 'Category Index →') + '</span>' +
        '<span class="post-nav-title">' + trackNames[curPost.series][lang] + '</span>' +
        '</a>';
    } else {
      html += '<span class="post-nav-spacer" aria-hidden="true"></span>';
    }

    navEl.innerHTML = html;
  }

  /* 5. 代码块外包 .code-wrap 并固定复制按钮（横向滚动不跑出视野） */
  document.querySelectorAll('.post-body pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (!code || !pre.parentNode) return;
    var wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy code');
    btn.addEventListener('click', function () {
      var text = code.textContent || '';
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = 'Copied ✓';
          btn.classList.add('is-copied');
          setTimeout(function () {
            btn.textContent = 'Copy';
            btn.classList.remove('is-copied');
          }, 1600);
        }).catch(function () {});
      }
    });
    wrap.appendChild(btn);
  });

  function syncAll() {
    updateReadingTime();
    renderPostNav();
    updateProgress();
  }

  document.querySelectorAll('[data-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      requestAnimationFrame(syncAll);
    });
  });

  syncAll();
})();
