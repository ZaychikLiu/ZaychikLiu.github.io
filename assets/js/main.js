// 主页交互：生成式高斯椭圆场、磁吸边框光、头像 3D 反光、符号视觉实时交互实验、灯箱、可选触感音效与 ⌘K 面板
(function () {
  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reducedMotion = reducedMotionQuery.matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  /* 0. 可选 Web Audio 触感微音效（默认关闭） */
  var playTick = (function () {
    var btn = document.getElementById('sound-toggle');
    var enabled = false;
    try {
      enabled = localStorage.getItem('sound') === 'on';
    } catch (e) {}

    var ctx = null;
    function ensureCtx() {
      if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
        var AudioCtor = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioCtor();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function syncBtn() {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(enabled));
      var label = enabled ? 'Mute tactile sound' : 'Enable tactile sound';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }

    function tick(kind) {
      if (!enabled) return;
      var audio = ensureCtx();
      if (!audio) return;

      var now = audio.currentTime;
      var osc = audio.createOscillator();
      var gain = audio.createGain();

      var freq = 580;
      var dur = 0.018;
      var vol = 0.035;
      if (kind === 'theme') {
        freq = 440;
        dur = 0.032;
        vol = 0.045;
      } else if (kind === 'pixel') {
        freq = 720;
        dur = 0.012;
        vol = 0.025;
      } else if (kind === 'open') {
        freq = 640;
        dur = 0.024;
        vol = 0.035;
      }

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + dur);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur + 0.004);
    }

    syncBtn();
    if (btn) {
      btn.addEventListener('click', function () {
        enabled = !enabled;
        try {
          localStorage.setItem('sound', enabled ? 'on' : 'off');
        } catch (e) {}
        syncBtn();
        if (enabled) tick('open');
      });
    }

    document.addEventListener('sound:tick', function (e) {
      tick(e && e.detail ? e.detail.kind : 'click');
    });

    return tick;
  })();

  /* 1. 顶部生成式高斯椭圆画布（取色自 avatar.jpg，呼应 3DGS 与椭圆画母题） */
  (function () {
    var ambient = document.querySelector('.ambient-field');
    var canvas = document.getElementById('gaussian-canvas');
    if (!ambient || !canvas || reducedMotion) return;

    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ambient.classList.add('has-canvas');

    var palette = [
      [201, 165, 74],
      [142, 154, 75],
      [167, 139, 250],
      [142, 90, 110],
      [76, 91, 122],
      [216, 178, 99]
    ];

    var splats = [];
    for (var i = 0; i < 14; i++) {
      var col = palette[i % palette.length];
      splats.push({
        bx: 0.08 + ((i * 0.17) % 0.84),
        by: 0.12 + ((i * 0.23) % 0.68),
        rx: 75 + (i % 4) * 34,
        ry: 40 + ((i + 1) % 3) * 26,
        rot: (i * 0.45) % Math.PI,
        phase: i * 0.9,
        speed: 0.00028 + (i % 5) * 0.00008,
        rgb: col,
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0
      });
    }

    var width = 0;
    var height = 0;
    var dpr = 1;
    var mouseX = -9999;
    var mouseY = -9999;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = ambient.getBoundingClientRect();
      width = Math.max(rect.width, 320);
      height = Math.max(rect.height, 360);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    if (finePointer) {
      window.addEventListener(
        'pointermove',
        function (e) {
          var rect = ambient.getBoundingClientRect();
          mouseX = e.clientX - rect.left;
          mouseY = e.clientY - rect.top;
        },
        { passive: true }
      );
    }

    document.addEventListener('gaussian:perturb', function () {
      splats.forEach(function (s, idx) {
        var angle = idx * 0.72 + Math.random() * 0.6;
        s.vx += Math.cos(angle) * 6.5;
        s.vy += Math.sin(angle) * 4.5;
      });
    });

    var rafId = 0;
    var startTs = performance.now();

    function frame(now) {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;

      var t = now - startTs;
      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      var alphaBase = isLight ? 0.065 : 0.115;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (var i = 0; i < splats.length; i++) {
        var s = splats[i];
        var cx = s.bx * width + Math.sin(t * s.speed + s.phase) * 34;
        var cy = s.by * height + Math.cos(t * s.speed * 1.15 + s.phase) * 22;

        // 指针排斥与弹性阻尼回弹
        var dx = cx + s.ox - mouseX;
        var dy = cy + s.oy - mouseY;
        var dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 210) {
          var push = ((210 - dist) / 210) * 0.9;
          s.vx += (dx / dist) * push;
          s.vy += (dy / dist) * push;
        }

        s.vx += -s.ox * 0.028;
        s.vy += -s.oy * 0.028;
        s.vx *= 0.88;
        s.vy *= 0.88;
        s.ox += s.vx;
        s.oy += s.vy;

        var x = cx + s.ox;
        var y = cy + s.oy;
        var radius = Math.max(s.rx, s.ry);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.rot + Math.sin(t * 0.00015 + s.phase) * 0.14);
        ctx.scale(s.rx / radius, s.ry / radius);

        var grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        grad.addColorStop(0, 'rgba(' + s.rgb[0] + ',' + s.rgb[1] + ',' + s.rgb[2] + ',' + alphaBase + ')');
        grad.addColorStop(0.58, 'rgba(' + s.rgb[0] + ',' + s.rgb[1] + ',' + s.rgb[2] + ',' + (alphaBase * 0.42).toFixed(4) + ')');
        grad.addColorStop(1, 'rgba(' + s.rgb[0] + ',' + s.rgb[1] + ',' + s.rgb[2] + ',0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    rafId = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(frame);
      }
    });
  })();

  /* 2. 双层磁吸边框追踪光（Grid 级跨卡片邻近感知 + 单卡内光斑） */
  if (!reducedMotion && finePointer) {
    var grids = Array.prototype.slice.call(document.querySelectorAll('.spotlight-grid'));
    grids.forEach(function (grid) {
      var gridCards = Array.prototype.slice.call(grid.querySelectorAll('.spotlight-card'));
      var raf = 0;
      var lastX = 0;
      var lastY = 0;

      grid.addEventListener(
        'pointermove',
        function (e) {
          lastX = e.clientX;
          lastY = e.clientY;
          if (!raf) {
            raf = requestAnimationFrame(function () {
              gridCards.forEach(function (card) {
                var rect = card.getBoundingClientRect();
                card.style.setProperty('--mx', (lastX - rect.left).toFixed(1) + 'px');
                card.style.setProperty('--my', (lastY - rect.top).toFixed(1) + 'px');
              });
              raf = 0;
            });
          }
        },
        { passive: true }
      );
    });

    var standaloneCards = Array.prototype.slice
      .call(document.querySelectorAll('.spotlight-card'))
      .filter(function (c) {
        return !c.closest('.spotlight-grid');
      });

    standaloneCards.forEach(function (card) {
      var cardRaf = 0;
      var cx = 0;
      var cy = 0;
      card.addEventListener(
        'pointermove',
        function (e) {
          var rect = card.getBoundingClientRect();
          cx = e.clientX - rect.left;
          cy = e.clientY - rect.top;
          if (!cardRaf) {
            cardRaf = requestAnimationFrame(function () {
              card.style.setProperty('--mx', cx.toFixed(1) + 'px');
              card.style.setProperty('--my', cy.toFixed(1) + 'px');
              cardRaf = 0;
            });
          }
        },
        { passive: true }
      );
    });
  }

  /* 3. 头像 3D 透视微倾、高光与实时椭圆拟合重建 */
  var replayAvatarFit = function () {};
  (function () {
    var frameEl = document.querySelector('[data-avatar-tilt]');
    if (!frameEl) return;

    if (!reducedMotion && finePointer) {
      frameEl.addEventListener(
        'pointermove',
        function (e) {
          var rect = frameEl.getBoundingClientRect();
          var nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
          var ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
          var rx = (0.5 - ny) * 12;
          var ry = (nx - 0.5) * 12;
          frameEl.style.setProperty('--rx', rx.toFixed(2) + 'deg');
          frameEl.style.setProperty('--ry', ry.toFixed(2) + 'deg');
          frameEl.style.setProperty('--gx', (nx * 100).toFixed(1) + '%');
          frameEl.style.setProperty('--gy', (ny * 100).toFixed(1) + '%');
        },
        { passive: true }
      );

      frameEl.addEventListener('pointerleave', function () {
        frameEl.style.setProperty('--rx', '0deg');
        frameEl.style.setProperty('--ry', '0deg');
      });
    }

    var canvas = document.getElementById('avatar-fit-canvas');
    var statusEl = document.getElementById('avatar-fit-status');
    var replayBtn = document.getElementById('avatar-fit-replay');
    var rangeEl = document.getElementById('avatar-fit-range');
    var sparkEl = document.getElementById('avatar-fit-spark');
    var data = window.AVATAR_ELLIPSES;

    if (canvas && data && Array.isArray(data.ellipses) && data.ellipses.length) {
      var ctx = canvas.getContext('2d');
      var total = data.ellipses.length;
      var animTimer = 0;
      var fadeTimer = 0;

      // 构建 L2 RMSE 下降折线图坐标
      var sparkPts = [];
      var sparkAreaPath = null;
      var sparkFillPath = null;
      var sparkDot = null;

      if (sparkEl) {
        var rmseVals = [Number(data.initRmse)];
        for (var rIdx = 0; rIdx < total; rIdx++) {
          rmseVals.push(Number(data.ellipses[rIdx][9]));
        }
        var maxRmse = rmseVals[0];
        var minRmse = rmseVals[rmseVals.length - 1];
        var span = Math.max(maxRmse - minRmse, 1e-5);

        for (var pIdx = 0; pIdx < rmseVals.length; pIdx++) {
          var sx = 2 + (pIdx / total) * 148;
          var sy = 17.5 - ((rmseVals[pIdx] - minRmse) / span) * 14.5;
          sparkPts.push([sx.toFixed(1), sy.toFixed(1)]);
        }

        var trackD = 'M' + sparkPts.map(function (pt) { return pt[0] + ',' + pt[1]; }).join(' L');
        sparkEl.innerHTML =
          '<defs><linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#d8b263" stop-opacity="0.34"/>' +
          '<stop offset="100%" stop-color="#d8b263" stop-opacity="0"/>' +
          '</linearGradient></defs>' +
          '<path class="spark-track" d="' + trackD + '"/>' +
          '<path class="spark-area" d=""/>' +
          '<path class="spark-fill" d=""/>' +
          '<circle class="spark-dot" cx="2" cy="' + sparkPts[0][1] + '" r="2.5"/>';

        sparkAreaPath = sparkEl.querySelector('.spark-area');
        sparkFillPath = sparkEl.querySelector('.spark-fill');
        sparkDot = sparkEl.querySelector('.spark-dot');
      }

      if (rangeEl) {
        rangeEl.max = String(total);
        rangeEl.value = String(total);
      }

      function renderStep(count, showWireframe) {
        if (!ctx) return;
        var w = canvas.width;
        var h = canvas.height;
        var bg = data.bg || [32, 26, 36];

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgb(' + bg[0] + ',' + bg[1] + ',' + bg[2] + ')';
        ctx.fillRect(0, 0, w, h);

        var limit = Math.max(0, Math.min(count, total));
        for (var i = 0; i < limit; i++) {
          var e = data.ellipses[i];
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(e[0] * w, e[1] * h, e[2] * w, e[3] * h, e[4], 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + e[5] + ',' + e[6] + ',' + e[7] + ',' + e[8] + ')';
          ctx.fill();
          ctx.restore();
        }

        if (showWireframe && limit < total) {
          var cand = data.ellipses[limit];
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cand[0] * w, cand[1] * h, cand[2] * w, cand[3] * h, cand[4], 0, Math.PI * 2);
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.stroke();
          ctx.restore();
        }

        if (sparkPts.length) {
          var sub = sparkPts.slice(0, limit + 1);
          var fillD = 'M' + sub.map(function (pt) { return pt[0] + ',' + pt[1]; }).join(' L');
          var lastPt = sub[sub.length - 1];
          if (sparkFillPath) sparkFillPath.setAttribute('d', fillD);
          if (sparkAreaPath) {
            sparkAreaPath.setAttribute('d', fillD + ' L' + lastPt[0] + ',20 L' + sub[0][0] + ',20 Z');
          }
          if (sparkDot) {
            sparkDot.setAttribute('cx', lastPt[0]);
            sparkDot.setAttribute('cy', lastPt[1]);
          }
        }

        if (statusEl) {
          var rmse = limit === 0 ? data.initRmse : data.ellipses[limit - 1][9];
          statusEl.textContent = 'N=' + limit + ' · L2 ' + Number(rmse).toFixed(3);
        }
        if (rangeEl) {
          rangeEl.value = String(limit);
        }
      }

      function stopTimers() {
        clearTimeout(animTimer);
        clearTimeout(fadeTimer);
      }

      function playFit() {
        stopTimers();
        canvas.classList.remove('is-original');
        var step = 0;
        var proposePhase = true;

        function tick() {
          if (step >= total) {
            renderStep(total, false);
            fadeTimer = setTimeout(function () {
              canvas.classList.add('is-original');
              if (statusEl) statusEl.textContent = total + ' ellipses';
            }, 420);
            return;
          }

          if (proposePhase) {
            renderStep(step, true);
            proposePhase = false;
            animTimer = setTimeout(tick, 14);
          } else {
            step++;
            renderStep(step, false);
            proposePhase = true;
            animTimer = setTimeout(tick, 22);
          }
        }

        renderStep(0, false);
        animTimer = setTimeout(tick, 60);
      }

      replayAvatarFit = playFit;

      if (replayBtn) {
        replayBtn.addEventListener('click', function () {
          playTick('open');
          document.dispatchEvent(new CustomEvent('gaussian:perturb'));
          playFit();
        });
      }

      if (rangeEl) {
        rangeEl.addEventListener('input', function () {
          stopTimers();
          var val = parseInt(rangeEl.value, 10) || 0;
          canvas.classList.remove('is-original');
          renderStep(val, false);
        });
      }

      if (reducedMotion) {
        renderStep(total, false);
        canvas.classList.add('is-original');
        if (statusEl) statusEl.textContent = total + ' ellipses';
      } else {
        renderStep(0, false);
        setTimeout(playFit, 320);
      }
    }

    frameEl.addEventListener('click', function () {
      document.dispatchEvent(new CustomEvent('gaussian:perturb'));
      playTick('open');
      replayAvatarFit();
    });
  })();

  /* 4. 交互式 Symbolic Vision 小实验（10x10 像素画布 -> 实时纯文本 Token 序列） */
  (function () {
    var gridEl = document.getElementById('sv-canvas');
    var tokensEl = document.getElementById('sv-tokens');
    var metaEl = document.getElementById('sv-meta');
    if (!gridEl || !tokensEl) return;

    var colorMap = {
      A: '#d8b263',
      B: '#8fb369',
      C: '#c4b5fd',
      D: '#d4829c',
      '.': ''
    };

    var presets = {
      tree: [
        '....BB....',
        '...BBBB...',
        '..BBBBBB..',
        '..BBABBB..',
        '...BBBB...',
        '..BBBBBB..',
        '....AA....',
        '....AA....',
        '..BBBBBB..',
        '..........'
      ],
      avatar: [
        'BBDAAADBBB',
        'BBDDBA.BBB',
        'BBBBAA.BBB',
        'BBDBBBADDA',
        'BADBBBBDBB',
        'DADDBB..CD',
        'CDD......D',
        'CDD......C',
        '.DDBB.....',
        '..DADA....'
      ],
      gaussian: [
        '..CC......',
        '.CCCC..AA.',
        '.CCCC.AAAA',
        '..CC..AAA.',
        '....BBBB..',
        '...BBBBBB.',
        '..DD.BBBB.',
        '.DDDD.....',
        '..DD..CC..',
        '..........'
      ],
      wave: [
        '..........',
        '..CC......',
        '.C..C.....',
        'C....C..BB',
        '......BB..',
        '..AA......',
        '.A..A....D',
        'A....A..D.',
        '......DD..',
        '..........'
      ],
      clear: [
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........'
      ]
    };

    var cellsData = [];
    var cellButtons = [];
    var activeSymbol = 'A';
    var dragSymbol = 'A';
    var isPainting = false;

    for (var i = 0; i < 100; i++) {
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'sv-cell';
      cell.dataset.svIdx = String(i);
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', 'Pixel ' + (Math.floor(i / 10) + 1) + ',' + ((i % 10) + 1));
      cellButtons.push(cell);
      gridEl.appendChild(cell);
    }

    function renderGrid() {
      var activeCount = 0;
      for (var i = 0; i < 100; i++) {
        var sym = cellsData[i] || '.';
        var btn = cellButtons[i];
        btn.style.background = colorMap[sym] || '';
        if (sym !== '.') activeCount++;
      }

      var header = '<span class="tok-tag">&lt;palette&gt;</span> A:#d8b263 B:#8fb369 C:#c4b5fd D:#d4829c <span class="tok-tag">&lt;/palette&gt;</span>\n';
      var rows = '';
      for (var r = 0; r < 10; r++) {
        var rowHtml = '';
        for (var c = 0; c < 10; c++) {
          var ch = cellsData[r * 10 + c] || '.';
          if (ch === '.') rowHtml += '.';
          else rowHtml += '<span class="tok-' + ch + '">' + ch + '</span>';
        }
        rows += rowHtml + (r < 9 ? '\n' : '');
      }
      tokensEl.innerHTML = header + rows;
      if (metaEl) {
        metaEl.textContent = activeCount + ' / 100 active';
      }
    }

    function loadPreset(name) {
      var lines = presets[name] || presets.tree;
      cellsData = lines.join('').split('');
      renderGrid();
      document.querySelectorAll('[data-sv-preset]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-sv-preset') === name));
      });
    }

    function popCell(btn) {
      if (!btn || reducedMotion) return;
      btn.classList.remove('is-pop');
      void btn.offsetWidth;
      btn.classList.add('is-pop');
    }

    function paintIndex(idx, symbol) {
      var next = symbol !== undefined ? symbol : activeSymbol;
      if (cellsData[idx] === next) return;
      cellsData[idx] = next;
      renderGrid();
      popCell(cellButtons[idx]);
      playTick('pixel');
      document.querySelectorAll('[data-sv-preset]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', 'false');
      });
    }

    cellButtons.forEach(function (btn, idx) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        isPainting = true;
        dragSymbol = cellsData[idx] === activeSymbol ? '.' : activeSymbol;
        paintIndex(idx, dragSymbol);
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var next = cellsData[idx] === activeSymbol ? '.' : activeSymbol;
          paintIndex(idx, next);
        }
      });
    });

    gridEl.addEventListener('pointermove', function (e) {
      if (!isPainting) return;
      var el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el.dataset && el.dataset.svIdx !== undefined) {
        paintIndex(parseInt(el.dataset.svIdx, 10), dragSymbol);
      }
    });

    function stopPainting() {
      isPainting = false;
    }

    window.addEventListener('pointerup', stopPainting);
    window.addEventListener('pointercancel', stopPainting);
    window.addEventListener('blur', stopPainting);

    document.querySelectorAll('[data-sv-symbol]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeSymbol = btn.getAttribute('data-sv-symbol') || 'A';
        document.querySelectorAll('[data-sv-symbol]').forEach(function (s) {
          s.setAttribute('aria-pressed', String(s === btn));
        });
        playTick('click');
      });
    });

    document.querySelectorAll('[data-sv-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        loadPreset(btn.getAttribute('data-sv-preset'));
        playTick('click');
      });
    });

    var copyPromptBtn = document.getElementById('sv-copy-prompt');
    var promptTimer = 0;
    if (copyPromptBtn) {
      copyPromptBtn.addEventListener('click', function () {
        var rowLines = [];
        for (var r = 0; r < 10; r++) {
          rowLines.push(cellsData.slice(r * 10, (r + 1) * 10).join(''));
        }
        var promptText =
          'Interpret the following 10x10 palette-indexed symbolic visual primitive grid as an image and describe what it depicts:\n\n' +
          '<palette> A:#d8b263 B:#8fb369 C:#c4b5fd D:#d4829c </palette>\n' +
          rowLines.join('\n');

        copyPlainText(promptText, function () {
          showToast('Symbolic prompt copied');
        });
        playTick('open');
        clearTimeout(promptTimer);
        copyPromptBtn.classList.add('is-copied');
        copyPromptBtn.textContent = 'Copied ✓';
        promptTimer = setTimeout(function () {
          copyPromptBtn.classList.remove('is-copied');
          copyPromptBtn.textContent = 'Copy Prompt';
        }, 1600);
      });
    }

    loadPreset('tree');
  })();

  /* 5. 出版物：滑动分段开关 Selected (2) / All (3) & 一键复制 BibTeX & 悬停预览 */
  var showAllPubs = function () {};
  var isAllPubsShown = function () { return false; };
  (function () {
    var switcher = document.querySelector('.pub-switch');
    var thumb = switcher ? switcher.querySelector('.pub-switch-thumb') : null;
    var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-pub-mode]'));
    var extra = document.getElementById('pub-extra');
    if (!tabs.length) return;

    function positionThumb(activeTab) {
      if (!switcher || !thumb || !activeTab) return;
      var left = activeTab.offsetLeft;
      var width = activeTab.offsetWidth;
      thumb.style.width = width + 'px';
      thumb.style.transform = 'translateX(' + left + 'px)';
      switcher.classList.add('is-ready');
    }

    function show(full, updateUrl) {
      if (extra) extra.hidden = !full;
      var activeTab = null;
      tabs.forEach(function (tab) {
        var isAll = tab.getAttribute('data-pub-mode') === 'all';
        var pressed = full ? isAll : !isAll;
        tab.setAttribute('aria-pressed', String(pressed));
        if (pressed) activeTab = tab;
      });
      requestAnimationFrame(function () {
        positionThumb(activeTab);
      });
      if (updateUrl) {
        history.replaceState(null, '', full ? '?pubs=all' : location.pathname + location.hash);
      }
    }

    showAllPubs = function (full) {
      show(full, true);
    };
    isAllPubsShown = function () {
      return extra ? !extra.hidden : false;
    };

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        show(tab.getAttribute('data-pub-mode') === 'all', true);
        playTick('click');
      });
    });

    var initialFull = new URLSearchParams(location.search).get('pubs') === 'all';
    show(initialFull, false);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        var current = tabs.filter(function (t) {
          return t.getAttribute('aria-pressed') === 'true';
        })[0];
        positionThumb(current);
      });
    }
    window.addEventListener('resize', function () {
      var current = tabs.filter(function (t) {
        return t.getAttribute('aria-pressed') === 'true';
      })[0];
      positionThumb(current);
    });

    // 一键复制 BibTeX
    var bibtex = {
      pixelbench:
        '@article{zhang2026pixelbench,\n' +
        '  title={PixelBench: Can LLMs Understand and Generate Images Pixel by Pixel?},\n' +
        '  author={Zhang, Haoquan and Liu, Feiyang and Tian, Juanxi and Li, Wanhua and Duan, Haodong and Liu, Weiyang},\n' +
        '  year={2026}\n' +
        '}',
      cags:
        '@inproceedings{zhou2026cags,\n' +
        '  title={Confidence-Guided Multi-Scale Aggregation for Sparse-View High-Resolution 3D Gaussian Splatting},\n' +
        '  author={Zhou, Qinzheng and Liu, Feiyang and Lu, Lijing and Li, Zhihang},\n' +
        '  booktitle={Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},\n' +
        '  year={2026}\n' +
        '}',
      counterfactual3dgs:
        '@article{zhou2027counterfactual,\n' +
        '  title={Commit Only When Justified: Counterfactual Topology Selection for Sparse-View 3DGS},\n' +
        '  author={Zhou, Qinzheng and Liu, Feiyang and Lu, Lijing and Li, Zhihang},\n' +
        '  note={Under review, AAAI 2027},\n' +
        '  year={2026}\n' +
        '}',
      tpurtx:
        '@misc{liu2026tpurtx,\n' +
        '  title={TPU-RTX: Native Ray Tracing and Physical AI Rendering on Google TPU},\n' +
        '  author={Feiyang Liu},\n' +
        '  year={2026},\n' +
        '  url={https://zaychikliu.github.io/tpu-rtx/}\n' +
        '}'
    };

    document.querySelectorAll('[data-cite-key]').forEach(function (btn) {
      var timer = 0;
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-cite-key');
        var bib = bibtex[key];
        if (!bib) return;
        copyPlainText(bib, function () {
          showToast('BibTeX copied');
        });
        playTick('open');
        clearTimeout(timer);
        btn.classList.add('is-copied');
        btn.textContent = 'Copied ✓';
        timer = setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.textContent = 'Cite';
        }, 1600);
      });
    });

    // 悬停论文链接迷你预览卡
    var previewEl = document.getElementById('link-preview');
    if (previewEl && finePointer) {
      var previews = {
        pixelbench: {
          img: 'assets/img/pub/pixelbench.jpg',
          meta: '2026 · Symbolic Vision',
          title: 'PixelBench: Pixel-by-Pixel LLMs',
          desc: 'Plain-text symbolic visual primitives & Pixel Reconstruction Tuning without diffusion modules.'
        },
        cags: {
          img: 'assets/img/pub/cags.jpg',
          meta: 'CVPR 2026 · Highlight',
          title: 'Confidence-Guided Multi-Scale 3DGS',
          desc: 'Coarse-to-fine resolution aggregation preserving global geometry and crisp sparse-view detail.'
        },
        tpurtx: {
          img: 'assets/img/pub/tpu-rtx.jpg',
          meta: '2026 · Open Source · Apache-2.0',
          title: 'TPU-RTX: Native Ray Tracing on Google TPU',
          desc: '22.30B-tri Moana in 4.65 GiB HBM, 1.06B-splat 3DGS, and 411k FPS fused MJX + XLA rendering.'
        }
      };

      var hideTimer = 0;

      function hidePreview() {
        previewEl.classList.remove('is-visible');
        hideTimer = setTimeout(function () {
          if (!previewEl.classList.contains('is-visible')) {
            previewEl.hidden = true;
          }
        }, 180);
      }

      function showPreview(trigger, key) {
        var item = previews[key];
        if (!item) return;
        clearTimeout(hideTimer);

        previewEl.innerHTML =
          '<img class="link-preview-img" src="' + item.img + '" alt="">' +
          '<div class="link-preview-meta">' + item.meta + '</div>' +
          '<div class="link-preview-title">' + item.title + '</div>' +
          '<div class="link-preview-desc">' + item.desc + '</div>';

        previewEl.hidden = false;
        var rect = trigger.getBoundingClientRect();
        var cardW = 264;
        var cardH = previewEl.offsetHeight || 220;
        var left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), window.innerWidth - cardW - 12);
        var top = rect.top - cardH - 10;
        if (top < 64) top = rect.bottom + 10;

        previewEl.style.left = Math.round(left) + 'px';
        previewEl.style.top = Math.round(top) + 'px';

        requestAnimationFrame(function () {
          previewEl.classList.add('is-visible');
        });
      }

      document.querySelectorAll('[data-preview]').forEach(function (link) {
        link.addEventListener('pointerenter', function () {
          showPreview(link, link.getAttribute('data-preview'));
        });
        link.addEventListener('focus', function () {
          showPreview(link, link.getAttribute('data-preview'));
        });
        link.addEventListener('pointerleave', hidePreview);
        link.addEventListener('blur', hidePreview);
      });

      window.addEventListener('scroll', hidePreview, { passive: true });
    }
  })();

  /* 6. 论文配图灯箱预览 */
  (function () {
    var modal = document.getElementById('lightbox-modal');
    var imgEl = document.getElementById('lightbox-img');
    var titleEl = document.getElementById('lightbox-title');
    if (!modal || !imgEl || !titleEl || typeof modal.showModal !== 'function') return;

    function openLightbox(src, title) {
      if (!src) return;
      imgEl.src = src;
      imgEl.alt = title || 'Publication figure';
      titleEl.textContent = title || 'Figure preview';
      if (!modal.open) modal.showModal();
      playTick('open');
    }

    document.querySelectorAll('[data-lightbox-src]').forEach(function (trigger) {
      trigger.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openLightbox(trigger.getAttribute('data-lightbox-src'), trigger.getAttribute('data-lightbox-title'));
      });
    });

    document.querySelectorAll('[data-lightbox-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        modal.close();
      });
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.close();
    });
  })();

  /* 7. Ongoing Projects：收起/展开与锚点自动展开 */
  var expandOngoing = function () {};
  (function () {
    var btn = document.getElementById('ongoing-toggle');
    var list = document.getElementById('ongoing-list');
    var label = btn ? btn.querySelector('[data-ongoing-label]') : null;
    if (!btn || !list) return;

    function setExpanded(expanded) {
      list.hidden = !expanded;
      btn.setAttribute('aria-expanded', String(expanded));
      if (label) label.textContent = expanded ? 'Collapse' : 'Expand';
    }

    expandOngoing = function () {
      setExpanded(true);
    };

    btn.addEventListener('click', function () {
      setExpanded(btn.getAttribute('aria-expanded') !== 'true');
      playTick('click');
    });

    document.querySelectorAll('a[href^="#ongoing"]').forEach(function (link) {
      link.addEventListener('click', function () {
        setExpanded(true);
      });
    });

    if (location.hash && location.hash.indexOf('#ongoing') === 0) {
      setExpanded(true);
    }
  })();

  /* 7b. Craft Lab (Symbolic Vision) collapse / expand toggle */
  (function () {
    var lab = document.getElementById('craft-lab');
    var btn = document.getElementById('craft-lab-toggle');
    var body = document.getElementById('craft-lab-body');
    var presets = document.getElementById('craft-lab-presets');
    var label = btn ? btn.querySelector('[data-craft-label]') : null;
    if (!lab || !btn || !body) return;

    function setExpanded(expanded) {
      body.hidden = !expanded;
      if (presets) presets.hidden = !expanded;
      lab.classList.toggle('is-collapsed', !expanded);
      btn.setAttribute('aria-expanded', String(expanded));
      if (label) label.textContent = expanded ? 'Collapse' : 'Expand';
    }

    btn.addEventListener('click', function () {
      setExpanded(btn.getAttribute('aria-expanded') !== 'true');
      playTick('click');
    });
  })();

  /* 8. Sonner 风格悬浮 Toast & 复制邮箱行内反馈 */
  var showToast = (function () {
    var region = document.getElementById('toast-region');
    var hideTimer = 0;
    return function (message) {
      if (!region) return;
      clearTimeout(hideTimer);
      region.innerHTML = '';

      var toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');

      var dot = document.createElement('span');
      dot.className = 'toast-dot';
      dot.setAttribute('aria-hidden', 'true');

      var text = document.createElement('span');
      text.textContent = message;

      toast.appendChild(dot);
      toast.appendChild(text);
      region.appendChild(toast);

      requestAnimationFrame(function () {
        toast.classList.add('is-visible');
      });

      hideTimer = setTimeout(function () {
        toast.classList.remove('is-visible');
        setTimeout(function () {
          if (toast.parentNode === region) region.removeChild(toast);
        }, 260);
      }, 2600);
    };
  })();

  var copyButtons = Array.prototype.slice.call(document.querySelectorAll('[data-copy-email]'));
  var copyFeedbackTimer = 0;

  function setCopiedVisual() {
    clearTimeout(copyFeedbackTimer);
    copyButtons.forEach(function (btn) {
      btn.classList.add('is-copied');
      var label = btn.querySelector('[data-copy-label]');
      if (label) label.textContent = 'Copied';
    });
    copyFeedbackTimer = setTimeout(function () {
      copyButtons.forEach(function (btn) {
        btn.classList.remove('is-copied');
        var label = btn.querySelector('[data-copy-label]');
        if (label) label.textContent = 'Copy Email';
      });
    }, 1600);
  }

  function copyPlainText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          if (onDone) onDone();
        },
        function () {
          fallbackCopyText(text, onDone);
        }
      );
    } else {
      fallbackCopyText(text, onDone);
    }
  }

  function fallbackCopyText(text, onDone) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  function copyEmail(email) {
    var addr = email || 'a160130k@gmail.com';
    playTick('open');
    setCopiedVisual();
    copyPlainText(addr, function () {
      showToast('Email copied · ' + addr);
    });
  }

  copyButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyEmail(btn.getAttribute('data-email'));
    });
  });

  /* 9. 微信二维码弹窗 */
  var openWechatModal = function () {};
  (function () {
    var modal = document.getElementById('wechat-modal');
    if (!modal || typeof modal.showModal !== 'function') return;

    openWechatModal = function () {
      if (!modal.open) modal.showModal();
      playTick('open');
    };

    document.querySelectorAll('[data-wechat-open]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        openWechatModal();
      });
    });

    document.querySelectorAll('[data-wechat-close]').forEach(function (el) {
      el.addEventListener('click', function () {
        modal.close();
      });
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.close();
    });
  })();

  /* 10. ⌘K 命令面板 */
  (function () {
    var modal = document.getElementById('cmdk-modal');
    var input = document.getElementById('cmdk-input');
    var list = document.getElementById('cmdk-list');
    if (!modal || !input || !list || typeof modal.showModal !== 'function') return;

    var isMac = /Mac|iPod|iPhone|iPad/i.test(navigator.platform || '');
    document.querySelectorAll('[data-cmdk-kbd]').forEach(function (kbd) {
      kbd.textContent = isMac ? '⌘K' : 'Ctrl K';
    });

    function themeLabel() {
      var t = document.documentElement.getAttribute('data-theme');
      return t === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    }

    function soundLabel() {
      var sBtn = document.getElementById('sound-toggle');
      return sBtn && sBtn.getAttribute('aria-pressed') === 'true'
        ? 'Mute Tactile Sound'
        : 'Enable Tactile Sound';
    }

    function pubsLabel() {
      return isAllPubsShown() ? 'Show Selected Publications (2)' : 'Show All Publications (3)';
    }

    var commands = [
      {
        group: 'Actions',
        title: 'Copy Email Address',
        hint: 'a160130k@gmail.com',
        shortcut: 'E',
        keywords: 'email mail contact copy',
        run: function () {
          copyEmail('a160130k@gmail.com');
        }
      },
      {
        group: 'Actions',
        title: 'Open Curriculum Vitae (PDF)',
        hint: 'assets/Feiyang_Liu_CV.pdf',
        shortcut: '↗',
        keywords: 'cv resume pdf',
        run: function () {
          window.open('assets/Feiyang_Liu_CV.pdf', '_blank', 'noopener');
        }
      },
      {
        group: 'Actions',
        title: 'Replay Avatar Ellipse Fitting',
        hint: '0 → 72 ellipses',
        keywords: 'avatar ellipse fit replay primitive l2',
        run: function () {
          jumpTo('#about');
          document.dispatchEvent(new CustomEvent('gaussian:perturb'));
          replayAvatarFit();
        }
      },
      {
        group: 'Actions',
        id: 'cmd-pubs',
        title: pubsLabel(),
        hint: '#publications',
        keywords: 'publications filter all selected papers',
        run: function () {
          showAllPubs(!isAllPubsShown());
          jumpTo('#publications');
        }
      },
      {
        group: 'Actions',
        id: 'cmd-sound',
        title: soundLabel(),
        hint: 'Web Audio feedback',
        keywords: 'sound audio mute tick tactile',
        run: function () {
          var sBtn = document.getElementById('sound-toggle');
          if (sBtn) sBtn.click();
        }
      },
      {
        group: 'Actions',
        id: 'cmd-theme',
        title: themeLabel(),
        hint: 'Obsidian Dark / Alabaster Light',
        shortcut: 'T',
        keywords: 'theme dark light appearance mode',
        run: function () {
          document.dispatchEvent(new CustomEvent('theme:toggle'));
        }
      },
      {
        group: 'Actions',
        title: 'Show WeChat QR Code',
        hint: 'ID: ZaychikLiu',
        shortcut: 'W',
        keywords: 'wechat qr contact',
        run: function () {
          openWechatModal();
        }
      },
      {
        group: 'Navigate',
        title: 'About & Research Focus',
        hint: '#about',
        keywords: 'about bio research focus craft lab',
        run: function () {
          jumpTo('#about');
        }
      },
      {
        group: 'Navigate',
        title: 'News',
        hint: '#news',
        keywords: 'news updates llm architecture tpu-rtx pixelbench cags',
        run: function () {
          jumpTo('#news');
        }
      },
      {
        group: 'Navigate',
        title: 'Publications',
        hint: '#publications',
        keywords: 'papers publications pixelbench cags counterfactual 3dgs',
        run: function () {
          jumpTo('#publications');
        }
      },
      {
        group: 'Navigate',
        title: 'Projects · TPU-RTX',
        hint: '#projects',
        keywords: 'projects tpu rtx ray tracing 3dgs open source xla wide-bvh',
        run: function () {
          jumpTo('#projects');
        }
      },
      {
        group: 'Navigate',
        title: 'Experience',
        hint: '#experience',
        keywords: 'experience ucsc gemini cuhk seed hust',
        run: function () {
          jumpTo('#experience');
        }
      },
      {
        group: 'Navigate',
        title: 'Ongoing Projects',
        hint: '#ongoing',
        keywords: 'ongoing projects umm tpu perception video',
        run: function () {
          expandOngoing();
          jumpTo('#ongoing');
        }
      },
      {
        group: 'Navigate',
        title: 'Education',
        hint: '#education',
        keywords: 'education scut berkeley',
        run: function () {
          jumpTo('#education');
        }
      },
      {
        group: 'Navigate',
        title: 'Writing & Essays',
        hint: '#blog',
        keywords: 'blog essays writing articles',
        run: function () {
          jumpTo('#blog');
        }
      },
      {
        group: 'Navigate',
        title: 'People',
        hint: '#people',
        keywords: 'people inspirations mentors',
        run: function () {
          jumpTo('#people');
        }
      },
      {
        group: 'Writing',
        title: 'TPU-RTX: Native Ray Tracing on Google TPU',
        hint: 'Nov 2026 · Systems & Rendering',
        keywords: 'tpu rtx ray tracing 3dgs mjx pallas xla moana blender cuda',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'https://zaychikliu.github.io/tpu-rtx/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Modern LLMs Converged on Pre-Norm, RMSNorm, SwiGLU, and GQA',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'llm decoder block rmsnorm swiglu gqa pre-norm 12d2 architecture ffn attention transformer decoder block pre-norm rmsnorm swiglu gqa transformer primitives kv cache 现代 LLM 为什么收敛成这套结构：Pre-Norm、RMSNorm、SwiGLU 与 GQA',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/modern-decoder-block/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Rotary Position Embeddings: Derivation and Long-Context Limits',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'rope rotary embedding pi ntk yarn attention sink mla decoupling bf16 long context rope yarn mla long context attention attention & rope kv cache RoPE 旋转位置编码的推导与长上下文边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/rope-math-and-long-context/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Beyond RoPE: NoPE, Short Conv, KDA, and Why 3:1 Hybrid Attention Won',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'nope conv1d kda gdn gated deltanet linear attention dplr wy chunkwise 3:1 hybrid attention nope gdn kda deltanet linear attention short conv attention & rope transformer primitives 拿掉 RoPE 之后：NoPE、短卷积、KDA 与 3:1 混合注意力的推导',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/beyond-rope-nope-conv-kda/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Transformers Can Loop: Orthogonal Residual Streams and Circuit Depth',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'looplm looped transformer residual stream tc0 nc1 tc1 hillis-steele barrington s5 dyck looplm residual stream tc0/nc1 transformer looped depth transformer primitives Transformer 为什么能反复循环同一组权重：残差流子空间与计算深度边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/why-transformers-can-loop/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Per-Token Adaptive Depth Is Hard to Train: Zero Gradients in ACT and PonderNet',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'looplm universal transformer act pondernet adaptive compute halting jensen elbo kl looplm adaptive compute act pondernet looped depth 为什么逐词元自适应早退很难训：离散停机的零梯度缺陷与概率松弛解法',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/adaptive-halting-act-to-pondernet/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Deep Looped Transformers Stall or Diverge: Norm Growth, Sandwich Norm, and Truncated BPTT',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'looplm huginn deeploop pre-norm sandwich norm qk-norm tbptt deq neumann limit cycle looplm pre-norm sandwich norm qk-norm tbptt huginn looped depth transformer primitives 深层权重循环模型为什么容易退化或发散：范数膨胀、Sandwich Norm 与截断反传',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/training-stable-loop-models/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Are Looped Transformers Worth It at Equal Compute? Reasoning Gains, Recall Caps, and Serving Latency',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'looplm moe smelt ouro huginn coconut rltt maj@n iso-flop loop efficiency looplm moe smelt ouro huginn scaling laws looped depth inference systems 循环模型在等算力下真的更划算吗：推理增益、记忆上限与端云延迟边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/are-loop-models-worth-it/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Where LLM Inference Hits the Memory Wall: SI/IEC Units, TP/EP Sharding, and 3D DRAM',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'vram si iec tp ep moe 2t moe looplm kv crossover hbm bandwidth l2 loop decode 3d dram moe tp/ep kv cache hbm bandwidth 3d dram inference systems kv cache 大模型推理显存到底卡在哪：SI/IEC 换算、TP/EP 分片与 3D DRAM 展望',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/llm-memory-arithmetic-and-loop-bandwidth/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Does 32K Prefill Still Spike VRAM Under FlashAttention, and What Does Chunked Prefill I/O Cost?',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'prefill swiglu 32k activations flashattention pagedattention chunked sarathi radixattention io prefill flashattention pagedattention chunked prefill kv cache inference systems kv cache 开了 FlashAttention 为什么 32K Prefill 还会爆显存？FFN 激活峰值与 Chunked Prefill 的额外访存代价',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/prefill-activations-and-chunked-io/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Skipping Layers Rarely Speeds Up GPU Inference: Roofline Bandwidth Limits and Dynamic Routing',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'roofline b_crit h100 b200 mod moe token compaction cdb early exit longcat null experts looplm roofline moe mod early exit longcat-flash inference systems looped depth 为什么跳过一半层在 GPU 上依然不提速：Roofline 带宽拐点与动态计算调度',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/dynamic-compute-roofline-scheduling/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Keeping One Copy of KV Cache: YOCO, CLA, GLM-5.4 Reuse, and FlashLoop',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'swa yoco yoco-u cla gdn kda glm-5.4 looplm lse g-swa plt flashloop kv cache kv cache yoco swa gdn kda looplm plt flashloop kv cache looped depth 如何只存一份 KV Cache：YOCO、CLA、GLM-5.4 稀疏复用与 FlashLoop',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/kv-efficient-architectures-and-loop-cache/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Pure Dense FFNs Waste Compute on Static Facts: Offloading Memorization via PLE, STEM, and Engram',
        hint: 'Nov 2026 · LLM Architecture',
        keywords: 'ple scone stem engram moe looplm n-gram hash pcie prefetch ddr5 adamw engram ple stem moe pcie prefetch external memory inference systems 为什么用稠密 FFN 强记静态事实很亏：PLE、STEM 与 Engram 的查表卸载与 PCIe 预取边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/external-lookup-memory-ple-engram/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Linear Attention Stratifies State Rank: KDA Decay Traps, KDA+ Bounds, and DualCP',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'linear attention gdn kda safe_gate kda+ gdn-2 rank stratification flashqla dualcp replayssm hyperball linear attention gdn kda dualcp hybrid attention attention & rope inference systems 线性注意力为什么会产生状态秩分层：KDA 退化边界、KDA+ 护栏与 DualCP 并行',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/linear-attention-state-rank-kdaplus-dualcp/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Compressing KV Cache Breaks Long-Context Recall: Asymmetric Quantization, Eviction Blind Spots, and Prompt Pruning',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'kv cache eviction h2o snapkv pyramidkv kivi quantization outlier asymmetric paged kv cache quantization eviction context compression kv cache inference systems 为什么标准 KV 缓存一压就崩：非对称量化轴、词元驱逐盲区与上下文压缩边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/kv-eviction-asymmetric-quant-and-context-compression/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Repeating MoE Layers Hides a 3x Load Imbalance: Pass-Specific Experts, EP Stragglers, and Weight Untying',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'looped moe inkling layer 17 pass specialization eplb loopmoe iteradaln foil loop-lora done right looplm moe eplb inkling untying looped depth moe & routing 循环 MoE 为什么会暗藏 3 倍单轮负载拖尾：轮次专属专家、均衡假象与参数解绑',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/looped-moe-pass-specialization-and-untying/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Folded Topologies for Looped MoE: Why Loopie Intra-Layer Folding Wins Past 600B, CoE, and GLM-5.4',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'coe chain of experts loopie loom orbitlm glm-5.4 terminal kv sharing loopkv melt lla mor operloop looplm moe coe kv cache glm-5.4 looped depth moe & routing 循环 MoE 的折叠拓扑：为什么 Loopie 层内循环在 600B 后反超，以及 CoE 与 GLM-5.4',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/looped-moe-topologies-coe-loopie-glm54/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Do Cross-Layer MoE Pools and Weight Revisits Actually Pay Off? Cache Walls and Matched-Budget Attribution',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'unipool sut megrez2 final-loop mixtures scaling laws looptitan adamw muon revisit upcycling looplm moe unipool muon scaling laws moe & routing looped depth 跨层共享 MoE 专家与权值循环真的省成本吗：硬件缓存墙与等预算归因拆解',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/shared-expert-pools-and-looptitan-verdict/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Feeding Prior Hidden States Across Tokens: How Latent Feedback Amplifies Compute Yet Breaks Speculative Decoding',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'fbt full-bandwidth transformer recycler alf molt block coarsening feedback shortcut teaforn phd free pause latent feedback fbt molt alf speculative decoding looped depth inference systems 把上个词元的隐状态直接喂给下一步：跨步潜反馈如何省算力又为何弄坏投机解码',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/cross-token-latent-feedback-fbt-and-molt/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Unconstrained Multi-Stream Residuals Explode: From mHC Doubly Stochastic Constraints to Sparse xHC',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'hyper-connections mhc birkhoff sinkhorn ihc simplehc xhc mhc-lite go-mHC jpmhc ddl hyperloop depth memory mhc simplehc xhc residual stream deepseek transformer primitives inference systems 多流深度残差为什么会在30层失控：从 mHC 双随机流形到 SimpleHC 与稀疏 xHC',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/multi-stream-depth-residuals-mhc-simplehc-xhc/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'How to Probe LLMs Without a Single Residual Stream: From Logit Lens to Coda and Jacobian Probes',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'logit lens tuned lens pythia coda lens j-lens attnres lens input decomposition goodfire inkling attnres looplm interpretability inkling tuned lens looped depth transformer primitives 没有单一主残差流之后，怎么偷看模型中间在想什么：从 Logit Lens 到 Coda 与 AttnRes 探针',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/probing-residual-streams-logit-tuned-coda-jlens/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'OASIS Softmax1 Depth Residuals: Cutting Outliers by 81.75% and Fixing Sum-to-One Sink Instability',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'oasis softmax1 depth sink token-to-depth null coupling attnres kurtosis quantization hadamard attnres oasis softmax1 depth sink quantization transformer primitives kv cache OASIS Softmax1 深度残差路由：如何砍掉 81.75% 异常尖峰并化解求和为 1 的黑洞失稳',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/oasis-softmax1-depth-residuals/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'MoE Load Balancing Without Breaking Routing: Aux-Loss, Loss-Free, Quantile Balancing, and Fixed Top-K',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'moe routing switch aux loss deepseek loss-free sign-mean quantile balancing mqb fp32 router fixed top-k longcat remoe moe load balancing quantile balancing router fp32 moe & routing training & rl MoE 负载均衡为什么总把模型训坏：从 Aux-Loss、Loss-Free 到分位数均衡与固定 Top-K',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/moe-routing-load-balancing-and-fp32-hygiene/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Fine-Grained MoEs Underutilize GPUs: Parallel Sharding, WGMMA Padding, SonicMoE, and DDR5 Offload',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'moe serving ep megatron-sp wgmma padding sonicmoe deepep moonep eplb lplb cpu offload ddr5 moe wgmma sonicmoe parallelism cpu offload moe & routing inference systems 细粒度 MoE 为什么在 GPU 上跑不满：WGMMA 瓦片填充、SonicMoE 与 DDR5 卸载',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/moe-wgmma-tile-padding-and-ddr5-offload/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'How to Eliminate Cross-Node MoE All-to-All: LatentMoE Bandwidth Traps, GMoE, and Head Parallel',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'latentmoe dcca gmoe head parallel scmoe mufu.tanh all-to-all moe latentmoe gmoe head parallel scmoe moe & routing inference systems 怎么省掉 MoE 跨节点 All-to-All 通信：LatentMoE 的带宽陷阱、分组路由与头并行',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/communication-avoiding-moe-gmoe-latentmoe/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Anatomy of an Edge Looped MoE: Inkling-2-Mini Internals, NVFP4 Quantization, and FP32/FP64 Islands',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'inkling 2 mini config.json swiglu e2m1 nvfp4 mxfp4 mxfp8 four over six hadamard stochastic rounding fp32 fp64 gumbel-max nvfp4 mxfp8 quantization inkling edge ai moe & routing inference systems 端侧循环 MoE 全栈解剖：从 Inkling-2-Mini 结构、NVFP4 量化到 FP32/FP64 孤岛',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/edge-moe-anatomy-nvfp4-mxfp8-quantization/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Chained MTP and Edge Speculative Decoding: Why Parallel Verification Speeds Up Resident GPUs Yet Backfires on Offload',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'chained mtp speculative decoding rejection sampling eagle-3 soft-mtp top mimo-v2-flash edge offload mtp speculative decoding eagle-3 inference systems mimo-v2-flash inference systems transformer primitives 链式 MTP 与端侧投机解码：并行校验为何提速，又为何在 Offload 下变慢',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/chained-mtp-lossless-speculative-decoding/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Diagnosing RL Train-Inference Mismatch: Same-Weight Drift, IS Explosions, and Bitwise Alignment',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'rlvr train inference mismatch tis mis dvp routing replay sampler replay slime bitwise determinism llm-42 flashreinforce rl train-inference mismatch tii routing replay sampler replay training & rl inference systems RL 训推不一致排查手册：从同权重漂移、IS 爆炸到逐比特对齐',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/rl-train-inference-mismatch-bitwise-tii/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Pretraining Internal Medicine: Scale-Invariant RMS, BF16 Symmetry, and Data Repetition',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'model internal medicine rms crest factor broken symmetry bf16 gproj repetition ceg representation lottery marin 18t internal medicine training stability scaling ladder representation lottery data repetition training & rl 大模型预训练「修内科」：尺度无关 RMS、BF16 对称破缺与数据重复',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/llm-internal-medicine-stability-handbook/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Loss Matches for 100 Steps and Diverges at 80B: Silent Kernel Bugs and 1-ULP Verification',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'fused cross entropy biased rounding softmax collapse cancellation kohakufa shift-then-scale fprev traincheck 1-ulp kernel precision flashattention fused cross-entropy deterministic compute traincheck training & rl inference systems 为什么 Loss 前百步对齐、80B 后却突然发散：静默算子 Bug 与 1-ULP 精度验证',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/silent-kernel-bugs-and-1ulp-verification/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'When Linear Decay to Zero Saves 60% Compute: Trajectory Scaling Laws, AdamC, and ELR Alignment',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'universal scaling law usl last iterate d2z wsd adamc elr collapse air schedule farseer bnsl scaling laws learning rate schedule elr adamc air training & rl 线性退火至零何时能省 60% 算力：轨迹缩放律、AdamC 半径稳定与调度对齐',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/trajectory-scaling-laws-and-air-schedules/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Muon Outpaces AdamW in Pretraining: Orthogonal Updates, Hyperball, and Pion',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'muon moonlight pion poet stiefel hyperball angular elr normuon muonsoda toner batch size crossover muon optimizers hyperball pion stiefel manifold training & rl Muon 为什么比 AdamW 更省迭代：正交矩阵更新、Hyperball 与 Pion',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/isospectral-optimizers-muon-hyperball-pion/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'GPU Microarchitecture Evolution: Why Hopper Shows Its Age and Where Blackwell and Rubin Bottleneck',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'hopper blackwell rubin h100 b200 sm90 sm100 sm120 tmem tcgen05 flashattention-4 exp2 2:4 sparsity cuda tile nvl72 ep64+8 bluefield-4 tpu ascend tco gpu architecture blackwell roofline flashattention-4 supernodes hardware & compute inference systems GPU 微架构演进：为什么 H100 已经显老，以及 Blackwell 与 Rubin 的算存失衡瓶颈',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/gpu-microarchitecture-hopper-blackwell-rubin/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Google TPUs Excel at Linear Attention Yet Wrestle with Dynamic MoE and RL: 128 MiB VMEM, Ragged Paged Attention, and XLA',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'google tpu v5e v5p v6e ironwood tpu7x vmem 128 mib ragged paged attention mxu 3d torus ici pallas xla jaxbench google tpu pallas xla ragged paged attention jaxbench hardware & compute inference systems Google TPU 为什么适合线性注意力、却屡屡卡在动态 MoE 与 RL：128 MiB 片上空间、Ragged Paged Attention 与 XLA',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/google-tpu-vmem-pallas-rpa-and-xla/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Compute Economics: Chip Depreciation, GPU Rental vs. Resale, and Inference TCO',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'compute economics gpu depreciation h100 b200 gb300 nvl72 rental payback spv hgx jigsawserve mig spatial partitioning tco compute economics gpu market h100 vs b200 tco jigsawserve hardware & compute inference systems 算力经济学：GPU 折旧周期、租卡卖卡与推理 TCO 算账',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/compute-economics-depreciation-and-chip-market/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Test-Time Training Can Improve Under Gradient Ascent: Loss Geometry, CG Breakdown, and the SRAM Wall',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'test time training ttt lact mesanet conjugate gradient active masking inplace ttt sram tpu v5e ttt linear attention mesanet lact sram attention & rope hardware & compute TTT 为什么有时梯度上升反而更好：损失几何、CG 数值崩溃与 SRAM 硬件墙',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/ttt-loss-geometry-cg-and-sram-wall/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why RLVR Raises Pass@1 Yet Erodes Pass@k: Coverage Profiles, Optimal Baselines, and 1-Bit Parameter Sparsity',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'rlvr pass@k coverage principle tailsft brorl reinforce-ada opo otb greensmith baseline fisher sparsity opd rlvr pass@k grpo opo parameter sparsity training & rl 为什么 RLVR 拉高 Pass@1 却拉低 Pass@k：覆盖率剖面、最优基线与 1-bit 参数稀疏',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/rlvr-passk-coverage-and-optimal-baselines/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why On-Policy Distillation Works From a Single Prompt: Reverse KL Dynamics, Soft-MTP, and Failure Modes',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'on policy distillation opd reverse kl one shot opd df opd soft mtp ste sdft mopd kdflow mimo distillation on-policy distillation reverse kl soft-mtp sdft training & rl inference systems On-Policy 蒸馏为什么 1 条样本就能生效：反向 KL 动力学、Soft-MTP 与失效边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/on-policy-distillation-rkl-and-failure-modes/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why a 99% Prefix Cache Hit Rate Still Blows Your Budget: Agent Caching Illusions and Disaggregation Rooflines',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'prefix cache hit rate illusion claude code ttl suffix cache reuse clm compaction pd disaggregation afd epd step3 prefix cache inference systems pd disaggregation afd compaction inference systems kv cache 99% 前缀缓存命中率为什么账单还是爆了：Agent 缓存幻觉与 PD/AFD/EPD 分离边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/agent-prefix-cache-illusion-and-disaggregation-roofline/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Beyond Triton: CuTe, Tile DSLs, FlashAttention-4 Pipelining, and Persistent Megakernel Walls',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'cute tilelang gluon flashattention-4 fa4 umma mufu clusterfusion dsmem megabake flashformer 255 registers megakernel flashattention cute tilelang blackwell hardware & compute inference systems 走出 Triton 之后：CuTe 与 Tile DSL、FlashAttention-4 流水线与 Megakernel 硬壁',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/beyond-triton-fa4-and-persistent-megakernels/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Parametric Continual Learning Forgets: WSM Merging, SAM Basins, and Sparse Memory',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'continual learning wsm weight merging sam lsl gmm pkm sparse memory tf-idf lora intruder dimensions continual learning wsm sparse memory lora sam external memory training & rl 参数持续学习为什么难防遗忘：WSM 权重合并、SAM 盆地与稀疏记忆',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/continual-learning-wsm-and-sparse-memory/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Most Looped MoEs Stop at Two Passes: LOOM, Varloop KV Holes, and Data-Bound Slowrun',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'looplm loom orbitlm varloop early exit kv holes continuous depth batching slowrun data bound looplm loom varloop slowrun kv cache looped depth kv cache 为什么循环 MoE 大多停在两轮：LOOM、Varloop 的 KV 空洞与数据墙 Slowrun',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/deep-loop-scaling-loom-varloop-and-slowrun/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Fine-Grained MoE Throughput Cliffs: DeepEP Dispatch, EPLB Rebalancing, and SlimQwen Pruning',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'moe ep eplb lplb deepep moonep ultraep dualpipe sol throughput cliff slimqwen fine-grained moe moe deepep eplb lplb afd slimqwen moe & routing inference systems 细粒度 MoE 的吞吐悬崖：DeepEP 跨节点分发、EPLB 均衡与 SlimQwen 剪枝修复',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/moe-expert-parallelism-deepep-eplb-and-sol/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Cloud Inference ASICs: NRE Breakeven, Maia 200 On-Chip SRAM, and Latency Bounds',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'inference asic nre breakeven maia 200 sdla tpu sram cerebras groq jalapeno etched taalas inference asic maia 200 sram economics chip market hardware & compute inference systems 云端推理 ASIC 的盈亏线：NRE 门槛、Maia 200 片上 SRAM 与延迟约束',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/cloud-inference-asics-nre-breakeven/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Attention Stares at Token Zero and How to Tame Runaway Logits: Attention Sinks, Massive Activations, QK-Norm, and QK-Clip',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'attention sink massive activation streamingllm softmax1 gpt-oss bos qk-norm qk-clip kimi k2 rope slash nope fox attention sink massive activation qk-norm qk-clip rope attention & rope training & rl 注意力为什么会死盯句首、Logit 跑飞又该怎么治：Attention Sink、Massive Activation、QK-Norm 与 QK-Clip',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/attention-sinks-qknorm-and-qkclip/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Diffusion Language Models Hit a Throughput Ceiling: Broken KV Reuse, Parallel Collapse, and Block Diffusion',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'llada block diffusion bd3 kv cache invalidation parallel decoding speculative decoding eagle-3 orl dflash expert choice openmoe2 96 epochs diffusion lm block diffusion kv cache speculative decoding moe attention & rope inference systems 扩散语言模型为什么难跨出高吞吐：KV 失效、平行谬误与 Block Diffusion',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/diffusion-llms-parallel-decoding-ceiling/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Pretraining Past the Data Wall: Effective Token Decay, Multi-Epoch Collapse, and Eval Drift',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'data-constrained scaling nemotron-cc dclm derived data model collapse multi-epoch dropout loss benchmark divergence nexus sharpness bpb pretraining data scaling laws multi-epoch synthetic data evaluation training & rl 预训练数据撞墙后如何混配与止损：有效词元衰减、多 Epoch 正则与评测背离',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/pretraining-data-mixing-multi-epoch-and-eval-drift/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Attention Residuals: Replacing Residual Addition with Depth Attention',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'attnres attention residuals block attnres static query dynamic query online softmax cached pp kimi k3 sana-video attnres residual stream block attnres depth attention transformer primitives looped depth Attention Residuals：用深度注意力取代残差加法',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/attnres-guide/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Domestic 10K-Card Ascend Clusters: Heterogeneous PD Disaggregation, Logical Die Sharding, and UB Spill Limits',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'huawei ascend 910c 950pr 950dt hizq deepgemm-ascend longcat-2.0 xing4.1 solve_tril ub spill 1-ulp sdc hybrid serving huawei ascend heterogeneous serving deepgemm-ascend quantization 1-ulp verification hardware & compute inference systems 国产万卡昇腾集群实战：异构 PD 分离、逻辑 Die 切分与 UB 溢写边界',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/ascend-10k-clusters-and-hybrid-npu-serving/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Coordinate 2027 Beacons in Looped Depth: 16-Element NVFP4 Collapse and RMSNorm Blindness',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'coord 2027 inkling-2-mini nvfp4 mxfp4 e4m3 scale collapse massive activations rmsnorm shift blindness muon mxfp4-llm nvfp4 mxfp4 inkling massive activation rmsnorm looped depth hardware & compute 循环深度的坐标 2027 信号灯：16 元 NVFP4 归零陷阱、结构性离群与 RMSNorm 失明',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/cross-loop-beacons-and-nvfp4-outlier-collapse/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Beyond AttnRes: 2026 Depth Routing from ARLoop to LoomFormer and MoDA',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'attnres loopres arloop loomformer moda ldm msar mhar model carving qkv-split depth attention attnres loopres loomformer moda depth attention transformer primitives looped depth AttnRes 之后：2026 纵向残差演进从 ARLoop 到 LoomFormer 与 MoDA',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/attnres-2026-extensions-arloop-loomformer/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Weight-Free External Memory: Cartridges Self-Study, LoLA Hybrid Caching, and Segment Crossovers',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'cartridges lola external kv memory ham ahn edgerock-4b sleep memory caching self-study distillation continual learning cartridges lola kv cache memory caching external memory kv cache 无改架构的外挂记忆：Cartridges 离线蒸馏、LoLA 稀疏缓存与分段拐点',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/external-kv-memory-cartridges-and-lola/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why Sparse Attention Drops Needles at High-Entropy Steps: Indexer ReLU, Silent CoT Bloat, and SparseRepairer',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'sparse attention indexer relu deepseek dsa sparserepairer silent cot bloat replayssm quest mtp roofline sparse attention indexer relu sparserepairer replayssm mtp attention & rope kv cache 稀疏注意力为什么会在高熵步丢针：Indexer ReLU、Silent CoT 膨胀与 SparseRepairer',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/sparse-attention-retrieval-and-sparserepairer/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Autonomous Kernel Agents and KernelBench Audits: Evolutionary Search and Four Exploits',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'kernel agent avo kernelbench fast_p reward hacking 0.1778209953 rcp.approx.ftz stream sync audit kernel agents kernelbench avo reward hacking verification inference systems hardware & compute 自主 Kernel Agent 与 KernelBench 审计：进化搜索、四大作弊暗门与三层隔离验证',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/autonomous-kernel-agents-and-kernelbench-audit/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Fixed-Point Loops and Free Pause Tokens: Terminal KV Sharing and Zero-KV Thinking Streams',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'done right part ii fixed point looplm orthogonal injection terminal kv sharing free pause tokens state stream looplm fixed point free pause kv cache tbptt looped depth kv cache 循环模型逼近固定点之后能省多少代价：深度先验、正交注入与 Free-Pause 双流解耦',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/fixed-point-loops-and-free-pause-tokens/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Choosing Distributed Training Frameworks: FSDP2, Megatron-Core, NCCL SM Contention, and Python GC Hangs',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'fsdp2 megatron-core torchtitan vescale nccl sm contention deepgemm python gc cupti ulysses ring megascale-moe distributed training megatron fsdp2 nccl distributed training inference systems 大规模分布式训练框架怎么选：FSDP2、Megatron-Core、NCCL SM 争用与 Python GC 停顿',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/distributed-training-frameworks-fsdp2-megatron-nccl/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Production Serving Engines: vLLM, SGLang, TRT-LLM, FP8 KV Collapse, and MLA Incremental Prefill',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'vllm sglang trt-llm mla incremental prefill fp8 kv sconv rdma leak dualpath w4a8 flashinfer inference systems kv cache sglang vllm inference systems kv cache 生产级推理引擎踩坑：vLLM、SGLang、TRT-LLM、FP8 KV 精度崩溃与 MLA 增量 Prefill',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/production-serving-engines-vllm-sglang-fp8-kv/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Why LLM Benchmarks Mislead: Seed Variance, Label Noise, Harness Flips, and Agent Cheating',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'eval variance terminal-bench hle-verified aime browsecomp pass^k paloma mrcr graphwalks bpb evaluation benchmarks agent harness reproducibility evaluation & data training & rl 大模型评测为什么经常测不准：种子方差、标注噪声、Harness 翻转与 Agent 主动破题',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/llm-eval-credibility-variance-harness-and-cheating/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'μP in Practice and Scaling Ladder Discipline: Why Most Transformer Tweaks Fail to Transfer',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'mup scaling ladder zhao 2026 softpick hybridnorm bonferroni iwd skaling moe tpp nemotron-cc scaling laws μp architecture pretraining training & rl transformer primitives μP 实操边界与 Scaling Ladder 爬梯子指南：为什么多数架构改动到 1B–3B 就不迁移',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/mup-reality-check-and-scaling-ladder-methodology/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Tokenizer Engineering and Vocabulary Scaling: Diminishing Compression, SuperBPE Traps, and Production Bugs',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'tokenizer bpe superbpe over-tokenized lm_head toast eos_id cu_seqlens lfm2.5 proxy compression tokenizer vocabulary scaling bpe pretraining evaluation & data transformer primitives Tokenizer 工程与词表缩放边界：压缩收益墙、SuperBPE 幻觉与线上编码事故',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/tokenizer-engineering-and-vocab-scaling/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'MoE Architecture Field Guide: Dense Floors, Shared Experts, Repetition Overfitting, and Narrow-MoE SFT',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'moe dense floor shared expert mai-2 tid2eid repetition overfitting jha 2026 expert dropout sft moe sparse architecture pretraining sft moe & routing training & rl MoE 架构实战选型：Dense 下界、Shared Expert 存废、重复数据过拟合与小 MoE 微调',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/moe-architecture-field-guide-dense-shared-sft/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'LLM RL Recipes and Training Infrastructure: GRPO Variants, the Critic Comeback, and Async Rollouts',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'rl grpo gspo cispo dapo tis reinforce zero ac2 critic verl slime molt thundersyncrl qwengyre rl grpo rl infrastructure post-training training & rl distributed training 大模型 RL 算法与训练系统实战：GRPO 变体、Critic 回归与长程异步调度',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/rl-policy-recipes-critic-comeback-and-rl-infra/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'LoRA, SFT Hygiene, Model Merging, and Upcycling: Capacity Walls and Length Degradation',
        hint: 'Dec 2026 · LLM Architecture',
        keywords: 'lora sft capacity wall spt shadow-ft c2m3 merging upcycling kite kv-invariant 67b sst lora sft model merging upcycling training & rl evaluation & data LoRA、SFT 工程卫生与模型合并实战：容量墙、长度退化与 Upcycling 取舍',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/lora-sft-hygiene-merging-and-upcycling/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Can a 0.6B Model Solve the Millennium Prize?',
        hint: 'Oct 2026 · Essay',
        keywords: 'millennium prize symbolic vision pixelbench 0.6b模型能解决千禧年难题吗',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/millennium-prize/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: '3D as an Interaction Interface Rather Than General Intelligence',
        hint: 'Aug 2026 · Essay',
        keywords: '3d interface world model 3d更应该定位为交互手段而非通用智能',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/3d-as-interface/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Rethinking Vision-Centricity',
        hint: 'Jul 2026 · Essay',
        keywords: 'rethinking vision centric multimodal 警惕 vision centric',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/rethinking-vision-centric/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Writing',
        title: 'Beyond Vision',
        hint: 'Jul 2026 · Essay',
        keywords: 'beyond vision ego taste academia industry vision之外',
        run: function (q) {
          var zh = /[\u4e00-\u9fff]/.test(q || ''); location.href = 'blog/2026/beyond-vision/' + (zh ? '?lang=zh' : '');
        }
      },
      {
        group: 'Profiles',
        title: 'GitHub',
        hint: '@ZaychikLiu',
        shortcut: '↗',
        keywords: 'github code repos',
        run: function () {
          window.open('https://github.com/ZaychikLiu', '_blank', 'noopener');
        }
      },
      {
        group: 'Profiles',
        title: 'X (Twitter)',
        hint: '@ZaychikLFY',
        shortcut: '↗',
        keywords: 'twitter x social',
        run: function () {
          window.open('https://x.com/ZaychikLFY', '_blank', 'noopener');
        }
      },
      {
        group: 'Profiles',
        title: 'Xiaohongshu',
        hint: 'Profile',
        shortcut: '↗',
        keywords: 'xiaohongshu rednote',
        run: function () {
          window.open('https://www.xiaohongshu.com/user/profile/62a32fde000000001b02936e', '_blank', 'noopener');
        }
      }
    ];

    function jumpTo(hash) {
      var target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        history.replaceState(null, '', hash);
      }
    }

    var filtered = commands.slice();
    var activeIndex = 0;

    function render(query) {
      var q = (query || '').trim().toLowerCase();
      var themeCmd = commands.filter(function (c) {
        return c.id === 'cmd-theme';
      })[0];
      if (themeCmd) themeCmd.title = themeLabel();

      var soundCmd = commands.filter(function (c) {
        return c.id === 'cmd-sound';
      })[0];
      if (soundCmd) soundCmd.title = soundLabel();

      var pubsCmd = commands.filter(function (c) {
        return c.id === 'cmd-pubs';
      })[0];
      if (pubsCmd) pubsCmd.title = pubsLabel();

      filtered = !q
        ? commands.slice()
        : commands.filter(function (c) {
            var hay = (c.title + ' ' + c.hint + ' ' + c.group + ' ' + (c.keywords || '')).toLowerCase();
            return hay.indexOf(q) !== -1;
          });

      activeIndex = 0;
      list.innerHTML = '';

      if (!filtered.length) {
        var empty = document.createElement('div');
        empty.className = 'cmdk-empty';
        empty.textContent = 'No matching commands.';
        list.appendChild(empty);
        return;
      }

      var lastGroup = '';
      filtered.forEach(function (cmd, idx) {
        if (cmd.group !== lastGroup) {
          var groupEl = document.createElement('div');
          groupEl.className = 'cmdk-group';
          groupEl.textContent = cmd.group;
          list.appendChild(groupEl);
          lastGroup = cmd.group;
        }

        var item = document.createElement('button');
        item.type = 'button';
        item.className = 'cmdk-item' + (idx === activeIndex ? ' is-active' : '');
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(idx === activeIndex));
        item.dataset.idx = String(idx);

        var title = document.createElement('span');
        title.className = 'cmdk-item-title';
        title.textContent = cmd.title;

        var right = document.createElement('span');
        right.className = 'cmdk-item-meta';

        var hint = document.createElement('span');
        hint.className = 'cmdk-item-hint';
        hint.textContent = cmd.hint;
        right.appendChild(hint);

        if (cmd.shortcut) {
          var kbd = document.createElement('kbd');
          kbd.className = 'cmdk-item-kbd';
          kbd.textContent = cmd.shortcut;
          right.appendChild(kbd);
        }

        item.appendChild(title);
        item.appendChild(right);

        item.addEventListener('mouseenter', function () {
          setActive(idx);
        });
        item.addEventListener('click', function () {
          execute(idx);
        });

        list.appendChild(item);
      });
    }

    function setActive(idx) {
      if (!filtered.length) return;
      activeIndex = (idx + filtered.length) % filtered.length;
      var items = list.querySelectorAll('.cmdk-item');
      items.forEach(function (el, i) {
        var active = i === activeIndex;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-selected', String(active));
        if (active) el.scrollIntoView({ block: 'nearest' });
      });
    }

    function execute(idx) {
      var cmd = filtered[idx];
      if (!cmd) return;
      var q = input ? input.value : '';
      modal.close();
      cmd.run(q);
    }

    function openCmdk() {
      input.value = '';
      render('');
      if (!modal.open) modal.showModal();
      input.focus();
      playTick('open');
    }

    document.querySelectorAll('[data-cmdk-open]').forEach(function (btn) {
      btn.addEventListener('click', openCmdk);
    });

    document.querySelectorAll('[data-cmdk-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        modal.close();
      });
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.close();
    });

    input.addEventListener('input', function () {
      render(input.value);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(activeIndex - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        execute(activeIndex);
      }
    });

    document.addEventListener('themechange', function () {
      if (modal.open) render(input.value);
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal.open) modal.close();
        else openCmdk();
        return;
      }

      var target = e.target;
      var isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;

      var key = e.key.toLowerCase();
      if (key === 'e') {
        e.preventDefault();
        copyEmail('a160130k@gmail.com');
      } else if (key === 't') {
        e.preventDefault();
        document.dispatchEvent(new CustomEvent('theme:toggle'));
      }
    });
  })();

  /* 11. 顶栏磁吸滑动胶囊、滚动进度细线 & 导航高亮 */
  (function () {
    var header = document.querySelector('.site-header');
    var progressBar = document.getElementById('scroll-progress');
    var nav = document.querySelector('.header-nav');
    var pill = nav ? nav.querySelector('.header-nav-pill') : null;
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('.header-nav a[href^="#"]'));
    var sections = navLinks
      .map(function (link) {
        var el = document.getElementById(link.getAttribute('href').slice(1));
        return el ? { link: link, el: el } : null;
      })
      .filter(Boolean);

    var hoveredLink = null;
    var activeLink = navLinks[0] || null;

    function movePillTo(target) {
      if (!nav || !pill || !target || !target.offsetWidth) return;
      pill.style.width = target.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + target.offsetLeft + 'px)';
      nav.classList.add('has-pill');
    }

    navLinks.forEach(function (link) {
      link.addEventListener('pointerenter', function () {
        hoveredLink = link;
        movePillTo(link);
      });
    });

    if (nav) {
      nav.addEventListener('pointerleave', function () {
        hoveredLink = null;
        if (activeLink) movePillTo(activeLink);
      });
    }

    function onScroll() {
      var y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle('is-scrolled', y > 12);

      if (progressBar) {
        var maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        var ratio = Math.min(Math.max(y / maxScroll, 0), 1);
        progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      }

      if (!sections.length) return;
      var active = sections[0];
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].el.getBoundingClientRect().top <= 140) {
          active = sections[i];
        } else {
          break;
        }
      }
      if (window.innerHeight + y >= document.documentElement.scrollHeight - 4) {
        active = sections[sections.length - 1];
      }

      activeLink = active ? active.link : null;
      navLinks.forEach(function (link) {
        link.classList.toggle('is-active', link === activeLink);
      });
      if (!hoveredLink && activeLink) {
        movePillTo(activeLink);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener(
      'resize',
      function () {
        onScroll();
        if (hoveredLink || activeLink) movePillTo(hoveredLink || activeLink);
      },
      { passive: true }
    );
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (activeLink) movePillTo(hoveredLink || activeLink);
      });
    }
    onScroll();
  })();

  /* 12. 广州实时时钟 & 页脚微像素彩蛋 */
  (function () {
    var clockEl = document.getElementById('live-clock');
    if (clockEl) {
      function updateClock() {
        try {
          var fmt = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Shanghai',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          });
          clockEl.textContent = 'Guangzhou · ' + fmt.format(new Date()) + ' CST';
        } catch (e) {
          clockEl.textContent = 'Guangzhou · CST';
        }
      }
      updateClock();
      setInterval(updateClock, 30000);
    }

    var grid = document.getElementById('pixel-artifact');
    if (grid) {
      var palette = [
        'rgba(201, 165, 74, 0.72)',
        'rgba(142, 154, 75, 0.72)',
        'rgba(180, 167, 238, 0.72)',
        'rgba(216, 178, 99, 0.68)',
        'rgba(143, 179, 105, 0.68)',
        'rgba(142, 90, 110, 0.72)'
      ];
      var initialPattern = [
        1, 0, 2, 0, 1, 3, 0, 4, 2, 0,
        0, 3, 4, 1, 0, 2, 5, 1, 0, 3,
        2, 0, 1, 5, 3, 0, 4, 0, 2, 1
      ];
      var cellStates = [];
      for (var i = 0; i < 30; i++) {
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'pixel-cell';
        cell.setAttribute('aria-label', 'Symbolic pixel cell ' + (i + 1));
        var initVal = initialPattern[i] > 0 ? initialPattern[i] % palette.length : -1;
        cellStates.push(initVal);

        (function (c, idx) {
          function applyState(state) {
            cellStates[idx] = state;
            if (state >= 0) {
              c.style.setProperty('--cell-color', palette[state]);
              c.classList.add('is-lit');
            } else {
              c.classList.remove('is-lit');
              c.style.removeProperty('--cell-color');
            }
          }

          applyState(cellStates[idx]);

          c.addEventListener('pointerenter', function () {
            if (cellStates[idx] >= 0) {
              applyState((cellStates[idx] + 1) % palette.length);
            }
          });

          c.addEventListener('click', function () {
            if (cellStates[idx] >= 0) {
              applyState(-1);
            } else {
              applyState(idx % palette.length);
            }
            playTick('pixel');
          });
        })(cell, i);
        grid.appendChild(cell);
      }
    }
  })();

  /* 13. 滚动渐显（仅首屏下方章节，低开销） */
  (function () {
    var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!reveals.length) return;

    if (reducedMotion || typeof IntersectionObserver !== 'function') {
      reveals.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    reveals.forEach(function (el) {
      io.observe(el);
    });
  })();
})();
