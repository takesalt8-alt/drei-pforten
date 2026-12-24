# Glutschwur

2.5D-Kampfspiel im Browser: 3D-Figuren und 3D-Arenen, gekämpft wird seitlich auf einer Ebene, 1 gegen 1.
Alte Magie trifft auf zerfallene Industrie. Figuren, Namen, Logo und Klänge sind eigene Entwürfe.

| Kämpfer | Stil | So spielt es sich |
| --- | --- | --- |
| Varek Sohl | Ausgewogen | Glutgeschoss, Aufwärtshaken gegen Sprünge, solide Combos |
| Ilva Rauk | Schnell | Kurze Reichweite, lange Schlagfolgen, bleibt immer dran |
| Brockmar | Grappler | Langsam und zäh, Befehlswurf geht durch jeden Block |
| Quint | Fernkampf | Lichtgeschosse in drei Bahnen, Rückzug, schwach im Nahkampf |
| Fennick Trug | Trickser | Taucht hinter dem Gegner auf, legt Fallen, wirft Sporen im Bogen |
| Tolvan Ehrenklang | Konter | Fängt Schläge ab und wirft Geschosse zurück |
| Corvin Blatt | Kartenkämpfer | Wirft reihum drei Karten mit eigener Wirkung. Haben alle getroffen, kommt der Joker |

**Arenen:** Gießkathedrale (Feuer und Mondlicht), Sturmdeck (Regen und Blitze), Wurzelbahnhof (Pilzlicht und Nebel).

**Modi:** Arcade (sechs Gegner, dann der eigene Schatten), Einzelkampf gegen die KI, zwei Spieler, Training.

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
| `npx tsx tools/balance.ts schwer 100 kurz` | KI gegen KI, Siegtabelle in Prozent. Ohne `kurz` mit Schaden je Move |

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
| `projectile` | Geschoss mit Tempo, Lebensdauer, Trefferzahl; `max` begrenzt, wie viele gleichzeitig fliegen |
| `grab`, `range` | Befehlswurf: greift ab dieser Entfernung, nicht blockbar |
| `counter` | Konterfenster: `into` für Schläge, wirft Geschosse zurück |
| `deck` | Blatt eines Kartenkämpfers: `cards` mit Schaden (`hit`) und Flugbahn (`light`, `heavy`) je Karte, dazu `joker` |
| `card`, `draw`, `heavy` | Move wirft die oberste Karte, blättert um `by` Karten weiter, nutzt die Flugbahn der schweren Taste |
| `teleport` | taucht zu Tick `at` hinter dem Gegner auf |
| `script` | feste Trefferfolge nach Wurf, Super oder Finisher; `swap` wechselt die Seite |
| `lean` | Vorlage des Körpers beim Angriff, schreibt `tools/reach.ts` |

Unter `ai` steht, wie die KI den Kämpfer führt: `range` (Wohlfühlabstand), `aggression`, `projectile`, `keep` (hält Abstand), `combos`.

Tastenfolgen stehen in `input` wie auf dem Ziffernblock: `236P` heißt runter, runter-vor, vor, Schlag.

`npx tsx tools/reach.ts` vergleicht die Trefferzonen mit der Animation. Mit `--fit` überschreibt es `box` (nur bei
normalen Moves) und `lean` in den Kämpferdateien.

## Neuer Kämpfer

1. `src/data/fighters/<id>.json` anlegen, am einfachsten als Kopie, und in `src/data/roster.ts` eintragen.
2. Animationen in `src/anim/<id>.ts` schreiben und in `src/anim/index.ts` eintragen. `bench.html?f=<id>&c=hp,hk` zeigt sie als Bildfolge.
3. Modell nach `docs/modelle.md` bauen, als STL ausgeben und mit `npx tsx tools/models.ts <stl-ordner> <id>` umwandeln.
4. Ablauf, Kamera und Effekte des Finishers stehen in `src/render/finishers.ts`.

Das Aussehen über das Modell hinaus steht in `src/anim/index.ts` unter `LOOKS`: Stoppeln, Schmutz, Haarlänge, Größe von Kopf, Hals, Händen und Füßen.
Kartenzeichen stehen in `src/data/symbols.ts`, die Karten selbst zeichnet `src/render/cards.ts`.

## Bildschärfe

Die Leinwand läuft in voller Bildschirmauflösung. Die innere Auflösung senkt das Spiel in der Einstellung „Auto“ nur,
wenn 60 Bilder sonst nicht erreichbar sind, und nimmt es zurück, falls das nichts bringt. Die Stufen stehen als `ECO` in `src/render/stage.ts`.

## Neue Arena

1. Farben, Nebel und Licht in `src/data/arenas.ts` eintragen.
2. Bauteile wie in `docs/modelle.md` bauen und umwandeln.
3. Aufbau in `src/render/arenas/<id>.ts` schreiben (Klasse von `Arena` ableiten) und in `src/render/arenas/index.ts` eintragen.

## Aufbau

- `src/sim`: Kampfkern mit festem Zeitschritt, ohne Grafik und ohne Browser
- `src/data`: Kämpfer, Moves, Arenen, Regeln
- `src/anim`: Haltungen, Skelett, Bewegungen
- `src/render`: Arenen, Licht, Kamera, Effekte, Finisher
- `src/core`: Eingaben, Klang, Einstellungen, Arcade-Leiter
- `src/ui`: Anzeige und Menüs
- `modelle`: Baupläne der 3D-Modelle, `public/models` die umgewandelten Dateien
