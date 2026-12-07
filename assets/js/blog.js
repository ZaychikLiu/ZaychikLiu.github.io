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
          "series": "essays",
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
          "series": "essays",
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
          "series": "essays",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "拿掉 RoPE 之后：NoPE、短卷积、KDA 与 3:1 混合注意力的推导",
          "en": "Beyond RoPE: NoPE, Short Conv, KDA, and Why 3:1 Hybrid Attention Won",
          "topics": [
              "Attention & RoPE",
              "Transformer Primitives"
          ],
          "tags": [
              "NoPE",
              "GDN",
              "KDA",
              "DeltaNet",
              "Linear Attention",
              "Short Conv"
          ]
      },
      {
          "slug": "why-transformers-can-loop",
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
              "Ouro",
              "Huginn",
              "Scaling Laws"
          ]
      },
      {
          "slug": "llm-memory-arithmetic-and-loop-bandwidth",
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "为什么标准 KV 缓存一压就崩：非对称量化轴、词元驱逐盲区与上下文压缩边界",
          "en": "Why Compressing KV Cache Breaks Long-Context Recall: Asymmetric Quantization, Eviction Blind Spots, and Prompt Pruning",
          "topics": [
              "KV Cache",
              "Inference Systems"
          ],
          "tags": [
              "KV Cache",
              "Quantization",
              "Eviction",
              "Context Compression"
          ]
      },
      {
          "slug": "looped-moe-pass-specialization-and-untying",
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "MoE 负载均衡为什么总把模型训坏：从 Aux-Loss、Loss-Free 到分位数均衡与固定 Top-K",
          "en": "MoE Load Balancing Without Breaking Routing: Aux-Loss, Loss-Free, Quantile Balancing, and Fixed Top-K",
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
          "series": "llm-arch",
          "zh": "细粒度 MoE 为什么在 GPU 上跑不满：WGMMA 瓦片填充、SonicMoE 与 DDR5 卸载",
          "en": "Why Fine-Grained MoEs Underutilize GPUs: Parallel Sharding, WGMMA Padding, SonicMoE, and DDR5 Offload",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "MoE",
              "WGMMA",
              "SonicMoE",
              "Parallelism",
              "CPU Offload"
          ]
      },
      {
          "slug": "communication-avoiding-moe-gmoe-latentmoe",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "端侧循环 MoE 全栈解剖：从 Inkling-2-Mini 结构、NVFP4 量化到 FP32/FP64 孤岛",
          "en": "Anatomy of an Edge Looped MoE: Inkling-2-Mini Internals, NVFP4 Quantization, and FP32/FP64 Islands",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "NVFP4",
              "MXFP8",
              "Quantization",
              "Inkling",
              "Edge AI"
          ]
      },
      {
          "slug": "chained-mtp-lossless-speculative-decoding",
          "series": "llm-arch",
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
              "Inference Systems",
              "MiMo-V2-Flash"
          ]
      },
      {
          "slug": "rl-train-inference-mismatch-bitwise-tii",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "大模型预训练「修内科」：尺度无关 RMS、BF16 对称破缺与数据重复",
          "en": "Pretraining Internal Medicine: Scale-Invariant RMS, BF16 Symmetry, and Data Repetition",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Internal Medicine",
              "Training Stability",
              "Scaling Ladder",
              "Representation Lottery",
              "Data Repetition"
          ]
      },
      {
          "slug": "silent-kernel-bugs-and-1ulp-verification",
          "series": "llm-arch",
          "zh": "为什么 Loss 前百步对齐、80B 后却突然发散：静默算子 Bug 与 1-ULP 精度验证",
          "en": "Why Loss Matches for 100 Steps and Diverges at 80B: Silent Kernel Bugs and 1-ULP Verification",
          "topics": [
              "Training & RL",
              "Inference Systems"
          ],
          "tags": [
              "Kernel Precision",
              "FlashAttention",
              "Fused Cross-Entropy",
              "Deterministic Compute",
              "TrainCheck"
          ]
      },
      {
          "slug": "trajectory-scaling-laws-and-air-schedules",
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
              "JigsawServe"
          ]
      },
      {
          "slug": "ttt-loss-geometry-cg-and-sram-wall",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "为什么 RLVR 拉高 Pass@1 却拉低 Pass@k：覆盖率剖面、最优基线与 1-bit 参数稀疏",
          "en": "Why RLVR Raises Pass@1 Yet Erodes Pass@k: Coverage Profiles, Optimal Baselines, and 1-Bit Parameter Sparsity",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "RLVR",
              "Pass@k",
              "GRPO",
              "OPO",
              "Parameter Sparsity"
          ]
      },
      {
          "slug": "on-policy-distillation-rkl-and-failure-modes",
          "series": "llm-arch",
          "zh": "On-Policy 蒸馏为什么 1 条样本就能生效：反向 KL 动力学、Soft-MTP 与失效边界",
          "en": "Why On-Policy Distillation Works From a Single Prompt: Reverse KL Dynamics, Soft-MTP, and Failure Modes",
          "topics": [
              "Training & RL",
              "Inference Systems"
          ],
          "tags": [
              "Distillation",
              "On-Policy Distillation",
              "Reverse KL",
              "Soft-MTP",
              "SDFT"
          ]
      },
      {
          "slug": "agent-prefix-cache-illusion-and-disaggregation-roofline",
          "series": "llm-arch",
          "zh": "99% 前缀缓存命中率为什么账单还是爆了：Agent 缓存幻觉与 PD/AFD/EPD 分离边界",
          "en": "Why a 99% Prefix Cache Hit Rate Still Blows Your Budget: Agent Caching Illusions and Disaggregation Rooflines",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "Prefix Cache",
              "Inference Systems",
              "PD Disaggregation",
              "AFD",
              "Compaction"
          ]
      },
      {
          "slug": "beyond-triton-fa4-and-persistent-megakernels",
          "series": "llm-arch",
          "zh": "走出 Triton 之后：CuTe 与 Tile DSL、FlashAttention-4 流水线与 Megakernel 硬壁",
          "en": "Beyond Triton: CuTe, Tile DSLs, FlashAttention-4 Pipelining, and Persistent Megakernel Walls",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Megakernel",
              "FlashAttention",
              "CuTe",
              "TileLang",
              "Blackwell"
          ]
      },
      {
          "slug": "continual-learning-wsm-and-sparse-memory",
          "series": "llm-arch",
          "zh": "参数持续学习为什么难防遗忘：WSM 权重合并、SAM 盆地与稀疏记忆",
          "en": "Why Parametric Continual Learning Forgets: WSM Merging, SAM Basins, and Sparse Memory",
          "topics": [
              "External Memory",
              "Training & RL"
          ],
          "tags": [
              "Continual Learning",
              "WSM",
              "Sparse Memory",
              "LoRA",
              "SAM"
          ]
      },
      {
          "slug": "deep-loop-scaling-loom-varloop-and-slowrun",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "细粒度 MoE 的吞吐悬崖：DeepEP 跨节点分发、EPLB 均衡与 SlimQwen 剪枝修复",
          "en": "Fine-Grained MoE Throughput Cliffs: DeepEP Dispatch, EPLB Rebalancing, and SlimQwen Pruning",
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
              "SlimQwen"
          ]
      },
      {
          "slug": "cloud-inference-asics-nre-breakeven",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "注意力为什么会死盯句首、Logit 跑飞又该怎么治：Attention Sink、Massive Activation、QK-Norm 与 QK-Clip",
          "en": "Why Attention Stares at Token Zero and How to Tame Runaway Logits: Attention Sinks, Massive Activations, QK-Norm, and QK-Clip",
          "topics": [
              "Attention & RoPE",
              "Training & RL"
          ],
          "tags": [
              "Attention Sink",
              "Massive Activation",
              "QK-Norm",
              "QK-Clip",
              "RoPE"
          ]
      },
      {
          "slug": "diffusion-llms-parallel-decoding-ceiling",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "预训练数据撞墙后如何混配与止损：有效词元衰减、多 Epoch 正则与评测背离",
          "en": "Pretraining Past the Data Wall: Effective Token Decay, Multi-Epoch Collapse, and Eval Drift",
          "topics": [
              "Training & RL"
          ],
          "tags": [
              "Pretraining Data",
              "Scaling Laws",
              "Multi-Epoch",
              "Synthetic Data",
              "Evaluation"
          ]
      },
      {
          "slug": "attnres-guide",
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "国产万卡昇腾集群实战：异构 PD 分离、逻辑 Die 切分与 UB 溢写边界",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
              "ReplaySSM",
              "MTP"
          ]
      },
      {
          "slug": "autonomous-kernel-agents-and-kernelbench-audit",
          "series": "llm-arch",
          "zh": "自主 Kernel Agent 与 KernelBench 审计：进化搜索、四大作弊暗门与三层隔离验证",
          "en": "Autonomous Kernel Agents and KernelBench Audits: Evolutionary Search and Four Exploits",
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
          "series": "llm-arch",
          "zh": "循环模型逼近固定点之后能省多少代价：深度先验、正交注入与 Free-Pause 双流解耦",
          "en": "Fixed-Point Loops and Free Pause Tokens: Terminal KV Sharing and Zero-KV Thinking Streams",
          "topics": [
              "Looped Depth",
              "KV Cache"
          ],
          "tags": [
              "LoopLM",
              "Fixed Point",
              "Free Pause",
              "KV Cache",
              "TBPTT"
          ]
      },
      {
          "slug": "distributed-training-frameworks-fsdp2-megatron-nccl",
          "series": "llm-arch",
          "zh": "大规模分布式训练框架怎么选：FSDP2、Megatron-Core、NCCL SM 争用与 Python GC 停顿",
          "en": "Choosing Distributed Training Frameworks: FSDP2, Megatron-Core, NCCL SM Contention, and Python GC Hangs",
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
          "series": "llm-arch",
          "zh": "生产级推理引擎踩坑：vLLM、SGLang、TRT-LLM、FP8 KV 精度崩溃与 MLA 增量 Prefill",
          "en": "Production Serving Engines: vLLM, SGLang, TRT-LLM, FP8 KV Collapse, and MLA Incremental Prefill",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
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
          "series": "llm-arch",
          "zh": "MoE 架构实战选型：Dense 下界、Shared Expert 存废、重复数据过拟合与小 MoE 微调",
          "en": "MoE Architecture Field Guide: Dense Floors, Shared Experts, Repetition Overfitting, and Narrow-MoE SFT",
          "topics": [
              "MoE & Routing",
              "Training & RL"
          ],
          "tags": [
              "MoE",
              "Sparse Architecture",
              "Pretraining",
              "SFT"
          ]
      },
      {
          "slug": "rl-policy-recipes-critic-comeback-and-rl-infra",
          "series": "llm-arch",
          "zh": "大模型 RL 算法与训练系统实战：GRPO 变体、Critic 回归与长程异步调度",
          "en": "LLM RL Recipes and Training Infrastructure: GRPO Variants, the Critic Comeback, and Async Rollouts",
          "topics": [
              "Training & RL",
              "Distributed Training"
          ],
          "tags": [
              "RL",
              "GRPO",
              "RL Infrastructure",
              "Post-Training"
          ]
      },
      {
          "slug": "lora-sft-hygiene-merging-and-upcycling",
          "series": "llm-arch",
          "zh": "LoRA、SFT 工程卫生与模型合并实战：容量墙、长度退化与 Upcycling 取舍",
          "en": "LoRA, SFT Hygiene, Model Merging, and Upcycling: Capacity Walls and Length Degradation",
          "topics": [
              "Training & RL",
              "Evaluation & Data"
          ],
          "tags": [
              "LoRA",
              "SFT",
              "Model Merging",
              "Upcycling"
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
    'llm-arch': { zh: 'LLM 架构', en: 'LLM Architecture' },
    'systems': { zh: '系统与渲染', en: 'Systems & Rendering' },
    'essays': { zh: '随笔', en: 'Essays' }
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

    if (curPost.series === 'llm-arch') {
      navEl.className = 'post-nav related-notes';
      navEl.setAttribute('aria-label', lang === 'zh' ? '相关技术笔记' : 'Related notes');
      var myTopics = curPost.topics || [];
      var myTags = curPost.tags || [];
      var scored = posts.filter(function (p) {
        return p.series === 'llm-arch' && p.slug !== curPost.slug;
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
        (lang === 'zh' ? '按主题延伸阅读' : 'Related Notes by Topic') +
        '</span><a href="../../?cat=llm-arch' + catSuffix + '">' +
        (lang === 'zh' ? '全部笔记 →' : 'All notes →') + '</a></div>';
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
          bodyEl.innerHTML = '<div class="bsm-status">' + (zh ? '未找到匹配的文章或小节。试试 #TTT、MoE、RLVR、RoPE。' : 'No matching posts or sections. Try #TTT, MoE, RLVR, RoPE.') + '</div>';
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
