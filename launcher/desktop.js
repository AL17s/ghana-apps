(function () {
  'use strict';

  const APPS = Array.isArray(window.GHANA_APPS) ? window.GHANA_APPS : [];
  const PINNED_NUMS = ['01', '02', '06', '15', '18'];
  const MAX_WINDOWS = 6;
  const MAX_CONCURRENT_GALLERY = 4;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    if (children) {
      for (const c of Array.isArray(children) ? children : [children]) {
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function appUrl(a) {
    return './' + a.id + '/';
  }

  function iconNode(a) {
    const tile = el('span', { class: 'app-tile', style: 'background:' + (a.theme || '#0b6b3a') });
    if (a.icon) {
      tile.appendChild(el('img', { src: a.icon, alt: '', loading: 'lazy' }));
    } else {
      tile.textContent = (a.short || a.name || '?').slice(0, 1).toUpperCase();
    }
    return tile;
  }

  if (APPS.length === 0) {
    const iconsRoot = document.getElementById('icons');
    if (iconsRoot) {
      iconsRoot.appendChild(el('p', { text: 'No apps found. Rebuild the site with npm run pages:build.' }));
    }
    return;
  }

  // Smooth scroll navigation buttons
  document.querySelectorAll('[data-scroll]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.querySelector(btn.getAttribute('data-scroll'));
      if (target) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  });

  // Live Accra clock
  const clockEl = document.getElementById('clock');
  const clockFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Accra',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  });
  function updateClock() {
    if (clockEl) clockEl.textContent = clockFmt.format(new Date()) + ' GMT';
  }
  updateClock();
  setInterval(updateClock, 30000);

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  // Hero spotlight rotation + hotspot card
  const heroIframe = document.getElementById('hero-iframe');
  const heroBadge = document.getElementById('hero-badge');
  const heroCategory = document.getElementById('hero-category');
  const heroAppName = document.getElementById('hero-app-name');
  const heroAppDesc = document.getElementById('hero-app-desc');
  const heroHotspot = document.getElementById('hero-hotspot');
  const hotspotDot = document.getElementById('hotspot-dot');
  const heroPauseBtn = document.getElementById('hero-pause');
  const heroNextBtn = document.getElementById('hero-next');
  const heroOpenBtn = document.getElementById('hero-open-btn');
  const heroInstallBtn = document.getElementById('hero-install-btn');

  let heroIndex = 0;
  let heroPaused = reducedMotion;
  let heroIframeLoaded = false;

  function renderHero(loadFrame) {
    const app = APPS[heroIndex];
    if (heroBadge) {
      heroBadge.textContent = app.num;
      heroBadge.style.background = app.theme || '#006B3F';
    }
    if (heroCategory) heroCategory.textContent = app.category;
    if (heroAppName) heroAppName.textContent = app.name;
    if (heroAppDesc) heroAppDesc.textContent = app.description || 'Live Ghana PWA — click to open in a window.';
    if (heroIframe && (loadFrame || heroIframeLoaded)) {
      heroIframe.src = appUrl(app);
      heroIframe.title = app.name + ' preview';
      heroIframeLoaded = true;
    }
  }

  renderHero(false);
  requestAnimationFrame(() => {
    setTimeout(() => renderHero(true), 120);
  });

  if (heroHotspot && hotspotDot) {
    if (isTouch) {
      heroHotspot.classList.add('open');
      hotspotDot.setAttribute('aria-expanded', 'true');
    }
    hotspotDot.addEventListener('click', () => {
      const open = heroHotspot.classList.toggle('open');
      hotspotDot.setAttribute('aria-expanded', String(open));
    });
  }

  if (heroPauseBtn) {
    if (heroPaused) {
      heroPauseBtn.textContent = 'Play';
      heroPauseBtn.setAttribute('aria-pressed', 'true');
    }
    heroPauseBtn.addEventListener('click', () => {
      heroPaused = !heroPaused;
      heroPauseBtn.textContent = heroPaused ? 'Play' : 'Pause';
      heroPauseBtn.setAttribute('aria-pressed', String(heroPaused));
    });
  }

  if (heroNextBtn) {
    heroNextBtn.addEventListener('click', () => {
      heroIndex = (heroIndex + 1) % APPS.length;
      renderHero(true);
    });
  }

  if (heroOpenBtn) {
    heroOpenBtn.addEventListener('click', () => {
      const app = APPS[heroIndex];
      document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      openWindow(app);
    });
  }

  if (heroInstallBtn) {
    heroInstallBtn.addEventListener('click', () => openModal('install', APPS[heroIndex]));
  }

  if (!reducedMotion) {
    setInterval(() => {
      if (!heroPaused && !document.hidden) {
        heroIndex = (heroIndex + 1) % APPS.length;
        renderHero(true);
      }
    }, 8000);
  }

  // Category chips
  const categories = ['All', ...new Set(APPS.map((a) => a.category))];
  let activeCategory = 'All';
  const chipsRoot = document.getElementById('chips');

  function applyFilter() {
    document.querySelectorAll('.app-icon-btn').forEach((btn) => {
      btn.hidden = activeCategory !== 'All' && btn.dataset.category !== activeCategory;
    });
    document.querySelectorAll('.gallery-tile').forEach((tile) => {
      tile.hidden = activeCategory !== 'All' && tile.dataset.category !== activeCategory;
    });
    document.querySelectorAll('.chip').forEach((c) => {
      const on = c.dataset.category === activeCategory;
      c.classList.toggle('active', on);
      c.setAttribute('aria-selected', String(on));
    });
  }

  if (chipsRoot) {
    for (const cat of categories) {
      const chip = el('button', {
        type: 'button',
        class: 'chip' + (cat === 'All' ? ' active' : ''),
        role: 'tab',
        'aria-selected': cat === 'All' ? 'true' : 'false',
        'data-category': cat,
        text: cat,
        onclick: () => {
          activeCategory = cat;
          applyFilter();
        },
      });
      chipsRoot.appendChild(chip);
    }
  }

  // Window manager
  const desktopEl = document.getElementById('desktop');
  const windowsRoot = document.getElementById('windows');
  const dockRoot = document.getElementById('dock');
  const openWindows = new Map(); // id -> { app, el, x, y, minimized, maximized, mode }
  let zTop = 30;
  let focusedId = null;

  function focusWindow(id) {
    const entry = openWindows.get(id);
    if (!entry) return;
    zTop += 1;
    entry.el.style.zIndex = String(zTop);
    entry.minimized = false;
    entry.el.classList.remove('minimized');
    focusedId = id;
    openWindows.forEach((w, wid) => {
      w.el.classList.toggle('focused', wid === id);
    });
    renderDock();
  }

  function closeWindow(id) {
    const entry = openWindows.get(id);
    if (!entry) return;
    entry.el.remove();
    openWindows.delete(id);
    if (focusedId === id) {
      const remaining = [...openWindows.keys()];
      focusedId = remaining.length ? remaining[remaining.length - 1] : null;
      if (focusedId) focusWindow(focusedId);
    }
    renderDock();
  }

  function minimizeWindow(id) {
    const entry = openWindows.get(id);
    if (!entry) return;
    entry.minimized = true;
    entry.el.classList.add('minimized');
    if (focusedId === id) focusedId = null;
    renderDock();
  }

  function openWindow(app) {
    if (!windowsRoot || !app) return;
    if (openWindows.has(app.id)) {
      focusWindow(app.id);
      return;
    }
    if (openWindows.size >= MAX_WINDOWS) {
      showToast('6 windows are open — close one first before launching another app.');
      return;
    }

    const offset = openWindows.size * 28;
    const startX = Math.min(offset, Math.max(0, desktopEl.clientWidth - 420));
    const startY = offset;

    const frame = el('iframe', {
      class: 'win-frame',
      src: appUrl(app),
      title: app.name,
      allow: 'geolocation; clipboard-write',
      loading: 'lazy',
    });

    const modes = ['phone', 'tablet', 'desktop'];
    const modeBtns = {};
    const entry = { app, el: null, x: startX, y: startY, minimized: false, maximized: false, mode: 'phone' };

    function setMode(mode) {
      entry.mode = mode;
      winEl.setAttribute('data-mode', mode);
      winEl.classList.remove('maximized');
      entry.maximized = false;
      for (const m of modes) modeBtns[m].classList.toggle('active', m === mode);
      winEl.style.transform = `translate(${entry.x}px, ${entry.y}px)`;
    }

    for (const m of modes) {
      modeBtns[m] = el('button', {
        type: 'button',
        class: 'win-btn' + (m === 'phone' ? ' active' : ''),
        text: m[0].toUpperCase() + m.slice(1),
        onclick: (e) => {
          e.stopPropagation();
          setMode(m);
        },
      });
    }

    const titlebar = el('div', { class: 'win-titlebar' }, [
      el('div', { class: 'win-left' }, [
        el('div', { class: 'traffic' }, [
          el('button', {
            type: 'button',
            class: 'tl-btn tl-close',
            'aria-label': 'Close ' + app.name,
            onclick: (e) => { e.stopPropagation(); closeWindow(app.id); },
          }),
          el('button', {
            type: 'button',
            class: 'tl-btn tl-min',
            'aria-label': 'Minimize ' + app.name,
            onclick: (e) => { e.stopPropagation(); minimizeWindow(app.id); },
          }),
          el('button', {
            type: 'button',
            class: 'tl-btn tl-max',
            'aria-label': 'Maximize ' + app.name,
            onclick: (e) => {
              e.stopPropagation();
              entry.maximized = !entry.maximized;
              winEl.classList.toggle('maximized', entry.maximized);
              focusWindow(app.id);
            },
          }),
        ]),
        el('span', { class: 'win-title' }, [iconNode(app), el('span', { text: app.short || app.name })]),
      ]),
      el('div', { class: 'win-controls' }, [
        el('span', { class: 'win-device-toggle' }, [modeBtns.phone, modeBtns.tablet, modeBtns.desktop]),
        el('button', {
          type: 'button',
          class: 'win-btn',
          title: 'Reload app',
          'aria-label': 'Reload ' + app.name,
          text: '⟳',
          onclick: (e) => {
            e.stopPropagation();
            frame.src = appUrl(app);
          },
        }),
        el('a', {
          class: 'win-btn',
          href: appUrl(app),
          target: '_blank',
          rel: 'noopener',
          title: 'Open full screen',
          text: 'Open full screen ↗',
          onclick: (e) => e.stopPropagation(),
        }),
        el('button', {
          type: 'button',
          class: 'win-btn',
          text: 'Install',
          onclick: (e) => {
            e.stopPropagation();
            openModal('install', app);
          },
        }),
      ]),
    ]);

    const winEl = el('section', {
      class: 'app-window',
      'data-app-id': app.id,
      'data-mode': 'phone',
      role: 'region',
      'aria-label': app.name + ' window',
      style: `transform: translate(${startX}px, ${startY}px);`,
      onmousedown: () => focusWindow(app.id),
    }, [
      titlebar,
      el('div', { class: 'win-body' }, [frame]),
    ]);

    // Drag by titlebar via pointer events
    titlebar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a') || entry.maximized || window.innerWidth <= 767) return;
      focusWindow(app.id);
      const originX = e.clientX;
      const originY = e.clientY;
      const baseX = entry.x;
      const baseY = entry.y;
      titlebar.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');

      const onMove = (mv) => {
        const maxX = Math.max(0, desktopEl.clientWidth - winEl.offsetWidth - 16);
        const maxY = Math.max(0, desktopEl.clientHeight - 160);
        entry.x = Math.min(maxX, Math.max(-40, baseX + (mv.clientX - originX)));
        entry.y = Math.min(maxY, Math.max(0, baseY + (mv.clientY - originY)));
        winEl.style.transform = `translate(${entry.x}px, ${entry.y}px)`;
      };

      const onUp = () => {
        document.body.classList.remove('dragging');
        titlebar.removeEventListener('pointermove', onMove);
        titlebar.removeEventListener('pointerup', onUp);
        titlebar.removeEventListener('pointercancel', onUp);
      };

      titlebar.addEventListener('pointermove', onMove);
      titlebar.addEventListener('pointerup', onUp);
      titlebar.addEventListener('pointercancel', onUp);
    });

    entry.el = winEl;
    openWindows.set(app.id, entry);
    windowsRoot.appendChild(winEl);
    focusWindow(app.id);
  }

  // Desktop icons
  const iconsRoot = document.getElementById('icons');
  if (iconsRoot) {
    for (const app of APPS) {
      iconsRoot.appendChild(
        el('button', {
          type: 'button',
          class: 'app-icon-btn',
          'data-app-id': app.id,
          'data-category': app.category,
          title: app.name + (app.description ? ' — ' + app.description : ''),
          onclick: () => openWindow(app),
        }, [
          iconNode(app),
          el('span', { class: 'app-icon-label', text: app.short || app.name }),
        ])
      );
    }
  }

  // Dock: pinned apps + any additional open/minimized windows
  function renderDock() {
    if (!dockRoot) return;
    dockRoot.textContent = '';
    const seen = new Set();
    const list = [];
    for (const num of PINNED_NUMS) {
      const a = APPS.find((x) => x.num === num);
      if (a && !seen.has(a.id)) {
        seen.add(a.id);
        list.push(a);
      }
    }
    openWindows.forEach((w) => {
      if (!seen.has(w.app.id)) {
        seen.add(w.app.id);
        list.push(w.app);
      }
    });
    for (const app of list) {
      const isOpen = openWindows.has(app.id);
      dockRoot.appendChild(
        el('button', {
          type: 'button',
          class: 'dock-item',
          title: app.name,
          'aria-label': (isOpen ? 'Focus ' : 'Open ') + app.name,
          onclick: () => {
            document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
            openWindow(app);
          },
        }, [iconNode(app), isOpen ? el('span', { class: 'dock-dot', 'aria-hidden': 'true' }) : null])
      );
    }
  }
  renderDock();

  // Command palette
  const paletteEl = document.getElementById('palette');
  const paletteInput = document.getElementById('palette-input');
  const paletteList = document.getElementById('palette-list');
  const searchBtn = document.getElementById('search-btn');
  let paletteItems = [];
  let paletteIdx = 0;

  function renderPalette() {
    if (!paletteList || !paletteInput) return;
    const q = paletteInput.value.trim().toLowerCase();
    paletteItems = APPS.filter((a) => {
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.short.toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
    paletteIdx = Math.min(paletteIdx, Math.max(0, paletteItems.length - 1));
    paletteList.textContent = '';
    if (!paletteItems.length) {
      paletteList.appendChild(el('p', { style: 'padding:12px;color:#9aa6b8;margin:0;', text: 'No matching apps.' }));
      return;
    }
    paletteItems.forEach((app, i) => {
      paletteList.appendChild(
        el('button', {
          type: 'button',
          role: 'option',
          'aria-selected': String(i === paletteIdx),
          class: 'palette-item' + (i === paletteIdx ? ' selected' : ''),
          onclick: () => {
            closePalette();
            document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
            openWindow(app);
          },
        }, [
          iconNode(app),
          el('span', null, [
            el('strong', { text: app.name }),
            el('small', { text: app.category + (app.description ? ' · ' + app.description : '') }),
          ]),
        ])
      );
    });
  }

  function openPalette() {
    if (!paletteEl || !paletteInput) return;
    paletteEl.hidden = false;
    paletteInput.value = '';
    paletteIdx = 0;
    renderPalette();
    paletteInput.focus();
  }

  function closePalette() {
    if (paletteEl) paletteEl.hidden = true;
  }

  if (searchBtn) searchBtn.addEventListener('click', openPalette);
  if (paletteInput) {
    paletteInput.addEventListener('input', () => {
      paletteIdx = 0;
      renderPalette();
    });
    paletteInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        paletteIdx = (paletteIdx + 1) % Math.max(1, paletteItems.length);
        renderPalette();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        paletteIdx = (paletteIdx - 1 + Math.max(1, paletteItems.length)) % Math.max(1, paletteItems.length);
        renderPalette();
      } else if (e.key === 'Enter' && paletteItems[paletteIdx]) {
        e.preventDefault();
        const chosen = paletteItems[paletteIdx];
        closePalette();
        document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        openWindow(chosen);
      }
    });
  }
  document.querySelectorAll('[data-close-palette]').forEach((n) => n.addEventListener('click', closePalette));

  // Modals
  const modalEl = document.getElementById('modal');
  const modalBody = document.getElementById('modal-body');

  function openModal(type, app) {
    if (!modalEl || !modalBody) return;
    modalBody.textContent = '';

    if (type === 'install') {
      const target = app || APPS[0];
      modalBody.appendChild(el('h3', { id: 'modal-title', text: 'Install ' + target.name }));
      modalBody.appendChild(
        el('p', {
          text: 'Installing must happen on the app’s own page, so open it full screen first before adding it to your home screen.',
        })
      );
      modalBody.appendChild(
        el('ul', null, [
          el('li', null, [el('strong', { text: 'Android Chrome: ' }), 'Tap ⋮ → Install app / Add to Home screen.']),
          el('li', null, [el('strong', { text: 'iPhone Safari: ' }), 'Tap Share → Add to Home Screen.']),
          el('li', null, [el('strong', { text: 'Desktop Chrome / Edge: ' }), 'Click the install icon in the address bar.']),
        ])
      );
      modalBody.appendChild(
        el('div', { style: 'margin-top:16px;' }, [
          el('a', {
            class: 'btn btn-gold',
            href: appUrl(target),
            target: '_blank',
            rel: 'noopener',
            text: 'Open app to install ↗',
          }),
        ])
      );
    } else if (type === 'whats-inside') {
      modalBody.appendChild(el('h3', { id: 'modal-title', text: 'All 20 Ghana Apps' }));
      modalBody.appendChild(el('p', { text: 'Click any app to launch it directly in a window on the desktop.' }));
      for (const cat of categories.slice(1)) {
        const groupApps = APPS.filter((a) => a.category === cat);
        modalBody.appendChild(
          el('div', { class: 'modal-group' }, [
            el('h4', { text: cat }),
            el(
              'div',
              { class: 'modal-app-list' },
              groupApps.map((a) =>
                el('button', {
                  type: 'button',
                  class: 'btn btn-ghost',
                  text: a.num + ' · ' + (a.short || a.name),
                  onclick: () => {
                    closeModal();
                    document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                    openWindow(a);
                  },
                })
              )
            ),
          ])
        );
      }
    } else if (type === 'privacy') {
      modalBody.appendChild(el('h3', { id: 'modal-title', text: 'Privacy & Data Protection (Act 843)' }));
      modalBody.appendChild(
        el('ul', null, [
          el('li', { text: 'Live data is stored in Firebase project ghana-apps-suite-gh (free Spark tier, eur3).' }),
          el('li', { text: 'Unified Firestore security rules isolate each user’s and organization’s records across all 136 collections.' }),
          el('li', { text: 'AI proxy and Cloud Storage features are off by default (zero paid Blaze billing).' }),
          el('li', { text: 'No private keys or secrets are embedded in the browser beyond the public Firebase web config.' }),
        ])
      );
    }

    modalEl.hidden = false;
  }

  function closeModal() {
    if (modalEl) modalEl.hidden = true;
  }

  document.querySelectorAll('[data-modal]').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.getAttribute('data-modal')));
  });
  document.querySelectorAll('[data-close-modal]').forEach((n) => n.addEventListener('click', closeModal));

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const inInput = ['INPUT', 'TEXTAREA'].includes((e.target && e.target.tagName) || '');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (paletteEl && !paletteEl.hidden) closePalette();
      else openPalette();
      return;
    }
    if (e.key === '/' && !inInput && (!modalEl || modalEl.hidden)) {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === 'Escape') {
      if (modalEl && !modalEl.hidden) closeModal();
      else if (paletteEl && !paletteEl.hidden) closePalette();
      else if (focusedId) closeWindow(focusedId);
    }
  });

  // Gallery with lazy IntersectionObserver queue (max 4 concurrent loads)
  const galleryGrid = document.getElementById('gallery-grid');
  const queue = [];
  let inFlight = 0;

  function pumpQueue() {
    while (inFlight < MAX_CONCURRENT_GALLERY && queue.length > 0) {
      const item = queue.shift();
      if (!item || item.iframe.getAttribute('src')) continue;
      inFlight += 1;
      const done = () => {
        inFlight = Math.max(0, inFlight - 1);
        item.placeholder.hidden = true;
        pumpQueue();
      };
      item.iframe.addEventListener('load', done, { once: true });
      item.iframe.addEventListener('error', done, { once: true });
      setTimeout(done, 8000);
      item.iframe.src = item.iframe.dataset.src;
    }
  }

  if (galleryGrid) {
    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              for (const ent of entries) {
                if (!ent.isIntersecting) continue;
                const iframe = ent.target.querySelector('iframe');
                const placeholder = ent.target.querySelector('.gallery-placeholder');
                if (iframe && !iframe.getAttribute('src')) {
                  queue.push({ iframe, placeholder });
                  pumpQueue();
                }
                observer.unobserve(ent.target);
              }
            },
            { rootMargin: '200px' }
          )
        : null;

    for (const app of APPS) {
      const iframe = el('iframe', { 'data-src': appUrl(app), title: app.name + ' gallery preview', loading: 'lazy' });
      const placeholder = el('div', { class: 'gallery-placeholder', text: 'Loading preview…' });
      const tile = el('article', { class: 'gallery-tile', 'data-category': app.category }, [
        el('div', { class: 'gallery-preview' }, [placeholder, iframe]),
        el('div', { class: 'gallery-meta' }, [
          el('div', null, [
            el('strong', { text: app.short || app.name }),
            el('small', { text: app.category }),
          ]),
          el('button', {
            type: 'button',
            class: 'btn btn-ghost',
            text: 'Open',
            onclick: () => {
              document.getElementById('desktop').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
              openWindow(app);
            },
          }),
        ]),
      ]);
      galleryGrid.appendChild(tile);
      if (observer) observer.observe(tile);
    }
  }
})();
