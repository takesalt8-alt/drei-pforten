---
name: roblox-spiele
description: Roblox-Spiele planen, bauen, reparieren und veröffentlichen, mit sicherem Luau-Code. Verwenden, sobald es um Roblox, Roblox Studio, Luau, Rojo, RemoteEvents, DataStores, Gamepasses, Entwicklerprodukte oder Robux geht, auch wenn der Name Roblox nicht fällt, aber Genre oder Begriffe darauf hindeuten (Obby, Tycoon, Simulator, Leaderstats, "Script in ServerScriptService"). Gilt für neue Spielideen, ganze Spiele, einzelne Skripte, Fehlermeldungen aus dem Output, Cheat-Schutz, Handy-Bedienung, Ruckeln, Spielstände, Shops und Fragen zur Veröffentlichung. Use for any Roblox or Luau game development task, in any language. Nicht für Browser- oder Unity-Spiele und nicht für Cheats oder Exploits.
---

# Roblox-Spiele

Ziel: ein Spiel, das beim ersten Druck auf „Play“ läuft, Cheatern standhält, keine Spielstände verliert und am Handy Spaß macht. Wer fragt, ist oft kein Programmierer. Antworte in der Sprache der Person und erkläre Klickwege statt Fachbegriffe.

## 1. Arbeitsweg feststellen

Prüfe, was du hast, und nimm den ersten passenden Weg:

1. **Studio-Werkzeuge verbunden** (z. B. `execute_luau`, `multi_edit`, `start_stop_play`): direkt in Studio bauen und testen. Vorher `references/studio-verbinden.md` lesen.
2. **Projekt mit `default.project.json`**: Dateien bearbeiten, Aufbau und Stil des Projekts beibehalten.
3. **Du kannst Dateien erzeugen, und es geht um ein neues Spiel**: Vorlage kopieren (Abschnitt 3) und die fertige `.rbxlx` übergeben. Die Person öffnet sie mit Doppelklick in Studio.
4. **Nur Chat**: Skripte einzeln ausgeben. Zu jedem gehören Name, Art (Script, LocalScript, ModuleScript) und Ort im Explorer. Ein Skript am falschen Ort läuft gar nicht oder ohne Fehlermeldung ins Leere, deshalb nie weglassen.

Roblox Studio gibt es nur für Windows und Mac. Wer nur ein Handy hat, kann das Ergebnis dort nicht öffnen: gleich sagen, nicht erst am Ende.

## 2. Erst die Spielschleife, dann der Code

Bei einer neuen Idee kläre in ein bis zwei Sätzen: Was tut man alle 10 Sekunden, was hat man nach 10 Minuten, warum kommt man morgen wieder? Fehlt etwas, triff eine sinnvolle Annahme, nenne sie und bau los. Lies für Genres, Balance und Shop `references/spieldesign.md`.

Bau zuerst die kleinste spielbare Fassung. Eine laufende Schleife mit einem Upgrade ist mehr wert als zehn halbe Systeme, weil man erst beim Spielen merkt, ob es Spaß macht.

## 3. Vorlage

`assets/vorlage/` ist ein lauffähiges Mini-Spiel: Münzen sammeln, Tempo kaufen, Rangliste, sicherer Spielstand, Robux-Käufe vorbereitet.

```bash
cp -r <skill>/assets/vorlage ./mein-spiel      # danach "name" in default.project.json ändern
python3 <skill>/scripts/build_place.py ./mein-spiel ./mein-spiel.rbxlx
```

Gibt es `rojo`, nimm stattdessen `rojo build mein-spiel -o mein-spiel.rbxlx`.

| Datei | Aufgabe |
|---|---|
| `src/shared/Config.luau` | Alle Zahlen: Preise, Mengen, Produkte |
| `src/server/PlayerData.luau` | Spielstand. Lesen mit `get`, ändern nur mit `update` |
| `src/server/RemoteGuard.luau` | Rate und Typen jedes Remotes prüfen |
| `src/server/Purchases.luau` | Einziger `ProcessReceipt` |
| `src/server/World.luau` | Testwelt, macht Platz, sobald ein eigener `SpawnLocation` da ist |
| `src/server/Main.server.luau` | Startet alles, enthält die Upgrade-Regel |
| `src/client/Main.client.luau` | Anzeige und Knöpfe |

