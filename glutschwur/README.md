# Glutschwur

2.5D-Kampfspiel im Browser: 3D-Figuren und 3D-Arena, gekämpft wird seitlich auf einer Ebene, 1 gegen 1.
Alte Magie trifft auf zerfallene Industrie. Figuren, Namen, Logo und Klänge sind eigene Entwürfe.

**Stand:** erste spielbare Version mit zwei Kämpfern (Varek Sohl, Ilva Rauk) und einer Arena (Gießkathedrale).

## Starten

Du brauchst [Node.js](https://nodejs.org) ab Version 20.19 oder 22.12.

```bash
cd glutschwur
npm install
npm run dev
```

Dann die angezeigte Adresse öffnen, meist `http://localhost:5173`. Fürs Handy im selben WLAN die Adresse
hinter `Network:` nehmen und das Gerät quer halten.

| Befehl | Zweck |
| --- | --- |
| `npm test` | Regeln des Kampfkerns und KI-Duelle prüfen |
| `npm run build` | fertige Fassung nach `dist/` bauen |
| `npx tsx tools/balance.ts schwer 100` | KI gegen KI, zeigt Siege und Schaden je Move |

## Steuerung

| | Spieler 1 | Spieler 2 | Gamepad |
| --- | --- | --- | --- |
| Bewegen | W A S D | Pfeiltasten | Steuerkreuz, linker Stick |
| Schlag leicht / schwer | U / I | Num 4 / Num 5 | X / Y |
| Tritt leicht / schwer | J / K | Num 1 / Num 2 | A / B |
| Block (mit Ducken: tief) | Leertaste | Num 0 | RB, RT |
| Wurf | L | Num 3 | LB |
| Super, Finisher | O | Num 6 | LT |
| Pause | Esc | Esc | Start |

Dash: zweimal schnell vor oder zurück. Aufwärtshaken: Ducken + schwerer Schlag. Beinfeger: Ducken + schwerer Tritt.
Alle Tasten lassen sich in den Einstellungen ändern. Spezialattacken stehen im Spiel unter Pause, Move-Liste.

Im Training: `F1` Trefferzonen, `F2` Einzelbild, `F4` Einzelbild beenden, `F3` Verhalten des Gegners.
Grün ist verwundbar, Rot trifft, Gelb ist der Körper für die Kollision, Grau ist unverwundbar.

## Balancen

Alle Werte stehen in `src/data/fighters/<id>.json`, gemeinsame Regeln in `src/data/common.json`. 60 Ticks sind eine Sekunde.

| Feld | Bedeutung |
| --- | --- |
| `startup`, `active`, `recovery` | Ticks bis zum Treffer, Trefferdauer, Erholung |
| `damage`, `hitstun`, `blockstun`, `hitstop` | Schaden, Betäubung bei Treffer und Block, kurzer Stillstand |
| `box` | Trefferzone in Metern vor dem Kämpfer: Mitte `x`, `y`, Breite `w`, Höhe `h` |
| `guard` | `mid`, `low` (tief blocken), `overhead` (hoch blocken), `none` |
| `next`, `cancel` | Folgeschläge und erlaubte Abbrüche, daraus entstehen Combos |
| `strong` | abweichende Werte für die schwere Taste |
| `lean` | Vorlage des Körpers beim Angriff, schreibt `tools/reach.ts` |

Tastenfolgen stehen in `input` wie auf dem Ziffernblock: `236P` heißt runter, runter-vor, vor, Schlag.

`npx tsx tools/reach.ts` vergleicht die Trefferzonen mit der Animation. Mit `--fit` überschreibt es `box` (nur bei
normalen Moves) und `lean` in den Kämpferdateien.

## Neuer Kämpfer

1. `src/data/fighters/<id>.json` anlegen, am einfachsten als Kopie, und in `src/data/roster.ts` eintragen.
2. Animationen in `src/anim/<id>.ts` schreiben und in `src/anim/index.ts` eintragen. `bench.html?f=<id>&c=hp,hk` zeigt sie als Bildfolge.
3. Modell nach `docs/modelle.md` bauen, als STL ausgeben und mit `npx tsx tools/models.ts <stl-ordner> <id>` umwandeln.
4. Die Kamerafahrt des Finishers steht in `src/render/stage.ts`.

## Aufbau

- `src/sim`: Kampfkern mit festem Zeitschritt, ohne Grafik und ohne Browser
- `src/data`: Kämpfer, Moves, Regeln
- `src/anim`: Haltungen, Skelett, Bewegungen
- `src/render`: Arena, Licht, Kamera, Effekte
- `src/core`: Eingaben, Klang, Einstellungen
- `src/ui`: Anzeige und Menüs
- `modelle`: Baupläne der 3D-Modelle, `public/models` die umgewandelten Dateien
