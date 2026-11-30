// 全端统一可收起侧边目录：
// - >= 64rem (1024px+)：左侧固定停靠栏，支持一键收起/恢复（状态跨篇持久化）
// - < 64rem（窄分屏 / 手机）：保留文首折叠目录为无 JS 兜底；JS 启用后由顶栏与左下角按钮从左侧滑出侧边目录
(function () {
  var rails = Array.prototype.slice.call(document.querySelectorAll('.toc-side'));
  if (!rails.length) return;

  var rootEl = document.documentElement;
  rootEl.classList.add('has-side-toc-js');

  var STORAGE_KEY = 'blog-toc-collapsed';
  var mqDesktop = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 64rem)') : null;

  var LIST_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><circle cx="2.5" cy="4" r="0.8" fill="currentColor" stroke="none"/>' +
    '<circle cx="2.5" cy="8" r="0.8" fill="currentColor" stroke="none"/><circle cx="2.5" cy="12" r="0.8" fill="currentColor" stroke="none"/></svg>';
  var COLLAPSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/><path d="M11 6.2L8.8 8 11 9.8"/></svg>';

  var LABELS = {
    zh: { title: '目录', collapse: '收起侧边目录', expand: '展开侧边目录', open: '打开侧边目录' },
    en: { title: 'Contents', collapse: 'Collapse sidebar', expand: 'Show sidebar', open: 'Open contents' }
  };

  function isDesktop() {
    return mqDesktop ? mqDesktop.matches : window.innerWidth >= 1024;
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
    try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
  }

  function writeCollapsed(collapsed) {
    try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) {}
  }

  var sideButtons = [];
  var isCollapsed = readCollapsed();
  if (isCollapsed) rootEl.classList.add('toc-collapsed');
  var isDrawerOpen = false;

  // 1. 为中英文 .toc-side 侧边栏注入“标题 + 收起按钮”
  rails.forEach(function (rail) {
    var railLang = rail.getAttribute('data-lang-content') === 'zh' ? 'zh' : 'en';
    var l = LABELS[railLang];
    rail.classList.add('has-toc-head');

    var head = document.createElement('div');
    head.className = 'toc-side-head';

    var title = document.createElement('span');
    title.className = 'toc-side-title';
    title.textContent = rail.getAttribute('aria-label') || l.title;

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

    head.appendChild(title);
    head.appendChild(btn);
    rail.insertBefore(head, rail.firstChild);
    sideButtons.push(btn);

    // 窄屏下点击侧边栏链接后自动收起抽屉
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

  var backdrop = document.createElement('div');
  backdrop.className = 'toc-drawer-backdrop';
  backdrop.hidden = true;
  backdrop.addEventListener('click', function () {
    setDrawerOpen(false);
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

  function setDrawerOpen(open) {
    isDrawerOpen = !!open && !isDesktop();
    rootEl.classList.toggle('toc-drawer-open', isDrawerOpen);
    backdrop.hidden = !isDrawerOpen;
    syncExpandedAttrs();
    syncMobileFabVisibility();
    if (isDrawerOpen) {
      var rail = activeRail();
      var activeLink = rail ? rail.querySelector('a.active') : null;
      if (activeLink && typeof activeLink.scrollIntoView === 'function') {
        activeLink.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isDrawerOpen) setDrawerOpen(false);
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

  var rafPending = false;
  function update() {
    rafPending = false;
    if (isDesktop() && isDrawerOpen) setDrawerOpen(false);
    syncMobileFabVisibility();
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