Neues Feld im Spielstand: in `defaults()` und im Typ `Data` ergänzen, bei Bedarf in `publish()` als Attribut anzeigen. Alte Stände bekommen den Startwert automatisch. Übernimm `PlayerData`, `RemoteGuard` und `Purchases` möglichst unverändert. Ihre Reihenfolgen (sperren, speichern, erst dann bestätigen) sind getestet und leicht kaputtzumachen.

In ein bestehendes Projekt gehört nur, was dort fehlt. Nutzt es schon ProfileStore oder ein ähnliches Modul, bleib dabei: Zwei Speichersysteme überschreiben sich gegenseitig.

## 4. Regeln, die immer gelten

- **Der Server entscheidet.** Alles auf dem Client kann ein Cheater lesen und ändern. Ein Remote sagt „ich will Upgrade X“, nie „gib mir 500 Münzen“ oder „das kostet 0“. Preis, Schaden, Abstand, Abklingzeit und Besitz prüft der Server. Details: `references/sicherheit.md`.
- **Spielstand nie mit leeren Daten überschreiben.** Scheitert das Laden, darf nicht mit Startwerten gespeichert werden. Details und Käufe: `references/daten-und-kaeufe.md`.
- **`ProcessReceipt` nur einmal setzen** und erst nach geglücktem Speichern `PurchaseGranted` zurückgeben. Sonst zahlen Leute Robux für nichts.
- **Handy zuerst.** Viele spielen mit dem Daumen. `Activated` statt `MouseButton1Click`, Knöpfe ab 44 Pixel, Joystick- und Sprungbereich frei. Details: `references/handy-und-leistung.md`.
- **Moderne Luau-Schreibweise.** `task.wait`, `task.spawn`, `task.delay` statt `wait`, `spawn`, `delay`. `--!strict` in neuen Dateien. Dienste über `game:GetService`. `Parent` zuletzt setzen. Verbindungen und Tabellen beim Verlassen aufräumen.
- **`WaitForChild` auf dem Client** für alles, was repliziert wird. Bei Streaming können Teile der Karte jederzeit fehlen.
- **Text von Spielern** (Tiernamen, Schilder) auf dem Server mit `TextService:FilterStringAsync` filtern. Chat läuft über `TextChatService`, kein Eigenbau.
- **Nichts erfinden.** Unsichere API-Namen in der Doku nachschlagen: https://create.roblox.com/docs. IDs für Bilder, Sounds, Produkte und Gamepässe kommen von der Person oder aus einer Suche. Sonst Platzhalter setzen und sagen, wo die echte Nummer hinkommt.

## 5. Fehler suchen

Lass dir die rote Zeile aus dem Output (Ansicht > Output) mit Skriptname und Zeilennummer geben. Häufige Ursachen:

| Symptom | Meist |
|---|---|
| `attempt to index nil with ...` | Objekt noch nicht da oder anders benannt |
| `Infinite yield possible` | Name oder Ort im `WaitForChild` stimmt nicht |
| Läuft im Test, aber andere sehen es nicht | Änderung nur im LocalScript |
| Skript tut gar nichts | falsche Skriptart oder falscher Ort |
| Spielstand bleibt in Studio leer | Spiel nicht veröffentlicht oder Studio-Zugriff auf API-Dienste aus |
| Kauf wird nie gutgeschrieben | zweites `ProcessReceipt` überschreibt das erste |

Nenne die Ursache, nicht nur neuen Code. Ein `pcall` um den Fehler herum versteckt ihn bloß.

## 6. Prüfen und übergeben

Mit Studio-Verbindung: Test starten, Output lesen, Bild ansehen, beheben, wiederholen. Ohne Verbindung hast du das Spiel **nicht** in Roblox getestet. Sag das und gib eine kurze Prüfliste mit:

1. Datei öffnen, „Play“ drücken, Output auf rote Zeilen prüfen.
2. Den neuen Teil ausprobieren (konkret benennen).
3. Handy testen: im Testmenü den Geräte-Emulator wählen.
4. Mehrspieler testen: lokalen Server mit zwei Spielern starten.
5. Spielstand testen: Spiel zuerst privat veröffentlichen, in den Spieleinstellungen unter Sicherheit den Studio-Zugriff auf API-Dienste einschalten. Am besten in einer Testkopie, denn Studio schreibt sonst in echte Spielstände.

Sag am Ende in wenigen Sätzen, was jetzt geht, was noch Platzhalter ist und was der sinnvollste nächste Schritt wäre.

Bei Bitten um Exploits, gestohlene Spiele, Robux-Generatoren oder Tricks gegen die Roblox-Regeln: ablehnen, stattdessen beim eigenen Spiel oder Cheat-Schutz helfen.
