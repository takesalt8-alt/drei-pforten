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

# Himmelswal – Sprungspiel zwischen Meer und Sternen

Ein-Finger-Spiel für Handy und PC (Ordner `himmelswal/`). Die Sterne sind ins Meer gefallen. Ein kleiner Wal sammelt sie am Grund ein, holt in der Tiefe Schwung und springt sie zurück in ihre Sternbilder. Acht Sternbilder mit eigenen Regeln (Laternen, Quallen, Schattenkalmare, Packeis, Nordlicht, Gewitter), ein Endboss, sechs Farbkleider und nach zwei Sternbildern die Endlose Nacht mit Bestwert. Spielen: https://takesalt8-alt.github.io/drei-pforten/himmelswal/

**Steuerung am Handy (hoch oder quer):** Daumen irgendwo auflegen und ziehen, der Wal schwimmt dorthin. Knopf rechts, zweiter Finger oder kurzes Tippen ist der Flossenschlag, auch einmal in der Luft. Jeder gesetzte Stern gibt einen neuen.

**Am PC:** Maus oder Pfeiltasten/WASD lenken, Klick oder Leertaste für den Flossenschlag, Esc Pause. Gamepad geht auch.

**Technik:** Kein Build-Schritt, keine fremden Server, rund 170 KB. Landschaft per Shader (`sky.js`), Figuren per Canvas, Musik und Geräusche per WebAudio erzeugt. Der Spielstand liegt lokal im Browser. Schriften: Caprasimo und Figtree (OFL, Lizenz in `himmelswal/fonts/`).
