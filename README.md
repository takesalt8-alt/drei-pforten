# Drei Pforten

Pixel-Dungeon-Spiel. Spielen: https://takesalt8-alt.github.io/drei-pforten/

Zehn Helden, sechs Welten, drei Türen pro Raum, solo oder online zu zweit.

- **Speichern:** Solo-Läufe werden beim Betreten jedes Raums gespeichert und lassen sich über „Weiterspielen“ fortsetzen. Der Raum beginnt dann von vorn.
- **Halle der Seelen:** Jeder beendete Lauf bringt Seelen für acht dauerhafte Verbesserungen.
- **Verfluchte Pforten:** Türen mit rotem Totenkopf führen in schwerere Räume (sechs Flüche) mit besserer Belohnung.
- **Bündnisse:** Zwölf Artefakt-Paare geben zusammen einen Bonus. Übersicht im Pausenmenü.
- **Perfektes Ausweichen:** Wer im letzten Moment durch einen Angriff rollt, landet als Nächstes einen kritischen Treffer und lädt den Skill schneller.
- **Schwierigkeit:** Normal, Schwer und nach dem ersten Sieg Albtraum.

Spielstand, Seelen und Optionen liegen lokal im Browser.

# Hufschlag – Dein Reiterhof

Pixel-Reitspiel (Ordner `reitspiel/`). Spielen: https://takesalt8-alt.github.io/drei-pforten/reitspiel/

# Pfortenwacht – Tower Defense

Pixel-Tower-Defense (Ordner `pfortenwacht/`). Spielen: https://takesalt8-alt.github.io/drei-pforten/pfortenwacht/

# Garagenlicht – Laura, Garageboy & Spirit

Pixel-Rätsel-Plattformer für drei Figuren (Ordner `garagenlicht/`). Laura springt doppelt, Garageboy schiebt Kisten und repariert Maschinen, Spirit schwebt durch Gitter und entzündet Laternen. Sechs Level von der Garage bis zum Funkturm, dazu ein Endboss: der Rauschkönig. Online zu dritt spielbar: Unter „Zusammen spielen“ eröffnet einer einen Raum, die anderen treten mit dem Code bei, jeder steuert eine Figur auf seinem eigenen Gerät. Spielen: https://takesalt8-alt.github.io/drei-pforten/garagenlicht/

# Sternensturm – Weltraum-Shooter

Arcade-Weltraum-Shooter fürs Handy (Ordner `sternensturm/`). Vier Galaxien mit eigenen Bossen, Nova-Bombe, Streifschüsse, 16 Gegnertypen, Upgrades und Schiff-Skins. Online zu zweit spielbar: Unter „Mehrspieler“ erstellt einer einen Raum, der andere tritt mit dem Code bei. Spielen: https://takesalt8-alt.github.io/drei-pforten/sternensturm/

# Rostlicht – 3D-Shooter

Ego-Shooter fürs Handy (Ordner `rostlicht/`). Auf der verlassenen Raumstation Halde 9 sind die Wartungsroboter durchgedreht. Sechs Level in drei Gebieten, fünf Waffen, sechs Gegnertypen, zwei Bosse, eine Werkstatt für Verbesserungen und eine Geschichte über Funk. Nach dem Abspann gibt es einen Endlosmodus mit Wellen und Bestwert. Läuft offline und lässt sich zum Startbildschirm hinzufügen. Spielen: https://takesalt8-alt.github.io/drei-pforten/rostlicht/

**Steuerung am Handy (Querformat):** Linker Daumen läuft, der Joystick erscheint dort, wo du aufsetzt. Rechts wischen zum Umsehen. Knöpfe für Schießen (halten und weiter zielen), Zielen, Nachladen, Ausweichen, Granate und Waffenwechsel (halten öffnet die Auswahl). In den Optionen: Empfindlichkeit, Knopfgröße, Linkshänder-Modus, Y-Achse, Zielhilfe, automatisches Schießen, Kamerawackeln und Grafikstufe.

