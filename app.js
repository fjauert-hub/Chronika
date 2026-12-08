'use strict';
/* Chronika – Oberfläche: Ansichten, Profile, Bearbeiten, Sync */
const $ = s => document.querySelector(s);
const ic = n => Icons.svg(n);
const VERSION = 'Chronika v10';

const UI = { view: 'timeline', sel: null, q: '', etype: 'event', ed: null, open: {} };
try { const v = localStorage.getItem('ch.ui.view'); if (v) UI.view = v; } catch (e) { /* privat */ }
const mqWide = matchMedia('(min-width: 760px)');
const wide = () => mqWide.matches;

/* ---------- Hinweis ---------- */
let toastTimer = null;
function toast(msg, label, fn) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  const hide = () => { clearTimeout(toastTimer); t.classList.remove('show'); toastTimer = setTimeout(() => { t.hidden = true; }, 350); };
  if (label && fn) {
    const b = document.createElement('button');
    b.className = 'toast-act'; b.textContent = label;
    b.addEventListener('click', e => { e.stopPropagation(); hide(); fn(); });
    t.appendChild(b);
  }
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, label ? 5000 : 2600);
}

/* ---------- Sheet ---------- */
let sheetBack = null;
function openSheet(html, cls) {
  const sh = $('#sheet');
  $('#sheetBody').innerHTML = html;
  sh.className = cls || '';
  sh.hidden = false;
  $('#sheet .panel').scrollTop = 0;
  requestAnimationFrame(() => sh.classList.add('open'));
}
function closeSheet() {
  const sh = $('#sheet');
  if (sh.hidden) return;
  sh.classList.remove('open');
  UI.ed = null; sheetBack = null;
  if (!wide() && UI.sel) { UI.sel = null; TL.select(null); }
  setTimeout(() => { if (!sh.classList.contains('open')) { sh.hidden = true; $('#sheetBody').innerHTML = ''; } }, 380);
}
const sheetOpen = () => !$('#sheet').hidden && $('#sheet').classList.contains('open');

/* ---------- Bausteine ---------- */
const typeIcon = t => ic(TYPES[t].icon);
const colorOf = it => it.color || TYPES[it.type].color;
function itemRow(it, extra) {
  const sub = it.type === 'person' ? (it.roles || it.short) : it.short;
  return '<button class="irow" data-act="open" data-id="' + it.id + '"><span class="sw c-' + colorOf(it) + '">' + typeIcon(it.type) + '</span>' +
    '<span class="grow"><b>' + esc(it.title || 'Ohne Titel') + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
    '<span class="dates">' + esc(extra || fmtSpan(it)) + '</span>' + ic('chevRight') + '</button>';
}
function emptyHtml() {
  return '<div class="card empty-card"><div class="big">' + ic('timeline') + '</div><h3>Deine Zeitleiste ist noch leer</h3>' +
    '<p class="muted">Lege Epochen, Zeitabschnitte, Ereignisse und Personen an. Daten kannst du als Jahreszahl oder relativ zu anderen Einträgen angeben.</p>' +
    '<div class="add-grid">' + Object.keys(TYPES).map(t => '<button class="btn tinted" data-act="new" data-v="' + t + '">' + typeIcon(t) + TYPES[t].one + '</button>').join('') + '</div>' +
    '<button class="btn demo-btn" data-act="demoon">' + ic('sparkles') + 'Beispieldaten zum Ausprobieren</button></div>';
}

/* ---------- Rendern ---------- */
const TITLES = { timeline: 'Zeitleiste', people: 'Personen', entries: 'Einträge', more: 'Mehr' };
function render() {
  try { localStorage.setItem('ch.ui.view', UI.view); } catch (e) { /* privat */ }
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === UI.view));
  $('#title').textContent = TITLES[UI.view];
  document.body.dataset.screen = UI.view;
  const tl = UI.view === 'timeline';
  $('#tl').hidden = !tl; $('#main').hidden = tl;
  if (tl) { TL.relayout(); return; }
  const m = $('#main');
  m.innerHTML = UI.view === 'people' ? peopleHtml() : UI.view === 'entries' ? entriesHtml() : moreHtml();
  m.scrollTop = 0;
  $('#top').classList.remove('scrolled');
  sideCounts();
}
function rerenderKeep() {
  if (UI.view === 'timeline') { TL.relayout(); return; }
  const m = $('#main'), y = m.scrollTop;
  const f = document.activeElement && document.activeElement.id;
  m.innerHTML = UI.view === 'people' ? peopleHtml() : UI.view === 'entries' ? entriesHtml() : moreHtml();
  m.scrollTop = y;
  if (f && document.getElementById(f)) { const el = document.getElementById(f); el.focus(); if (el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); }
  sideCounts();
}
function sideCounts() {
  const n = { people: all().filter(i => i.type === 'person').length, entries: all().filter(i => i.type !== 'person').length };
  document.querySelectorAll('[data-count]').forEach(e => { e.textContent = n[e.dataset.count] || ''; });
}

/* ---------- Personen ---------- */
function peopleHtml() {
  const list = search(UI.q, 'person');
  let h = syncWarn() + '<label class="searchfield">' + ic('search') + '<input id="q" type="search" placeholder="Personen suchen" value="' + esc(UI.q) + '" autocomplete="off"></label>';
  if (!all().some(i => i.type === 'person')) return h + '<div class="card empty-card"><div class="big">' + ic('people') + '</div><h3>Noch keine Personen</h3><p class="muted">Lege eine Person an und baue nach und nach ein ausführliches Profil auf.</p><button class="btn primary" data-act="new" data-v="person">' + ic('plus') + 'Person anlegen</button></div>';
  if (!list.length) return h + '<p class="note center">Nichts gefunden.</p>';
  const groups = {};
  list.forEach(it => { (groups[groupOf(it)] = groups[groupOf(it)] || []).push(it); });
  Object.keys(groups).sort((a, b) => cmpA(groups[a][0], groups[b][0]) || a.localeCompare(b, 'de')).forEach(g => {
    h += '<h2>' + esc(g) + '<small>' + groups[g].length + '</small></h2><div class="list">' + groups[g].map(it => itemRow(it)).join('') + '</div>';
  });
  return h + '<button class="btn add-wide" data-act="new" data-v="person">' + ic('plus') + 'Person anlegen</button>';
}

/* ---------- Epochen, Zeitabschnitte, Ereignisse ---------- */
function entriesHtml() {
  const types = ['epoch', 'period', 'event'];
  let h = syncWarn() + '<div class="seg big">' + types.map(t => '<button data-act="etype" data-v="' + t + '" class="' + (UI.etype === t ? 'on' : '') + '">' + TYPES[t].many + '</button>').join('') + '</div>';
  h += '<label class="searchfield">' + ic('search') + '<input id="q" type="search" placeholder="' + TYPES[UI.etype].many + ' suchen" value="' + esc(UI.q) + '" autocomplete="off"></label>';
  const list = search(UI.q, UI.etype);
  if (!list.length) h += UI.q ? '<p class="note center">Nichts gefunden.</p>' : '<p class="note center">Noch keine ' + TYPES[UI.etype].many + '.</p>';
  else {
    if (UI.etype === 'epoch') h += '<div class="list">' + list.map(it => itemRow(it)).join('') + '</div>';
    else {
      const groups = {};
      list.forEach(it => { (groups[groupOf(it)] = groups[groupOf(it)] || []).push(it); });
      Object.keys(groups).sort((a, b) => cmpA(groups[a][0], groups[b][0]) || a.localeCompare(b, 'de')).forEach(g => {
        h += '<h2>' + esc(g) + '<small>' + groups[g].length + '</small></h2><div class="list">' + groups[g].map(it => itemRow(it)).join('') + '</div>';
      });
    }
  }
  return h + '<button class="btn add-wide" data-act="new" data-v="' + UI.etype + '">' + ic('plus') + TYPES[UI.etype].one + ' anlegen</button>';
}

