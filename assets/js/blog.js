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
          "zh": "拿掉 RoPE 之后模型如何感知语序：NoPE、因果短卷积与线性注意力",
          "en": "How Transformers Track Order Without RoPE: NoPE, Short Conv, and Gated Linear Attention",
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
          "zh": "大模型推理需要多少显存与带宽：SI/IEC 换算、TP/EP 分片与 KV 容量交叉点",
          "en": "How Much VRAM and Bandwidth Does LLM Serving Actually Need? Units, Sharding, and KV Crossovers",
          "topics": [
              "Inference Systems",
              "KV Cache"
          ],
          "tags": [
              "MoE",
              "TP/EP",
              "KV Cache",
              "HBM Bandwidth"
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
          "zh": "长上下文如何只存一份 KV Cache：滑窗注意力、YOCO 跨层共享与循环缓存压缩",
          "en": "How to Shrink KV Cache Without Losing Recall: Sliding Windows, YOCO Cross-Layer Sharing, and Loop Caches",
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
          "zh": "用外部查表代替 FFN 静态记忆：词元嵌入卸载、N-gram 哈希与 PCIe 异步预取边界",
          "en": "Offloading Static Memorization From FFNs to Host RAM: Token Lookup Tables, Engram, and PCIe Prefetch",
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
          "slug": "linear-hybrid-sparse-attention-2026-frontiers",
          "series": "llm-arch",
          "zh": "混合线性与稀疏注意力的隐性退化：按头状态秩分层、梯度抢夺与 CoT 暗中拉长",
          "en": "Where Hybrid Linear and Sparse Attention Diverge: Headwise State-Rank Stratification, Gradient Starvation, and Silent CoT Bloat",
          "topics": [
              "Attention & RoPE",
              "Inference Systems"
          ],
          "tags": [
              "Linear Attention",
              "GDN",
              "KDA",
              "Sparse Attention",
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
          "zh": "循环 MoE 怎么折叠才不会训崩或撑爆 KV：层内接力、轮次上限与末轮缓存共享",
          "en": "How to Fold MoE Layers Without Collapsing Training or Doubling KV Cache: Relay, Two-Loop Limits, and Terminal Sharing",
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
          "slug": "attention-residuals-and-block-depth-routing",
          "series": "llm-arch",
          "zh": "为什么用注意力替代残差加法：AttnRes 的原理、流水线缓存与重计算瓶颈",
          "en": "Replacing Residual Addition with Attention: AttnRes Mechanics, Cached Pipeline Parallelism, and Recompute Limits",
          "topics": [
              "Transformer Primitives",
              "Looped Depth"
          ],
          "tags": [
              "AttnRes",
              "Residual Stream",
              "LoomFormer",
              "Kimi K3"
          ]
      },
      {
          "slug": "multi-stream-depth-residuals-mhc-simplehc-xhc",
          "series": "llm-arch",
          "zh": "把残差流拓宽成多条通道：DeepSeek mHC 的稳定性约束与 SimpleHC 减法反转",
          "en": "Widening the Residual Bus into Multi-Lane Memory: DeepSeek mHC Constraints, SimpleHC, and xHC",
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
              "Fixed Point"
          ]
      },
      {
          "slug": "cross-loop-beacons-coord-2027-and-softmax1",
          "series": "llm-arch",
          "zh": "单维激活尖峰如何毁掉 4-bit 分组量化：从残差离群值成因到 Softmax1 空路由治理",
          "en": "How One Activation Spike Ruins 4-Bit Quantization—and How Softmax1 Prevents It",
          "topics": [
              "Transformer Primitives",
              "KV Cache"
          ],
          "tags": [
              "AttnRes",
              "NVFP4",
              "OASIS",
              "Inkling"
          ]
      },
      {
          "slug": "moe-routing-load-balancing-and-fp32-hygiene",
          "series": "llm-arch",
          "zh": "MoE 负载均衡为什么总把模型训坏：从 Aux-Loss、Loss-Free 到分位数均衡与 FP32 路由精度",
          "en": "MoE Load Balancing Without Breaking Routing: Aux-Loss, Loss-Free, Quantile Balancing, and FP32 Routers",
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
          "slug": "moe-serving-systems-wgmma-deepep-eplb",
          "series": "llm-arch",
          "zh": "细粒度 MoE 为什么在 GPU 上跑不满：并行切分准则、Tensor Core 填充空转与端侧内存卸载",
          "en": "Why Fine-Grained MoEs Underutilize GPUs: Parallel Sharding, WGMMA Tile Padding, and DDR5 Offload",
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
          "zh": "端侧 MoE 解剖：NVFP4、MXFP8 量化与 FP32/FP64 孤岛边界",
          "en": "Edge MoE Anatomy: NVFP4, MXFP8 Quantization, and FP32/FP64 Islands",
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
          "zh": "链式 MTP 无损投机解码：多步对齐与端侧提速",
          "en": "Chained MTP: Lossless Speculative Decoding and the EAGLE-3 Evolution",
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
          "zh": "同一个模型权重，为什么 RL 采样和训练算出的概率不一样：从重要度采样爆炸到逐比特对齐",
          "en": "Why Same-Weight RL Samplers and Trainers Diverge: Importance Ratio Spikes to Bitwise Equivalence",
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
          "zh": "千亿大模型如何提前揪出隐性训练故障：RMS 尺度监控、数据重复与表征彩票",
          "en": "Catching Silent Trillion-Scale Failures Early: Scale-Invariant RMS, Data Repetition, and Representation Lotteries",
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
          "zh": "等谱与流形优化器谱系：Muon、Pion、Hyperball 与 Batch 拐点",
          "en": "Isospectral & Manifold Optimizers: Muon, Pion, Hyperball, and Batch Crossovers",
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
          "zh": "GPU 微架构演进：Hopper、Blackwell 与 Rubin 的算存失衡瓶颈",
          "en": "GPU Microarchitecture Evolution: Hopper, Blackwell, and Rubin Bottlenecks",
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
          "slug": "non-nvidia-ai-silicon-tpu-ascend-maia",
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
          "zh": "算力经济学：H100 折旧周期、租卡卖卡与推理 TCO 真相",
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
          "zh": "为什么 RLVR 拉高 Pass@1 却常拉塌 Pass@k：覆盖率原理、最优基线与 1-bit 参数稀疏",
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
          "slug": "beyond-triton-megakernels-and-kernel-agent-verification",
          "series": "llm-arch",
          "zh": "走出 Triton 之后：TileLang/Gluon、Megakernel 极限与 Kernel Agent 反作弊防线",
          "en": "Beyond Triton: TileLang/Gluon, Persistent Megakernels, and Defending Against Kernel Agent Reward Hacking",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "Megakernel",
              "TileLang",
              "FlashAttention-4",
              "Kernel Agents",
              "Reward Hacking"
          ]
      },
      {
          "slug": "continual-learning-wsm-sparse-memory-and-cartridges",
          "series": "llm-arch",
          "zh": "持续学习怎么在不忘旧的前提下吸收新知识：WSM 权重合并、稀疏记忆与 Cartridges",
          "en": "How LLMs Absorb New Knowledge Without Catastrophic Forgetting: WSM Merging, Sparse Memory, and Cartridges",
          "topics": [
              "External Memory",
              "Training & RL"
          ],
          "tags": [
              "Continual Learning",
              "Sparse Memory",
              "Cartridges",
              "LoRA",
              "WSM"
          ]
      },
      {
          "slug": "deep-loop-scaling-loom-varloop-and-slowrun",
          "series": "llm-arch",
          "zh": "为什么循环几乎都停在两轮：LOOM、变长停机的 KV 空洞与数据墙 Slowrun",
          "en": "Why Most Looped Models Stop at Two Passes: LOOM, Varloop KV Holes, and Data-Bound Slowrun",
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
          "zh": "细粒度 MoE 的吞吐悬崖：DeepEP 跨节点分发、EPLB 均衡与 SOL 屋顶线",
          "en": "Fine-Grained MoE Throughput Cliffs: DeepEP Dispatch, EPLB Rebalancing, and Speed-of-Light Limits",
          "topics": [
              "MoE & Routing",
              "Inference Systems"
          ],
          "tags": [
              "MoE",
              "DeepEP",
              "EPLB",
              "LPLB",
              "AFD"
          ]
      },
      {
          "slug": "cloud-inference-asics-and-ascend-clusters",
          "series": "llm-arch",
          "zh": "云端推理 ASIC 与国产万卡集群实战：Jalapeño、Maia 200 与昇腾 910C/950DT",
          "en": "Cloud Inference ASICs and Domestic 10K-Card Ascend Clusters: Jalapeno, Maia 200, and the 910C/950DT Frontline",
          "topics": [
              "Hardware & Compute",
              "Inference Systems"
          ],
          "tags": [
              "AI ASICs",
              "Huawei Ascend",
              "Kernel Agents",
              "Quantization",
              "Inference Serving"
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
          "zh": "预训练数据撞墙后怎么混配与评测：有效 Token 衰减、多 Epoch 正则与 Loss-基准背离",
          "en": "Pretraining Data Mixing, Multi-Epoch Regimes, and Loss-Benchmark Divergence",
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
      "Training & RL": {
          "zh": "训练稳态与 RL",
          "en": "Training & RL"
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
