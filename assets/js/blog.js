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
    return document.documentElement.lang === 'en' ? 'en' : 'zh';
  }

  function updateReadingTime() {
    if (!readingSpan) return;
    var lang = currentLang();
    var activeBody = document.querySelector('.post-body[data-lang-content="' + lang + '"]');
    if (!activeBody) activeBody = document.querySelector('.post-body:not([hidden])');
    if (!activeBody) return;

    var text = (activeBody.textContent || '').trim();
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
      slug: 'beyond-vision',
      series: 'essays',
      zh: 'Vision之外',
      en: 'Beyond Vision'
    },
    {
      slug: 'rethinking-vision-centric',
      series: 'essays',
      zh: '警惕 Vision Centric',
      en: 'Rethinking Vision-Centricity'
    },
    {
      slug: '3d-as-interface',
      series: 'essays',
      zh: '3D更应该定位为交互手段而非通用智能',
      en: '3D as an Interaction Interface Rather Than General Intelligence'
    },
    {
      slug: 'millennium-prize',
      series: 'essays',
      zh: '0.6B模型能解决千禧年难题吗？',
      en: 'Can a 0.6B Model Solve the Millennium Prize?'
    },
    {
      slug: 'modern-decoder-block',
      series: 'seq-primitives',
      zh: '现代 Decoder Block 为什么收束成今天这样？',
      en: "Why Modern LLM Decoder Blocks Converged to Today's Design"
    },
    {
      slug: 'rope-math-and-long-context',
      series: 'seq-primitives',
      zh: 'RoPE 的复数推导、外推补丁与四笔长上下文账',
      en: 'Deriving RoPE from Scratch, Context Extensions, and Its Four Hidden Costs'
    },
    {
      slug: 'beyond-rope-nope-conv-kda',
      series: 'seq-primitives',
      zh: '拿掉 RoPE 之后：NoPE、因果短卷积与 KDA 擦写记忆',
      en: 'Life After RoPE: NoPE, Causal Short Convolutions, and KDA Delta Memory'
    },
    {
      slug: 'why-transformers-can-loop',
      series: 'loop-models',
      zh: 'Transformer 为什么能循环？残差总线与 TC⁰/NC¹ 的分水岭',
      en: 'Why Transformers Can Loop: Residual Buses and the TC⁰/NC¹ Boundary'
    },
    {
      slug: 'adaptive-halting-act-to-pondernet',
      series: 'loop-models',
      zh: '自适应停机为什么难训？从 ACT 梯度断崖到 PonderNet 变分推导',
      en: 'Why Adaptive Halting Breaks Gradients: From ACT to PonderNet'
    },
    {
      slug: 'training-stable-loop-models',
      series: 'loop-models',
      zh: '现代 Loop 怎么训稳？Pre-Norm 范数失控、Sandwich Norm 与 TBPTT 的真实张力',
      en: 'Stabilizing Deep Looped Transformers: Pre-Norm Drift, Sandwich Norm, and TBPTT'
    },
    {
      slug: 'are-loop-models-worth-it',
      series: 'loop-models',
      zh: 'Loop 真的比浅宽模型更划算吗？三段式解耦与 SMELT 对齐实证',
      en: 'Are Looped Models Actually Worth It? Disentangling Axes and SMELT Evidence'
    },
    {
      slug: 'llm-memory-arithmetic-and-loop-bandwidth',
      series: 'llm-systems',
      zh: '大模型显存算术：TP/EP 分片、KV 交叉点与 Loop 带宽悖论',
      en: 'LLM Memory Arithmetic: TP/EP Sharding, KV Crossovers, and the Loop Bandwidth Paradox'
    },
    {
      slug: 'prefill-activations-and-chunked-io',
      series: 'llm-systems',
      zh: '32K Prefill 的瞬时激活账本与 Chunked Prefill 的二次重读代价',
      en: '32K Prefill Activation Lifecycles and the Quadratic IO Cost of Chunked Prefill'
    },
    {
      slug: 'dynamic-compute-roofline-scheduling',
      series: 'llm-systems',
      zh: '动态计算为什么在 GPU 上总是不提速？Roofline 脊点与五种调度路线',
      en: 'Why Dynamic Depth Rarely Speeds Up GPUs: The Roofline Ridge and Five Scheduling Patterns'
    },
    {
      slug: 'kv-efficient-architectures-and-loop-cache',
      series: 'kv-and-memory',
      zh: '省 KV 全景与 Loop 缓存实战：SWA、YOCO、LSE 合并、PLT 与 FlashLoop',
      en: 'KV-Efficient Architectures and Loop Caching: SWA, YOCO, LSE Merging, PLT, and FlashLoop'
    },
    {
      slug: 'external-lookup-memory-ple-engram',
      series: 'kv-and-memory',
      zh: '外挂查表记忆：从 PLE 到 Engram 的哈希门控与 PCIe 异步预取账本',
      en: 'External Lookup Memory: PLE, Engram Hash Gating, and the PCIe Prefetch Budget'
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
    'seq-primitives': { zh: '序列建模基石 · Sequence Modeling Primitives', en: 'Sequence Modeling Primitives' },
    'loop-models': { zh: '循环与潜空间推理 · Looped & Latent-Depth', en: 'Looped & Latent-Depth Transformers' },
    'llm-systems': { zh: 'LLM 推理系统算术 · Inference Systems', en: 'LLM Inference Systems' },
    'kv-and-memory': { zh: '省 KV 架构与外挂记忆 · KV & Memory', en: 'KV-Efficient & Conditional Memory' }
  };

  function renderPostNav() {
    if (!navEl || curIdx === -1) return;
    var lang = currentLang();
    var suffix = lang === 'en' ? '?lang=en' : '';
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
        '<span class="post-nav-dir">' + (lang === 'zh' ? '← 专题目录' : '← Track Index') + '</span>' +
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
    } else {
      html += '<span class="post-nav-spacer" aria-hidden="true"></span>';
    }

    navEl.innerHTML = html;
  }

  /* 5. 代码块自动添加一键复制按钮 */
  document.querySelectorAll('.post-body pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (!code) return;
    pre.classList.add('has-copy');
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
    pre.appendChild(btn);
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