/* ---------- Mehr: Überblick, Sync, Sicherung, Hilfe ---------- */
function moreHtml() {
  const c = Sync.cfg(), on = Sync.enabled();
  const n = t => all().filter(i => i.type === t).length;
  let h = '<div class="stats">' + Object.keys(TYPES).map(t => '<div class="stat c-' + TYPES[t].color + '">' + typeIcon(t) + '<b>' + n(t) + '</b><small>' + TYPES[t].many + '</small></div>').join('') + '</div>';
  h += '<h2>Synchronisierung</h2>';
  if (on) {
    h += '<div class="list">' +
      '<div class="lrow"><span class="grow">Repo<small>' + esc(c.repo) + ' · ' + esc(c.file) + '</small></span><span class="badge ok">' + ic('check') + 'Verbunden</span></div>' +
      '<div class="lrow"><span class="grow">Status<small id="syStatus"></small></span></div>' +
      '<button class="lrow act" data-act="syncnow">' + ic('sync') + '<span class="grow">Jetzt synchronisieren</span></button>' +
      '<button class="lrow act" data-act="backups">' + ic('clock') + '<span class="grow">Frühere Stände</span>' + ic('chevRight') + '</button>' +
      '<button class="lrow act danger" data-act="syncoff">' + ic('xmark') + '<span class="grow">Verbindung trennen</span></button></div>' +
      '<p class="note">Alles wird automatisch in deinem privaten Repo gespeichert. Jede Änderung ist dort ein Commit, du kannst also jeden früheren Stand zurückholen.</p>';
  } else {
    h += '<div class="card form">' +
      '<label class="field-label" for="syRepo">Privates Repo</label><input id="syRepo" type="text" placeholder="name/chronika-daten" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(c.repo) + '">' +
      '<label class="field-label" for="syTok">Token</label><input id="syTok" type="password" placeholder="github_pat_…" autocomplete="off" value="">' +
      '<button class="btn primary full" data-act="syncon">' + ic('link') + 'Verbinden</button></div>' +
      '<p class="note">Fine-grained Token mit Zugriff nur auf das Daten-Repo und „Contents: Read and write“. Der Token bleibt nur auf diesem Gerät gespeichert.</p>';
  }
  h += '<h2>Sicherung</h2><div class="list">' +
    '<button class="lrow act" data-act="export">' + ic('download') + '<span class="grow">Als Datei sichern</span></button>' +
    '<label class="lrow act">' + ic('upload') + '<span class="grow">Aus Datei ergänzen</span><input id="importFile" type="file" accept="application/json,.json" hidden></label></div>' +
    '<p class="note">Beim Ergänzen werden Einträge zusammengeführt, nichts wird überschrieben, was neuer ist.</p>';
  const dn = Demo.count();
  h += '<h2>Beispieldaten</h2><div class="list">' +
    (dn ? '<button class="lrow act danger" data-act="demooff">' + ic('trash') + '<span class="grow">Beispieldaten entfernen<small>' + dn + ' Einträge</small></span></button>'
      : '<button class="lrow act" data-act="demoon">' + ic('sparkles') + '<span class="grow">Beispieldaten laden<small>Epochen, Personen und Ereignisse zum Ausprobieren</small></span></button>') +
    '</div><p class="note">Beispieldaten sind markiert und lassen sich jederzeit vollständig entfernen. Deine eigenen Einträge bleiben dabei erhalten.</p>';
  h += '<h2>Bedienung</h2><div class="card help">' +
    '<p><b>Zoomen:</b> mit zwei Fingern, auf dem Mac mit dem Trackpad oder ⌥ + Mausrad, Doppeltippen, Tasten + und −.</p>' +
    '<p><b>Verschieben:</b> seitlich wischen oder ziehen, Pfeiltasten. <b>0</b> zeigt alles.</p>' +
    '<p><b>Bündel</b> wie „+5 Personen“ antippen, um hineinzuzoomen. Gruppen-Überschriften klappen ein und aus.</p>' +
    '<p><b>Text:</b> **fett**, *kursiv*, # Überschrift, - Liste, &gt; Zitat und [[Name]] verlinkt einen anderen Eintrag.</p>' +
    '<p><b>Tastatur:</b> N neuer Eintrag, / oder ⌘K Suche, Esc schließt.</p></div>';
  return h + '<p class="note center">' + VERSION + '</p>';
}

