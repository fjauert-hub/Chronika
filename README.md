# Chronika

Deine eigene Zeitleiste der biblischen Geschichte – zum persönlichen Studium.
Epochen, Zeitabschnitte, Ereignisse und Personen legst du selbst an und beschreibst sie; Personen bekommen ein ausführliches Profil.

Läuft als Web-App (PWA) auf iPhone, iPad und Mac, auch offline. Kein Build-Schritt, keine Abhängigkeiten.

## Funktionen

- **Zeitleiste** mit Zoom von Jahrtausenden bis zu einzelnen Jahren (zwei Finger, Trackpad, ⌥ + Mausrad, Doppeltippen, Tasten + / −, 0 = alles)
- **Automatische Spuren**: Gleichzeitige Einträge bekommen eigene Zeilen; wird es zu voll, entstehen Bündel („+7 Personen“), die sich beim Hineinzoomen auffächern
- **Gruppen** (z. B. „Patriarchen“, „Könige Judas“): ein-/ausklappbar, Reihenfolge wählbar
- **Daten**: Jahreszahl (v. Chr./n. Chr.), *ca.* und *± Jahre*, oder **relativ** („480 Jahre nach dem Auszug“), Alter/Dauer; Kreisbezüge werden erkannt
- **Profile**: Beschreibung, eigene Abschnitte, Rollen, Namensbedeutung, Bibelstellen, Beziehungen (mit automatischer Gegenrichtung), Verknüpfungen
- Automatisch berechnet: **Zeitgenossen**, Ereignisse in der Lebenszeit, passende Epoche
- Text mit **fett**, *kursiv*, Überschriften, Listen, Zitaten und `[[Name]]`-Links
- **Sync** über ein privates GitHub-Repo, jeder Eintrag wird einzeln zusammengeführt; frühere Stände wiederherstellbar; zusätzlich Export/Import als Datei

## Sync einrichten

1. Privates Repo anlegen (z. B. `chronika-daten`, mit README).
2. GitHub → Settings → Developer settings → Fine-grained tokens → nur dieses Repo, **Contents: Read and write**.
3. In Chronika unter **Mehr** Repo (`name/chronika-daten`) und Token eintragen.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `model.js` | Datenmodell, Datumsrechnung, Aufteilung der Zeitleiste |
| `timeline.js` | Zeichnen, Zoomen, Gesten |
| `app.js` | Ansichten, Profil, Bearbeiten |
| `sync.js` | GitHub-Sync |
| `sw.js` | Offline-Cache (Version bei Änderungen erhöhen) |
