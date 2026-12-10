// 全端统一可收起侧边目录：
// - 悬垂序号网格（.toc-num / .toc-label）、自动子节缩进与“参考”分隔线
// - 固定顶栏含实时阅读百分比与发丝进度条，底栏“回到顶部”，中间列表独立滚动
// - >= 64rem 左侧固定停靠（支持收起并跨篇记住）；< 64rem 由顶栏与左下角按钮从左侧滑出
(function () {
  var rails = Array.prototype.slice.call(document.querySelectorAll('.toc-side'));
  if (!rails.length) return;

  var rootEl = document.documentElement;
  rootEl.classList.add('has-side-toc-js');

  var STORAGE_KEY = 'blog-toc-collapsed-v2';
  var isGuide = document.body && document.body.classList.contains('is-guide-page');
  var mqDesktop = typeof window.matchMedia === 'function'
    ? window.matchMedia(isGuide ? '(min-width: 84rem)' : '(min-width: 64rem)')
    : null;
  var mqTabletDoc = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 64rem)') : null;

  var LIST_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><circle cx="2.5" cy="4" r="0.8" fill="currentColor" stroke="none"/>' +
    '<circle cx="2.5" cy="8" r="0.8" fill="currentColor" stroke="none"/><circle cx="2.5" cy="12" r="0.8" fill="currentColor" stroke="none"/></svg>';
  var COLLAPSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/><path d="M11 6.2L8.8 8 11 9.8"/></svg>';
  var UP_ICON =
    '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7"/></svg>';

  var LABELS = {
    zh: { title: '目录', collapse: '收起侧边目录', expand: '展开侧边目录', open: '打开侧边目录', top: '回到顶部', doc: '手册目录', docCollapse: '收起手册目录', docExpand: '展开手册目录' },
    en: { title: 'Contents', collapse: 'Collapse sidebar', expand: 'Show sidebar', open: 'Open contents', top: 'Back to top', doc: 'Handbook', docCollapse: 'Collapse handbook', docExpand: 'Show handbook' }
  };

  function isDesktop() {
    return mqDesktop ? mqDesktop.matches : window.innerWidth >= (isGuide ? 1344 : 1024);
  }

  function isDocDocked() {
    return mqTabletDoc ? mqTabletDoc.matches : window.innerWidth >= 1024;
  }

  function activeRail() {
    for (var i = 0; i < rails.length; i++) {
      if (!rails[i].hidden) return rails[i];
    }
    return rails[0];
  }

  function currentLang() {
    var rail = activeRail();
    if (rail && rail.getAttribute('data-lang-content') === 'zh') return 'zh';
    if (rootEl.lang === 'zh-CN') return 'zh';
    return 'en';
  }

  function readCollapsed() {
    try { return localStorage.getItem(STORAGE_KEY) !== '0'; } catch (e) { return true; }
  }

  function writeCollapsed(collapsed) {
    try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) {}
  }

  // 将 "1. 标题" / "4.1 子标题" 拆分为等宽序号列与正交标签列，保留内部 KaTeX 节点
  function enhanceLink(li, a) {
    if (!a || a.querySelector('.toc-label')) return;
    var rawText = (a.textContent || '').trim();
    if (/^(参考|References)$/i.test(rawText)) {
      li.classList.add('toc-ref');
    }
    var first = a.firstChild;
    var numStr = '';
    if (first && first.nodeType === 3) {
      var m = first.nodeValue.match(/^\s*(\d+(?:\.\d+)*\.?)\s+([\s\S]*)$/);
      if (m) {
        numStr = m[1];
        first.nodeValue = m[2];
      }
    }
    var label = document.createElement('span');
    label.className = 'toc-label';
    while (a.firstChild) {
      label.appendChild(a.firstChild);
    }
    if (numStr) {
      var num = document.createElement('span');
      num.className = 'toc-num';
      num.textContent = numStr;
      a.appendChild(num);
      if (/\d\.\d/.test(numStr)) li.classList.add('toc-sub');
    } else {
      li.classList.add('toc-no-num');
    }
    a.appendChild(label);
  }

  var sideButtons = [];
  var pctBadges = [];
  var progressFills = [];
  var topButtons = [];
  var isCollapsed = readCollapsed();
  if (isCollapsed) rootEl.classList.add('toc-collapsed');
  var isDrawerOpen = false;

  // 1. 构建三段式侧栏（固定顶栏 + 可滚目录列表 + 回到顶部底栏）
  rails.forEach(function (rail) {
    var railLang = rail.getAttribute('data-lang-content') === 'zh' ? 'zh' : 'en';
    var l = LABELS[railLang];
    rail.classList.add('has-toc-head');

    var origList = rail.querySelector('ol');
    if (origList) {
      Array.prototype.slice.call(origList.children).forEach(function (li) {
        if (li.tagName === 'LI') {
          enhanceLink(li, li.querySelector('a'));
        }
      });
    }

    // Header
    var head = document.createElement('div');
    head.className = 'toc-side-head';

    var headLeft = document.createElement('div');
    headLeft.className = 'toc-side-head-left';

    var iconWrap = document.createElement('span');
    iconWrap.className = 'toc-head-icon';
    iconWrap.innerHTML = LIST_ICON;

    var title = document.createElement('span');
    title.className = 'toc-side-title';
    title.textContent = rail.getAttribute('aria-label') || l.title;

    var pct = document.createElement('span');
    pct.className = 'toc-progress-pct';
    pct.textContent = '0%';
    pctBadges.push(pct);

    headLeft.appendChild(iconWrap);
    headLeft.appendChild(title);
    headLeft.appendChild(pct);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toc-side-toggle';
    btn.setAttribute('aria-label', l.collapse);
    btn.setAttribute('title', l.collapse);
    btn.setAttribute('aria-expanded', String(!isCollapsed));
    btn.innerHTML = COLLAPSE_ICON;
    btn.addEventListener('click', function () {
      if (isDesktop()) setDesktopCollapsed(true);
      else setDrawerOpen(false);
    });
    sideButtons.push(btn);

    var progressBar = document.createElement('div');
    progressBar.className = 'toc-progress-bar';
    var progressFill = document.createElement('span');
    progressFill.className = 'toc-progress-fill';
    progressBar.appendChild(progressFill);
    progressFills.push(progressFill);

    head.appendChild(headLeft);
    head.appendChild(btn);
    head.appendChild(progressBar);

    // Scrollable body wrapping <ol>
    var scrollWrap = document.createElement('div');
    scrollWrap.className = 'toc-side-scroll';
    if (origList) scrollWrap.appendChild(origList);

    // Footer
    var foot = document.createElement('div');
    foot.className = 'toc-side-foot';
    var topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'toc-top-btn';
    topBtn.innerHTML = UP_ICON + '<span>' + l.top + '</span>';
    topBtn.addEventListener('click', function () {
      if (!isDesktop() && isDrawerOpen) setDrawerOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    topButtons.push(topBtn);
    foot.appendChild(topBtn);

    rail.innerHTML = '';
    rail.appendChild(head);
    rail.appendChild(scrollWrap);
    rail.appendChild(foot);

    // 窄屏点击目录项跳转并自动收回抽屉
    rail.addEventListener('click', function (e) {
      if (isDesktop() || !isDrawerOpen) return;
      var t = e.target;
      while (t && t !== rail) {
        if (t.tagName === 'A') {
          setDrawerOpen(false);
          return;
        }
        t = t.parentNode;
      }
    });
  });

  // 2. 桌面端收起后的左上角恢复按钮
  var desktopFab = document.createElement('button');
  desktopFab.type = 'button';
  desktopFab.className = 'toc-fab toc-fab-desktop';
  desktopFab.setAttribute('aria-expanded', String(!isCollapsed));
  desktopFab.innerHTML = LIST_ICON + '<span class="toc-fab-label"></span>';
  desktopFab.addEventListener('click', function () {
    setDesktopCollapsed(false);
  });
  document.body.appendChild(desktopFab);

  // 3. 窄屏 / 手机端顶栏入口按钮（首屏立即可见）与左下角滚动入口 + 遮罩
  var crumbBtn = document.createElement('button');
  crumbBtn.type = 'button';
  crumbBtn.className = 'toc-crumb-btn';
  crumbBtn.setAttribute('aria-expanded', 'false');
  crumbBtn.innerHTML = LIST_ICON + '<span class="toc-crumb-label"></span>';
  crumbBtn.addEventListener('click', function () {
    setDrawerOpen(!isDrawerOpen);
  });

  var crumbs = document.querySelector('.crumbs');
  var themeBtn = document.getElementById('theme-toggle');
  if (crumbs) {
    if (themeBtn && themeBtn.parentNode === crumbs) {
      crumbs.insertBefore(crumbBtn, themeBtn);
    } else {
      crumbs.appendChild(crumbBtn);
    }
  }

  var mobileFab = document.createElement('button');
  mobileFab.type = 'button';
  mobileFab.className = 'toc-fab toc-fab-mobile';
  mobileFab.setAttribute('aria-expanded', 'false');
  mobileFab.innerHTML = LIST_ICON + '<span class="toc-fab-label"></span>';
  mobileFab.addEventListener('click', function () {
    setDrawerOpen(!isDrawerOpen);
  });
  document.body.appendChild(mobileFab);

  var docRails = Array.prototype.slice.call(document.querySelectorAll('.doc-nav-side'));
  var DOC_STORAGE_KEY = 'blog-doc-nav-collapsed-v2';
  function readDocCollapsed() {
    try { return localStorage.getItem(DOC_STORAGE_KEY) !== '0'; } catch (e) { return true; }
  }
  function writeDocCollapsed(collapsed) {
    try { localStorage.setItem(DOC_STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) {}
  }
  var isDocCollapsed = docRails.length ? readDocCollapsed() : false;
  if (isDocCollapsed && docRails.length) rootEl.classList.add('doc-nav-collapsed');
  var isDocDrawerOpen = false;
  var docCrumbBtn = null;
  var docDesktopFab = null;
  var docSideButtons = [];
  if (docRails.length && crumbs) {
    docCrumbBtn = document.createElement('button');
    docCrumbBtn.type = 'button';
    docCrumbBtn.className = 'doc-nav-crumb-btn';
    docCrumbBtn.setAttribute('aria-expanded', 'false');
    docCrumbBtn.innerHTML = LIST_ICON + '<span class="doc-nav-crumb-label"></span>';
    docCrumbBtn.addEventListener('click', function () {
      setDocDrawerOpen(!isDocDrawerOpen);
    });
    crumbs.insertBefore(docCrumbBtn, crumbBtn);
  }
  if (docRails.length) {
    docDesktopFab = document.createElement('button');
    docDesktopFab.type = 'button';
    docDesktopFab.className = 'toc-fab doc-nav-fab-desktop';
    docDesktopFab.setAttribute('aria-expanded', String(!isDocCollapsed));
    docDesktopFab.innerHTML = LIST_ICON + '<span class="doc-nav-fab-label"></span>';
    docDesktopFab.addEventListener('click', function () {
      setDocDesktopCollapsed(false);
    });
    document.body.appendChild(docDesktopFab);
  }
  docRails.forEach(function (dr) {
    var toggleBtn = dr.querySelector('.doc-nav-toggle');
    if (toggleBtn) {
      docSideButtons.push(toggleBtn);
      toggleBtn.setAttribute('aria-expanded', String(!isDocCollapsed));
      toggleBtn.addEventListener('click', function () {
        if (isDocDocked()) setDocDesktopCollapsed(true);
        else setDocDrawerOpen(false);
      });
    }
    var clsBtn = dr.querySelector('.doc-nav-close');
    if (clsBtn) {
      clsBtn.addEventListener('click', function () {
        setDocDrawerOpen(false);
      });
    }
    dr.addEventListener('click', function (e) {
      if (isDocDocked() || !isDocDrawerOpen) return;
      var t = e.target;
      while (t && t !== dr) {
        if (t.tagName === 'A') { setDocDrawerOpen(false); return; }
        t = t.parentNode;
      }
    });
  });

  var backdrop = document.createElement('div');
  backdrop.className = 'toc-drawer-backdrop';
  backdrop.hidden = true;
  backdrop.addEventListener('click', function () {
    setDrawerOpen(false);
    setDocDrawerOpen(false);
  });
  document.body.appendChild(backdrop);

  function syncExpandedAttrs() {
    var expanded = isDesktop() ? !isCollapsed : isDrawerOpen;
    sideButtons.forEach(function (btn) {
      btn.setAttribute('aria-expanded', String(expanded));
    });
    desktopFab.setAttribute('aria-expanded', String(!isCollapsed));
    crumbBtn.setAttribute('aria-expanded', String(isDrawerOpen));
    mobileFab.setAttribute('aria-expanded', String(isDrawerOpen));
    if (docDesktopFab) docDesktopFab.setAttribute('aria-expanded', String(!isDocCollapsed));
    docSideButtons.forEach(function (btn) {
      btn.setAttribute('aria-expanded', String(isDocDocked() ? !isDocCollapsed : isDocDrawerOpen));
    });
  }

  function setDocDesktopCollapsed(collapsed) {
    isDocCollapsed = !!collapsed;
    rootEl.classList.toggle('doc-nav-collapsed', isDocCollapsed);
    writeDocCollapsed(isDocCollapsed);
    syncExpandedAttrs();
  }

  function setDesktopCollapsed(collapsed) {
    isCollapsed = collapsed;
    rootEl.classList.toggle('toc-collapsed', collapsed);
    writeCollapsed(collapsed);
    syncExpandedAttrs();
  }

  function syncMobileFabVisibility() {
    var show = !isDesktop() && !isDrawerOpen && window.scrollY > 120;
    mobileFab.classList.toggle('is-visible', show);
  }

  function keepActiveVisibleInRail(rail, link) {
    if (!rail || !link) return;
    var sc = rail.querySelector('.toc-side-scroll');
    if (!sc || sc.scrollHeight <= sc.clientHeight) return;
    var linkTop = link.offsetTop;
    var linkBottom = linkTop + link.offsetHeight;
    var viewTop = sc.scrollTop;
    var viewBottom = viewTop + sc.clientHeight;
    if (linkTop < viewTop + 20) {
      sc.scrollTop = Math.max(0, linkTop - 28);
    } else if (linkBottom > viewBottom - 20) {
      sc.scrollTop = linkBottom - sc.clientHeight + 28;
    }
  }

  function setDocDrawerOpen(open) {
    isDocDrawerOpen = !!open && !isDocDocked();
    if (isDocDrawerOpen && isDrawerOpen) {
      isDrawerOpen = false;
      rootEl.classList.remove('toc-drawer-open');
    }
    rootEl.classList.toggle('doc-nav-open', isDocDrawerOpen);
    backdrop.hidden = !(isDrawerOpen || isDocDrawerOpen);
    if (docCrumbBtn) docCrumbBtn.setAttribute('aria-expanded', String(isDocDrawerOpen));
    syncExpandedAttrs();
    syncMobileFabVisibility();
  }

  function setDrawerOpen(open) {
    isDrawerOpen = !!open && !isDesktop();
    if (isDrawerOpen && isDocDrawerOpen) {
      isDocDrawerOpen = false;
      rootEl.classList.remove('doc-nav-open');
      if (docCrumbBtn) docCrumbBtn.setAttribute('aria-expanded', 'false');
    }
    rootEl.classList.toggle('toc-drawer-open', isDrawerOpen);
    backdrop.hidden = !(isDrawerOpen || isDocDrawerOpen);
    syncExpandedAttrs();
    syncMobileFabVisibility();
    if (isDrawerOpen) {
      var rail = activeRail();
      var activeLink = rail ? rail.querySelector('a.active') : null;
      keepActiveVisibleInRail(rail, activeLink);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (isDrawerOpen) setDrawerOpen(false);
      if (isDocDrawerOpen) setDocDrawerOpen(false);
    }
  });

  function syncLangLabels() {
    var l = LABELS[currentLang()];
    desktopFab.querySelector('.toc-fab-label').textContent = l.title;
    desktopFab.setAttribute('aria-label', l.expand);
    desktopFab.setAttribute('title', l.expand);

    crumbBtn.querySelector('.toc-crumb-label').textContent = l.title;
    crumbBtn.setAttribute('aria-label', l.open);
    crumbBtn.setAttribute('title', l.open);

    mobileFab.querySelector('.toc-fab-label').textContent = l.title;
    mobileFab.setAttribute('aria-label', l.open);
    mobileFab.setAttribute('title', l.open);

    if (docCrumbBtn) {
      docCrumbBtn.querySelector('.doc-nav-crumb-label').textContent = l.doc;
      docCrumbBtn.setAttribute('aria-label', l.doc);
    }
    if (docDesktopFab) {
      docDesktopFab.querySelector('.doc-nav-fab-label').textContent = l.doc;
      docDesktopFab.setAttribute('aria-label', l.docExpand);
      docDesktopFab.setAttribute('title', l.docExpand);
    }
    docRails.forEach(function (dr) {
      var drLang = dr.getAttribute('data-lang-content') === 'zh' ? 'zh' : 'en';
      var dl = LABELS[drLang];
      var tb = dr.querySelector('.doc-nav-toggle');
      if (tb) {
        tb.setAttribute('aria-label', dl.docCollapse);
        tb.setAttribute('title', dl.docCollapse);
      }
    });
  }

  function collect() {
    var rail = activeRail();
    var out = [];
    if (!rail) return out;
    rail.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var el = document.getElementById(a.getAttribute('href').slice(1));
      if (el) out.push({ el: el, link: a });
    });
    out.sort(function (x, y) {
      return x.el.compareDocumentPosition(y.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    return out;
  }

  function syncScrollProgress() {
    var lang = currentLang();
    var body = document.querySelector('.post-body[data-lang-content="' + lang + '"]') || document.querySelector('.post-body:not([hidden])');
    var ratio;
    if (body) {
      var rect = body.getBoundingClientRect();
      var y = window.scrollY || window.pageYOffset;
      var start = Math.max(rect.top + y - 96, 0);
      var end = Math.max(rect.bottom + y - window.innerHeight * 0.82, start + 1);
      ratio = Math.min(Math.max((y - start) / (end - start), 0), 1);
    } else {
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    }
    var pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    var pctStr = pct + '%';
    pctBadges.forEach(function (el) { el.textContent = pctStr; });
    progressFills.forEach(function (el) { el.style.width = pctStr; });
    var hasScrolled = window.scrollY > 240;
    topButtons.forEach(function (btn) { btn.classList.toggle('is-active', hasScrolled); });
  }

  var rafPending = false;
  function update() {
    rafPending = false;
    if (isDesktop() && isDrawerOpen) setDrawerOpen(false);
    if (isDocDocked() && isDocDrawerOpen) setDocDrawerOpen(false);
    syncMobileFabVisibility();
    syncScrollProgress();

    var items = collect();
    if (!items.length) return;
    var cur = items[0];
    for (var i = 0; i < items.length; i++) {
      if (items[i].el.getBoundingClientRect().top < 130) cur = items[i];
      else break;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      cur = items[items.length - 1];
    }
    var href = cur ? cur.link.getAttribute('href') : '';
    document.querySelectorAll('.toc a.active').forEach(function (a) {
      a.classList.remove('active');
    });
    if (href) {
      document.querySelectorAll('.toc a[href="' + href + '"]').forEach(function (a) {
        a.classList.add('active');
      });
      var rail = activeRail();
      var activeInRail = rail ? rail.querySelector('a[href="' + href + '"]') : null;
      keepActiveVisibleInRail(rail, activeInRail);
    }
  }

  function scheduleUpdate() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(update);
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  window.addEventListener('load', function () {
    syncLangLabels();
    syncExpandedAttrs();
    scheduleUpdate();
  });
  window.addEventListener('langchange', function () {
    syncLangLabels();
    scheduleUpdate();
  });
  document.addEventListener('DOMContentLoaded', function () {
    syncLangLabels();
    syncExpandedAttrs();
    scheduleUpdate();
  });

  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(scheduleUpdate);
    document.querySelectorAll('.post-body').forEach(function (body) {
      ro.observe(body);
    });
  }

  syncLangLabels();
  syncExpandedAttrs();
  update();
})();