/* ---------- Detail / Profil ---------- */
function detailHtml(it) {
  const T = TYPES[it.type], sp = span(it), yrs = years(it);
  let h = '<div class="dt c-' + colorOf(it) + '">';
  h += '<div class="dt-kind">' + typeIcon(it.type) + T.one + (it.type !== 'epoch' ? ' · ' + esc(groupOf(it)) : '') + '</div>';
  h += '<h2 class="dt-title">' + esc(it.title || 'Ohne Titel') + '</h2>';
  if (it.alias) h += '<div class="dt-alias">auch: ' + esc(it.alias) + '</div>';
  h += '<div class="dt-dates">' + esc(fmtSpan(it)) + (yrs != null ? ' <span>· ' + yrs + ' Jahre' + (it.type === 'person' ? ' alt' : '') + '</span>' : '') + '</div>';
  const derived = [it.start, it.end].map(D => relText(D, it)).filter(Boolean);
  if (derived.length) h += '<div class="dt-derived">' + ic('link') + '<span>' + derived.map(esc).join('<br>') + '</span></div>';
  if (!sp && (it.start && it.start.k === 'rel')) h += '<div class="dt-warn">' + ic('warn') + 'Das Datum lässt sich nicht berechnen (Bezug ohne Datum oder Kreisbezug).</div>';
  h += '<div class="dt-acts"><button class="btn small primary" data-act="edit" data-id="' + it.id + '">' + ic('pencil') + 'Bearbeiten</button>' +
    (sp ? '<button class="btn small" data-act="showtl" data-id="' + it.id + '">' + ic('locate') + 'Auf Zeitleiste</button>' : '') + '</div>';
  if (it.short) h += '<p class="dt-lead">' + esc(it.short) + '</p>';

  const facts = [];
  if (it.meaning) facts.push(['Bedeutung des Namens', esc(it.meaning)]);
  if (it.roles) facts.push(['Rollen', it.roles.split(',').map(s => s.trim()).filter(Boolean).map(r => '<span class="tag">' + esc(r) + '</span>').join(' ')]);
  if (it.refs) facts.push(['Bibelstellen', it.refs.split(/[;\n]/).map(s => s.trim()).filter(Boolean).map(r => '<span class="tag ref">' + ic('book') + esc(r) + '</span>').join(' ')]);
  if (facts.length) h += '<div class="card facts">' + facts.map(f => '<div class="fact"><small>' + f[0] + '</small><div>' + f[1] + '</div></div>').join('') + '</div>';

  if (it.body) h += '<div class="card prose">' + richText(it.body) + '</div>';
  (it.sections || []).filter(s => s.title || s.text).forEach(s => {
    h += '<h3 class="sec-h">' + esc(s.title || 'Abschnitt') + '</h3><div class="card prose">' + (richText(s.text) || '<p class="muted">–</p>') + '</div>';
  });

  const rels = relationsOf(it);
  if (rels.length) {
    h += '<h3 class="sec-h">Beziehungen</h3><div class="list">' + rels.map(r => itemRow(get(r.id), REL[r.type] ? REL[r.type].label : r.type)).join('') + '</div>';
  }
  const links = linksOf(it);
  if (links.length) h += '<h3 class="sec-h">Verknüpft</h3><div class="list">' + links.map(o => itemRow(o)).join('') + '</div>';

  /* automatisch: wer lebte gleichzeitig, was geschah in dieser Zeit */
  if (sp) {
    const lim = 12;
    const block = (title, arr, fmt) => {
      if (!arr.length) return '';
      const key = it.id + title, more = arr.length > lim && !UI.open[key];
      return '<h3 class="sec-h">' + title + '<small>' + arr.length + '</small></h3><div class="list">' + arr.slice(0, more ? lim : arr.length).map(x => itemRow(x.it, fmt ? fmt(x) : null)).join('') +
        (more ? '<button class="lrow act more" data-act="more" data-v="' + esc(key) + '"><span class="grow">Alle ' + arr.length + ' zeigen</span></button>' : '') + '</div>';
    };
    if (it.type === 'person') {
      h += block('Zeitgenossen', overlaps(it, 'person'), x => x.ov > 0 && !x.open ? x.ov + ' J. gemeinsam' : fmtSpan(x.it));
      h += block('Ereignisse in seiner/ihrer Lebenszeit', overlaps(it, 'event'));
    } else if (it.type === 'event') {
      h += block('Lebende Personen', overlaps(it, 'person'));
    } else {
      h += block('Personen in dieser Zeit', overlaps(it, 'person'));
      h += block('Ereignisse in dieser Zeit', overlaps(it, 'event'));
      if (it.type === 'epoch') h += block('Zeitabschnitte', overlaps(it, 'period'));
    }
    if (it.type !== 'epoch') {
      const eps = overlaps(it, 'epoch');
      if (eps.length) h += '<h3 class="sec-h">Epoche</h3><div class="list">' + eps.map(x => itemRow(x.it)).join('') + '</div>';
    }
  }
  const dep = dependents(it);
  if (dep.length) h += '<p class="note">' + ic('link') + ' Davon abgeleitete Daten: ' + dep.map(o => '<a data-act="open" data-id="' + o.id + '">' + esc(o.title) + '</a>').join(', ') + '</p>';
  h += '<p class="note dim">Zuletzt geändert ' + new Date(it.m || Date.now()).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) + '</p>';
  return h + '</div>';
}
function openItem(id, from) {
  const it = get(id);
  if (!it) return;
  UI.sel = id;
  TL.select(id);
  if (wide()) {
    const d = $('#detail');
    $('#detailBody').innerHTML = detailHtml(it);
    d.hidden = false; d.scrollTop = 0;
    $('#detailBody').scrollTop = 0;
    requestAnimationFrame(() => d.classList.add('open'));
    if (sheetOpen() && UI.ed == null) closeSheet();
  } else {
    openSheet('<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button>' + detailHtml(it), 'tall');
  }
  if (from !== 'timeline' && UI.view === 'timeline') TL.focus(id, false);
}
function closeDetail() {
  UI.sel = null; TL.select(null);
  const d = $('#detail');
  d.classList.remove('open');
  setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 300);
}
function refreshDetail() {
  if (!UI.sel) return;
  const it = get(UI.sel);
  if (!it) { closeDetail(); if (!wide()) closeSheet(); return; }
  if (wide() && !$('#detail').hidden) { const b = $('#detailBody'), y = b.scrollTop; b.innerHTML = detailHtml(it); b.scrollTop = y; }
  else if (!wide() && sheetOpen() && !UI.ed) { const p = $('#sheet .panel'), y = p.scrollTop; $('#sheetBody').innerHTML = '<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button>' + detailHtml(it); p.scrollTop = y; }
}