**Am PC:** WASD, Maus, linke/rechte Maustaste, R nachladen, Leertaste ausweichen, G Granate, 1 bis 5 oder Mausrad für Waffen, E benutzen, Esc Pause.

**Technik:** Kein Build-Schritt, keine fremden Server, rund 1,6 MB. Der Spielstand liegt lokal im Browser. Wer am Spiel etwas ändert, erhöht `VERSION` in `rostlicht/sw.js`, sonst behalten installierte Geräte die alte Fassung.

**Quellen:** [three.js](https://threejs.org/) r170 (MIT-Lizenz, liegt in `rostlicht/vendor/`). Modelle, Level, Texturen, Bilder, Symbole, Zierschrift, Geräusche und Musik sind selbst erzeugt, überwiegend per Code beim Laden.

# Letzter Zug – Horror im U-Bahnhof

3D-Horrorspiel in der Ego-Perspektive für Handy und PC (Ordner `letzterzug/`). Du bist Nachtaufsicht im Bahnhof Hallgrund. Der letzte Zug ist weg, der Strom fällt aus, und etwas im nassen Mantel sucht nach dir. Finde fünf Sicherungen, bring sie ins Stellwerk und entkomme. Keine Waffen, nur Taschenlampe, Verstecke und Ruhe. Drei Schwierigkeitsgrade, sieben Dokumente, zwei Enden. Fundorte wechseln mit jeder Schicht. Ein Pfeil zeigt den Weg zum nächsten Ziel (abschaltbar). Spielen: https://takesalt8-alt.github.io/drei-pforten/letzterzug/

**Steuerung am Handy:** Linker Daumen läuft, weit nach vorn ziehen rennt. Rechts wischen zum Umsehen. Knöpfe für Benutzen, Schleichen und Lampe.

**Am PC:** WASD, Maus, Umschalt rennen, C schleichen, E benutzen, F Lampe, Esc Pause mit Fluchtplan.

**Technik:** Kein Build-Schritt, keine fremden Server. Karte und Wegfindung in `js/map.js`, Einrichtung in `js/world.js`, Verhalten des Gegners in `js/monster.js`, Ablauf in `js/main.js`. Der Spielstand liegt lokal im Browser.

**Quellen:** [three.js](https://threejs.org/) r170 (MIT, `letzterzug/vendor/`). Schriften: Overpass und Reenie Beanie (SIL Open Font License), Special Elite (Apache License 2.0). Modelle, Texturen, Schilder, Geräusche und Musik entstehen per Code.

# Talwärts – Skirennen

3D-Skispiel im Stil alter Wintersportplakate für Handy (hoch und quer) und PC (Ordner `talwaerts/`). Fünf Pisten vom Sonnenhang bis zur Schwarzen Wand, dazu der Endlosmodus „Lawine“. Es zählt nur die Uhr: Jedes verpasste Tor kostet 1,5 Sekunden, Drehungen, Saltos, Grabs, umgefahrene Schneemänner und knappe Vorbeifahrten ziehen Zeit ab. Der Geist der eigenen Bestzeit fährt mit. Medaillen schalten Anzüge frei. Spielen: https://takesalt8-alt.github.io/drei-pforten/talwaerts/

**Steuerung am Handy:** Links ziehen lenkt, nach vorn geht in die Hocke, nach hinten bremst. Rechts tippen springt.

**Am PC:** Pfeiltasten oder WASD, Leertaste springt, R neu starten, Esc Pause. Gamepads gehen auch.

**In der Luft:** Seitlich halten dreht, hoch oder runter neu drücken macht einen Salto, Sprungtaste neu halten einen Grab.

**Technik:** Kein Build-Schritt, keine fremden Server. Pisten und Farbwelten in `js/tracks.js`, Gelände als Höhenfeld in `js/course.js`, Fahrphysik in `js/player.js` (beide ohne three.js, also auch in Node testbar), Darstellung in `js/world.js`. Der Spielstand liegt lokal im Browser.

**Quellen:** [three.js](https://threejs.org/) r170 (MIT, `talwaerts/vendor/`). Schrift: Jost (SIL Open Font License). Modelle, Geräusche und Musik entstehen per Code.
