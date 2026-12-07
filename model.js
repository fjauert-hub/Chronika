'use strict';
/* Chronika – Datenmodell, Datumsrechnung und Aufteilung der Zeitleiste.

   Jahre: gespeichert als „historisches“ Jahr (-1000 = 1000 v. Chr., 30 = 30 n. Chr., es gibt kein Jahr 0).
   Gerechnet wird intern astronomisch (1 v. Chr. = 0, 2 v. Chr. = -1), damit Abstände über die Zeitenwende stimmen.

   Datumsangabe D:
     { k: 'abs', y, ca, pm }                 feste Jahreszahl, ca. = ungefähr, pm = ± Jahre
     { k: 'rel', ref, at, off, ca, pm }      off Jahre nach (+) / vor (−) Beginn/Ende eines anderen Eintrags
     { k: 'dur', off, ca, pm }               nur fürs Ende: off Jahre nach dem eigenen Beginn (Alter, Dauer)
     null                                    unbekannt */
const KEY = 'ch.data';
const TYPES = {
  epoch:  { one: 'Epoche', many: 'Epochen', color: 'indigo', icon: 'layers' },
  period: { one: 'Zeitabschnitt', many: 'Zeitabschnitte', color: 'teal', icon: 'bars' },
  event:  { one: 'Ereignis', many: 'Ereignisse', color: 'orange', icon: 'flag' },
  person: { one: 'Person', many: 'Personen', color: 'blue', icon: 'person' }
};
const COLORS = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'brown', 'gray'];
const REL = {
  vater: { label: 'Vater', inv: 'kind' }, mutter: { label: 'Mutter', inv: 'kind' }, kind: { label: 'Kind', inv: 'eltern' },
  eltern: { label: 'Elternteil', inv: 'kind' }, ehe: { label: 'Ehepartner', inv: 'ehe' }, geschwister: { label: 'Geschwister', inv: 'geschwister' },
  vorgaenger: { label: 'Vorgänger', inv: 'nachfolger' }, nachfolger: { label: 'Nachfolger', inv: 'vorgaenger' },
  lehrer: { label: 'Lehrer / Mentor', inv: 'schueler' }, schueler: { label: 'Schüler', inv: 'lehrer' },
  verwandt: { label: 'Verwandt', inv: 'verwandt' }, begegnung: { label: 'Begegnung', inv: 'begegnung' }
};
const REL_ORDER = ['vater', 'mutter', 'eltern', 'ehe', 'kind', 'geschwister', 'vorgaenger', 'nachfolger', 'lehrer', 'schueler', 'verwandt', 'begegnung'];
const SECTION_IDEAS = ['Herkunft & Familie', 'Berufung', 'Wirken', 'Charakter', 'Begegnungen mit Gott', 'Fehler & Umkehr', 'Wichtige Aussagen', 'Was ich lerne', 'Offene Fragen'];

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = x => JSON.parse(JSON.stringify(x));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function emptyState() { return { v: 1, items: {}, tomb: {}, meta: { m: 0, groupOrder: [] } }; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.items) return Object.assign(emptyState(), s);
  } catch (e) { /* kaputt → leer */ }
  return emptyState();
}
let S = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { if (typeof toast === 'function') toast('Speicher voll – bitte synchronisieren'); } }

const all = () => Object.keys(S.items).map(k => S.items[k]);
const get = id => S.items[id] || null;

/* ---------- Jahre ---------- */
const toA = h => h < 0 ? h + 1 : h;
const toH = a => a <= 0 ? a - 1 : a;
function fmtYear(a, bare) {
  const h = toH(Math.round(a));
  if (h < 0) return (-h).toLocaleString('de-DE').replace(/\./g, '') + (bare ? '' : ' v. Chr.');
  return h + (bare ? '' : ' n. Chr.');
}
const eraOf = a => toH(Math.round(a)) < 0 ? 'v' : 'n';