/* ---------- Bearbeiten ---------- */
const DLABEL = {
  person: ['Geburt', 'Tod'], event: ['Datum', 'Ende (optional)'], period: ['Beginn', 'Ende'], epoch: ['Beginn', 'Ende']
};
function openEditor(idOrType, preset) {
  const ex = get(idOrType);
  const draft = ex ? clone(ex) : Object.assign(newItem(idOrType), preset || {});
  ['rel', 'sections', 'links'].forEach(k => { draft[k] = draft[k] || []; });
  UI.ed = { draft, isNew: !ex, picker: null, pq: '', relType: 'vater' };
  sheetBack = ex ? () => openItem(ex.id) : null;
  openSheet(editorHtml(), 'tall editor' + (wide() ? ' modal' : ''));
  if (!ex) setTimeout(() => { const t = $('#edTitle'); if (t) t.focus(); }, 380);
  ['start', 'end'].forEach(updatePreview);
}
function editorHtml() {
  const { draft: d, isNew } = UI.ed, T = TYPES[d.type];
  let h = '<div class="ed-bar"><button data-act="edcancel">Abbrechen</button><b>' + (isNew ? 'Neu: ' + T.one : 'Bearbeiten') + '</b><button class="strong" data-act="edsave">Fertig</button></div>';
  if (isNew) h += '<div class="seg big">' + Object.keys(TYPES).map(t => '<button data-act="edtype" data-v="' + t + '" class="' + (d.type === t ? 'on' : '') + '">' + TYPES[t].one + '</button>').join('') + '</div>';
  h += '<div class="card form">' +
    '<input id="edTitle" data-f="title" type="text" class="title-in" placeholder="' + (d.type === 'person' ? 'Name' : 'Titel') + '" value="' + esc(d.title) + '">' +
    (d.type === 'person' ? '<input data-f="alias" type="text" placeholder="Weitere Namen (z. B. Abram)" value="' + esc(d.alias) + '">' : '') +
    '<input data-f="short" type="text" placeholder="Kurzbeschreibung (eine Zeile)" value="' + esc(d.short) + '"></div>';
  h += '<h3 class="sec-h">Zeit</h3><div id="dblk-start" class="card dblk">' + dateBlock('start') + '</div><div id="dblk-end" class="card dblk">' + dateBlock('end') + '</div>';
  h += '<h3 class="sec-h">Darstellung</h3><div class="card form">';
  if (d.type !== 'epoch') {
    const groups = [...new Set(all().filter(i => i.type === d.type && i.group).map(i => i.group.trim()))].sort((a, b) => a.localeCompare(b, 'de'));
    h += '<label class="field-label">Gruppe auf der Zeitleiste</label><input data-f="group" type="text" list="grpList" placeholder="' + esc(T.many) + ' (Standard)" value="' + esc(d.group) + '">' +
      '<datalist id="grpList">' + groups.map(g => '<option value="' + esc(g) + '">').join('') + '</datalist>' +
      (groups.length ? '<div class="chips">' + groups.map(g => '<button class="chip' + (g === (d.group || '').trim() ? ' on' : '') + '" data-act="edgroup" data-v="' + esc(g) + '">' + esc(g) + '</button>').join('') + '</div>' : '');
  }
  h += '<label class="field-label">Farbe</label><div class="swatches">' + COLORS.map(c => '<button class="swatch c-' + c + (colorOf(d) === c ? ' on' : '') + '" data-act="edcolor" data-v="' + c + '" aria-label="' + c + '"></button>').join('') + '</div></div>';
  if (d.type === 'person') {
    h += '<h3 class="sec-h">Person</h3><div class="card form">' +
      '<input data-f="meaning" type="text" placeholder="Bedeutung des Namens" value="' + esc(d.meaning) + '">' +
      '<input data-f="roles" type="text" placeholder="Rollen, mit Komma getrennt (z. B. Prophet, Richter)" value="' + esc(d.roles) + '"></div>';
  }
  h += '<h3 class="sec-h">Bibelstellen</h3><div class="card form"><textarea data-f="refs" rows="2" placeholder="z. B. 1. Mose 12–25; Hebräer 11,8–19">' + esc(d.refs) + '</textarea></div>';
  h += '<h3 class="sec-h">' + (d.type === 'person' ? 'Beschreibung' : 'Beschreibung & Notizen') + '</h3><div class="card form"><textarea data-f="body" rows="7" class="grow-ta" placeholder="Was weißt du darüber? Was ist dir wichtig?">' + esc(d.body) + '</textarea>' +
    '<p class="hint">**fett**, *kursiv*, # Überschrift, - Liste, &gt; Zitat, [[Name]] verlinkt</p></div>';
  h += '<div id="edSecs">' + sectionsHtml() + '</div>';
  if (d.type === 'person') h += '<div id="edRels">' + relsHtml() + '</div>';
  h += '<div id="edLinks">' + linksHtml() + '</div>';
  if (!isNew) h += '<button class="btn danger full del" data-act="eddelete">' + ic('trash') + 'Löschen</button>';
  return h;
}
function dateBlock(w) {
  const d = UI.ed.draft, D = d[w], mode = D ? D.k : 'none';
  const lbl = DLABEL[d.type][w === 'start' ? 0 : 1];
  const modes = w === 'start' ? [['abs', 'Jahr'], ['rel', 'Relativ'], ['none', 'Unbekannt']]
    : [['abs', 'Jahr'], ['rel', 'Relativ'], ['dur', d.type === 'person' ? 'Alter' : 'Dauer'], ['none', d.type === 'event' ? 'Keins' : 'Unbekannt']];
  let h = '<div class="dhead"><b>' + lbl + '</b><div class="seg">' + modes.map(m => '<button data-act="dmode" data-w="' + w + '" data-v="' + m[0] + '" class="' + (mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div></div>';
  if (mode === 'abs') {
    const era = D.era || (D.y > 0 ? 'n' : 'v');
    h += '<div class="drow"><input type="number" inputmode="numeric" min="1" data-w="' + w + '" data-df="y" placeholder="Jahr" value="' + (D.y ? Math.abs(D.y) : '') + '">' +
      '<div class="seg era"><button data-act="dera" data-w="' + w + '" data-v="v" class="' + (era === 'v' ? 'on' : '') + '">v. Chr.</button><button data-act="dera" data-w="' + w + '" data-v="n" class="' + (era === 'n' ? 'on' : '') + '">n. Chr.</button></div></div>';
  } else if (mode === 'rel') {
    const ref = get(D.ref), dir = (+D.off || 0) < 0 ? 'vor' : 'nach';
    const atL = ref && ref.type === 'person' ? ['Geburt', 'Tod'] : ['Beginn', 'Ende'];
    h += '<div class="drow"><input type="number" inputmode="numeric" min="0" data-w="' + w + '" data-df="offAbs" placeholder="0" value="' + Math.abs(+D.off || 0) + '"><span class="unit">Jahre</span>' +
      '<div class="seg"><button data-act="ddir" data-w="' + w + '" data-v="nach" class="' + (dir === 'nach' ? 'on' : '') + '">nach</button><button data-act="ddir" data-w="' + w + '" data-v="vor" class="' + (dir === 'vor' ? 'on' : '') + '">vor</button></div></div>' +
      '<div class="drow"><button class="refbtn" data-act="pick" data-v="ref" data-w="' + w + '">' + (ref ? '<span class="sw c-' + colorOf(ref) + '">' + typeIcon(ref.type) + '</span>' + esc(ref.title) : '<span class="muted">Bezug wählen …</span>') + ic('chevDown') + '</button>' +
      '<div class="seg"><button data-act="dat" data-w="' + w + '" data-v="start" class="' + (D.at !== 'end' ? 'on' : '') + '">' + atL[0] + '</button><button data-act="dat" data-w="' + w + '" data-v="end" class="' + (D.at === 'end' ? 'on' : '') + '">' + atL[1] + '</button></div></div>';
    if (UI.ed.picker && UI.ed.picker.kind === 'ref' && UI.ed.picker.w === w) h += pickerHtml();
  } else if (mode === 'dur') {
    h += '<div class="drow"><input type="number" inputmode="numeric" min="0" data-w="' + w + '" data-df="off" placeholder="0" value="' + (D.off || '') + '"><span class="unit">Jahre nach ' + (d.type === 'person' ? 'der Geburt' : 'Beginn') + '</span></div>';
  }
  if (mode === 'none' && w === 'end' && d.type === 'person') h += '<p class="hint">Tipp: Unter „Alter“ kannst du ein ungefähres Lebensalter eintragen und „ca.“ ankreuzen. Ohne Angabe läuft die Person auf der Zeitleiste weich aus.</p>';
  if (mode !== 'none') {
    h += '<div class="drow opts"><label class="tog"><input type="checkbox" data-w="' + w + '" data-df="ca"' + (D.ca ? ' checked' : '') + '><span></span>ca.</label>' +
      '<label class="pm">± <input type="number" inputmode="numeric" min="0" data-w="' + w + '" data-df="pm" placeholder="0" value="' + (D.pm || '') + '"> Jahre</label></div>' +
      '<div class="dprev" id="dprev-' + w + '"></div>';
  }
  return h;
}
function updatePreview(w) {
  const el = document.getElementById('dprev-' + w);
  if (!el || !UI.ed) return;
  const d = UI.ed.draft, D = d[w];
  const keep = S.items[d.id];
  S.items[d.id] = d; invalidate();
  const r = resolve(d, w);
  if (keep) S.items[d.id] = keep; else delete S.items[d.id];
  invalidate();
  if (r) el.innerHTML = '= ' + esc(fmtDate(r));
  else if (D && D.k === 'rel' && !D.ref) el.innerHTML = '<span class="muted">Wähle einen Bezug</span>';
  else if (D && (D.k === 'rel' || D.k === 'dur')) el.innerHTML = '<span class="warn">' + ic('warn') + 'Lässt sich nicht berechnen (Bezug ohne Datum oder Kreisbezug)</span>';
  else el.innerHTML = '';
}
function redrawDate(w) { const b = document.getElementById('dblk-' + w); if (b) { b.innerHTML = dateBlock(w); updatePreview(w); } }
function redrawEditor() {
  const p = $('#sheet .panel'), y = p.scrollTop;
  $('#sheetBody').innerHTML = editorHtml();
  p.scrollTop = y;
  ['start', 'end'].forEach(updatePreview);
}

function sectionsHtml() {
  const d = UI.ed.draft;
  let h = '<h3 class="sec-h">' + (d.type === 'person' ? 'Profil' : 'Abschnitte') + '</h3>';
  d.sections.forEach((s, i) => {
    h += '<div class="card form sec-ed"><div class="sec-top"><input type="text" data-sec="' + i + '" data-sf="title" placeholder="Überschrift" value="' + esc(s.title) + '">' +
      (i > 0 ? '<button class="ibtn" data-act="secup" data-i="' + i + '" aria-label="Nach oben">' + ic('up') + '</button>' : '') +
      '<button class="ibtn neutral" data-act="secdel" data-i="' + i + '" aria-label="Entfernen">' + ic('trash') + '</button></div>' +
      '<textarea rows="4" class="grow-ta" data-sec="' + i + '" data-sf="text" placeholder="Text">' + esc(s.text) + '</textarea></div>';
  });
  const used = new Set(d.sections.map(s => s.title));
  const ideas = (d.type === 'person' ? SECTION_IDEAS : ['Hintergrund', 'Bedeutung', 'Wichtige Aussagen', 'Was ich lerne', 'Offene Fragen']).filter(t => !used.has(t));
  h += '<div class="chips add-chips">' + ideas.map(t => '<button class="chip" data-act="secadd" data-v="' + esc(t) + '">' + ic('plus') + esc(t) + '</button>').join('') +
    '<button class="chip" data-act="secadd" data-v="">' + ic('plus') + 'Eigener Abschnitt</button></div>';
  return h;
}
function relsHtml() {
  const d = UI.ed.draft;
  let h = '<h3 class="sec-h">Beziehungen</h3><div class="list">';
  d.rel.forEach((r, i) => {
    const o = get(r.id); if (!o) return;
    h += '<div class="lrow"><select data-relt="' + i + '">' + REL_ORDER.map(t => '<option value="' + t + '"' + (t === r.type ? ' selected' : '') + '>' + REL[t].label + '</option>').join('') + '</select>' +
      '<span class="grow">' + esc(o.title) + '<small>' + esc(fmtSpan(o)) + '</small></span><button class="ibtn neutral" data-act="reldel" data-i="' + i + '" aria-label="Entfernen">' + ic('xmark') + '</button></div>';
  });
  const p = UI.ed.picker && UI.ed.picker.kind === 'rel';
  h += '<div class="lrow addrow"><select id="relType">' + REL_ORDER.map(t => '<option value="' + t + '"' + (t === UI.ed.relType ? ' selected' : '') + '>' + REL[t].label + '</option>').join('') + '</select>' +
    '<button class="grow pickbtn" data-act="pick" data-v="rel">' + ic('plus') + 'Person wählen</button></div>';
  h += '</div>' + (p ? pickerHtml() : '');
  const inv = relationsOf(get(d.id) || d).filter(r => !d.rel.some(x => x.id === r.id));
  if (inv.length) h += '<p class="note">Automatisch aus anderen Profilen: ' + inv.map(r => esc(REL[r.type].label) + ' ' + esc(get(r.id).title)).join(', ') + '</p>';
  return h;
}
function linksHtml() {
  const d = UI.ed.draft;
  let h = '<h3 class="sec-h">Verknüpfungen</h3><div class="list">';
  d.links.forEach((id, i) => {
    const o = get(id); if (!o) return;
    h += '<div class="lrow"><span class="sw c-' + colorOf(o) + '">' + typeIcon(o.type) + '</span><span class="grow">' + esc(o.title) + '<small>' + TYPES[o.type].one + ' · ' + esc(fmtSpan(o)) + '</small></span><button class="ibtn neutral" data-act="linkdel" data-i="' + i + '" aria-label="Entfernen">' + ic('xmark') + '</button></div>';
  });
  h += '<button class="lrow act" data-act="pick" data-v="link">' + ic('plus') + '<span class="grow">Eintrag verknüpfen</span></button></div>';
  if (UI.ed.picker && UI.ed.picker.kind === 'link') h += pickerHtml();
  return h;
}
function pickerHtml() {
  return '<div class="picker card"><label class="searchfield">' + ic('search') + '<input id="pkq" type="search" placeholder="Suchen" autocomplete="off" value="' + esc(UI.ed.pq) + '"></label><div id="pkres" class="list">' + pickerResults() + '</div>' +
    '<button class="btn small" data-act="pickclose">Abbrechen</button></div>';
}
function pickerResults() {
  const pk = UI.ed.picker, d = UI.ed.draft;
  const list = search(UI.ed.pq, pk.kind === 'rel' ? 'person' : null).filter(o => o.id !== d.id).slice(0, 30);
  if (!list.length) return '<p class="note center">' + (all().length > 0 ? 'Nichts gefunden' : 'Noch keine Einträge') + '</p>';
  return list.map(o => '<button class="lrow act" data-act="pkchoose" data-id="' + o.id + '"><span class="sw c-' + colorOf(o) + '">' + typeIcon(o.type) + '</span><span class="grow">' + esc(o.title) + '<small>' + TYPES[o.type].one + ' · ' + esc(fmtSpan(o)) + '</small></span></button>').join('');
}
function edField(el) {
  const d = UI.ed.draft;
  if (el.dataset.f) { d[el.dataset.f] = el.value; return; }
  if (el.dataset.sec !== undefined) { d.sections[+el.dataset.sec][el.dataset.sf] = el.value; return; }
  if (el.dataset.relt !== undefined) { d.rel[+el.dataset.relt].type = el.value; return; }
  if (el.id === 'relType') { UI.ed.relType = el.value; return; }
  if (el.dataset.df) {
    const w = el.dataset.w, D = d[w]; if (!D) return;
    const n = parseInt(el.value, 10);
    const f = el.dataset.df;
    if (f === 'y') { const era = D.era || (D.y > 0 ? 'n' : 'v'); D.y = n > 0 ? (era === 'v' ? -n : n) : null; }
    else if (f === 'offAbs') { const neg = D.dir ? D.dir === 'vor' : (+D.off || 0) < 0; D.off = (n > 0 ? n : 0) * (neg ? -1 : 1); }
    else if (f === 'off') D.off = n > 0 ? n : 0;
    else if (f === 'ca') D.ca = el.checked;
    else if (f === 'pm') D.pm = n > 0 ? n : 0;
    updatePreview(w);
    if (w === 'start') updatePreview('end');
  }
}
function edSave() {
  const d = UI.ed.draft;
  d.title = (d.title || '').trim();
  if (!d.title) { toast(d.type === 'person' ? 'Bitte einen Namen eingeben' : 'Bitte einen Titel eingeben'); const t = $('#edTitle'); if (t) t.focus(); return; }
  d.sections = d.sections.filter(s => (s.title || '').trim() || (s.text || '').trim());
  ['start', 'end'].forEach(w => {
    const D = d[w];
    if (!D) return;
    if (D.k === 'abs' && !D.y) d[w] = null;
    if (D.k === 'rel' && !D.ref) d[w] = null;
  });
  if (d.type === 'epoch') d.group = '';
  const wasNew = UI.ed.isNew;
  putItem(d);
  UI.ed = null; sheetBack = null;
  TL.relayout(true);
  if (UI.view !== 'timeline') rerenderKeep();
  sideCounts();
  if (wide()) closeSheet();
  openItem(d.id, wasNew ? 'new' : 'timeline');
  toast(wasNew ? TYPES[d.type].one + ' angelegt' : 'Gespeichert');
}
function deleteItem(id) {
  const it = get(id);
  if (!it || !confirm('„' + it.title + '“ löschen?')) return;
  const snap = clone(S.items);
  removeItem(id);
  UI.ed = null;
  closeSheet(); closeDetail();
  TL.relayout(true); rerenderKeep(); sideCounts();
  toast('Gelöscht', 'Widerrufen', () => {
    const t = Date.now();
    Object.keys(snap).forEach(k => { if (JSON.stringify(snap[k]) !== JSON.stringify(S.items[k])) { S.items[k] = Object.assign(snap[k], { m: t }); delete S.tomb[k]; } });
    save(); TL.relayout(true); rerenderKeep(); sideCounts(); openItem(id);
  });
}

/* ---------- Neu, Suche, Anzeige ---------- */
function openAdd() {
  openSheet('<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button><h2 class="stitle">Neu anlegen</h2><div class="list">' +
    Object.keys(TYPES).map(t => '<button class="irow" data-act="new" data-v="' + t + '"><span class="sw c-' + TYPES[t].color + '">' + typeIcon(t) + '</span><span class="grow"><b>' + TYPES[t].one + '</b><small>' +
      ({ epoch: 'Großer Zeitraum im Hintergrund, z. B. „Zeit der Richter“', period: 'Abschnitt innerhalb einer Epoche, z. B. „Regierung Davids“', event: 'Ein Zeitpunkt, z. B. „Auszug aus Ägypten“', person: 'Mit Lebensdaten und ausführlichem Profil' })[t] +
      '</small></span>' + ic('chevRight') + '</button>').join('') + '</div>', wide() ? 'modal' : '');
}
function openSearch() {
  openSheet('<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button><h2 class="stitle">Suchen</h2>' +
    '<label class="searchfield">' + ic('search') + '<input id="gq" type="search" placeholder="Personen, Ereignisse, Epochen …" autocomplete="off"></label><div id="gres"></div>', 'tall' + (wide() ? ' modal' : ''));
  drawSearch('');
  setTimeout(() => { const i = $('#gq'); if (i) i.focus(); }, 60);
}
function drawSearch(q) {
  const r = search(q).slice(0, 60);
  $('#gres').innerHTML = r.length ? '<div class="list">' + r.map(it => itemRow(it)).join('') + '</div>' : '<p class="note center">' + (all().length ? 'Nichts gefunden' : 'Noch keine Einträge') + '</p>';
}
function openFilter() {
  const o = TL.opt;
  const names = [...new Set(all().filter(i => i.type !== 'epoch').map(groupOf))];
  const order = S.meta.groupOrder || [];
  const sorted = names.sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
    const ma = Math.min(...all().filter(i => groupOf(i) === a).map(startA)), mb = Math.min(...all().filter(i => groupOf(i) === b).map(startA));
    return ma - mb;
  });
  let h = '<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button><h2 class="stitle">Anzeige</h2>';
  h += '<h3 class="sec-h">Auf der Zeitleiste zeigen</h3><div class="list">' + Object.keys(TYPES).map(t =>
    '<label class="lrow"><span class="sw c-' + TYPES[t].color + '">' + typeIcon(t) + '</span><span class="grow">' + TYPES[t].many + '</span><span class="switch"><input type="checkbox" data-show="' + t + '"' + (o.show[t] !== false ? ' checked' : '') + '><i></i></span></label>').join('') + '</div>';
  if (sorted.length) {
    h += '<h3 class="sec-h">Gruppen<small>Reihenfolge von oben nach unten</small></h3><div class="list">' + sorted.map((g, i) =>
      '<div class="lrow"><button class="ibtn neutral" data-act="gtoggle" data-v="' + esc(g) + '" aria-label="Ein-/ausklappen">' + ic(o.collapsed[g] ? 'chevRight' : 'chevDown') + '</button><span class="grow">' + esc(g) + '</span>' +
      (i > 0 ? '<button class="ibtn neutral" data-act="gup" data-v="' + esc(g) + '" aria-label="Nach oben">' + ic('up') + '</button>' : '') + '</div>').join('') + '</div>' +
      '<div class="row gap"><button class="btn small" data-act="gall" data-v="1">Alle einklappen</button><button class="btn small" data-act="gall" data-v="0">Alle aufklappen</button></div>';
  }
  openSheet(h, wide() ? 'modal' : '');
  UI.filterOrder = sorted;
}

