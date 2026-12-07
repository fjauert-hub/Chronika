'use strict';
/* Chronika – interaktive Zeitleiste
   Zoomen: zwei Finger, Trackpad (Zusammenziehen), ⌥/⌘ + Mausrad, Doppeltippen, Tasten + / −
   Verschieben: wischen / ziehen, Trackpad seitlich, Pfeiltasten. Senkrecht wird normal gescrollt. */
const TL = (() => {
  let root, axis, scroller, content, bg, empty;
  const V = { a0: -4200, ppy: 0.2 };
  let L = { nodes: [], rows: [], height: 0 }, layoutPpy = 0;
  const els = new Map();       /* Schlüssel → Element */
  let raf = 0, settleT = 0, anim = 0, inertia = 0;
  let sel = null, hl = null;
  const OPT_KEY = 'ch.tl';
  const opt = Object.assign({ show: { epoch: true, period: true, event: true, person: true }, collapsed: {} }, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY) || '{}'); } catch (e) { return {}; } })());
  const saveOpt = () => { try { localStorage.setItem(OPT_KEY, JSON.stringify(opt)); } catch (e) { /* privat */ } };

  const W = () => scroller ? scroller.clientWidth : 800;
  const X = a => (a - V.a0) * V.ppy;
  const narrow = () => W() < 600;
  /* sichtbare Breite: auf iPad/Mac verdeckt der Inspektor rechts einen Teil */
  const visW = () => { const d = document.getElementById('detail'); return d && !d.hidden && typeof UI !== 'undefined' && UI.sel && innerWidth >= 760 ? Math.max(200, W() - d.getBoundingClientRect().width - 30) : W(); };

  function mount(el) {
    root = el;
    root.innerHTML = '<div class="tl-axis"></div><div class="tl-scroll"><div class="tl-bg"></div><div class="tl-content"></div></div>' +
      '<div class="tl-empty" hidden></div>' +
      '<div class="tl-tools glass"><button data-tl="out" aria-label="Herauszoomen">' + Icons.svg('minus') + '</button>' +
      '<button data-tl="in" aria-label="Hineinzoomen">' + Icons.svg('plus') + '</button>' +
      '<button data-tl="fit" aria-label="Alles zeigen">' + Icons.svg('expand') + '</button>' +
      '<button data-tl="filter" aria-label="Anzeige">' + Icons.svg('layers') + '</button></div>';
    axis = root.querySelector('.tl-axis'); scroller = root.querySelector('.tl-scroll');
    content = root.querySelector('.tl-content'); bg = root.querySelector('.tl-bg'); empty = root.querySelector('.tl-empty');
    try { const v = JSON.parse(localStorage.getItem('ch.view') || 'null'); if (v && isFinite(v.a0) && v.ppy > 0) Object.assign(V, v); else fitNow(); } catch (e) { fitNow(); }
    bindGestures();
    root.querySelector('.tl-tools').addEventListener('click', e => {
      const b = e.target.closest('[data-tl]'); if (!b) return;
      const t = b.dataset.tl;
      if (t === 'in') zoomBy(1.8, W() / 2, true);
      else if (t === 'out') zoomBy(1 / 1.8, W() / 2, true);
      else if (t === 'fit') fit(true);
      else if (t === 'filter' && typeof openFilter === 'function') openFilter();
    });
    new ResizeObserver(() => { clampView(); relayout(); }).observe(scroller);
    relayout();
  }

  /* ---------- Maßstab ---------- */
  function limits() {
    const ex = extent(), spanY = Math.max(50, ex.hi - ex.lo);
    return { min: Math.max(0.005, W() / (spanY * 1.6 + 100)), max: 400, ex, spanY };
  }
  function clampView() {
    const l = limits();
    V.ppy = Math.min(l.max, Math.max(l.min, V.ppy));
    const vis = W() / V.ppy, pad = Math.max(l.spanY * 0.25, vis * 0.5);
    V.a0 = Math.min(l.ex.hi + pad - vis, Math.max(l.ex.lo - pad, V.a0));
    if (l.ex.hi + pad - vis < l.ex.lo - pad) V.a0 = (l.ex.lo + l.ex.hi) / 2 - vis / 2;
  }
  function fitNow() {
    const ex = extent(), s = Math.max(20, ex.hi - ex.lo);
    V.ppy = W() / (s * 1.12); V.a0 = ex.lo - s * 0.06;
  }
  function fit(animated) {
    const ex = extent(), s = Math.max(20, ex.hi - ex.lo);
    goTo(ex.lo - s * 0.06, W() / (s * 1.12), animated);
  }
  function zoomAt(px, ppy) {
    const a = V.a0 + px / V.ppy;
    V.ppy = ppy; clampView();
    V.a0 = a - px / V.ppy; clampView();
    draw(); settle();
  }
  function zoomBy(f, px, animated) {
    if (!animated) return zoomAt(px, V.ppy * f);
    const a = V.a0 + px / V.ppy, p = V.ppy * f;
    goTo(a - px / p, p, true);
  }
  function goTo(a0, ppy, animated) {
    cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
    if (!animated || matchMedia('(prefers-reduced-motion: reduce)').matches) { V.a0 = a0; V.ppy = ppy; clampView(); draw(); settle(); return; }
    const s = { a0: V.a0, ppy: V.ppy, c: V.a0 + W() / 2 / V.ppy }, l = limits();
    ppy = Math.min(l.max, Math.max(l.min, ppy));
    const tc = a0 + W() / 2 / ppy, t0 = performance.now(), dur = 460;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      V.ppy = Math.exp(Math.log(s.ppy) + (Math.log(ppy) - Math.log(s.ppy)) * e);
      const c = s.c + (tc - s.c) * e;
      V.a0 = c - W() / 2 / V.ppy;
      draw();
      if (k < 1) anim = requestAnimationFrame(step); else { clampView(); draw(); settle(0); }
    };
    anim = requestAnimationFrame(step);
  }
  function settle(ms) {
    clearTimeout(settleT);
    settleT = setTimeout(() => {
      if (!layoutPpy || Math.abs(Math.log(V.ppy / layoutPpy)) > 0.03) relayout(true);
      try { localStorage.setItem('ch.view', JSON.stringify({ a0: V.a0, ppy: V.ppy })); } catch (e) { /* privat */ }
    }, ms === undefined ? 160 : ms);
  }

  /* ---------- Aufbauen ---------- */
  const keyOf = n => n.it ? n.it.id : n.key;
  function clusterLabel(items) {
    const t = {}; items.forEach(i => { t[i.type] = (t[i.type] || 0) + 1; });
    const ks = Object.keys(t);
    if (ks.length === 1) return items.length + ' ' + (items.length === 1 ? TYPES[ks[0]].one : TYPES[ks[0]].many);
    return items.length + ' Einträge';
  }
  function relayout(smooth) {
    if (!content) return;
    layoutPpy = V.ppy;
    L = layout(V.ppy, { maxLanes: narrow() ? 6 : 8, show: opt.show, collapsed: opt.collapsed });
    content.classList.toggle('smooth', !!smooth);
    const keep = new Set();
    L.nodes.forEach(n => {
      const k = keyOf(n); keep.add(k);
      let el = els.get(k);
      let html, cls;
      if (n.kind === 'cluster') {
        cls = 'tn cl'; html = '<span class="lbl">' + esc(clusterLabel(n.items)) + '</span>';
      } else if (n.kind === 'density') {
        cls = 'tn dn c-' + (n.items[0].color || 'gray'); html = '';
      } else {
        const it = n.it;
        cls = 'tn ' + (n.kind === 'epoch' ? 'ep' : n.kind === 'point' ? 'pt' : 'bar') + ' c-' + (it.color || TYPES[it.type].color) + (n.inside ? '' : ' out') + ' t-' + it.type;
        html = (n.kind === 'point' ? '<i class="dot"></i><i class="wh"></i>' : '') + '<span class="lbl">' + esc(it.title || 'Ohne Titel') + '</span>';
      }
      if (!el) { el = document.createElement('div'); content.appendChild(el); els.set(k, el); el._new = true; }
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
      el.className = cls + (sel && n.it && n.it.id === sel ? ' sel' : '') + (hl && n.it && hl.has(n.it.id) ? ' hl' : '');
      el._n = n;
      if (n.it) { el.dataset.id = n.it.id; el.title = (n.it.title || '') + ' · ' + fmtSpan(n.it); } else { delete el.dataset.id; el.title = n.items.map(i => i.title).slice(0, 12).join(', '); }
      el.style.top = n.y + 'px'; el.style.height = n.h + 'px';
      if (el._new) { el._new = false; el.classList.add('appear'); }
    });
    L.rows.filter(r => r.kind === 'head').forEach(r => {
      const k = 'head|' + r.name; keep.add(k);
      let el = els.get(k);
      if (!el) { el = document.createElement('button'); content.appendChild(el); els.set(k, el); }
      const html = Icons.svg('chevDown') + '<span>' + esc(r.name) + '</span><small>' + r.n + '</small>';
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
      el.className = 'gh' + (r.collapsed ? ' closed' : '');
      el.dataset.group = r.name; el._n = null; el.style.top = r.y + 'px';
    });
    els.forEach((el, k) => { if (!keep.has(k)) { el.remove(); els.delete(k); } });
    content.style.height = L.height + 'px';
    const has = all().length > 0;
    empty.hidden = has;
    if (!has && typeof emptyHtml === 'function') empty.innerHTML = emptyHtml();
    /* sofort zeichnen: senkrechte und waagerechte Lage passen im selben Bild zusammen */
    cancelAnimationFrame(raf); drawNow();
    if (smooth) setTimeout(() => content.classList.remove('smooth'), 320);
  }

  /* ---------- Zeichnen (jedes Bild) ---------- */
  const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  function ticks() {
    const step = STEPS.find(s => s * V.ppy >= (narrow() ? 64 : 84)) || 5000;
    const aL = V.a0, aR = V.a0 + W() / V.ppy;
    const hL = Math.floor(toH(Math.floor(aL)) / step) * step - step, hR = toH(Math.ceil(aR)) + step;
    const out = [];
    for (let h = hL; h <= hR; h += step) {
      const a = h === 0 ? 1 : toA(h);
      if (a < aL - step || a > aR + step) continue;
      out.push({ a, label: h < 0 ? (-h) + ' v. Chr.' : h === 0 ? 'Zeitenwende' : h + ' n. Chr.' });
    }
    return out;
  }
  let tickEls = [], gridEls = [];
  function drawAxis() {
    const t = ticks();
    while (tickEls.length < t.length) { const e = document.createElement('span'); axis.appendChild(e); tickEls.push(e); const g = document.createElement('i'); bg.appendChild(g); gridEls.push(g); }
    tickEls.forEach((e, i) => {
      const g = gridEls[i];
      if (i >= t.length) { e.style.display = 'none'; g.style.display = 'none'; return; }
      const x = X(t[i].a);
      e.style.display = ''; g.style.display = '';
      if (e.textContent !== t[i].label) e.textContent = t[i].label;
      e.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
      g.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    });
  }
  let epBg = new Map();
  function drawEpochBg() {
    const keep = new Set();
    L.nodes.forEach(n => {
      if (n.kind !== 'epoch') return;
      keep.add(n.it.id);
      let e = epBg.get(n.it.id);
      if (!e) { e = document.createElement('b'); bg.appendChild(e); epBg.set(n.it.id, e); }
      e.className = 'eb c-' + (n.it.color || 'indigo');
      const x0 = X(n.sp.s.a), x1 = X((n.sp.e || n.sp.s).a + 1);
      e.style.transform = 'translateX(' + x0.toFixed(1) + 'px)';
      e.style.width = Math.max(1, x1 - x0).toFixed(1) + 'px';
    });
    epBg.forEach((e, k) => { if (!keep.has(k)) { e.remove(); epBg.delete(k); } });
  }
  function draw() {
    if (!content) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(drawNow);
  }
  function drawNow() {
    const w = W();
    drawAxis(); drawEpochBg();
    bg.style.height = Math.max(L.height, scroller.clientHeight) + 'px';
    els.forEach(el => {
      const n = el._n; if (!n) return;
      let x0, x1;
      if (n.kind === 'cluster' || n.kind === 'density') { x0 = X(n.a0); x1 = Math.max(X(n.a1), x0 + (n.kind === 'cluster' ? 8 : 3)); }
      else if (n.kind === 'point') {
        const c = X(n.sp.s.a + 0.5);
        const wh = n.sp.s.pm ? (n.sp.s.hi - n.sp.s.lo) * V.ppy : 0;
        el.style.transform = 'translateX(' + (c - 6).toFixed(1) + 'px)';
        el.style.setProperty('--wh', wh.toFixed(1) + 'px');
        el.classList.toggle('gone', c < -300 || c > w + 50);
        return;
      } else { x0 = X(n.sp.s.lo); x1 = X((n.sp.e || n.sp.s).hi + 1); }
      const width = Math.max(6, x1 - x0);
      el.classList.toggle('gone', x0 + width < -300 || x0 > w + 50);
      el.style.transform = 'translateX(' + x0.toFixed(1) + 'px)';
      el.style.width = width.toFixed(1) + 'px';
      if (n.sp) {
        /* unscharfe Ränder bei ungefähren Daten */
        const s = n.sp.s, e = n.sp.e || n.sp.s;
        let fl = (s.hi - s.lo) * V.ppy, fr = (e.hi - e.lo) * V.ppy;
        if (s.ca && !s.pm) fl = Math.min(28, width * 0.18);
        if (e.ca && !e.pm) fr = Math.min(28, width * 0.18);
        fl = Math.min(fl, width * 0.45); fr = Math.min(fr, width * 0.45);
        if (e.open) fr = width * 0.7;   /* Tod unbekannt: läuft weich aus */
        el.style.setProperty('--fl', fl.toFixed(1) + 'px'); el.style.setProperty('--fr', fr.toFixed(1) + 'px');
        el.classList.toggle('fz', fl > 0.5 || fr > 0.5);
        /* Beschriftung bleibt sichtbar, wenn der Balken links aus dem Bild läuft */
        if (n.inside) {
          const lw = labelW(n.it);
          const shift = Math.max(0, Math.min(-x0 + 4, width - lw - 2));
          el.style.setProperty('--ls', shift.toFixed(1) + 'px');
        } else el.style.setProperty('--ls', '0px');
      }
    });
  }

  /* ---------- Gesten ---------- */
  function bindGestures() {
    const ptrs = new Map();
    let pan = null, pinch = null, moved = false, vel = 0, lastT = 0, lastX = 0, tapT = 0, tapX = 0;
    const local = e => e.clientX - scroller.getBoundingClientRect().left;

    scroller.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) {
        moved = false;
        pan = { x0: e.clientX, y0: e.clientY, a0: V.a0, st: scroller.scrollTop, mouse: e.pointerType === 'mouse', axis: null };
        lastT = performance.now(); lastX = e.clientX; vel = 0;
        pan.id = e.pointerId;
      } else if (ptrs.size === 2) {
        const [p, q] = [...ptrs.values()];
        pinch = { d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, ppy0: V.ppy, mid: (p.x + q.x) / 2, a: V.a0 + ((p.x + q.x) / 2 - scroller.getBoundingClientRect().left) / V.ppy };
        pan = null; moved = true;
      }
    });
    scroller.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size >= 2) {
        const [p, q] = [...ptrs.values()];
        const d = Math.hypot(p.x - q.x, p.y - q.y) || 1, mid = (p.x + q.x) / 2 - scroller.getBoundingClientRect().left;
        V.ppy = pinch.ppy0 * d / pinch.d0; clampView();
        V.a0 = pinch.a - mid / V.ppy; clampView();
        draw(); settle(220);
        return;
      }
      if (!pan) return;
      const dx = e.clientX - pan.x0, dy = e.clientY - pan.y0;
      if (!pan.axis) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        pan.axis = pan.mouse ? 'both' : (Math.abs(dx) > Math.abs(dy) ? 'x' : 'y');
        moved = true; root.classList.add('panning');
        /* Maus erst beim Ziehen festhalten – sonst landet ein einfacher Klick nicht beim Eintrag */
        if (pan.mouse) { try { scroller.setPointerCapture(pan.id); } catch (err) { /* egal */ } }
      }
      if (pan.axis === 'y') return;   /* senkrecht übernimmt der Browser */
      V.a0 = pan.a0 - dx / V.ppy; clampView();
      if (pan.mouse) scroller.scrollTop = pan.st - dy;
      const t = performance.now();
      if (t > lastT) { vel = 0.8 * ((e.clientX - lastX) / (t - lastT)) + 0.2 * vel; lastT = t; lastX = e.clientX; }
      draw();
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      root.classList.remove('panning');
      if (pinch) { if (ptrs.size < 2) { pinch = null; settle(120); } return; }
      if (pan && pan.axis && pan.axis !== 'y' && e.type === 'pointerup' && Math.abs(vel) > 0.15 && performance.now() - lastT < 80) {
        let v = vel, t0 = performance.now();
        const step = t => {
          const dt = t - t0; t0 = t;
          V.a0 -= v * dt / V.ppy; clampView(); draw();
          v *= Math.pow(0.994, dt);
          if (Math.abs(v) > 0.02) inertia = requestAnimationFrame(step); else settle();
        };
        inertia = requestAnimationFrame(step);
      } else if (pan && pan.axis) settle();
      pan = null;
    };
    scroller.addEventListener('pointerup', up);
    scroller.addEventListener('pointercancel', up);

    /* Tippen: Eintrag öffnen, Bündel aufzoomen, Gruppe ein-/ausklappen */
    scroller.addEventListener('click', e => {
      if (moved) { moved = false; return; }
      const tgt = (e.target === scroller || e.target === content) ? (document.elementFromPoint(e.clientX, e.clientY) || e.target) : e.target;
      const head = tgt.closest('.gh');
      if (head) { toggleGroup(head.dataset.group); return; }
      const el = tgt.closest('.tn');
      const now = Date.now(), x = local(e);
      if (!el) {
        if (now - tapT < 320 && Math.abs(x - tapX) < 30) { zoomBy(2, x, true); tapT = 0; return; }
        tapT = now; tapX = x;
        if (typeof onBackgroundTap === 'function') onBackgroundTap();
        return;
      }
      const n = el._n;
      if (!n) return;
      if (n.kind === 'cluster' || n.kind === 'density') {
        if (n.kind === 'density') { opt.collapsed[n.group] = false; saveOpt(); }
        const s = Math.max(4, n.a1 - n.a0);
        goTo(n.a0 - s * 0.15, W() / (s * 1.3), true);
        if (n.kind === 'density') relayout(true);
        return;
      }
      if (n.it && typeof openItem === 'function') openItem(n.it.id, 'timeline');
    });
    scroller.addEventListener('dblclick', e => { if (!e.target.closest('.tn, .gh')) e.preventDefault(); });

    scroller.addEventListener('wheel', e => {
      const x = local(e);
      if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
        const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomAt(x, V.ppy * Math.exp(-d * (e.ctrlKey ? 0.012 : 0.004)));
        return;
      }
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) > Math.abs(e.deltaY) * 0.6 || e.shiftKey) {
        e.preventDefault();
        cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
        V.a0 += (e.deltaMode === 1 ? dx * 16 : dx) / V.ppy; clampView(); draw(); settle();
      }
    }, { passive: false });
    /* Safari: eigenes Zoomen der Seite verhindern */
    ['gesturestart', 'gesturechange'].forEach(t => root.addEventListener(t, e => e.preventDefault()));
  }

  function key(e) {
    if (!root || root.hidden) return false;
    const w = W();
    if (e.key === '+' || e.key === '=') zoomBy(1.6, w / 2, true);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.6, w / 2, true);
    else if (e.key === '0') fit(true);
    else if (e.key === 'ArrowLeft') goTo(V.a0 - w * 0.3 / V.ppy, V.ppy, true);
    else if (e.key === 'ArrowRight') goTo(V.a0 + w * 0.3 / V.ppy, V.ppy, true);
    else return false;
    return true;
  }

  function toggleGroup(name) { opt.collapsed[name] = !opt.collapsed[name]; saveOpt(); relayout(true); }
  function setAllGroups(closed) {
    const names = new Set(all().filter(i => i.type !== 'epoch').map(groupOf));
    names.forEach(n => { opt.collapsed[n] = closed; }); saveOpt(); relayout(true);
  }

  /* Auswahl hervorheben: der Eintrag und alles, was mit ihm verbunden ist */
  function select(id) {
    sel = id || null;
    hl = null;
    const it = id && get(id);
    if (it) {
      hl = new Set([id]);
      relationsOf(it).forEach(r => hl.add(r.id));
      linksOf(it).forEach(o => hl.add(o.id));
    }
    if (content) content.classList.toggle('focus', !!hl && hl.size > 1);
    els.forEach(el => {
      const n = el._n; if (!n || !n.it) return;
      el.classList.toggle('sel', n.it.id === sel);
      el.classList.toggle('hl', !!hl && hl.has(n.it.id));
    });
  }
  function focus(id, keepZoom) {
    const it = get(id); if (!it) return;
    if (it.type !== 'epoch' && opt.collapsed[groupOf(it)]) { opt.collapsed[groupOf(it)] = false; saveOpt(); }
    if (opt.show[it.type] === false) { opt.show[it.type] = true; saveOpt(); }
    const sp = span(it);
    select(id);
    if (!sp) return;
    const a0 = sp.s.lo, a1 = (sp.e && !sp.point ? sp.e.hi : sp.s.hi) + 1, s = Math.max(1, a1 - a0);
    const vw = visW();
    let ppy = keepZoom ? V.ppy : Math.min(vw * 0.55 / s, Math.max(V.ppy, vw / 300));
    if (sp.point && !keepZoom) ppy = Math.max(V.ppy, vw / 200);
    const c = (a0 + a1) / 2;
    goTo(c - vw / 2 / ppy, ppy, true);
    setTimeout(() => {
      relayout(true);
      const el = els.get(id);
      if (el) {
        const top = el.offsetTop - scroller.clientHeight / 3;
        scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
      }
    }, 500);
  }
  function yearAtCenter() { return V.a0 + W() / 2 / V.ppy; }

  return { mount, relayout, draw, fit, focus, select, key, opt, saveOpt, setAllGroups, yearAtCenter, toggleGroup };
})();