/* ---------- Datum auflösen (mit Schutz gegen Kreisbezüge) ---------- */
let cache = new Map();
function invalidate() { cache = new Map(); }
function resolve(it, which, seen) {
  if (!it) return null;
  const key = it.id + '|' + which;
  if (cache.has(key)) return cache.get(key);
  seen = seen || new Set();
  if (seen.has(key)) return null;            /* Kreis */
  seen.add(key);
  let r = null;
  const D = which === 'end' ? it.end : it.start;
  if (which === 'end' && !D) {
    /* Ereignis ohne Ende: Ende = Beginn */
    if (it.type === 'event') r = resolve(it, 'start', seen);
  } else if (D && D.k === 'abs' && isFinite(D.y) && D.y !== 0) {
    const a = toA(+D.y), pm = Math.abs(+D.pm || 0);
    r = { a, lo: a - pm, hi: a + pm, ca: !!D.ca, pm };
  } else if (D && (D.k === 'rel' || D.k === 'dur')) {
    const base = D.k === 'dur' ? resolve(it, 'start', seen) : resolve(get(D.ref), D.at === 'end' ? 'end' : 'start', seen);
    if (base) {
      const off = +D.off || 0, pm = Math.abs(+D.pm || 0);
      r = { a: base.a + off, lo: base.lo + off - pm, hi: base.hi + off + pm, ca: base.ca || !!D.ca, pm: base.pm + pm, via: D.k === 'rel' ? D.ref : null };
    }
  }
  seen.delete(key);
  cache.set(key, r);
  return r;
}
function span(it) {
  const s = resolve(it, 'start');
  if (!s) return null;
  let e = resolve(it, 'end');
  if (e && e.a < s.a) e = null;
  return { s, e, point: !e || (it.type === 'event' && !it.end) };
}

/* Für die Zeitleiste: Personen ohne Todesdatum als auslaufender Balken statt als Punkt */
const OPEN_YEARS = 45;
function tlSpan(it) {
  const sp = span(it);
  if (!sp || it.type !== 'person' || sp.e) return sp;
  const a = sp.s.a + OPEN_YEARS;
  return { s: sp.s, e: { a, lo: a, hi: a, ca: true, pm: 0, open: true }, point: false };
}
function fmtDate(r) { return r ? (r.ca ? 'ca. ' : '') + fmtYear(r.a) + (r.pm ? ' ±' + r.pm : '') : 'unbekannt'; }
function fmtSpan(it) {
  const sp = span(it);
  if (!sp) return 'undatiert';
  const { s, e } = sp;
  if (!e && it.type === 'person') return 'geb. ' + fmtDate(s);
  if (!e || (it.type === 'event' && !it.end)) return fmtDate(s);
  const same = eraOf(s.a) === eraOf(e.a);
  const left = (s.ca ? 'ca. ' : '') + fmtYear(s.a, same) + (s.pm ? ' ±' + s.pm : '');
  return left + ' – ' + fmtDate(e);
}
function years(it) {
  const sp = span(it);
  if (!sp || !sp.e || sp.point) return null;
  return Math.round(sp.e.a - sp.s.a);
}
function relText(D, it) {
  if (!D) return '';
  if (D.k === 'dur') return (+D.off || 0) + ' Jahre nach ' + (it.type === 'person' ? 'der Geburt' : 'Beginn');
  if (D.k !== 'rel') return '';
  const ref = get(D.ref), off = +D.off || 0;
  const name = ref ? ref.title : '(gelöscht)';
  const at = ref && ref.type === 'person' ? (D.at === 'end' ? 'Tod' : 'Geburt') : (D.at === 'end' ? 'Ende' : 'Beginn');
  if (!off) return 'zeitgleich mit ' + name + ' (' + at + ')';
  return Math.abs(off) + ' Jahre ' + (off > 0 ? 'nach' : 'vor') + ' ' + name + ' (' + at + ')';
}