/* ---------- Sync ---------- */
const ago = t => {
  if (!t) return 'noch nie';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return 'vor ' + Math.round(s / 60) + ' Min.';
  if (s < 86400) return 'vor ' + Math.round(s / 3600) + ' Std.';
  return new Date(t).toLocaleDateString('de-DE');
};
/* Warnhinweis, wenn die Daten nicht (mehr) im Repo gesichert werden */
function syncWarn() {
  if (!Sync.enabled()) return '<button class="card warnbar" data-act="syncsetup">' + ic('warn') + '<span class="grow">Daten nicht gesichert<small>Nur auf diesem Gerät gespeichert. Tippen, um den Sync einzurichten.</small></span>' + ic('chevRight') + '</button>';
  if (Sync.state.error && Date.now() - Sync.state.last > 2 * 864e5) return '<button class="card warnbar" data-act="syncsetup">' + ic('warn') + '<span class="grow">' + (Sync.state.last ? 'Seit ' + Math.max(2, Math.floor((Date.now() - Sync.state.last) / 864e5)) + ' Tagen nicht gesichert' : 'Noch nie gesichert') + '<small>' + esc(Sync.state.error) + '. Tippen für Details.</small></span>' + ic('chevRight') + '</button>';
  return '';
}
function syncUi() {
  const b = $('#syncBtn');
  if (b) {
    const on = Sync.enabled();
    b.hidden = false; b.dataset.act = on ? 'syncnow' : 'syncsetup';
    b.innerHTML = ic(!on || (Sync.state.error && !Sync.state.busy) ? 'warn' : 'sync');
    b.classList.toggle('err', !on || (!!Sync.state.error && !Sync.state.busy));
    b.classList.toggle('spin', !!Sync.state.busy);
    b.title = !on ? 'Nicht gesichert – Sync einrichten' : Sync.state.error ? 'Sync-Fehler: ' + Sync.state.error : 'Synchronisieren (zuletzt ' + ago(Sync.state.last) + ')';
  }
  const st = $('#syStatus');
  if (st) st.textContent = Sync.state.busy ? 'Synchronisiere …' : Sync.state.error ? 'Fehler: ' + Sync.state.error : 'Zuletzt: ' + ago(Sync.state.last);
}
/* Neue Daten aus dem Hintergrund: still einarbeiten, nichts springt */
function afterSync() {
  TL.relayout(true);
  if (UI.view !== 'timeline' && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) rerenderKeep();
  if (!UI.ed) refreshDetail();
  sideCounts();
}
function openBackups() {
  openSheet('<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button><h2 class="stitle">Frühere Stände</h2><p class="note">Lade …</p>', wide() ? 'modal' : '');
  Sync.backups().then(list => {
    $('#sheetBody').innerHTML = '<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button><h2 class="stitle">Frühere Stände</h2>' +
      '<p class="note">Ein Stand ersetzt alle Einträge durch die aus der Sicherung. Auch das wird wieder gespeichert, du kannst es also rückgängig machen.</p>' +
      '<div class="list">' + list.map((x, i) => '<button class="lrow act" data-act="restore" data-v="' + x.sha + '"><span class="grow">' + new Date(x.date).toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short' }) + (i === 0 ? '<small>aktueller Stand</small>' : '') + '</span>' + ic('chevRight') + '</button>').join('') + '</div>';
  }).catch(e => { $('#sheetBody').innerHTML = '<h2 class="stitle">Frühere Stände</h2><p class="note">Fehler: ' + esc(e.message) + '</p>'; });
}

/* ---------- Ereignisse ---------- */
function onBackgroundTap() { if (wide() && UI.sel) closeDetail(); else if (UI.sel) { UI.sel = null; TL.select(null); } }

document.addEventListener('click', e => {
  const nav = e.target.closest('button[data-view]');
  if (nav) { if (UI.view !== nav.dataset.view) { UI.view = nav.dataset.view; UI.q = ''; render(); } else if (UI.view === 'timeline') TL.fit(true); return; }
  if (e.target.classList && e.target.classList.contains('backdrop')) { if (UI.ed) return; closeSheet(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act, id = el.dataset.id, v = el.dataset.v, w = el.dataset.w;
  const ed = UI.ed;
  switch (a) {
    case 'close': closeSheet(); break;
    case 'closedetail': closeDetail(); break;
    case 'open': openItem(id); break;
    case 'new': openEditor(v); break;
    case 'add': openAdd(); break;
    case 'search': openSearch(); break;
    case 'edit': openEditor(id); break;
    case 'showtl': UI.view = 'timeline'; render(); if (!wide()) closeSheet(); setTimeout(() => TL.focus(id), 60); if (wide()) openItem(id, 'timeline'); break;
    case 'more': UI.open[v] = true; refreshDetail(); break;
    case 'etype': UI.etype = v; UI.q = ''; render(); break;

    case 'edcancel': { const back = sheetBack; UI.ed = null; if (back && !wide()) back(); else closeSheet(); break; }
    case 'edsave': edSave(); break;
    case 'eddelete': deleteItem(ed.draft.id); break;
    case 'edtype': ed.draft.type = v; ed.draft.color = TYPES[v].color; redrawEditor(); break;
    case 'edcolor': ed.draft.color = v; document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.v === v)); break;
    case 'edgroup': ed.draft.group = v; redrawEditor(); break;
    case 'dmode': {
      const old = ed.draft[w] || {};
      ed.draft[w] = v === 'none' ? null : { k: v, ca: !!old.ca, pm: old.pm || 0, y: v === 'abs' ? (old.k === 'abs' ? old.y : null) : undefined, era: old.era, ref: old.ref, at: old.at || (w === 'end' ? 'end' : 'start'), off: v === 'abs' ? undefined : (old.off || 0), dir: old.dir };
      if (v === 'rel' && !ed.draft[w].ref) { ed.picker = { kind: 'ref', w }; ed.pq = ''; }
      redrawDate(w); if (w === 'start') updatePreview('end');
      const inp = document.querySelector('#dblk-' + w + ' input[type=number]'); if (inp && v !== 'rel') inp.focus();
      break;
    }
    case 'dera': { const D = ed.draft[w]; D.era = v; if (D.y) D.y = Math.abs(D.y) * (v === 'v' ? -1 : 1); redrawDate(w); if (w === 'start') updatePreview('end'); break; }
    case 'ddir': { const D = ed.draft[w]; D.dir = v; D.off = Math.abs(+D.off || 0) * (v === 'vor' ? -1 : 1); redrawDate(w); if (w === 'start') updatePreview('end'); break; }
    case 'dat': ed.draft[w].at = v; redrawDate(w); if (w === 'start') updatePreview('end'); break;
    case 'pick': ed.picker = { kind: v, w }; ed.pq = ''; if (v === 'ref') redrawDate(w); else if (v === 'rel') $('#edRels').innerHTML = relsHtml(); else $('#edLinks').innerHTML = linksHtml(); setTimeout(() => { const q = $('#pkq'); if (q) q.focus(); }, 30); break;
    case 'pickclose': { const k = ed.picker && ed.picker.kind, pw = ed.picker && ed.picker.w; ed.picker = null; if (k === 'ref') redrawDate(pw); else if (k === 'rel') $('#edRels').innerHTML = relsHtml(); else $('#edLinks').innerHTML = linksHtml(); break; }
    case 'pkchoose': {
      const pk = ed.picker; ed.picker = null;
      if (pk.kind === 'ref') { ed.draft[pk.w].ref = id; redrawDate(pk.w); if (pk.w === 'start') updatePreview('end'); }
      else if (pk.kind === 'rel') { const t = ($('#relType') || {}).value || ed.relType; ed.relType = t; if (!ed.draft.rel.some(r => r.id === id && r.type === t)) ed.draft.rel.push({ type: t, id }); $('#edRels').innerHTML = relsHtml(); }
      else { if (ed.draft.links.indexOf(id) < 0) ed.draft.links.push(id); $('#edLinks').innerHTML = linksHtml(); }
      break;
    }
    case 'reldel': ed.draft.rel.splice(+el.dataset.i, 1); $('#edRels').innerHTML = relsHtml(); break;
    case 'linkdel': ed.draft.links.splice(+el.dataset.i, 1); $('#edLinks').innerHTML = linksHtml(); break;
    case 'secadd': {
      ed.draft.sections.push({ title: v, text: '' }); $('#edSecs').innerHTML = sectionsHtml();
      const tas = document.querySelectorAll('#edSecs ' + (v ? 'textarea' : 'input')); const last = tas[tas.length - 1]; if (last) last.focus();
      break;
    }
    case 'secdel': { const i = +el.dataset.i, s = ed.draft.sections[i]; if ((s.text || '').trim() && !confirm('Abschnitt „' + (s.title || '') + '“ entfernen?')) break; ed.draft.sections.splice(i, 1); $('#edSecs').innerHTML = sectionsHtml(); break; }
    case 'secup': { const i = +el.dataset.i, s = ed.draft.sections; [s[i - 1], s[i]] = [s[i], s[i - 1]]; $('#edSecs').innerHTML = sectionsHtml(); break; }

    case 'gtoggle': TL.toggleGroup(v); openFilter(); break;
    case 'gall': TL.setAllGroups(v === '1'); openFilter(); break;
    case 'gup': {
      const ord = UI.filterOrder.slice(), i = ord.indexOf(v);
      if (i > 0) { [ord[i - 1], ord[i]] = [ord[i], ord[i - 1]]; S.meta.groupOrder = ord; S.meta.m = Date.now(); save(); TL.relayout(true); openFilter(); }
      break;
    }

    case 'syncnow': Sync.now(true); break;
    case 'syncsetup': UI.view = 'more'; render(); setTimeout(() => { const r = $('#syRepo'); if (r) { r.scrollIntoView({ block: 'center' }); r.focus(); } else { const s = $('#syStatus'); if (s) s.scrollIntoView({ block: 'center' }); } }, 30); break;
    case 'syncon': {
      const repo = $('#syRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, ''), tok = $('#syTok').value.trim();
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !tok) { toast('Bitte Repo (name/repo) und Token eingeben'); break; }
      el.disabled = true;
      Sync.test(repo, tok).then(r => {
        Sync.setCfg(Object.assign(Sync.cfg(), { repo, token: tok }));
        if (!r.private) toast('Achtung: Das Repo ist öffentlich');
        render(); syncUi(); Sync.now(true);
      }).catch(err => { el.disabled = false; toast(err.message); });
      break;
    }
    case 'syncoff': if (confirm('Verbindung trennen? Die Daten auf diesem Gerät bleiben erhalten.')) { Sync.setCfg(Object.assign(Sync.cfg(), { repo: '', token: '' })); syncUi(); render(); } break;
    case 'backups': openBackups(); break;
    case 'demoon': {
      if (Sync.enabled() && !confirm('Beispieldaten laden? Sie werden auch in dein Repo synchronisiert, lassen sich aber jederzeit wieder entfernen.')) break;
      const n = Demo.load(); closeSheet(); UI.view = 'timeline'; render(); TL.fit(true); toast(n + ' Beispiel-Einträge geladen'); break;
    }
    case 'demooff': if (confirm('Alle Beispieldaten entfernen? Auch bearbeitete Beispiel-Einträge werden gelöscht, deine eigenen bleiben.')) { const n = Demo.remove(); closeDetail(); TL.relayout(true); rerenderKeep(); toast(n + ' Beispiel-Einträge entfernt'); } break;
    case 'restore':
      Sync.loadAt(v).then(b => {
        const n = Object.keys(b.items || {}).length;
        if (!confirm('Diesen Stand übernehmen? Er enthält ' + n + ' Einträge. Deine aktuellen Einträge werden ersetzt.')) return;
        return Sync.restore(v).then(() => { closeSheet(); closeDetail(); TL.relayout(true); rerenderKeep(); toast('Früherer Stand wiederhergestellt'); });
      }).catch(err => toast(err.message));
      break;
    case 'export': {
      const blob = new Blob([JSON.stringify({ format: 'chronika-sync', v: 1, saved: Date.now(), items: S.items, tomb: S.tomb, meta: S.meta }, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'chronika-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      break;
    }
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { UI.q = t.value; rerenderKeep(); return; }
  if (t.id === 'gq') { drawSearch(t.value); return; }
  if (t.id === 'pkq' && UI.ed) { UI.ed.pq = t.value; $('#pkres').innerHTML = pickerResults(); return; }
  if (UI.ed && t.closest('#sheet')) edField(t);
  if (t.classList.contains('grow-ta')) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 900) + 'px'; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.show) { TL.opt.show[t.dataset.show] = t.checked; TL.saveOpt(); TL.relayout(true); return; }
  if (t.id === 'importFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const data = JSON.parse(txt);
      if (!data || data.format !== 'chronika-sync') throw new Error('Keine Chronika-Datei');
      const before = all().length;
      const M = Sync.merge({ items: S.items, tomb: S.tomb, meta: S.meta }, data);
      S.items = M.items; S.tomb = M.tomb; S.meta = Object.assign({ m: 0, groupOrder: [] }, M.meta);
      save(); TL.relayout(true); rerenderKeep();
      toast((all().length - before) + ' Einträge ergänzt');
    }).catch(err => toast('Import fehlgeschlagen: ' + err.message));
    t.value = '';
    return;
  }
  if (UI.ed && t.closest('#sheet') && (t.tagName === 'SELECT' || t.type === 'checkbox')) edField(t);
});

document.addEventListener('keydown', e => {
  const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === 'Escape') {
    if (typing) { document.activeElement.blur(); if (!UI.ed && !sheetOpen()) return; }
    if (UI.ed && UI.ed.picker) { const k = UI.ed.picker; UI.ed.picker = null; if (k.kind === 'ref') redrawDate(k.w); else redrawEditor(); return; }
    if (sheetOpen()) { if (UI.ed) { const back = sheetBack; UI.ed = null; if (back && !wide()) back(); else closeSheet(); } else closeSheet(); return; }
    if (UI.sel) closeDetail();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && UI.ed) { e.preventDefault(); edSave(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || sheetOpen()) return;
  if (e.key === '/') { e.preventDefault(); openSearch(); return; }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openAdd(); return; }
  if (UI.view === 'timeline' && TL.key(e)) e.preventDefault();
});

