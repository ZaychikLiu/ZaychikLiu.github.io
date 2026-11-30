// 目录高亮与全端可收起交互：宽屏左侧固定栏（可收起/恢复）+ 窄屏顶部折叠块与悬浮抽屉。
(function () {
  var rails = Array.prototype.slice.call(document.querySelectorAll('.toc-side'));
  if (!rails.length) return;

  var STORAGE_KEY = 'blog-toc-collapsed';
  var LIST_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><circle cx="2.5" cy="4" r="0.8" fill="currentColor" stroke="none"/>' +
    '<circle cx="2.5" cy="8" r="0.8" fill="currentColor" stroke="none"/><circle cx="2.5" cy="12" r="0.8" fill="currentColor" stroke="none"/></svg>';
  var COLLAPSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/><path d="M11 6.2L8.8 8 11 9.8"/></svg>';
  var CLOSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 4l8 8M12 4l-8 8"/></svg>';

  var LABELS = {
    zh: { title: '目录', collapse: '收起目录', expand: '展开目录', close: '关闭目录' },
    en: { title: 'Contents', collapse: 'Collapse contents', expand: 'Show contents', close: 'Close contents' }
  };

  function activeRail() {
    for (var i = 0; i < rails.length; i++) {
      if (!rails[i].hidden) return rails[i];
    }
    return rails[0];
  }

  function currentLang() {
    var rail = activeRail();
    if (rail && rail.getAttribute('data-lang-content') === 'zh') return 'zh';
    if (document.documentElement.lang === 'zh-CN') return 'zh';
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
  if (isCollapsed) document.documentElement.classList.add('toc-collapsed');

  // 为中英文桌面侧栏注入“标题 + 收起按钮”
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
      setDesktopCollapsed(true);
    });

    head.appendChild(title);
    head.appendChild(btn);
    rail.insertBefore(head, rail.firstChild);
    sideButtons.push(btn);
  });

  // 桌面收起后的恢复胶囊按钮
  var desktopFab = document.createElement('button');
  desktopFab.type = 'button';
  desktopFab.className = 'toc-fab toc-fab-desktop';
  desktopFab.setAttribute('aria-expanded', String(!isCollapsed));
  desktopFab.innerHTML = LIST_ICON + '<span class="toc-fab-label"></span>';
  desktopFab.addEventListener('click', function () {
    setDesktopCollapsed(false);
  });
  document.body.appendChild(desktopFab);

  // 窄屏 / 手机端滚动后出现的悬浮目录胶囊与可收起抽屉
  var mobileFab = document.createElement('button');
  mobileFab.type = 'button';
  mobileFab.className = 'toc-fab toc-fab-mobile';
  mobileFab.setAttribute('aria-expanded', 'false');
  mobileFab.setAttribute('aria-controls', 'toc-drawer');
  mobileFab.innerHTML = LIST_ICON + '<span class="toc-fab-label"></span>';
  document.body.appendChild(mobileFab);

  var backdrop = document.createElement('div');
  backdrop.className = 'toc-drawer-backdrop';
  backdrop.hidden = true;
  document.body.appendChild(backdrop);

  var drawer = document.createElement('aside');
  drawer.id = 'toc-drawer';
  drawer.className = 'toc toc-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'false');
  drawer.hidden = true;

  var drawerHead = document.createElement('div');
  drawerHead.className = 'toc-drawer-head';
  var drawerTitle = document.createElement('span');
  drawerTitle.className = 'toc-drawer-title';
  var drawerClose = document.createElement('button');
  drawerClose.type = 'button';
  drawerClose.className = 'toc-drawer-close';
  drawerClose.innerHTML = CLOSE_ICON;
  drawerHead.appendChild(drawerTitle);
  drawerHead.appendChild(drawerClose);

  var drawerBody = document.createElement('div');
  drawerBody.className = 'toc-drawer-body';

  drawer.appendChild(drawerHead);
  drawer.appendChild(drawerBody);
  document.body.appendChild(drawer);

  var currentHref = '';

  function setDesktopCollapsed(collapsed) {
    isCollapsed = collapsed;
    document.documentElement.classList.toggle('toc-collapsed', collapsed);
    writeCollapsed(collapsed);
    sideButtons.forEach(function (btn) {
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
    desktopFab.setAttribute('aria-expanded', String(!collapsed));
  }

  function renderDrawerBody() {
    drawerBody.innerHTML = '';
    var rail = activeRail();
    var ol = rail ? rail.querySelector('ol') : null;
    if (!ol) return;
    var cloned = ol.cloneNode(true);
    cloned.querySelectorAll('a.active').forEach(function (a) { a.classList.remove('active'); });
    if (currentHref) {
      var activeLink = cloned.querySelector('a[href="' + currentHref + '"]');
      if (activeLink) activeLink.classList.add('active');
    }
    drawerBody.appendChild(cloned);
  }

  function syncMobileFabVisibility() {
    var show = !drawer.hidden || window.scrollY > 200;
    mobileFab.classList.toggle('is-visible', show);
  }

  function openDrawer() {
    renderDrawerBody();
    drawer.hidden = false;
    backdrop.hidden = false;
    mobileFab.setAttribute('aria-expanded', 'true');
    syncMobileFabVisibility();
    var activeItem = drawerBody.querySelector('a.active');
    if (activeItem && typeof activeItem.scrollIntoView === 'function') {
      activeItem.scrollIntoView({ block: 'nearest' });
    }
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    mobileFab.setAttribute('aria-expanded', 'false');
    syncMobileFabVisibility();
  }

  mobileFab.addEventListener('click', function () {
    if (drawer.hidden) openDrawer();
    else closeDrawer();
  });
  drawerClose.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  drawerBody.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== drawerBody) {
      if (t.tagName === 'A') {
        closeDrawer();
        return;
      }
      t = t.parentNode;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !drawer.hidden) closeDrawer();
  });

  function syncLangLabels() {
    var l = LABELS[currentLang()];
    desktopFab.querySelector('.toc-fab-label').textContent = l.title;
    desktopFab.setAttribute('aria-label', l.expand);
    desktopFab.setAttribute('title', l.expand);

    mobileFab.querySelector('.toc-fab-label').textContent = l.title;
    mobileFab.setAttribute('aria-label', l.title);
    mobileFab.setAttribute('title', l.title);

    drawer.setAttribute('aria-label', l.title);
    drawerTitle.textContent = l.title;
    drawerClose.setAttribute('aria-label', l.close);
    drawerClose.setAttribute('title', l.close);

    if (!drawer.hidden) renderDrawerBody();
  }

  // 收集当前可见目录中的锚点元素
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
    syncMobileFabVisibility();
    var items = collect();
    if (!items.length) return;
    var cur = items[0];
    for (var i = 0; i < items.length; i++) {
      if (items[i].el.getBoundingClientRect().top < 130) cur = items[i];
      else break;
    }
    // 页面已滚到底时，最后几节顶不到上沿，直接高亮最后一项
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      cur = items[items.length - 1];
    }
    currentHref = cur ? cur.link.getAttribute('href') : '';
    document.querySelectorAll('.toc a.active').forEach(function (a) {
      a.classList.remove('active');
    });
    if (currentHref) {
      document.querySelectorAll('.toc a[href="' + currentHref + '"]').forEach(function (a) {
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
    scheduleUpdate();
  });
  window.addEventListener('langchange', function () {
    syncLangLabels();
    scheduleUpdate();
  });
  document.addEventListener('DOMContentLoaded', function () {
    syncLangLabels();
    scheduleUpdate();
  });

  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(scheduleUpdate);
    document.querySelectorAll('.post-body').forEach(function (body) {
      ro.observe(body);
    });
  }

  syncLangLabels();
  update();
})();