/* ---------- Beziehungen ---------- */
function relationsOf(it) {
  const out = [], seen = new Set();
  const add = (type, id) => { const k = type + '|' + id; if (!seen.has(k) && get(id)) { seen.add(k); out.push({ type, id }); } };
  (it.rel || []).forEach(r => add(r.type, r.id));
  all().forEach(o => (o.rel || []).forEach(r => { if (r.id === it.id && REL[r.type]) add(REL[r.type].inv, o.id); }));
  return out.sort((a, b) => REL_ORDER.indexOf(a.type) - REL_ORDER.indexOf(b.type) || cmpA(get(a.id), get(b.id)));
}
function linksOf(it) {
  const ids = new Set(it.links || []);
  all().forEach(o => { if ((o.links || []).indexOf(it.id) >= 0) ids.add(o.id); });
  ids.delete(it.id);
  return [...ids].map(get).filter(Boolean).sort(cmpA);
}
function startA(it) { const s = it && resolve(it, 'start'); return s ? s.a : Infinity; }
/* Sortieren nach Beginn; Einträge ohne Datum ans Ende (ohne NaN) */
function cmpA(a, b) { const x = startA(a), y = startA(b); return x === y ? 0 : x < y ? -1 : 1; }
/* Einträge, deren Datum von diesem abhängt */
function dependents(it) {
  return all().filter(o => [o.start, o.end].some(D => D && D.k === 'rel' && D.ref === it.id));
}
function overlaps(it, type) {
  /* Personen ohne Todesdatum zählen mit ihrer angenommenen Lebenszeit (wie auf der Zeitleiste) */
  const sp = tlSpan(it);
  if (!sp) return [];
  const a0 = sp.s.a, a1 = sp.e ? sp.e.a : sp.s.a;
  return all().filter(o => o.id !== it.id && o.type === type).map(o => {
    const q = tlSpan(o); if (!q) return null;
    const b0 = q.s.a, b1 = q.e ? q.e.a : q.s.a;
    const ov = Math.min(a1, b1) - Math.max(a0, b0);
    return ov >= 0 ? { it: o, ov, open: !!((sp.e && sp.e.open) || (q.e && q.e.open)) } : null;
  }).filter(Boolean).sort((x, y) => cmpA(x.it, y.it));
}

const groupOf = it => (it.group || '').trim() || TYPES[it.type].many;

/* ---------- Suche ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function search(q, type) {
  q = norm(q).trim();
  return all().filter(it => (!type || it.type === type) && (!q || norm([it.title, it.alias, it.short, it.group, it.roles, it.refs].join(' ')).indexOf(q) >= 0))
    .sort((a, b) => startA(a) - startA(b) || a.title.localeCompare(b.title, 'de'));
}
function byTitle(t) { t = norm(t).trim(); return all().find(it => norm(it.title) === t || norm(it.alias).split(/\s*,\s*/).indexOf(t) >= 0) || null; }

/* ---------- Text mit einfacher Formatierung ----------
   # Überschrift, - Liste, **fett**, *kursiv*, [[Name]] verlinkt einen anderen Eintrag */