$('#main').addEventListener('scroll', e => { $('#top').classList.toggle('scrolled', e.target.scrollTop > 4); }, { passive: true });
mqWide.addEventListener('change', () => { if (UI.sel) { const id = UI.sel; closeSheet(); closeDetail(); openItem(id, 'timeline'); } });

/* Sheet wie bei iOS mit dem Finger nach unten wegziehen */
(function sheetDrag() {
  const sh = $('#sheet'), panel = sh.querySelector('.panel');
  let y0 = 0, dy = 0, on = false, live = false, t0 = 0;
  panel.addEventListener('touchstart', e => {
    on = false;
    if (sh.classList.contains('modal') || e.touches.length > 1 || UI.ed) return;
    if (!e.target.closest('.grab-zone') && (panel.scrollTop > 0 || e.target.closest('input, textarea, select'))) return;
    on = true; live = false; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now();
  }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (!on) return;
    dy = e.touches[0].clientY - y0;
    if (!live) { if (dy < -4 || panel.scrollTop > 0) { on = false; return; } if (dy < 6) return; live = true; panel.style.transition = 'none'; }
    e.preventDefault();
    panel.style.transform = 'translateY(' + Math.max(0, dy - 6) + 'px)';
  }, { passive: false });
  const end = () => {
    if (!on) return; on = false;
    if (!live) return;
    panel.style.transition = '';
    const go = dy > Math.min(150, panel.offsetHeight * 0.28) || (dy > 50 && Date.now() - t0 < 260);
    panel.style.transform = '';
    if (go) closeSheet();
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
})();

