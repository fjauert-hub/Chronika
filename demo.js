'use strict';
/* Beispieldaten zum Ausprobieren. Alle Einträge haben demo: true und feste IDs (demo-…),
   lassen sich also mehrfach laden, ohne doppelt zu entstehen, und mit einem Tipp wieder entfernen.
   Daten nach gängiger konservativer Chronologie, meist als „ca.“ markiert. */
const Demo = (() => {
  const A = (y, o) => Object.assign({ k: 'abs', y }, o || {});
  const ca = (y, pm) => A(y, { ca: true, pm: pm || 0 });
  const R = (ref, off, at, o) => Object.assign({ k: 'rel', ref: 'demo-' + ref, at: at || 'start', off }, o || {});
  const age = (off, o) => Object.assign({ k: 'dur', off }, o || {});

  /* [typ, id, titel, beginn, ende, extra] */
  const E = [
    /* Epochen */
    ['epoch', 'ep-patr', 'Zeit der Patriarchen', ca(-2166), A(-1876), { color: 'brown' }],
    ['epoch', 'ep-aeg', 'Israel in Ägypten', A(-1876), R('auszug', 0), { color: 'orange' }],
    ['epoch', 'ep-wueste', 'Wüstenwanderung', R('auszug', 0), R('auszug', 40), { color: 'yellow' }],
    ['epoch', 'ep-richter', 'Landnahme & Richter', R('auszug', 40), ca(-1050), { color: 'green' }],
    ['epoch', 'ep-koenig', 'Vereintes Königreich', ca(-1050), A(-930), { color: 'purple' }],
    ['epoch', 'ep-geteilt', 'Geteiltes Reich', A(-930), A(-586), { color: 'indigo' }],
    ['epoch', 'ep-exil', 'Babylonisches Exil', A(-586), A(-538), { color: 'gray' }],
    ['epoch', 'ep-nachexil', 'Nach dem Exil', A(-538), ca(-430), { color: 'teal' }],
    ['epoch', 'ep-zwischen', 'Zwischen den Testamenten', ca(-430), ca(-5), { color: 'gray' }],
    ['epoch', 'ep-jesus', 'Leben Jesu', R('jesus', 0), R('tod', 0), { color: 'red' }],
    ['epoch', 'ep-gemeinde', 'Urgemeinde', R('tod', 0), ca(100), { color: 'blue' }],

    /* Patriarchen */
    ['person', 'abraham', 'Abraham', ca(-2166), age(175), { group: 'Patriarchen', alias: 'Abram', meaning: 'Vater vieler Völker', roles: 'Patriarch, Prophet', refs: '1. Mose 11,26–25,11; Römer 4; Hebräer 11,8–19',
      short: 'Von Gott aus Ur berufen, Vater des Glaubens',
      body: 'Gott ruft **Abram** aus Ur in Chaldäa und verheißt ihm Land, Nachkommen und Segen für alle Völker.\n\n# Stationen\n- Aufbruch aus Haran mit 75 Jahren\n- Bund mit Gott (1. Mose 15)\n- Geburt von [[Isaak]] mit 100 Jahren\n- Opferung Isaaks (1. Mose 22)\n\n> Und er glaubte dem HERRN, und das rechnete er ihm zur Gerechtigkeit.',
      sections: [{ title: 'Was ich lerne', text: 'Glaube heißt aufbrechen, ohne das Ziel schon zu sehen.' }, { title: 'Offene Fragen', text: '- Wie lange lebte er in Haran?\n- Was bedeutet *Melchisedek* für ihn?' }],
      rel: [{ type: 'ehe', id: 'demo-sara' }] }],
    ['person', 'sara', 'Sara', R('abraham', 10), age(127), { group: 'Patriarchen', alias: 'Sarai', meaning: 'Fürstin', refs: '1. Mose 17,15–23,2' }],
    ['person', 'isaak', 'Isaak', R('abraham', 100), age(180), { group: 'Patriarchen', meaning: 'Er lacht', refs: '1. Mose 21–35', rel: [{ type: 'vater', id: 'demo-abraham' }, { type: 'mutter', id: 'demo-sara' }, { type: 'ehe', id: 'demo-rebekka' }] }],
    ['person', 'rebekka', 'Rebekka', R('isaak', 20, 'start', { ca: true }), null, { group: 'Patriarchen', refs: '1. Mose 24–27' }],
    ['person', 'jakob', 'Jakob', R('isaak', 60), age(147), { group: 'Patriarchen', alias: 'Israel', meaning: 'Fersenhalter; Israel: Gott kämpft', refs: '1. Mose 25–50', rel: [{ type: 'vater', id: 'demo-isaak' }, { type: 'mutter', id: 'demo-rebekka' }, { type: 'geschwister', id: 'demo-esau' }] }],
    ['person', 'esau', 'Esau', R('isaak', 60), null, { group: 'Patriarchen', alias: 'Edom', refs: '1. Mose 25–36' }],
    ['person', 'josef', 'Josef', R('jakob', 91), age(110), { group: 'Patriarchen', roles: 'Verwalter Ägyptens', refs: '1. Mose 37–50', short: 'Von seinen Brüdern verkauft, in Ägypten erhöht', rel: [{ type: 'vater', id: 'demo-jakob' }] }],

    /* Mose & Wüste */
    ['person', 'mose', 'Mose', A(-1526), age(120), { group: 'Mose & Wüste', roles: 'Prophet, Anführer, Gesetzgeber', refs: '2.–5. Mose; Hebräer 11,23–29', meaning: 'aus dem Wasser gezogen',
      body: 'Führt Israel aus Ägypten. Am Sinai empfängt er das Gesetz.\n\n- 40 Jahre am Hof des Pharao\n- 40 Jahre in Midian\n- 40 Jahre in der Wüste', rel: [{ type: 'geschwister', id: 'demo-aaron' }, { type: 'geschwister', id: 'demo-mirjam' }] }],
    ['person', 'aaron', 'Aaron', A(-1529), age(123), { group: 'Mose & Wüste', roles: 'Hohepriester', refs: '2. Mose 4–4. Mose 20' }],
    ['person', 'mirjam', 'Mirjam', ca(-1535), R('auszug', 39), { group: 'Mose & Wüste', roles: 'Prophetin', refs: '2. Mose 15,20; 4. Mose 12; 20,1' }],
    ['person', 'josua', 'Josua', ca(-1500), age(110), { group: 'Mose & Wüste', roles: 'Heerführer, Nachfolger Moses', refs: 'Josua', rel: [{ type: 'lehrer', id: 'demo-mose' }, { type: 'vorgaenger', id: 'demo-mose' }] }],
    ['person', 'kaleb', 'Kaleb', R('auszug', -40, 'start', { ca: true }), null, { group: 'Mose & Wüste', refs: '4. Mose 13–14; Josua 14' }],

    /* Richter */
    ['person', 'otniel', 'Otniel', ca(-1370), ca(-1320), { group: 'Richter', roles: 'Richter', refs: 'Richter 3,7–11' }],
    ['person', 'ehud', 'Ehud', ca(-1316), ca(-1236), { group: 'Richter', roles: 'Richter', refs: 'Richter 3,12–30' }],
    ['person', 'debora', 'Debora', ca(-1209), ca(-1169), { group: 'Richter', roles: 'Prophetin, Richterin', refs: 'Richter 4–5' }],
    ['person', 'gideon', 'Gideon', ca(-1162), ca(-1122), { group: 'Richter', alias: 'Jerubbaal', roles: 'Richter', refs: 'Richter 6–8' }],
    ['person', 'jeftah', 'Jeftah', ca(-1087), ca(-1081), { group: 'Richter', roles: 'Richter', refs: 'Richter 11–12' }],
    ['person', 'simson', 'Simson', ca(-1075), ca(-1055), { group: 'Richter', roles: 'Richter, Nasiräer', refs: 'Richter 13–16' }],
    ['person', 'rut', 'Rut', ca(-1140, 30), null, { group: 'Richter', roles: 'Urgroßmutter Davids', refs: 'Rut' }],
    ['person', 'samuel', 'Samuel', ca(-1105), ca(-1015), { group: 'Richter', roles: 'Prophet, Richter, Priester', refs: '1. Samuel 1–25' }],

    /* Könige */
    ['person', 'saul', 'Saul', ca(-1080), A(-1010), { group: 'Könige', roles: 'König', refs: '1. Samuel 9–31' }],
    ['person', 'david', 'David', A(-1040), age(70), { group: 'Könige', roles: 'König, Psalmdichter, Prophet', meaning: 'Geliebter', refs: '1. Samuel 16 – 1. Könige 2; Psalmen', short: 'Mann nach dem Herzen Gottes',
      sections: [{ title: 'Begegnungen mit Gott', text: 'Salbung durch [[Samuel]], Bund in 2. Samuel 7.' }, { title: 'Fehler & Umkehr', text: 'Batseba und Urija, Psalm 51.' }],
      rel: [{ type: 'vorgaenger', id: 'demo-saul' }] }],
    ['person', 'salomo', 'Salomo', ca(-990), A(-930), { group: 'Könige', roles: 'König, Weisheitslehrer', refs: '1. Könige 1–11; Sprüche; Prediger', rel: [{ type: 'vater', id: 'demo-david' }, { type: 'vorgaenger', id: 'demo-david' }] }],
    ['person', 'rehabeam', 'Rehabeam', ca(-971), A(-913), { group: 'Könige', roles: 'König von Juda', rel: [{ type: 'vater', id: 'demo-salomo' }] }],
    ['person', 'jerobeam', 'Jerobeam I.', ca(-960, 10), A(-909), { group: 'Könige', roles: 'König von Israel', refs: '1. Könige 11–14' }],
    ['person', 'ahab', 'Ahab', ca(-900, 10), A(-852), { group: 'Könige', roles: 'König von Israel', refs: '1. Könige 16–22' }],
    ['person', 'hiskia', 'Hiskia', A(-740), A(-686), { group: 'Könige', roles: 'König von Juda', refs: '2. Könige 18–20; Jesaja 36–39' }],
    ['person', 'josia', 'Josia', A(-648), A(-609), { group: 'Könige', roles: 'König von Juda, Reformer', refs: '2. Könige 22–23' }],

    /* Propheten */
    ['person', 'elia', 'Elia', ca(-900, 10), ca(-850), { group: 'Propheten', roles: 'Prophet', refs: '1. Könige 17 – 2. Könige 2', rel: [{ type: 'begegnung', id: 'demo-ahab' }] }],
    ['person', 'elisa', 'Elisa', ca(-880, 10), ca(-795), { group: 'Propheten', roles: 'Prophet', refs: '1. Könige 19 – 2. Könige 13', rel: [{ type: 'lehrer', id: 'demo-elia' }] }],
    ['person', 'jona', 'Jona', ca(-800, 15), null, { group: 'Propheten', roles: 'Prophet', refs: 'Jona; 2. Könige 14,25' }],
    ['person', 'amos', 'Amos', ca(-800, 15), null, { group: 'Propheten', roles: 'Prophet', refs: 'Amos' }],
    ['person', 'jesaja', 'Jesaja', ca(-765), ca(-685), { group: 'Propheten', roles: 'Prophet', refs: 'Jesaja', rel: [{ type: 'begegnung', id: 'demo-hiskia' }] }],
    ['person', 'jeremia', 'Jeremia', ca(-650), ca(-570), { group: 'Propheten', roles: 'Prophet', refs: 'Jeremia; Klagelieder' }],
    ['person', 'hesekiel', 'Hesekiel', ca(-622), ca(-570), { group: 'Propheten', roles: 'Prophet, Priester', refs: 'Hesekiel' }],
    ['person', 'daniel', 'Daniel', ca(-620), ca(-535), { group: 'Propheten', alias: 'Beltschazar', roles: 'Prophet, Beamter in Babylon', refs: 'Daniel' }],

    /* Nach dem Exil */
    ['person', 'serubbabel', 'Serubbabel', ca(-570, 10), null, { group: 'Nach dem Exil', roles: 'Statthalter', refs: 'Esra 3–5; Haggai' }],
    ['person', 'ester', 'Ester', ca(-500, 10), null, { group: 'Nach dem Exil', alias: 'Hadassa', roles: 'Königin', refs: 'Ester' }],
    ['person', 'esra', 'Esra', ca(-480, 10), ca(-440, 10), { group: 'Nach dem Exil', roles: 'Schriftgelehrter, Priester', refs: 'Esra 7–10; Nehemia 8' }],
    ['person', 'nehemia', 'Nehemia', ca(-480, 10), ca(-420, 10), { group: 'Nach dem Exil', roles: 'Statthalter', refs: 'Nehemia' }],

    /* Neues Testament */
    ['person', 'johannesT', 'Johannes der Täufer', ca(-6), ca(29), { group: 'Neues Testament', roles: 'Prophet, Wegbereiter', refs: 'Lukas 1; 3; Matthäus 3; 14', rel: [{ type: 'verwandt', id: 'demo-jesus' }] }],
    ['person', 'maria', 'Maria', ca(-20, 5), null, { group: 'Neues Testament', roles: 'Mutter Jesu', refs: 'Lukas 1–2; Johannes 19,25' }],
    ['person', 'jesus', 'Jesus', ca(-5, 1), R('tod', 0), { group: 'Neues Testament', alias: 'Christus, Jesus von Nazareth', meaning: 'Jahwe rettet', roles: 'Messias, Sohn Gottes', refs: 'Matthäus; Markus; Lukas; Johannes', color: 'red',
      rel: [{ type: 'mutter', id: 'demo-maria' }], links: ['demo-taufe', 'demo-tod'] }],
    ['person', 'petrus', 'Petrus', ca(-1, 5), ca(66), { group: 'Neues Testament', alias: 'Simon, Kephas', roles: 'Apostel', refs: 'Evangelien; Apostelgeschichte 1–15; 1.–2. Petrus', rel: [{ type: 'lehrer', id: 'demo-jesus' }] }],
    ['person', 'johannesA', 'Johannes (Apostel)', ca(6, 5), ca(98, 5), { group: 'Neues Testament', roles: 'Apostel', refs: 'Johannes; 1.–3. Johannes; Offenbarung', rel: [{ type: 'lehrer', id: 'demo-jesus' }] }],
    ['person', 'paulus', 'Paulus', ca(5, 5), ca(67), { group: 'Neues Testament', alias: 'Saulus', roles: 'Apostel, Missionar', refs: 'Apostelgeschichte 7–28; Briefe' }],

    /* Zeitabschnitte */
    ['period', 'r-saul', 'Regierung Sauls', ca(-1050), A(-1010), { group: 'Regierungszeiten', color: 'purple' }],
    ['period', 'r-david', 'Regierung Davids', A(-1010), A(-970), { group: 'Regierungszeiten', color: 'purple' }],
    ['period', 'r-salomo', 'Regierung Salomos', A(-970), A(-930), { group: 'Regierungszeiten', color: 'purple' }],
    ['period', 'josef-aeg', 'Josef in Ägypten', R('josef', 17), R('josef', 0, 'end'), { group: 'Abschnitte', color: 'orange' }],
    ['period', 'missionsreisen', 'Missionsreisen des Paulus', ca(46), ca(57), { group: 'Abschnitte', color: 'blue', refs: 'Apostelgeschichte 13–21' }],
    ['period', 'wirken-jesu', 'Öffentliches Wirken Jesu', R('taufe', 0), R('tod', 0), { group: 'Abschnitte', color: 'red' }],

    /* Ereignisse */
    ['event', 'berufung', 'Berufung Abrams', R('abraham', 75), null, { refs: '1. Mose 12,1–4', links: ['demo-abraham'] }],
    ['event', 'aeg-zug', 'Jakob zieht nach Ägypten', A(-1876), null, { refs: '1. Mose 46' }],
    ['event', 'auszug', 'Auszug aus Ägypten', A(-1446, { pm: 30 }), null, { color: 'red', refs: '2. Mose 12–14; 1. Könige 6,1', short: 'Passa und Durchzug durchs Schilfmeer', links: ['demo-mose'] }],
    ['event', 'sinai', 'Gesetz am Sinai', R('auszug', 1), null, { refs: '2. Mose 19–20' }],
    ['event', 'jordan', 'Einzug ins Land Kanaan', R('auszug', 40), null, { refs: 'Josua 3–4', links: ['demo-josua'] }],
    ['event', 'tempel', 'Tempelbau beginnt', R('auszug', 480), null, { refs: '1. Könige 6,1', short: '480 Jahre nach dem Auszug, im 4. Jahr Salomos', links: ['demo-salomo'] }],
    ['event', 'teilung', 'Reichsteilung', A(-930), null, { refs: '1. Könige 12' }],
    ['event', 'samaria', 'Fall Samarias', A(-722), null, { refs: '2. Könige 17' }],
    ['event', 'jerusalem', 'Zerstörung Jerusalems', A(-586), null, { color: 'red', refs: '2. Könige 25; Jeremia 52' }],
    ['event', 'kyrus', 'Edikt des Kyrus', A(-538), null, { refs: 'Esra 1' }],
    ['event', 'tempel2', 'Zweiter Tempel geweiht', A(-516), null, { refs: 'Esra 6,15' }],
    ['event', 'mauer', 'Mauer Jerusalems vollendet', A(-444, { ca: true }), null, { refs: 'Nehemia 6,15' }],
    ['event', 'geburt', 'Geburt Jesu', R('jesus', 0), null, { refs: 'Matthäus 1–2; Lukas 2' }],
    ['event', 'taufe', 'Taufe Jesu', ca(26, 2), null, { refs: 'Matthäus 3,13–17' }],
    ['event', 'tod', 'Tod am Pfahl und Auferstehung', ca(30, 3), null, { color: 'red', refs: 'Matthäus 26–28; Johannes 18–20; Apostelgeschichte 5,30' }],
    ['event', 'pfingsten', 'Pfingsten', R('tod', 0), null, { refs: 'Apostelgeschichte 2' }],
    ['event', 'damaskus', 'Bekehrung des Paulus', ca(34, 2), null, { refs: 'Apostelgeschichte 9', links: ['demo-paulus'] }],
    ['event', 'tempel70', 'Zerstörung des Tempels', A(70), null, { color: 'red' }]
  ];

  function load() {
    const t = Date.now();
    let n = 0;
    E.forEach(([type, id, title, start, end, extra]) => {
      const it = Object.assign(newItem(type), { id: 'demo-' + id, title, start, end, demo: true, m: t }, extra || {});
      if (!S.items[it.id]) n++;
      S.items[it.id] = it;
      delete S.tomb[it.id];
    });
    save();
    return n;
  }
  function remove() {
    const t = Date.now();
    const ids = Object.keys(S.items).filter(id => S.items[id].demo);
    ids.forEach(id => { delete S.items[id]; S.tomb[id] = t; });
    all().forEach(o => {
      const r0 = (o.rel || []).length, l0 = (o.links || []).length;
      o.rel = (o.rel || []).filter(r => S.items[r.id]); o.links = (o.links || []).filter(x => S.items[x]);
      if (o.rel.length !== r0 || o.links.length !== l0) o.m = t;
    });
    save();
    return ids.length;
  }
  const count = () => all().filter(i => i.demo).length;
  return { load, remove, count };
})();
