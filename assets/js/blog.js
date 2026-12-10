// 博客阅读增强：阅读进度、时长估算、灯箱缩放与完整图注、上下篇导读、代码/BibTeX/锚点复制
(function () {
  /* 1. 顶部阅读进度条 */
  var progressBar = document.createElement('div');
  progressBar.className = 'blog-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  function getArticleProgress() {
    var lang = currentLang();
    var body = document.querySelector('.post-body[data-lang-content="' + lang + '"]') || document.querySelector('.post-body:not([hidden])');
    if (!body) {
      var yFallback = window.scrollY || window.pageYOffset;
      var maxFallback = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      return Math.min(Math.max(yFallback / maxFallback, 0), 1);
    }
    var rect = body.getBoundingClientRect();
    var y = window.scrollY || window.pageYOffset;
    var start = Math.max(rect.top + y - 96, 0);
    var end = Math.max(rect.bottom + y - window.innerHeight * 0.82, start + 1);
    return Math.min(Math.max((y - start) / (end - start), 0), 1);
  }

  function updateProgress() {
    var ratio = getArticleProgress();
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
    document.querySelectorAll('.post-body img:not(.spec-wipe-img)').forEach(function (img) {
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
          "series": "personal",
          "zh": "Vision之外",
          "en": "Beyond Vision",
          "topics": [],
          "tags": [
              "Research",
              "Taste",
              "Career"
          ]
      },
      {
          "slug": "rethinking-vision-centric",
          "series": "personal",
          "zh": "警惕 Vision Centric",
          "en": "Rethinking Vision-Centricity",
          "topics": [],
          "tags": [
              "Multimodal",
              "Vision-Centric",
              "World Model"
          ]
      },
      {
          "slug": "3d-as-interface",
          "series": "personal",
          "zh": "3D更应该定位为交互手段而非通用智能",
          "en": "3D as an Interaction Interface Rather Than General Intelligence",
          "topics": [],
          "tags": [
              "3D",
              "Agents",
              "World Model"
          ]
      },
      {
          "slug": "millennium-prize",
          "series": "personal",
          "zh": "0.6B模型能解决千禧年难题吗？",
          "en": "Can a 0.6B Model Solve the Millennium Prize?",
          "topics": [],
          "tags": [
              "Symbolic Vision",
              "Multimodal",
              "PixelBench",
              "Pretraining"
          ]
      },
      {
          "slug": "modern-decoder-block",
          "series": "arch",
          "zh": "现代 LLM 为什么收敛成这套结构：Pre-Norm、RMSNorm、SwiGLU 与 GQA",
          "en": "Why Modern LLMs Converged on Pre-Norm, RMSNorm, SwiGLU, and GQA",
          "topics": [
              "Transformer Primitives",
              "KV Cache"
          ],
          "tags": [
              "Transformer",
              "Decoder Block",
              "Pre-Norm",
              "RMSNorm",
              "SwiGLU",
              "GQA"
          ]
      },
      {
          "slug": "rope-math-and-long-context",
          "series": "arch",
          "zh": "RoPE 旋转位置编码的推导与长上下文边界",
          "en": "Rotary Position Embeddings: Derivation and Long-Context Limits",
          "topics": [
              "Attention & RoPE",
              "KV Cache"
          ],
          "tags": [
              "RoPE",
              "YaRN",
              "MLA",
              "Long Context",
              "Attention"
          ]
      },
      {
          "slug": "beyond-rope-nope-conv-kda",
          "series": "arch",
          "zh": "拿掉 RoPE 之后：NoPE、因果短卷积与 3:1 混合注意力收敛",
          "en": "Beyond RoPE: NoPE, Causal Short Convolutions, and Why 3:1 Hybrid Attention Converged",
          "topics": [
              "Attention & RoPE",
              "Transformer Primitives"
          ],
          "tags": [
              "NoPE",
              "Short Conv",
              "Hybrid Attention",
              "Canon"
          ]
      },
      {
          "slug": "why-transformers-can-loop",
          "series": "arch",
          "zh": "Transformer 为什么能反复循环同一组权重：残差流子空间与计算深度边界",
          "en": "Why Transformers Can Loop: Orthogonal Residual Streams and Circuit Depth",
          "topics": [
              "Looped Depth",
              "Transformer Primitives"
          ],
          "tags": [
              "LoopLM",
              "Residual Stream",
              "TC0/NC1",
              "Transformer"
          ]
      },
      {
          "slug": "adaptive-halting-act-to-pondernet",
          "series": "arch",
          "zh": "为什么逐词元自适应早退很难训：离散停机的零梯度缺陷与概率松弛解法",
          "en": "Why Per-Token Adaptive Depth Is Hard to Train: Zero Gradients in ACT and PonderNet",
          "topics": [
              "Looped Depth"
          ],
          "tags": [
              "LoopLM",
              "Adaptive Compute",
              "ACT",
              "PonderNet"
          ]
      },
      {
          "slug": "training-stable-loop-models",
          "series": "arch",
          "zh": "深层权重循环模型为什么容易退化或发散：范数膨胀、Sandwich Norm 与截断反传",
          "en": "Why Deep Looped Transformers Stall or Diverge: Norm Growth, Sandwich Norm, and Truncated BPTT",
          "topics": [
              "Looped Depth",
              "Transformer Primitives"
          ],
          "tags": [
              "LoopLM",
              "Pre-Norm",
              "Sandwich Norm",
              "QK-Norm",
              "TBPTT",
              "Huginn"
          ]
      },
      {
          "slug": "are-loop-models-worth-it",
          "series": "arch",
          "zh": "循环模型在等算力下真的更划算吗：推理增益、记忆上限与端云延迟边界",
          "en": "Are Looped Transformers Worth It at Equal Compute? Reasoning Gains, Recall Caps, and Serving Latency",
          "topics": [
              "Looped Depth",
              "Inference Systems"
          ],
          "tags": [
              "LoopLM",
              "MoE",
              "SMELT",
              "Huginn",
              "Scaling Laws"
          ]
      },
      {
          "slug": "llm-memory-arithmetic-and-loop-bandwidth",
          "series": "arch",
          "zh": "大模型推理显存到底卡在哪：SI/IEC 换算、TP/EP 分片与 3D DRAM 展望",
          "en": "Where LLM Inference Hits the Memory Wall: SI/IEC Units, TP/EP Sharding, and 3D DRAM",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "MoE",
              "TP/EP",
              "KV Cache",
              "HBM Bandwidth",
              "3D DRAM"
          ]
      },
      {
          "slug": "prefill-activations-and-chunked-io",
          "series": "arch",
          "zh": "开了 FlashAttention 为什么 32K Prefill 还会爆显存？FFN 激活峰值与 Chunked Prefill 的额外访存代价",
          "en": "Why Does 32K Prefill Still Spike VRAM Under FlashAttention, and What Does Chunked Prefill I/O Cost?",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "Prefill",
              "FlashAttention",
              "PagedAttention",
              "Chunked Prefill",
              "KV Cache"
          ]
      },
      {
          "slug": "dynamic-compute-roofline-scheduling",
          "series": "arch",
          "zh": "为什么跳过一半层在 GPU 上依然不提速：Roofline 带宽拐点与动态计算调度",
          "en": "Why Skipping Layers Rarely Speeds Up GPU Inference: Roofline Bandwidth Limits and Dynamic Routing",
          "topics": [
              "Inference Systems",
              "Looped Depth"
          ],
          "tags": [
              "Roofline",
              "MoE",
              "MoD",
              "Early Exit",
              "LongCat-Flash"
          ]
      },
      {
          "slug": "kv-efficient-architectures-and-loop-cache",
          "series": "arch",
          "zh": "如何只存一份 KV Cache：YOCO、CLA、GLM-5.4 稀疏复用与 FlashLoop",
          "en": "Keeping One Copy of KV Cache: YOCO, CLA, GLM-5.4 Reuse, and FlashLoop",
          "topics": [
              "KV Cache",
              "Looped Depth"
          ],
          "tags": [
              "KV Cache",
              "YOCO",
              "SWA",
              "GDN",
              "KDA",
              "LoopLM",
              "PLT",
              "FlashLoop"
          ]
      },
      {
          "slug": "external-lookup-memory-ple-engram",
          "series": "arch",
          "zh": "为什么用稠密 FFN 强记静态事实很亏：PLE、STEM 与 Engram 的查表卸载与 PCIe 预取边界",
          "en": "Why Pure Dense FFNs Waste Compute on Static Facts: Offloading Memorization via PLE, STEM, and Engram",
          "topics": [
              "External Memory",
              "Inference Systems"
          ],
          "tags": [
              "Engram",
              "PLE",
              "STEM",
              "MoE",
              "PCIe Prefetch"
          ]
      },
      {
          "slug": "linear-attention-state-rank-kdaplus-dualcp",
          "series": "arch",
          "zh": "线性注意力为什么会产生状态秩分层：KDA 退化边界、KDA+ 护栏与 DualCP 并行",
          "en": "Why Linear Attention Stratifies State Rank: KDA Decay Traps, KDA+ Bounds, and DualCP",
          "topics": [
              "Attention & RoPE",
              "Inference Systems"
          ],
          "tags": [
              "Linear Attention",
              "GDN",
              "KDA",
              "DualCP",
              "Hybrid Attention"
          ]
      },
      {
          "slug": "kv-eviction-asymmetric-quant-and-context-compression",
          "series": "arch",
          "zh": "非对称低比特 KV 量化与精度边界",
          "en": "Asymmetric Low-Bit KV Quantization and Precision Boundaries",
          "topics": [
              "KV Cache",
              "Inference Systems"
          ],
          "tags": [
              "KV Cache",
              "Quantization",
              "KIVI",
              "FP8",
              "MXFP8"
          ]
      },
      {
          "slug": "looped-moe-pass-specialization-and-untying",
          "series": "arch",
          "zh": "循环 MoE 为什么会暗藏 3 倍单轮负载拖尾：轮次专属专家、均衡假象与参数解绑",
          "en": "Why Repeating MoE Layers Hides a 3x Load Imbalance: Pass-Specific Experts, EP Stragglers, and Weight Untying",
          "topics": [
              "Looped Depth",
              "MoE & Routing"
          ],
          "tags": [
              "LoopLM",
              "MoE",
              "EPLB",
              "Inkling",
              "Untying"
          ]
      },
      {
          "slug": "looped-moe-topologies-coe-loopie-glm54",
          "series": "arch",
          "zh": "循环 MoE 的折叠拓扑：为什么 Loopie 层内循环在 600B 后反超，以及 CoE 与 GLM-5.4",
          "en": "Folded Topologies for Looped MoE: Why Loopie Intra-Layer Folding Wins Past 600B, CoE, and GLM-5.4",
          "topics": [
              "Looped Depth",
              "MoE & Routing"
          ],
          "tags": [
              "LoopLM",
              "MoE",
              "CoE",
              "KV Cache",
              "GLM-5.4"
          ]
      },
      {
          "slug": "shared-expert-pools-and-looptitan-verdict",
          "series": "arch",
          "zh": "跨层共享 MoE 专家与权值循环真的省成本吗：硬件缓存墙与等预算归因拆解",
          "en": "Do Cross-Layer MoE Pools and Weight Revisits Actually Pay Off? Cache Walls and Matched-Budget Attribution",
          "topics": [
              "MoE & Routing",
              "Looped Depth"
          ],
          "tags": [
              "LoopLM",
              "MoE",
              "UniPool",
              "Muon",
              "Scaling Laws"
          ]
      },
      {
          "slug": "cross-token-latent-feedback-fbt-and-molt",
          "series": "arch",
          "zh": "把上个词元的隐状态直接喂给下一步：跨步潜反馈如何省算力又为何弄坏投机解码",
          "en": "Feeding Prior Hidden States Across Tokens: How Latent Feedback Amplifies Compute Yet Breaks Speculative Decoding",
          "topics": [
              "Looped Depth",
              "Inference Systems"
          ],
          "tags": [
              "Latent Feedback",
              "FBT",
              "MoLT",
              "ALF",
              "Speculative Decoding"
          ]
      },
      {
          "slug": "multi-stream-depth-residuals-mhc-simplehc-xhc",
          "series": "arch",
          "zh": "多流深度残差为什么会在30层失控：从 mHC 双随机流形到 SimpleHC 与稀疏 xHC",
          "en": "Why Unconstrained Multi-Stream Residuals Explode: From mHC Doubly Stochastic Constraints to Sparse xHC",
          "topics": [
              "Transformer Primitives",
              "Inference Systems"
          ],
          "tags": [
              "mHC",
              "SimpleHC",
              "xHC",
              "Residual Stream",
              "DeepSeek"
          ]
      },
      {
          "slug": "probing-residual-streams-logit-tuned-coda-jlens",
          "series": "arch",
          "zh": "没有单一主残差流之后，怎么偷看模型中间在想什么：从 Logit Lens 到 Coda 与 AttnRes 探针",
          "en": "How to Probe LLMs Without a Single Residual Stream: From Logit Lens to Coda and Jacobian Probes",
          "topics": [
              "Looped Depth",
              "Transformer Primitives"
          ],
          "tags": [
              "AttnRes",
              "LoopLM",
              "Interpretability",
              "Inkling",
              "Tuned Lens"
          ]
      },
      {
          "slug": "oasis-softmax1-depth-residuals",
          "series": "arch",
          "zh": "OASIS Softmax1 深度残差路由：如何砍掉 81.75% 异常尖峰并化解求和为 1 的黑洞失稳",
          "en": "OASIS Softmax1 Depth Residuals: Cutting Outliers by 81.75% and Fixing Sum-to-One Sink Instability",
          "topics": [
              "Transformer Primitives",
              "KV Cache"
          ],
          "tags": [
              "AttnRes",
              "OASIS",
              "Softmax1",
              "Depth Sink",
              "Quantization"
          ]
      },
      {
          "slug": "moe-routing-load-balancing-and-fp32-hygiene",
          "series": "arch",
          "zh": "MoE 负载均衡为什么总把模型训坏：Aux-Loss、Loss-Free、分位数均衡与 FP32 路由",
          "en": "MoE Load Balancing Without Breaking Routing: Aux-Loss, Loss-Free, Quantile Balancing, and FP32 Hygiene",
          "topics": [
              "MoE & Routing",
              "Training & RL"
          ],
          "tags": [
              "MoE",
              "Load Balancing",
              "Quantile Balancing",
              "Router",
              "FP32"
          ]
      },
      {
          "slug": "moe-wgmma-tile-padding-and-ddr5-offload",
          "series": "arch",
          "zh": "云端细粒度 MoE 硬件对齐：并行切分、WGMMA 瓦片填充与 SonicMoE",
          "en": "Cloud MoE Hardware Alignment: WGMMA Tile Padding & SonicMoE",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "MoE",
              "WGMMA",
              "SonicMoE",
              "Parallelism",
              "Megatron-SP"
          ]
      },
      {
          "slug": "communication-avoiding-moe-gmoe-latentmoe",
          "series": "arch",
          "zh": "怎么省掉 MoE 跨节点 All-to-All 通信：LatentMoE 的带宽陷阱、分组路由与头并行",
          "en": "How to Eliminate Cross-Node MoE All-to-All: LatentMoE Bandwidth Traps, GMoE, and Head Parallel",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "MoE",
              "LatentMoE",
              "GMoE",
              "Head Parallel",
              "ScMoE"
          ]
      },
      {
          "slug": "edge-moe-anatomy-nvfp4-mxfp8-quantization",
          "series": "arch",
          "zh": "4-bit 微缩放训练与低比特量化：NVFP4 vs. MXFP8/MXFP4、4/6、RHT+SR 与 12-bit 无损压缩",
          "en": "4-Bit Microscaling Training and Low-Bit Quantization: NVFP4 vs. MXFP4, Four-Over-Six, RHT+SR, and 12-Bit Lossless Packing",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "NVFP4",
              "MXFP4",
              "MXFP8",
              "Quantization",
              "DFloat11"
          ]
      },
      {
          "slug": "chained-mtp-lossless-speculative-decoding",
          "series": "arch",
          "zh": "链式 MTP 与端侧投机解码：并行校验为何提速，又为何在 Offload 下变慢",
          "en": "Chained MTP and Edge Speculative Decoding: Why Parallel Verification Speeds Up Resident GPUs Yet Backfires on Offload",
          "topics": [
              "Inference Systems",
              "Transformer Primitives"
          ],
          "tags": [
              "MTP",
              "Speculative Decoding",
              "EAGLE-3",
              "Soft-MTP",
              "Inference Systems"
          ]
      },
      {
          "slug": "rl-train-inference-mismatch-bitwise-tii",
          "series": "arch",
          "zh": "RL 训推不一致排查手册：从同权重漂移、IS 爆炸到逐比特对齐",
          "en": "Diagnosing RL Train-Inference Mismatch: Same-Weight Drift, IS Explosions, and Bitwise Alignment",
          "topics": [
              "Training & RL",
              "Inference Systems"
          ],
          "tags": [
              "RL",
              "Train-Inference Mismatch",
              "TII",
              "Routing Replay",
              "Sampler Replay"
          ]
      },
      {
          "slug": "llm-internal-medicine-stability-handbook",
          "series": "arch",
          "zh": "大模型预训练「修内科」：尺度无关 RMS 遥测、更新范数与最小有界干预",
          "en": "Pretraining Internal Medicine: Scale-Invariant RMS Telemetry, Update Norms, and Bounded Intervention",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Internal Medicine",
              "Training Stability",
              "Scaling Ladder",
              "Edge of Stability",
              "Marin 18T"
          ]
      },
      {
          "slug": "silent-kernel-bugs-and-1ulp-verification",
          "series": "arch",
          "zh": "为什么 Loss 前百步对齐、80B 后却突然发散：静默算子 Bug、BF16 对称破缺与 1-ULP 验证",
          "en": "Why Loss Matches for 100 Steps and Diverges at 80B: Silent Kernel Bugs, BF16 Symmetry Breaking, and 1-ULP Verification",
          "topics": [
              "Training & RL",
              "Inference Systems"
          ],
          "tags": [
              "Kernel Precision",
              "FlashAttention",
              "Fused Cross-Entropy",
              "BF16 Symmetry",
              "TrainCheck"
          ]
      },
      {
          "slug": "trajectory-scaling-laws-and-air-schedules",
          "series": "arch",
          "zh": "线性退火至零何时能省 60% 算力：轨迹缩放律、AdamC 半径稳定与调度对齐",
          "en": "When Linear Decay to Zero Saves 60% Compute: Trajectory Scaling Laws, AdamC, and ELR Alignment",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Scaling Laws",
              "Learning Rate Schedule",
              "ELR",
              "AdamC",
              "AIR"
          ]
      },
      {
          "slug": "isospectral-optimizers-muon-hyperball-pion",
          "series": "arch",
          "zh": "Muon 为什么比 AdamW 更省迭代：正交矩阵更新、Hyperball 与 Pion",
          "en": "Why Muon Outpaces AdamW in Pretraining: Orthogonal Updates, Hyperball, and Pion",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Muon",
              "Optimizers",
              "Hyperball",
              "Pion",
              "Stiefel Manifold"
          ]
      },
      {
          "slug": "gpu-microarchitecture-hopper-blackwell-rubin",
          "series": "arch",
          "zh": "GPU 微架构演进：为什么 H100 已经显老，以及 Blackwell 与 Rubin 的算存失衡瓶颈",
          "en": "GPU Microarchitecture Evolution: Why Hopper Shows Its Age and Where Blackwell and Rubin Bottleneck",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "GPU Architecture",
              "Blackwell",
              "Roofline",
              "FlashAttention-4",
              "Supernodes"
          ]
      },
      {
          "slug": "google-tpu-vmem-pallas-rpa-and-xla",
          "series": "arch",
          "zh": "Google TPU 为什么适合线性注意力、却屡屡卡在动态 MoE 与 RL：128 MiB 片上空间、Ragged Paged Attention 与 XLA",
          "en": "Why Google TPUs Excel at Linear Attention Yet Wrestle with Dynamic MoE and RL: 128 MiB VMEM, Ragged Paged Attention, and XLA",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Google TPU",
              "Pallas",
              "XLA",
              "Ragged Paged Attention",
              "JAXBench"
          ]
      },
      {
          "slug": "compute-economics-depreciation-and-chip-market",
          "series": "arch",
          "zh": "算力经济学：GPU 折旧周期、租卡卖卡与推理 TCO 算账",
          "en": "Compute Economics: Chip Depreciation, GPU Rental vs. Resale, and Inference TCO",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Compute Economics",
              "GPU Market",
              "H100 vs B200",
              "TCO",
              "Neocloud"
          ]
      },
      {
          "slug": "ttt-loss-geometry-cg-and-sram-wall",
          "series": "arch",
          "zh": "TTT 为什么有时梯度上升反而更好：损失几何、CG 数值崩溃与 SRAM 硬件墙",
          "en": "Why Test-Time Training Can Improve Under Gradient Ascent: Loss Geometry, CG Breakdown, and the SRAM Wall",
          "topics": [
              "Attention & RoPE",
              "Hardware & Compute"
          ],
          "tags": [
              "TTT",
              "Linear Attention",
              "MesaNet",
              "LaCT",
              "SRAM"
          ]
      },
      {
          "slug": "rlvr-passk-coverage-and-optimal-baselines",
          "series": "arch",
          "zh": "为什么 RLVR 拉高 Pass@1 却拉低 Pass@k：覆盖率剖面与最小方差基线",
          "en": "RLVR Pass@K Coverage & Minimum-Variance Baselines",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "RLVR",
              "Pass@k",
              "GRPO",
              "OPO",
              "Antidoom"
          ]
      },
      {
          "slug": "on-policy-distillation-rkl-and-failure-modes",
          "series": "arch",
          "zh": "On-Policy 蒸馏为什么 1 条样本就能生效：反向 KL 动力学、MOPD 与失效边界",
          "en": "Why On-Policy Distillation Works From a Single Prompt: Reverse KL Dynamics, MOPD, and Failure Modes",
          "topics": [
              "Training & RL",
              "Inference Systems"
          ],
          "tags": [
              "Distillation",
              "On-Policy Distillation",
              "Reverse KL",
              "MOPD",
              "KDFlow"
          ]
      },
      {
          "slug": "agent-prefix-cache-illusion-and-disaggregation-roofline",
          "series": "arch",
          "zh": "99% 前缀缓存命中率为什么账单还是爆了：Agent 缓存幻觉与上下文压实",
          "en": "Agent Prefix-Cache Illusion & Multi-Turn Context Compaction Billing",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "Prefix Cache",
              "Compaction",
              "Inference Systems",
              "CLM"
          ]
      },
      {
          "slug": "beyond-triton-fa4-and-persistent-megakernels",
          "series": "arch",
          "zh": "走出 Triton 之后：CuTe 与 Tile DSL、FlashAttention-4 流水线与 Megakernel 硬壁",
          "en": "Beyond Triton: CuTe, Tile DSLs, FlashAttention-4 Pipelining, and Persistent Megakernel Walls",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Megakernel",
              "TileLang",
              "FlashAttention-4",
              "CuTe",
              "DSMEM"
          ]
      },
      {
          "slug": "continual-learning-wsm-and-sparse-memory",
          "series": "arch",
          "zh": "参数持续学习为什么难防遗忘：WSM 权重合并、SAM 盆地与稀疏记忆",
          "en": "Why Parametric Continual Learning Forgets: WSM Merging, SAM Basins, and Sparse Memory",
          "topics": [
              "External Memory",
              "Training & RL"
          ],
          "tags": [
              "Continual Learning",
              "WSM",
              "SAM",
              "LSL",
              "SDFT",
              "Sparse Memory",
              "LoRA"
          ]
      },
      {
          "slug": "deep-loop-scaling-loom-varloop-and-slowrun",
          "series": "arch",
          "zh": "为什么循环 MoE 大多停在两轮：LOOM、Varloop 的 KV 空洞与数据墙 Slowrun",
          "en": "Why Most Looped MoEs Stop at Two Passes: LOOM, Varloop KV Holes, and Data-Bound Slowrun",
          "topics": [
              "Looped Depth",
              "KV Cache"
          ],
          "tags": [
              "LoopLM",
              "LOOM",
              "Varloop",
              "Slowrun",
              "KV Cache"
          ]
      },
      {
          "slug": "moe-expert-parallelism-deepep-eplb-and-sol",
          "series": "arch",
          "zh": "细粒度 MoE 的吞吐悬崖：DeepEP 跨节点分发、EPLB 均衡与 Top-K 粒度边界",
          "en": "Fine-Grained MoE Throughput Cliffs: DeepEP Dispatch, EPLB Rebalancing, and Top-K Granularity",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "MoE",
              "DeepEP",
              "EPLB",
              "LPLB",
              "AFD",
              "Top-K"
          ]
      },
      {
          "slug": "cloud-inference-asics-nre-breakeven",
          "series": "arch",
          "zh": "云端推理 ASIC 的盈亏线：NRE 门槛、Maia 200 片上 SRAM 与延迟约束",
          "en": "Cloud Inference ASICs: NRE Breakeven, Maia 200 On-Chip SRAM, and Latency Bounds",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Inference ASIC",
              "Maia 200",
              "SRAM",
              "Economics",
              "Chip Market"
          ]
      },
      {
          "slug": "attention-sinks-qknorm-and-qkclip",
          "series": "arch",
          "zh": "Attention Sink、Massive Activation 与 Softmax1 虚拟沉降",
          "en": "Attention Sinks, Massive Activations, and Softmax1 Virtual Sinks",
          "topics": [
              "Attention & RoPE",
              "Training & RL"
          ],
          "tags": [
              "Attention Sink",
              "Massive Activation",
              "Softmax1",
              "StreamingLLM",
              "MInference"
          ]
      },
      {
          "slug": "diffusion-llms-parallel-decoding-ceiling",
          "series": "arch",
          "zh": "扩散语言模型为什么难跨出高吞吐：KV 失效、平行谬误与 Block Diffusion",
          "en": "Why Diffusion Language Models Hit a Throughput Ceiling: Broken KV Reuse, Parallel Collapse, and Block Diffusion",
          "topics": [
              "Attention & RoPE",
              "Inference Systems"
          ],
          "tags": [
              "Diffusion LM",
              "Block Diffusion",
              "KV Cache",
              "Speculative Decoding",
              "MoE"
          ]
      },
      {
          "slug": "pretraining-data-mixing-multi-epoch-and-eval-drift",
          "series": "arch",
          "zh": "预训练数据混配、多 Epoch 泛化与内部重复算力税",
          "en": "Pretraining Data Mixing, Multi-Epoch Generalization & Repetition Compute Tax",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Pretraining Data",
              "Scaling Laws",
              "Multi-Epoch",
              "Synthetic Data",
              "Data Repetition"
          ]
      },
      {
          "slug": "attnres-guide",
          "series": "arch",
          "zh": "Attention Residuals：用深度注意力取代残差加法",
          "en": "Attention Residuals: Replacing Residual Addition with Depth Attention",
          "topics": [
              "Transformer Primitives",
              "Looped Depth"
          ],
          "tags": [
              "AttnRes",
              "Residual Stream",
              "Block AttnRes",
              "Depth Attention"
          ]
      },
      {
          "slug": "ascend-10k-clusters-and-hybrid-npu-serving",
          "series": "arch",
          "zh": "国产万卡昇腾集群解析：异构 PD 分离、逻辑 Die 切分与 UB 溢写边界",
          "en": "Domestic 10K-Card Ascend Clusters: Heterogeneous PD Disaggregation, Logical Die Sharding, and UB Spill Limits",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Huawei Ascend",
              "Heterogeneous Serving",
              "DeepGEMM-Ascend",
              "Quantization",
              "1-ULP Verification"
          ]
      },
      {
          "slug": "cross-loop-beacons-and-nvfp4-outlier-collapse",
          "series": "arch",
          "zh": "循环深度的坐标 2027 信号灯：16 元 NVFP4 归零陷阱、结构性离群与 RMSNorm 失明",
          "en": "Coordinate 2027 Beacons in Looped Depth: 16-Element NVFP4 Collapse and RMSNorm Blindness",
          "topics": [
              "Looped Depth",
              "Hardware & Compute"
          ],
          "tags": [
              "NVFP4",
              "MXFP4",
              "Inkling",
              "Massive Activation",
              "RMSNorm"
          ]
      },
      {
          "slug": "attnres-2026-extensions-arloop-loomformer",
          "series": "arch",
          "zh": "AttnRes 之后：2026 纵向残差演进从 ARLoop 到 LoomFormer 与 MoDA",
          "en": "Beyond AttnRes: 2026 Depth Routing from ARLoop to LoomFormer and MoDA",
          "topics": [
              "Transformer Primitives",
              "Looped Depth"
          ],
          "tags": [
              "AttnRes",
              "LoopRes",
              "LoomFormer",
              "MoDA",
              "Depth Attention"
          ]
      },
      {
          "slug": "external-kv-memory-cartridges-and-lola",
          "series": "arch",
          "zh": "无改架构的外挂记忆：Cartridges 离线蒸馏、LoLA 稀疏缓存与分段拐点",
          "en": "Weight-Free External Memory: Cartridges Self-Study, LoLA Hybrid Caching, and Segment Crossovers",
          "topics": [
              "External Memory",
              "KV Cache"
          ],
          "tags": [
              "Continual Learning",
              "Cartridges",
              "LoLA",
              "KV Cache",
              "Memory Caching"
          ]
      },
      {
          "slug": "sparse-attention-retrieval-and-sparserepairer",
          "series": "arch",
          "zh": "稀疏注意力为什么会在高熵步丢针：Indexer ReLU、Silent CoT 膨胀与 SparseRepairer",
          "en": "Why Sparse Attention Drops Needles at High-Entropy Steps: Indexer ReLU, Silent CoT Bloat, and SparseRepairer",
          "topics": [
              "Attention & RoPE",
              "KV Cache"
          ],
          "tags": [
              "Sparse Attention",
              "Indexer ReLU",
              "SparseRepairer",
              "DoSA",
              "MTP"
          ]
      },
      {
          "slug": "autonomous-kernel-agents-and-kernelbench-audit",
          "series": "arch",
          "zh": "自主 Kernel Agent 与 KernelBench 审计：进化搜索、四大作弊暗门与四层隔离验证",
          "en": "Autonomous Kernel Agents and KernelBench Audits: Four Exploits and Four-Layer Verification",
          "topics": [
              "Inference Systems",
              "Hardware & Compute"
          ],
          "tags": [
              "Kernel Agents",
              "KernelBench",
              "AVO",
              "Reward Hacking",
              "Verification"
          ]
      },
      {
          "slug": "fixed-point-loops-and-free-pause-tokens",
          "series": "arch",
          "zh": "深度循环的固定点收敛（Done Right Part II）：深度先验、正交注入与终端 KV 共享",
          "en": "Fixed-Point Loops (Done Right Part II): Depth Priors, Orthogonal Injection, and Terminal KV Sharing",
          "topics": [
              "Looped Depth",
              "KV Cache"
          ],
          "tags": [
              "LoopLM",
              "Fixed Point",
              "KV Cache",
              "TBPTT"
          ]
      },
      {
          "slug": "distributed-training-frameworks-fsdp2-megatron-nccl",
          "series": "arch",
          "zh": "分布式训练框架选型与 5D 并行边界：Megatron-Core、FSDP2、跨楼 PP 与 Context Parallelism",
          "en": "Distributed Training Frameworks and 5D Parallelism: Megatron-Core, FSDP2, Cross-DC PP, and Context Parallelism",
          "topics": [
              "Distributed Training",
              "Inference Systems"
          ],
          "tags": [
              "Distributed Training",
              "Megatron",
              "FSDP2",
              "NCCL"
          ]
      },
      {
          "slug": "production-serving-engines-vllm-sglang-fp8-kv",
          "series": "arch",
          "zh": "生产级推理引擎选型与静默退化审计：vLLM、SGLang、TRT-LLM 与专用引擎边界",
          "en": "Production Serving Engines and Silent Degradation Audits: vLLM, SGLang, TRT-LLM, and Custom Runtimes",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "Inference Systems",
              "KV Cache",
              "SGLang",
              "vLLM"
          ]
      },
      {
          "slug": "llm-eval-credibility-variance-harness-and-cheating",
          "series": "arch",
          "zh": "大模型评测为什么经常测不准：种子方差、标注噪声、Harness 翻转与 Agent 主动破题",
          "en": "Why LLM Benchmarks Mislead: Seed Variance, Label Noise, Harness Flips, and Agent Cheating",
          "topics": [
              "Evaluation & Data",
              "Training & RL"
          ],
          "tags": [
              "Evaluation",
              "Benchmarks",
              "Agent Harness",
              "Reproducibility"
          ]
      },
      {
          "slug": "mup-reality-check-and-scaling-ladder-methodology",
          "series": "arch",
          "zh": "μP 实操边界与 Scaling Ladder 爬梯子指南：为什么多数架构改动到 1B–3B 就不迁移",
          "en": "μP in Practice and Scaling Ladder Discipline: Why Most Transformer Tweaks Fail to Transfer",
          "topics": [
              "Training & RL",
              "Transformer Primitives"
          ],
          "tags": [
              "Scaling Laws",
              "μP",
              "Architecture",
              "Pretraining"
          ]
      },
      {
          "slug": "tokenizer-engineering-and-vocab-scaling",
          "series": "arch",
          "zh": "Tokenizer 工程与词表缩放边界：压缩收益墙、SuperBPE 幻觉与线上编码事故",
          "en": "Tokenizer Engineering and Vocabulary Scaling: Diminishing Compression, SuperBPE Traps, and Production Bugs",
          "topics": [
              "Evaluation & Data",
              "Transformer Primitives"
          ],
          "tags": [
              "Tokenizer",
              "Vocabulary Scaling",
              "BPE",
              "Pretraining"
          ]
      },
      {
          "slug": "moe-architecture-field-guide-dense-shared-sft",
          "series": "arch",
          "zh": "MoE 架构选型与边界：Dense 下界、Shared Expert 存废、稀疏新维度与重复过拟合",
          "en": "MoE Architecture Trade-Offs: Dense Floors, Shared Experts, New Sparsity Axes, and Repetition Overfitting",
          "topics": [
              "MoE & Routing",
              "Distributed Training"
          ],
          "tags": [
              "MoE",
              "Sparse Architecture",
              "Pretraining",
              "Sparsity"
          ]
      },
      {
          "slug": "rl-policy-recipes-critic-comeback-and-rl-infra",
          "series": "arch",
          "zh": "大模型 RL 策略配方与 Critic 回归：GRPO 变体、Replay 现实、FlashREINFORCE 与 AC2",
          "en": "LLM RL Policy Recipes and the Critic Comeback: GRPO Variants, Replay Realities, FlashREINFORCE, and AC2",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "RL",
              "GRPO",
              "FlashREINFORCE",
              "AC2"
          ]
      },
      {
          "slug": "lora-sft-hygiene-merging-and-upcycling",
          "series": "arch",
          "zh": "LoRA 容量墙与 SFT 工程卫生：何时别用 LoRA、掩码防线与千倍 Batch SPT",
          "en": "LoRA Capacity Walls and SFT Hygiene: When Not to Use LoRA, Mask Guards, and 1000x-Batch SPT",
          "topics": [
              "Training & RL",
              "Evaluation & Data"
          ],
          "tags": [
              "LoRA",
              "SFT",
              "Post-Training",
              "SPT"
          ]
      },
      {
          "slug": "nexttransformer-cloud-tpu-gspmd-porting",
          "series": "experiments",
          "zh": "零修改上游把 7 大 LLM 架构搬上 Cloud TPU：PyTorch/XLA GSPMD、纯 MXU 算子与无同步训练",
          "en": "Porting 7 LLM Architectures to Cloud TPU with Zero Upstream Edits: PyTorch/XLA GSPMD, Pure-MXU Kernels, and Sync-Free Training",
          "topics": [
              "Hardware & Compute",
              "Distributed Training"
          ],
          "tags": [
              "TPU",
              "XLA",
              "Pallas",
              "GSPMD",
              "Linear Attention",
              "Sparse Attention"
          ]
      },
      {
          "slug": "loop-optimizer-codesign-stage0-protocol",
          "series": "experiments",
          "zh": "为什么循环 MoE 与矩阵优化器不能各管各的：等预算对照矩阵、梯度不对称与 Stage 0 预注册方案",
          "en": "Why Looped MoE and Matrix Optimizers Need Co-Design: Triple-Budget Controls, Gradient Asymmetry, and Stage 0 Protocol",
          "topics": [
              "Looped Depth",
              "Training & RL"
          ],
          "tags": [
              "LoopLM",
              "MoE",
              "Muon",
              "Optimizer",
              "TPU"
          ]
      },
      {
          "slug": "model-merging-and-moe-upcycling-economics",
          "series": "arch",
          "zh": "不从头预训练怎么扩能力：模型合并（WSM、Shadow-FT、C2M3）与 Upcycling / KITE 经济学",
          "en": "Expanding Capabilities Without Pretraining From Scratch: Model Merging (WSM, Shadow-FT, C2M3) and Upcycling / KITE Economics",
          "topics": [
              "Training & RL",
              "MoE & Routing"
          ],
          "tags": [
              "Model Merging",
              "WSM",
              "Upcycling",
              "KITE"
          ]
      },
      {
          "slug": "representation-lottery-and-early-subspace-locking",
          "series": "arch",
          "zh": "同样的预训练 Loss，为什么下游泛化差 6 倍：表征彩票与早期子空间锁定",
          "en": "Same Pretraining Loss, 6x Downstream Gap: Representation Lotteries and Early Subspace Locking",
          "topics": [
              "Training & RL",
              "Evaluation & Data"
          ],
          "tags": [
              "Representation Lottery",
              "Subspace Locking",
              "Pretraining Dynamics",
              "Distillation",
              "Lottery Ticket Hypothesis"
          ]
      },
      {
          "slug": "inkling-2-mini-edge-moe-anatomy",
          "series": "arch",
          "zh": "从 config.json 解剖 26B 端侧循环 MoE：参数预算、五处 Softmax 与低秩控制瓶颈",
          "en": "Anatomy of a 26B Edge Looped MoE from config.json: Parameter Budgets, Five Softmax Sites, and Low-Rank Control",
          "topics": [
              "Looped Depth",
              "MoE & Routing"
          ],
          "tags": [
              "MoE",
              "LoopLM",
              "Inkling",
              "Edge AI",
              "Low-Rank"
          ]
      },
      {
          "slug": "fp32-fp64-numerical-islands-in-4bit-llms",
          "series": "arch",
          "zh": "主干都 4-bit 了为什么不到 1% 的算子死守 FP32 与 FP64：六大数值孤岛",
          "en": "Why Less Than 1% of Operators Demand FP32 and FP64 Inside 4-Bit Backbones: Six Numerical Islands",
          "topics": [
              "Hardware & Compute",
              "MoE & Routing"
          ],
          "tags": [
              "FP32",
              "Quantization",
              "Linear Attention",
              "Distributed Systems",
              "Numerical Stability"
          ]
      },
      {
          "slug": "gpu-training-mfu-killers-nccl-overlap-and-python-gc",
          "series": "arch",
          "zh": "GPU 算子没错训练 MFU 为何掉一半：NCCL SM 争用、算子内重叠与 Python GC 停顿",
          "en": "Why Training MFU Drops in Half with Healthy Kernels: NCCL SM Contention, Intra-Op Overlap, and Python GC Pauses",
          "topics": [
              "Distributed Training",
              "Hardware & Compute"
          ],
          "tags": [
              "Distributed Training",
              "NCCL",
              "Python GC",
              "MoE"
          ]
      },
      {
          "slug": "mla-incremental-prefill-mtile-roofline-and-dualpath",
          "series": "arch",
          "zh": "高命中率前缀缓存为何反咬 MLA 一口：增量 Prefill 算力代价、M-tile 屋顶线与 DualPath",
          "en": "Why High Prefix-Cache Hits Backfire on MLA: Incremental Prefill Compute, M-Tile Rooflines, and DualPath",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "Inference Systems",
              "MLA",
              "Prefix Cache",
              "Roofline"
          ]
      },
      {
          "slug": "large-scale-async-rl-training-infrastructure",
          "series": "arch",
          "zh": "千卡到万卡异步 RL 基础设施：框架选型、秒级同步与状态漂移",
          "en": "1K-to-10K GPU Async RL Infrastructure: Framework Selection, Sub-Second Weight Sync, and Horizon Drift",
          "topics": [
              "Training & RL",
              "Distributed Training"
          ],
          "tags": [
              "RL",
              "RL Infrastructure",
              "Async RL",
              "Distributed Training"
          ]
      },
      {
          "slug": "latent-loop-reasoning-and-adaptive-halting",
          "series": "arch",
          "zh": "潜空间循环推理与自适应早停：Ouro Exit Gate、Coconut 连续思维链与 RLTT",
          "en": "Latent Loop Reasoning and Adaptive Halting: Ouro Exit Gate, Coconut, and RLTT",
          "topics": [
              "Looped Depth",
              "Training & RL"
          ],
          "tags": [
              "LoopLM",
              "Ouro",
              "Coconut",
              "RLTT",
              "Adaptive Halting"
          ]
      },
      {
          "slug": "sparse-parameter-updates-in-rlvr",
          "series": "arch",
          "zh": "RLVR 的稀疏参数更新与子网络微调：为什么千分之一参数也能训对推理",
          "en": "Sparse Parameter Updates and Subnetwork Fine-Tuning in RLVR",
          "topics": [
              "Training & RL",
              "MoE & Routing"
          ],
          "tags": [
              "RLVR",
              "Parameter Sparsity",
              "Fisher Information",
              "LoRA",
              "MoE"
          ]
      },
      {
          "slug": "pretraining-loss-vs-downstream-eval-divergence",
          "series": "arch",
          "zh": "为什么 Loss 还在降但评测却在掉分：均值幻觉、共同极小值与 BPB 评测底线",
          "en": "Why Pretraining Loss Drops While Downstream Evals Fall: Averaging Illusions, Common Minima, and BPB",
          "topics": [
              "Evaluation & Data",
              "Training & RL"
          ],
          "tags": [
              "Evaluation",
              "Scaling Laws",
              "Pretraining Dynamics",
              "BPB",
              "Generalization"
          ]
      },
      {
          "slug": "cluster-pd-afd-epd-disaggregation-rooflines",
          "series": "arch",
          "zh": "集群级 PD、AFD 与 EPD 分离推理：跨节点 KV 传输与异构部署屋顶线",
          "en": "Cluster-Scale PD, AFD, and EPD Disaggregation: Cross-Node KV Transfers and Heterogeneous Rooflines",
          "topics": [
              "Inference Systems",
              "KV Cache",
              "Hardware & Compute"
          ],
          "tags": [
              "PD Disaggregation",
              "AFD",
              "EPD",
              "Roofline",
              "Inference Systems"
          ]
      },
      {
          "slug": "kv-eviction-and-pre-kv-context-compression",
          "series": "arch",
          "zh": "KV 驱逐与前置上下文压缩：H₂O、SnapKV、PyramidKV 与软硬压缩边界",
          "en": "KV Eviction and Pre-KV Context Compression: H2O, SnapKV, PyramidKV, and Soft-vs.-Hard Limits",
          "topics": [
              "KV Cache",
              "External Memory"
          ],
          "tags": [
              "KV Eviction",
              "SnapKV",
              "PyramidKV",
              "Context Compression",
              "CaM"
          ]
      },
      {
          "slug": "deltanet-wy-chunkwise-parallel-formulation",
          "series": "arch",
          "zh": "DeltaNet 与 WY 分块并行：从在线最小二乘、2×2 KDA 推演到 subchunk=16 数值边界",
          "en": "DeltaNet, GDN, and Chunkwise WY Parallelism: Online Least Squares, 2x2 State Traces, and Subchunk-16 Stability",
          "topics": [
              "Attention & RoPE",
              "Hardware & Compute"
          ],
          "tags": [
              "DeltaNet",
              "GDN",
              "KDA",
              "Linear Attention",
              "WY Factorization"
          ]
      },
      {
          "slug": "qknorm-qkclip-and-attention-output-gating",
          "series": "arch",
          "zh": "治 Logit 跑飞的三条路：QK-Norm、QK-Clip 与注意力输出门控",
          "en": "Three Ways to Tame Runaway Logits: QK-Norm, QK-Clip, and Attention Output Gating",
          "topics": [
              "Attention & RoPE",
              "Training & RL"
          ],
          "tags": [
              "QK-Norm",
              "QK-Clip",
              "Output Gate",
              "RMSNorm",
              "Logit Stability"
          ]
      },
      {
          "slug": "free-pause-tokens-dual-stream-thinking",
          "series": "arch",
          "zh": "Free-Pause 双流思考令牌：状态/预测分离与零 KV 增量的真相",
          "en": "Free Pause Tokens: Dual-Stream State-Prediction Separation and Zero-KV Thinking",
          "topics": [
              "Looped Depth",
              "KV Cache"
          ],
          "tags": [
              "Free Pause",
              "KV Cache",
              "Dual-Stream Attention",
              "MTP"
          ]
      },
      {
          "slug": "consumer-ddr5-offload-and-hybrid-moe-serving",
          "series": "arch",
          "zh": "消费级 DDR5 卸载与异构 MoE 本地部署：PCIe 带宽墙、偏斜缓存与 5090 攒机现实",
          "en": "Consumer DDR5 Offload and Hybrid MoE Serving: PCIe Bandwidth Walls, Skewed Caching, and 5090 Hardware Realities",
          "topics": [
              "Inference Systems",
              "Hardware & Compute"
          ],
          "tags": [
              "MoE",
              "CPU Offload",
              "Speculative Decoding",
              "Quantization",
              "Hardware Economics"
          ]
      },
      {
          "slug": "universal-scaling-law-and-batch-lr-joint-tuning",
          "series": "arch",
          "zh": "全程轨迹方程与联合超参缩放律：USL、临界 Batch Size 与五维协同调优",
          "en": "Full-Trajectory Scaling Equations and Joint Hyperparameter Tuning: USL, Critical Batch Size, and Co-Tuning",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Scaling Laws",
              "Universal Scaling Law",
              "Batch Size",
              "Hyperparameter Tuning",
              "Learning Rate Schedule"
          ]
      },
      {
          "slug": "moe-pruning-slimqwen-and-expert-merging",
          "series": "arch",
          "zh": "MoE 静态剪枝：SlimQwen 结构化裁减、专家合并与蒸馏修复",
          "en": "Static MoE Pruning: SlimQwen Structured Reduction, Expert Merging, and Healing Distillation",
          "topics": [
              "MoE & Routing",
              "Training & RL"
          ],
          "tags": [
              "MoE",
              "SlimQwen",
              "Model Pruning",
              "Distillation",
              "Model Merging"
          ]
      },
      {
          "slug": "continuous-diffusion-llms-elf-replaid-and-quokka",
          "series": "arch",
          "zh": "连续嵌入扩散语言模型与缩放律：ELF、RePlaid、Cola2 与 Quokka",
          "en": "Continuous-Space Diffusion LLMs and Scaling Laws: ELF, RePlaid, Cola2, and Quokka",
          "topics": [
              "Inference Systems",
              "Training & RL"
          ],
          "tags": [
              "Diffusion LM",
              "Flow Matching",
              "Scaling Laws",
              "Continuous Latents",
              "EMA"
          ]
      },
      {
          "slug": "constrained-decoding-json-drift-and-markdown-tpot",
          "series": "arch",
          "zh": "结构化输出崩坏与约束解码边界：JSON 分布漂移、XML 先验与 Markdown TPOT 代价",
          "en": "Constrained Decoding Breakdown: JSON Distribution Drift, XML Priors, and the Markdown TPOT Tax",
          "topics": [
              "Inference Systems"
          ],
          "tags": [
              "Inference Systems",
              "Constrained Decoding",
              "XGrammar",
              "JSON Schema"
          ]
      },
      {
          "slug": "cplm-system1-reasoning-and-cot-distillation-defense",
          "series": "arch",
          "zh": "复制粘贴解码头、System-1 推演与 CoT 蒸馏攻防边界",
          "en": "Copy-Paste LM Heads, System-1 Loops, and the CoT Distillation Defense Boundary",
          "topics": [
              "Training & RL",
              "Transformer Primitives"
          ],
          "tags": [
              "CPLM",
              "Parallel Reasoning",
              "System-1",
              "Distillation Defense",
              "CoT"
          ]
      },
      {
          "slug": "agent-harness-engineering-overlaybd-and-autoresearch",
          "series": "arch",
          "zh": "Coding Agent 工程化与自动科研：Harness、OverlayBD 沙盒与 AutoResearch 早停边界",
          "en": "Agent Harness Engineering, OverlayBD Sandboxes, and AutoResearch Early-Stopping Limits",
          "topics": [
              "Training & RL",
              "Evaluation & Data"
          ],
          "tags": [
              "Coding Agent",
              "Agent Harness",
              "OverlayBD",
              "AutoResearch",
              "Formal Verification"
          ]
      },
      {
          "slug": "million-metric-training-telemetry-wandb-swanlab-tensorboard",
          "series": "arch",
          "zh": "百万级大模型训练遥测：wandb 卡顿、SwanLab 瓶颈与异步分层事件流",
          "en": "Million-Metric Training Telemetry: Why wandb Stalls, SwanLab Bottlenecks, and Async Event Streams",
          "topics": [
              "Distributed Training",
              "Training & RL"
          ],
          "tags": [
              "Telemetry",
              "Distributed Training",
              "Pretraining",
              "MoE",
              "Observability"
          ]
      },
      {
          "slug": "distributed-filesystem-metadata-storms-gpfs-nfs-3fs",
          "series": "arch",
          "zh": "分布式文件系统元数据风暴：为什么 GPFS、NFS 与 3FS 带宽充足却卡死 conda 和 IDE",
          "en": "Distributed Filesystem Metadata Storms: Why GPFS, NFS, and 3FS Stall on conda and IDE Watchers",
          "topics": [
              "Distributed Training",
              "Inference Systems"
          ],
          "tags": [
              "Distributed Storage",
              "3FS",
              "GPFS",
              "Metadata",
              "Cluster Ops"
          ]
      },
      {
          "slug": "diffusion-action-chunks-and-sim-to-real-boundaries",
          "series": "arch",
          "zh": "扩散动作块与具身仿真验证边界：Dream-VLX、TiDAR 与 MuJoCo/Isaac",
          "en": "Diffusion Action Chunks and Sim-to-Real Boundaries: Dream-VLX, TiDAR, and MuJoCo/Isaac",
          "topics": [
              "Training & RL",
              "Evaluation & Data"
          ],
          "tags": [
              "VLA",
              "Diffusion LM",
              "Embodied AI",
              "Sim-to-Real",
              "Robot Simulation"
          ]
      },
      {
          "slug": "dissecting-swe-pretrain-and-agentic-ppl",
          "series": "arch",
          "zh": "廉价离线评估 Agent 与推理知识解耦：读 AgenticPPL 和 SWE-PreTrain",
          "en": "Cheap Offline Agent Eval and Separating Reasoning from Knowledge: Notes on AgenticPPL and SWE-PreTrain",
          "topics": [
              "Evaluation & Data",
              "Training & RL"
          ],
          "tags": [
              "Agentic Pretraining",
              "Perplexity",
              "RL",
              "Mid-Training",
              "Embodied AI"
          ]
      },
      {
          "slug": "why-teams-are-dropping-hyperball",
          "series": "arch",
          "zh": "为什么要干掉 Hyperball：角有效学习率、线性注意力冲突与 MuonC+AIR 替代",
          "en": "Why Teams Are Dropping Hyperball: Angular ELR Equivalence, Linear Attention Clashes, and MuonC + AIR",
          "topics": [
              "Training & RL",
              "Attention & RoPE"
          ],
          "tags": [
              "Hyperball",
              "Muon",
              "Optimizers",
              "AIR",
              "GDN",
              "KDA"
          ]
      },
      {
          "slug": "spectrogram-image-edit-vs-dsp-audio-bench",
          "series": "experiments",
          "zh": "把音频画成图给生图模型 P 图，生图编辑、专用模型与代码 LLM 的跨模态实测",
          "en": "Editing Audio by Painting Spectrograms: Image Diffusion, Dedicated Models, and Code-Generating LLMs",
          "topics": [
              "Evaluation & Data"
          ],
          "tags": [
              "Multimodal",
              "Audio Editing",
              "Spectrogram",
              "Benchmark"
          ]
      },
      {
          "slug": "av1-video-kv-cache-transplant-ctf",
          "series": "experiments",
          "zh": "把大模型的 KV 记忆塞进 16 MB 的 AV1 噪点视频：跨引擎逆向移植与 Agent 轨迹复盘",
          "en": "Packing LLM KV Memory Into a 16 MB AV1 Video: Cross-Engine Transplant and Agent Trace",
          "topics": [
              "KV Cache",
              "External Memory",
              "Inference Systems"
          ],
          "tags": [
              "KV Cache",
              "AV1",
              "llama.cpp",
              "Agent Trace"
          ]
      }
  ];

  var path = location.pathname || '';
  var curPost = null;
  for (var i = 0; i < posts.length; i++) {
    var seg = '/' + posts[i].slug + '/';
    if (path.indexOf(seg) !== -1 || path.slice(-(posts[i].slug.length + 1)) === '/' + posts[i].slug) {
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
    'personal': { zh: '个人随笔与系统', en: 'Essays & Systems' },
    'experiments': { zh: '实验与工程笔记', en: 'Experiments' },
    'arch': { zh: 'LLM 架构与系统研读', en: 'LLM Arch & Systems' },
    'llm-arch': { zh: 'LLM 架构与系统研读', en: 'LLM Arch & Systems' },
    'systems': { zh: '个人随笔与系统', en: 'Essays & Systems' },
    'essays': { zh: '个人随笔与系统', en: 'Essays & Systems' }
  };
  var topicNames = {
      "Transformer Primitives": {
          "zh": "基础模块",
          "en": "Transformer Primitives"
      },
      "Attention & RoPE": {
          "zh": "注意力与 RoPE",
          "en": "Attention & RoPE"
      },
      "Looped Depth": {
          "zh": "循环深度",
          "en": "Looped Depth"
      },
      "MoE & Routing": {
          "zh": "MoE 与路由",
          "en": "MoE & Routing"
      },
      "KV Cache": {
          "zh": "KV 缓存",
          "en": "KV Cache"
      },
      "Inference Systems": {
          "zh": "推理系统",
          "en": "Inference Systems"
      },
      "Distributed Training": {
          "zh": "分布式训练",
          "en": "Distributed Training"
      },
      "Training & RL": {
          "zh": "训练稳态与 RL",
          "en": "Training & RL"
      },
      "Evaluation & Data": {
          "zh": "评测与数据",
          "en": "Evaluation & Data"
      },
      "External Memory": {
          "zh": "外部记忆",
          "en": "External Memory"
      },
      "Hardware & Compute": {
          "zh": "硬件与算力经济",
          "en": "Hardware & Compute"
      }
  };

  function renderPostNav() {
    if (!navEl || !curPost) return;
    if (document.querySelector('.doc-pager')) {
      navEl.hidden = true;
      return;
    }
    var lang = currentLang();
    var suffix = lang === 'zh' ? '?lang=zh' : '';
    var catSuffix = lang === 'zh' ? '&lang=zh' : '';

    if (curPost.series === 'arch') {
      navEl.className = 'post-nav related-notes';
      navEl.setAttribute('aria-label', lang === 'zh' ? '相关架构笔记' : 'Related architecture notes');
      var myTopics = curPost.topics || [];
      var myTags = curPost.tags || [];
      var scored = posts.filter(function (p) {
        return p.series === 'arch' && p.slug !== curPost.slug;
      }).map(function (p, idx) {
        var sc = 0;
        (p.topics || []).forEach(function (tp) { if (myTopics.indexOf(tp) !== -1) sc += 3; });
        (p.tags || []).forEach(function (tg) { if (myTags.indexOf(tg) !== -1) sc += 1; });
        return { post: p, score: sc, idx: idx };
      });
      scored.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return a.idx - b.idx;
      });
      var picks = scored.slice(0, 3);
      var hdr = '<div class="related-notes-head"><span>' +
        (lang === 'zh' ? '按主题延伸阅读' : 'Related Architecture Notes') +
        '</span><a href="../../?cat=arch' + (lang === 'zh' ? '&lang=zh' : '') + '">' +
        (lang === 'zh' ? '全部架构笔记 →' : 'All architecture notes →') + '</a></div>';
      var cards = picks.map(function (it) {
        var rp = it.post;
        var primaryTp = (rp.topics && rp.topics[0]) ? rp.topics[0] : 'LLM Architecture';
        var tpLabel = (typeof topicNames !== 'undefined' && topicNames[primaryTp])
          ? topicNames[primaryTp][lang]
          : primaryTp;
        return (
          '<a class="post-nav-card related-card" href="../' + rp.slug + '/' + suffix + '">' +
          '<span class="post-nav-dir">' + tpLabel + '</span>' +
          '<span class="post-nav-title">' + rp[lang] + '</span>' +
          '</a>'
        );
      }).join('');
      navEl.innerHTML = hdr + '<div class="related-notes-grid">' + cards + '</div>';
      return;
    }

    var html = '';
    var prev = curIdx > 0 ? seriesPosts[curIdx - 1] : null;
    var next = curIdx < seriesPosts.length - 1 ? seriesPosts[curIdx + 1] : null;
    if (prev) {
      html +=
        '<a class="post-nav-card is-prev" href="../' + prev.slug + '/' + suffix + '">' +
        '<span class="post-nav-dir">' + (lang === 'zh' ? '← 上一篇' : '← Previous') + '</span>' +
        '<span class="post-nav-title">' + prev[lang] + '</span>' +
        '</a>';
    } else if (curPost && trackNames[curPost.series]) {
      var fallbackCat = (curPost.series === 'personal' || curPost.series === 'essays' || curPost.series === 'systems')
        ? 'personal'
        : curPost.series;
      html +=
        '<a class="post-nav-card is-prev" href="../../?cat=' + encodeURIComponent(fallbackCat) + catSuffix + '">' +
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
      var fallbackCatNext = (curPost.series === 'personal' || curPost.series === 'essays' || curPost.series === 'systems')
        ? 'personal'
        : curPost.series;
      html +=
        '<a class="post-nav-card is-next" href="../../?cat=' + encodeURIComponent(fallbackCatNext) + catSuffix + '">' +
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

    function renderKindPill(p, zh) {
      if (p.kind === 'personal') {
        return '<span class="bsm-kind is-personal">' + (zh ? '个人原创' : 'Personal') + '</span>';
      }
      if (p.kind === 'experiments') {
        return '<span class="bsm-kind is-exp">' + (zh ? '实验笔记' : 'Experiment') + '</span>';
      }
      return '<span class="bsm-kind">' + (zh ? '架构研读' : 'Study Note') + '</span>';
    }

    function renderModalBody() {
      var zh = currentLang() === 'zh';
      var q = (inputEl.value || '').trim();
      if (clearEl) clearEl.hidden = !q;

      if (archiveEl) {
        archiveEl.textContent = zh ? '打开完整博客目录 →' : 'Open Blog Archive →';
        archiveEl.href = '../../' + (q ? ('?q=' + encodeURIComponent(q) + (zh ? '&lang=zh' : '')) : (zh ? '?lang=zh' : ''));
      }

      if (!indexData) {
        bodyEl.innerHTML = '<div class="bsm-status">' + (zh ? '正在加载全站搜索索引…' : 'Loading search index…') + '</div>';
        return;
      }

      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      activeIdx = 0;

      if (!terms.length) {
        var tagsHtml = (indexData.featured_tags || []).map(function (ft) {
          return '<button type="button" class="bsm-tag-pill" data-bsm-tag="' + esc(ft.tag) + '">#' + esc(ft.tag) + ' <span>' + ft.count + '</span></button>';
        }).join('');
        var personalPosts = (indexData.posts || []).filter(function (p) { return p.kind === 'personal'; });
        var expPosts = (indexData.posts || []).filter(function (p) { return p.kind === 'experiments'; });
        var pinnedList = personalPosts.concat(expPosts).slice(0, 7);
        var recentsHtml = pinnedList.map(function (p) {
          var title = zh ? p.title_zh : p.title_en;
          var url = zh ? p.url_zh : p.url_en;
          return (
            '<a class="bsm-item" href="' + esc(resolveHref(url, '')) + '">' +
              '<div class="bsm-item-top"><span class="bsm-item-title">' + esc(title) + '</span><span class="bsm-item-date">' + esc(p.date_ym) + '</span></div>' +
              '<div class="bsm-item-meta">' + renderKindPill(p, zh) + (p.tags || []).slice(0, 4).map(function (t) { return '<span>#' + esc(t) + '</span>'; }).join('') + '</div>' +
            '</a>'
          );
        }).join('');
        var totalN = (indexData.posts || []).length;
        bodyEl.innerHTML =
          '<div class="bsm-section-lbl">' + (zh ? ('按标签浏览全站（' + totalN + ' 篇）') : ('Browse All ' + totalN + ' Posts by Tag')) + '</div>' +
          '<div class="bsm-tag-cloud">' + tagsHtml + '</div>' +
          '<div class="bsm-section-lbl">' + (zh ? '随笔、系统与实验精选' : 'Personal Essays &amp; Experiments') + '</div>' +
          '<div class="bsm-results">' + recentsHtml + '</div>';
      } else {
        var matches = [];
        (indexData.posts || []).forEach(function (p) {
          var m = findMatch(p, terms, zh);
          if (m) matches.push(m);
        });
        matches.sort(function (a, b) { return b.score - a.score; });

        if (!matches.length) {
          bodyEl.innerHTML = '<div class="bsm-status">' + (zh ? '未找到匹配的文章或小节。试试 #TTT、MoE、TPU、RoPE。' : 'No matching posts or sections. Try #TTT, MoE, TPU, RoPE.') + '</div>';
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
              '<div class="bsm-item-meta">' + renderKindPill(p, zh) + (p.tags || []).slice(0, 4).map(function (t) { return '<span>#' + hl(t, terms) + '</span>'; }).join('') + '</div>' +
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
        inputEl.placeholder = zh ? '搜索标题、正文小节或 #标签（如 #TTT、MoE、RLVR）…' : 'Search titles, sections, or #tags (e.g. #TTT, MoE, RLVR)…';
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