/* ---------- Start ---------- */
Icons.hydrate();
TL.mount($('#tl'));
render();
syncUi();
if (Sync.enabled()) Sync.now(false);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Sync.enabled()) Sync.now(false); });
window.addEventListener('online', () => { if (Sync.enabled()) Sync.now(false); });
setInterval(syncUi, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* egal */ });

/* Neue Version: Sobald der Service Worker eine neue Fassung übernommen hat, einen Hinweis zeigen.
   Beim Zurückkehren in die App und alle 30 Minuten wird nach Updates geschaut. */
(function () {
  if (!('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || document.getElementById('updBar')) return;
    const b = document.createElement('button');
    b.id = 'updBar'; b.className = 'glass'; b.setAttribute('role', 'status');
    b.innerHTML = Icons.svg('sync') + '<span>Neue Version verfügbar</span><b>Neu laden</b>';
    b.addEventListener('click', () => location.reload());
    document.body.appendChild(b);
  });
  const check = () => navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { /* offline */ });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 30 * 60 * 1000);
})();

/* Kein Zoom per Doppeltipp (iOS): touch-action allein greift nicht überall. Beim zweiten schnellen Tippen
   wird das Standardverhalten (Zoom) unterdrückt und der Klick selbst ausgelöst, damit schnelles Tippen weiter funktioniert. */
(function noDoubleTapZoom() {
  let start = null, last = 0;
  document.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const t = e.changedTouches[0];
    if (!start || e.touches.length || !t || Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10 || e.timeStamp - start.t > 400) { start = null; return; }
    start = null;
    const quick = e.timeStamp - last < 350;
    last = e.timeStamp;
    if (!quick || !e.cancelable || e.target.closest('input, textarea, select, [contenteditable], .leaflet-container')) return;
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY }));
  }, { passive: false });
})();
