# Seven Lives: Auftrag für Claude auf dem PC

Roblox-Kurzvideo (9:16, ca. 80 s, Englisch) nach dem Skill `roblox-in-this-town`. Mit der Person Deutsch reden, in einfachen Worten.
Auf dem PC ist noch keine Software eingerichtet: erst prüfen, was fehlt, dann Schritt für Schritt helfen.

## Schon erledigt
- **Die Hauptfigur ist ein Junge** (Wunsch der Person): braune Haare, gelber Hoodie mit Herz. Dazu gehört die Jungenstimme `stimme-junge.mp3`, Wortzeiten in `film/voice.json`. Sie ersetzt die Stimmen A und B.
- Ein fertiges Video im Klötzchen-Stil (76 s, ohne Roblox Studio gerendert) gibt es schon. Quellcode in `film/`: `core.js` Figuren und Orte, `shots.js` Einstellungen, `audio.py` Geräusche und Musik, `render.cjs` Bilder. Die Pfade zur Stimme in `voice.py` und `audio.py` müssen angepasst werden. Bildideen von dort dürfen übernommen werden.
- Die Geschichte ist freigegeben: `script.txt`, ein Satz pro Zeile. Nicht ohne Rückfrage ändern.
- Zwei Stimmen zur Wahl (Kokoro, kostenlos), auf etwa -16 LUFS gebracht: `stimme-A.mp3` (af_heart, Tempo 1.2) und `stimme-B.mp3` (am_puck, Tempo 1.05). Beide sind durch die Jungenstimme überholt.
- Wortzeiten je Stimme: `words-A.json`, `words-B.json` (`w` Wort, `s` Start, `e` Ende in Sekunden, `line` Skriptzeile). Satzzeiten: `sentences-*.json`.
- Wortzeiten stammen aus einer Spracherkennung. Einzelne Wörter ohne Treffer sind nach Buchstabenzahl verteilt, vor allem „two hundred and twelve“. Untertitel dort nachprüfen.

## Noch zu tun (Reihenfolge des Skills)
1. Roblox Studio, seinen MCP-Server, Python und ffmpeg einrichten.
2. Farbstil und Hauptfigur als Bild zur Wahl zeigen.
3. Nur Ort 1 bauen und zeigen, auf das Ja warten, dann den Rest.

## Was die Geschichte im Bild braucht
- **Herzen über jedem Kopf** sind die Regel des Videos und müssen ohne Ton lesbar sein: 7 bei den Leuten, 1 beim Helden. Sie sind Zähler im Bild, keine Untertitel.
- **Mias roter Riesenhut verdeckt ihre Herzen.** Bis „The wind took her hat“ darf ihr Zähler nie zu sehen sein. Wer das Video zweimal schaut, soll merken, dass nie Herzen über dem Hut stehen.
- **Der Held hat nach jedem Aufwachen am Brunnen genau 1 Herz**, nie 0 und nie 2.
- Bei „Everything went dark“ kurz abblenden. Den Treffer selbst nicht zeigen: Er würde Mias Lüge verraten.
- Verlorene Leben sind ein Gag (Herz platzt, Figur weg, Figur steht am Brunnen). Kein Blut, keine Verletzungen.
- Am Ende hat jeder aus der Stadt 6, der Held 212.

## Rollen
Ich-Erzähler (Held), Mia (roter Riesenhut), Mom, Mister Huss, Bäcker (Schürze, Mütze), Busfahrer, Stadtleute.

## Orte
Marktplatz mit Brunnen und Uhrturm, Straße, Schule, Schwimmbad. Der Marktplatz kommt mehrmals vor.

## Ort 1: Marktplatz, Zeilen 1 bis 6 (Stimme A: 0,0 bis 13,6 s)
| Zeile | Bild |
|---|---|
| 1 „everybody has seven lives“ | Ab Bild 0 eine Figur mittelgroß im Bild, sieben Herzen über dem Kopf, dahinter der volle Platz |
| 2 „Except me.“ | Der Held im selben Platz, ein einziges Herz, trockener Blick |
| 3 „floating over your head“ | Kamera zieht über den Platz, überall Herzen |
| 4 „wake up at the fountain“ | Jemandem platzt ein Herz, er sitzt tropfnass am Brunnen und geht einfach weiter |
| 5 „sneezed too hard“ | Mister Huss niest sich vom Platz und steht am Brunnen |
| 6 „spicy burger“ | Bäcker beißt dreimal ab, drei Herzen platzen, das vierte Mal beißt er wieder |