function richText(src) {
  const inline = s => esc(s)
    .replace(/\[\[([^\]]+)\]\]/g, (m, t) => { const o = byTitle(t); return o ? '<a class="wl" data-act="open" data-id="' + o.id + '">' + esc(t) + '</a>' : '<span class="wl missing">' + esc(t) + '</span>'; })
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  let h = '', list = false, para = [];
  const flush = () => { if (para.length) { h += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; } };
  const endList = () => { if (list) { h += '</ul>'; list = false; } };
  lines.forEach(l => {
    const t = l.trim();
    if (!t) { flush(); endList(); return; }
    let m;
    if ((m = t.match(/^(#{1,3})\s+(.*)$/))) { flush(); endList(); h += '<h4>' + inline(m[2]) + '</h4>'; return; }
    if ((m = t.match(/^[-•*]\s+(.*)$/))) { flush(); if (!list) { h += '<ul>'; list = true; } h += '<li>' + inline(m[1]) + '</li>'; return; }
    if ((m = t.match(/^>\s?(.*)$/))) { flush(); endList(); h += '<blockquote>' + inline(m[1]) + '</blockquote>'; return; }
    endList(); para.push(t);
  });
  flush(); endList();
  return h;
}

/* ---------- Aufteilung der Zeitleiste ----------
   Liefert Zeilen in Pixeln für einen Maßstab (px pro Jahr). Überlappungen werden auf Spuren verteilt;
   wird eine Gruppe zu voll, fasst die letzte Spur den Rest zu „+N“-Bündeln zusammen. */
const LANE = { epoch: 34, bar: 32, point: 28, gap: 6, head: 34, collapsed: 22, pad: 10 };
const charW = 7.4;
const labelW = it => Math.min(260, it.title.length * charW + 18);

function extent() {
  let lo = Infinity, hi = -Infinity;
  all().forEach(it => { const sp = span(it); if (!sp) return; lo = Math.min(lo, sp.s.lo); hi = Math.max(hi, sp.e ? sp.e.hi : sp.s.hi); });
  if (!isFinite(lo)) return { lo: toA(-4100), hi: toA(100) };
  if (hi - lo < 20) { lo -= 10; hi += 10; }
  return { lo, hi };
}

function layout(ppy, opt) {
  opt = opt || {};
  const maxLanes = opt.maxLanes || 10, show = opt.show || {}, collapsed = opt.collapsed || {};
  const rows = [], nodes = [];
  let y = LANE.pad;
  const vis = all().filter(it => show[it.type] !== false).map(it => ({ it, sp: tlSpan(it) })).filter(x => x.sp);

  /* Footprint in Jahren (inkl. Beschriftung bei aktuellem Maßstab) */
  const foot = x => {
    const a0 = x.sp.s.lo, a1 = x.sp.point ? x.sp.s.hi + 1 : x.sp.e.hi + 1;
    const barPx = (a1 - a0) * ppy;
    const lw = labelW(x.it);
    /* Epochen: Beschriftung immer im Band (wird notfalls gekürzt), damit aufeinanderfolgende Epochen in eine Zeile passen */
    if (x.it.type === 'epoch' && !x.sp.point) return { a0: x.sp.s.a, a1: x.sp.e.a + 0.5, inside: true };
    const inside = !x.sp.point && barPx >= lw;
    const extra = inside ? 0 : (x.sp.point ? lw + 14 : lw + 8) / ppy;
    return { a0: a0 - (x.sp.point ? 8 / ppy : 0), a1: a1 + extra + 6 / ppy, inside };
  };
  function pack(list, maxL) {
    list.sort((p, q) => p.f.a0 - q.f.a0 || (q.f.a1 - q.f.a0) - (p.f.a1 - p.f.a0));
    const ends = [], over = [];
    list.forEach(x => {
      let l = ends.findIndex(e => e <= x.f.a0);
      if (l < 0 && ends.length < maxL) { l = ends.length; ends.push(-Infinity); }
      if (l < 0) { over.push(x); return; }
      ends[l] = x.f.a1; x.lane = l;
    });
    return { lanes: ends.length, over };
  }
  function clusters(over) {
    over.sort((p, q) => p.f.a0 - q.f.a0);
    const out = [];
    over.forEach(x => {
      const c = out[out.length - 1];
      const a1 = x.sp.e && !x.sp.point ? x.sp.e.hi + 1 : x.sp.s.hi + 1;
      if (c && x.f.a0 <= c.reach) { c.items.push(x.it); c.a1 = Math.max(c.a1, a1); c.reach = Math.max(c.reach, x.f.a0 + 70 / ppy); }
      else out.push({ items: [x.it], a0: x.sp.s.lo, a1, reach: x.f.a0 + 70 / ppy });
    });
    return out;
  }

  /* Epochen oben als eigenes Band */
  const epochs = vis.filter(x => x.it.type === 'epoch');
  if (epochs.length) {
    epochs.forEach(x => { x.f = foot(x); });
    const p = pack(epochs, 3);
    epochs.forEach(x => { if (x.lane === undefined) return; nodes.push({ kind: 'epoch', it: x.it, sp: x.sp, y: y + x.lane * (LANE.epoch + LANE.gap), h: LANE.epoch, inside: x.f.inside }); });
    clusters(p.over).forEach((c, i) => {
      const yy = y + 2 * (LANE.epoch + LANE.gap);
      if (c.items.length === 1) { const x = epochs.find(z => z.it === c.items[0]); nodes.push({ kind: 'epoch', it: x.it, sp: x.sp, y: yy, h: LANE.epoch, inside: true }); }
      else nodes.push({ kind: 'cluster', key: 'ce' + i, items: c.items, a0: c.a0, a1: c.a1, y: yy, h: LANE.epoch });
    });
    y += Math.min(p.lanes + (p.over.length ? 1 : 0), 3) * (LANE.epoch + LANE.gap) + 8;
  }
  rows.push({ kind: 'epochs', y: 0, h: y });

  /* Gruppen: eigene Gruppen der Nutzerin / des Nutzers oder nach Typ */
  const groups = {};
  vis.filter(x => x.it.type !== 'epoch').forEach(x => { (groups[groupOf(x.it)] = groups[groupOf(x.it)] || []).push(x); });
  const order = (S.meta.groupOrder || []);
  const names = Object.keys(groups).sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
    const ma = Math.min(...groups[a].map(x => x.sp.s.a)), mb = Math.min(...groups[b].map(x => x.sp.s.a));
    return ma - mb || a.localeCompare(b, 'de');
  });
  names.forEach(name => {
    const list = groups[name];
    rows.push({ kind: 'head', name, n: list.length, y, collapsed: !!collapsed[name] });
    y += LANE.head;
    if (collapsed[name]) {
      /* eingeklappt: nur Dichte-Streifen */
      const segs = [];
      list.map(x => [x.sp.s.lo, (x.sp.e && !x.sp.point ? x.sp.e.hi : x.sp.s.hi) + 1, x.it]).sort((p, q) => p[0] - q[0]).forEach(([a0, a1, it]) => {
        const s = segs[segs.length - 1];
        if (s && a0 <= s.a1 + 4 / ppy) { s.a1 = Math.max(s.a1, a1); s.items.push(it); } else segs.push({ a0, a1, items: [it] });
      });
      segs.forEach((s, i) => nodes.push({ kind: 'density', key: 'd' + name + i, items: s.items, a0: s.a0, a1: Math.max(s.a1, s.a0 + 3 / ppy), y: y + 4, h: 12, group: name }));
      y += LANE.collapsed + 6;
      return;
    }
    list.forEach(x => { x.f = foot(x); });
    const p = pack(list, maxLanes - 1);
    const hOf = x => x.sp.point ? LANE.point : LANE.bar;
    list.forEach(x => {
      if (x.lane === undefined) return;
      nodes.push({ kind: x.sp.point ? 'point' : 'bar', it: x.it, sp: x.sp, y: y + x.lane * (LANE.bar + LANE.gap) + (x.sp.point ? (LANE.bar - LANE.point) / 2 : 0), h: hOf(x), inside: x.f.inside, group: name });
    });
    const cl = clusters(p.over);
    cl.forEach((c, i) => {
      if (c.items.length === 1) {
        const x = list.find(z => z.it === c.items[0]);
        nodes.push({ kind: x.sp.point ? 'point' : 'bar', it: x.it, sp: x.sp, y: y + p.lanes * (LANE.bar + LANE.gap), h: hOf(x), inside: x.f.inside, group: name });
      } else nodes.push({ kind: 'cluster', key: 'c' + name + i, items: c.items, a0: c.a0, a1: c.a1, y: y + p.lanes * (LANE.bar + LANE.gap), h: LANE.bar, group: name });
    });
    y += (p.lanes + (cl.length ? 1 : 0)) * (LANE.bar + LANE.gap) + 10;
  });
  return { nodes, rows, height: y + 20 };
}

/* ---------- Ändern ---------- */
function touch(it) { it.m = Date.now(); invalidate(); }
function putItem(it) { touch(it); S.items[it.id] = it; delete S.tomb[it.id]; save(); }
function removeItem(id) {
  const it = get(id);
  if (!it) return null;
  delete S.items[id];
  S.tomb[id] = Date.now();
  /* Verweise aufräumen */
  all().forEach(o => {
    let ch = false;
    if (o.rel && o.rel.some(r => r.id === id)) { o.rel = o.rel.filter(r => r.id !== id); ch = true; }
    if (o.links && o.links.indexOf(id) >= 0) { o.links = o.links.filter(x => x !== id); ch = true; }
    if (ch) o.m = Date.now();
  });
  invalidate(); save();
  return it;
}
function save() { invalidate(); persist(); if (typeof Sync !== 'undefined') Sync.onSave(); }

function newItem(type) {
  return { id: newId(), type, title: '', short: '', start: null, end: null, color: TYPES[type].color, group: '', refs: '', body: '',
    alias: '', meaning: '', roles: '', rel: [], sections: [], links: [], m: Date.now() };
}
