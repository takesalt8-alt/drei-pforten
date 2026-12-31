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


# Heiße Kartoffel – Partyspiel

Wortspiel für ein Handy und 2 bis 12 Leute (Ordner `heissekartoffel/`). Eine Kategorie erscheint, oft mit Anfangsbuchstabe („Hobbys mit P“). Wer dran ist, sagt etwas Passendes, tippt auf „Gesagt!“ und gibt das Handy weiter. Nach zufälligen 30 bis 60 Sekunden platzt die Kartoffel, und wer sie hält, verliert ein Leben. Wer zuletzt übrig ist, gewinnt. Jeder Spieler hat eine eigene Kartoffelfigur, zwölf stehen zur Wahl. Spielen: https://takesalt8-alt.github.io/drei-pforten/heissekartoffel/

**Eigene Themen:** Aus einem eingetippten Thema wie „Berufe“ werden Aufgaben wie „Berufe mit P“. Als Claude-Artefakt schreibt sie die KI, auf GitHub Pages gibt es keine KI, dort wählt das Spiel zufällige Buchstaben (`js/themen.js`).

**Technik:** Kein Build-Schritt, keine fremden Server, läuft offline. Kategorien stehen in `js/kategorien.js`, die Rundendauer (`MIN_SEK`, `MAX_SEK`) oben in `js/main.js`. Namen und Einstellungen liegen lokal im Browser.

**Quellen:** Schriften Lilita One und Nunito (SIL Open Font License). Zeichnungen und Geräusche entstehen per Code.

# Partykiste – zehn Partyspiele für ein Handy oder online

Sammlung kurzer Minispiele für 2 bis 12 Leute, bei der ein einziges Handy herumgeht (Ordner `partykiste/`). Dabei sind Kritzeln, Wer ist der Spion?, Stirnraten, Verbotene Wörter, Pantomime, Wer würde eher?, Wahrheit oder Pflicht, Reaktionsduell, Tieftaucher und Fingersalat. Zu zweit gelten angepasste Regeln, nur der Spion braucht drei Leute. Jeder bekommt eine eigene Monsterfigur. Ihr sucht ein Spiel aus oder startet den Partymix mit 5, 10 oder 15 Runden. Punkte zählen über alle Spiele, am Ende kommt die Siegerehrung. Familienfreundlich, ohne Alkohol. Spielen: https://takesalt8-alt.github.io/drei-pforten/partykiste/

**Inhalte:** Mindestens 100 Begriffe, Fragen oder Aufgaben je Spiel, ohne Wiederholung, bis alles dran war. Eigene Wörter und Fragen lassen sich im Spiel hinzufügen und kommen öfter dran.

**Tieftaucher:** Angelehnt an Krillion. Zu sieben Kategorien tippt jeder heimlich ein Wort, seltene Wörter bringen bis zu 1.000 Meter Tiefe. Die Antwortlisten in `js/kategorien.js` sind von häufig nach selten sortiert, die Reihenfolge ist geschätzt. Fehlt ein Wort, entscheidet die Runde.

**Online-Party:** Jeder spielt am eigenen Handy, 2 bis 12 Leute. Einer eröffnet die Party und gibt den fünfstelligen Code oder den Link weiter. Alle zehn Spiele haben dafür eigene Regeln, bei denen getippt statt geredet wird, zum Beispiel Pantomime mit Emojis. Das Handy des Gastgebers führt das Spiel (`js/online.js`) und sollte offen bleiben. Verbunden wird über freie öffentliche MQTT-Server (EMQX, HiveMQ, Eclipse, Mosquitto), im Claude-Artefakt über dessen eingebauten Raum (`js/netz.js`). Die Nachrichten sind mit einem Schlüssel aus dem Party-Code verschlüsselt. Wer den Code kennt, kann mitlesen.

**Technik:** Kein Build-Schritt. An einem Handy läuft alles ohne Internet und ohne fremde Server, die Partykiste lässt sich zum Startbildschirm hinzufügen. Wörter und Fragen stehen in `js/inhalte.js`, die Minispiele in `js/spiele.js`, `js/tauchen.js` und `js/finger.js`, Uhr und gemeinsame Bildschirme in `js/buehne.js`, Ablauf und Punkte in `js/main.js`, Figuren in `js/figuren.js`, Geräusche in `js/ton.js`. Namen, Punkte und eigene Wörter liegen lokal im Browser.

**Quellen:** Schriften Titan One und Baloo 2 (SIL Open Font License). Zeichnungen und Geräusche entstehen per Code.

# Spiele-Rad – Zufallsgenerator für Roblox-Spielideen

Glücksrad, das Spielnamen wie „Steal A Potato“ erdreht (Ordner `spielerad/`): erst ein Tu-Wort, dann A oder The, dann ein Ding. Zur Wahl stehen 228 erste und 277 letzte Wörter. Zu jedem Namen entsteht ein fertiger Roblox-Prompt für eine KI, mit 18 Genres, Stimmung, Look, Spielerzahl, Größe, Besonderheit, Extras und eigenen Wünschen. Jedes Wort lässt sich einzeln neu drehen, gute Ideen bleiben mit dem Stern gespeichert, und die drei Wortlisten sind direkt auf der Seite änderbar. Ideen und Wörter liegen lokal im Browser. Schriften: Lilita One und Nunito (SIL Open Font License). Spielen: https://takesalt8-alt.github.io/drei-pforten/spielerad/

# Gezeiteninsel – Aufbauspiel mit Ebbe und Flut

Pixel-Aufbauspiel fürs Handy, hochkant und quer (Ordner `gezeiteninsel/`). Bei Ebbe sammelst du auf dem freien Meeresboden Holz, Muscheln und Metall und durchsuchst Wracks. Bei Flut steigt das Wasser jeden Tag höher, dann zählen dichte Dämme. Bis zur Sturmflut an Tag 10 muss der Leuchtturm wieder brennen. Acht Bauwerke, drei Gestrandete zum Retten, 13 Verbesserungen, drei Schwierigkeitsgrade und nach dem ersten Sieg ein Endlosmodus. Spielen: https://takesalt8-alt.github.io/drei-pforten/gezeiteninsel/

**Steuerung am Handy:** Linker Daumen läuft. Der große Knopf durchsucht, baut am Turm und flickt Dämme (halten). Der Hammer öffnet das Baumenü: Bauwerk wählen, auf die Insel tippen, Dämme und Stege lassen sich ziehen. Die Lampe verjagt Krabben. Linkshänder-Modus in den Optionen.

**Am PC:** WASD, E benutzen (halten), B bauen, 1 bis 9 Bauwerk wählen, F Lampe, T schneller, Esc Pause.

**Technik:** Kein Build-Schritt, keine fremden Server, läuft offline. Alle Werte fürs Balancing stehen in `js/daten.js`. Gelände in `js/welt.js`, Wasser (Ausbreitung je Feld, Bild je Pixel) in `js/wasser.js`, Regeln in `js/spiel.js`, Zeichnen in `js/bild.js`, Sprites in `js/figuren.js`, Menüs in `js/menue.js`. Gespeichert wird zu Beginn jedes Tages und am Abend, lokal im Browser.

**Quellen:** Schriften Jersey 15 und Nunito (SIL Open Font License). Figuren, Gelände, Geräusche und Musik entstehen per Code.
