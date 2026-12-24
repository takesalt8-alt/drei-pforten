// Alle Begriffe, Fragen und Aufgaben. Einfach Zeilen oder Wörter ergänzen.
const liste = t => t.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
const zeilen = t => t.split('\n').map(x => x.trim()).filter(Boolean);

const INHALTE = {
  // Dinge, die man in einer Minute malen kann
  kritzeln: liste(`
    Regenschirm, Leuchtturm, Pinguin, Fahrrad, Sonnenblume, Schneemann, Rakete, Krokodil, Eiswaffel, Brille,
    Giraffe, Schatzkarte, Hamburger, Spinne, Windmühle, Vulkan, Zahnbürste, Schildkröte, Heißluftballon, Piratenschiff,
    Kaktus, Feuerwehrauto, Tintenfisch, Schaukel, Drachen, Iglu, Mausefalle, Banane, Schloss, Traktor,
    Regenbogen, Fledermaus, Gitarre, Teekanne, Igel, Achterbahn, Hängematte, Brezel, Roboter, Zirkuszelt,
    Skateboard, Wasserhahn, Ampel, Schnecke, Einhorn, Spiegelei, Känguru, Kopfhörer, Badewanne, Pilz,
    Fußballtor, Eule, Koffer, Wäscheleine, Hubschrauber, Bienenstock, Gummistiefel, Palme, Seepferdchen, Kerze,
    Ananas, Rollschuh, Vogelscheuche, Mond, Taucher, Popcorn, Schubkarre, Marienkäfer, Krone, Angel,
    Briefkasten, Flamingo, Zelt, Lagerfeuer, Trommel, Schere, Wecker, Hai, Donut, Skelett,
    Riesenrad, Socken, Eichhörnchen, Mikrofon, Treppe, Pizza, Dinosaurier, U-Boot, Gießkanne, Schmetterling,
    Würfel, Bagger, Elefant, Vogelnest, Luftballon, Wippe, Qualle, Sanduhr, Zauberstab, Nudeln,
    Baumhaus, Pfau, Kamera, Rutsche, Muschel, Walross, Schaukelstuhl, Tannenbaum, Fernglas, Müllauto,
    Lutscher, Ritter, Ohrring, Insel, Klavier, Sternschnuppe, Hamsterrad, Wolkenkratzer, Kürbis, Flaschenpost,
    Schlittschuh, Ameise, Boxhandschuh, Gartenzwerg, Seilbahn, Vampir, Nilpferd, Fallschirm, Kaugummiautomat, Maulwurf`),

  // Orte und Dinge, über die man gut herumreden kann
  spion: liste(`
    Schwimmbad, Flughafen, Bäckerei, Zoo, Krankenhaus, Kino, Bauernhof, Schule, Supermarkt, Campingplatz,
    Museum, Bibliothek, Zahnarztpraxis, Bahnhof, Friseursalon, Strand, Skipiste, Freizeitpark, Restaurant, Turnhalle,
    Raumstation, Kreuzfahrtschiff, Spielplatz, Polizeiwache, Feuerwehr, Theater, Hotel, Tankstelle, Baustelle, Fußballstadion,
    Eisdiele, Waldhütte, Aquarium, Baumarkt, Postamt, Zirkus, Burg, Weihnachtsmarkt, Flohmarkt, Autobahn,
    Kühlschrank, Fahrstuhl, Waschmaschine, Fernseher, Sofa, Dachboden, Keller, Garten, Badezimmer, Garage,
    Geburtstagsparty, Hochzeit, Klassenfahrt, Grillabend, Silvester, Picknick, Umzug, Fasching, Halloween, Ostern,
    Smartphone, Rucksack, Kopfkissen, Handtuch, Regenjacke, Sonnenbrille, Zahnpasta, Schlüssel, Geldbeutel, Spiegel,
    Spaghetti, Erdbeere, Schokolade, Käse, Pommes, Gurke, Honig, Wassermelone, Pfannkuchen, Ketchup,
    Hund, Katze, Pferd, Goldfisch, Huhn, Biene, Kaninchen, Frosch, Wal, Hamster,
    Wüste, Dschungel, Südsee, Berg, Fluss, Höhle, Bauchnabel, Gewitter, Schnee, Vollmond,
    Bus, Straßenbahn, Segelboot, Taxi, Motorrad, Schlitten, Kindergarten, Tierarztpraxis, Bowlingbahn, Minigolfplatz,
    Trampolin, Teddybär, Puzzle, Buch, Blockflöte, Klobürste, Toaster, Bohrmaschine, Mülltonne, Adventskalender`),

  // Personen, Tiere, Figuren und Dinge, die man schnell erklären kann
  stirn: liste(`
    Weihnachtsmann, Osterhase, Rotkäppchen, Dornröschen, Schneewittchen, Rapunzel, Pinocchio, Robin Hood, Dracula, Frankenstein,
    Sherlock Holmes, Albert Einstein, Mozart, Kleopatra, Julius Cäsar, Christoph Kolumbus, Leonardo da Vinci, Beethoven, König Artus, Peter Pan,
    Pippi Langstrumpf, Harry Potter, Batman, Spider-Man, Micky Maus, Asterix, Biene Maja, Die Schlümpfe, Aschenputtel, Der gestiefelte Kater,
    Frau Holle, Hänsel und Gretel, Rumpelstilzchen, Froschkönig, Zahnfee, Sandmännchen, Nikolaus, Meerjungfrau, Drache, Hexe,
    Zauberer, Prinzessin, Pirat, Cowboy, Ninja, Wikinger, Astronaut, Mumie, Gespenst, Werwolf,
    Bäcker, Lehrerin, Pilotin, Feuerwehrmann, Clown, Detektiv, Tierärztin, Gärtner, Friseurin, Müllmann,
    Schiedsrichter, Köchin, Richter, Dirigent, Bademeister, Postbotin, Schornsteinfeger, Fotografin, Busfahrer, Imkerin,
    Faultier, Stinktier, Waschbär, Koala, Lama, Papagei, Tiger, Delfin, Eisbär, Erdmännchen,
    Gorilla, Kamel, Strauß, Biber, Wildschwein, Chamäleon, Piranha, Mücke, Regenwurm, Gans,
    Eiffelturm, Freiheitsstatue, Pyramide, Chinesische Mauer, Big Ben, Nordpol, Hollywood, Venedig, Weltall, Atlantis,
    Zahnspange, Klopapier, Fernbedienung, Wärmflasche, Taschenlampe, Bügeleisen, Staubsauger, Mikrowelle, Rasenmäher, Föhn,
    Seifenblase, Wasserpistole, Hüpfburg, Jo-Jo, Puppenhaus, Schlagzeug, Dudelsack, Trompete, Tischtennis, Limbo,
    Currywurst, Zuckerwatte, Sauerkraut, Lebkuchen, Knoblauch, Brokkoli, Döner, Sushi, Wackelpudding, Gummibärchen,
    Marathon, Sumoringen, Golf, Fallschirmspringen, Eiskunstlauf, Schach, Judo, Surfen, Hula-Hoop, Seiltanz,
    Schluckauf, Muskelkater, Sonnenbrand, Gänsehaut, Schnarchen, Glatze, Sommersprossen, Kitzeln, Montag, Mittagsschlaf,
    Schultüte, Hausaufgaben, Stau, Stromausfall, Schatzsuche, Karaoke, Nachtwanderung, Erdbeben, Klassenclown, Handyakku`),

  // Begriff: fünf verbotene Wörter
  verboten: zeilen(`
    Pizza: Italien, Käse, Teig, rund, Ofen
    Schneemann: Winter, Karotte, kalt, bauen, weiß
    Zahnarzt: Zähne, bohren, Mund, Praxis, Schmerzen
    Regenschirm: nass, Wetter, aufspannen, Tropfen, Wasser
    Fahrrad: Räder, treten, Lenker, Helm, fahren
    Geburtstag: Kuchen, Kerzen, Geschenke, älter, feiern
    Elefant: Rüssel, groß, grau, Afrika, Stoßzähne
    Fußball: Tor, rund, kicken, Mannschaft, Stadion
    Handy: telefonieren, Bildschirm, App, Akku, Nachricht
    Weihnachten: Baum, Geschenke, Dezember, Nikolaus, Plätzchen
    Kaffee: trinken, Bohne, Tasse, wach, braun
    Schule: Lehrer, lernen, Kinder, Klasse, Noten
    Strand: Sand, Meer, Urlaub, Sonne, baden
    Pirat: Schiff, Augenklappe, Schatz, Säbel, Meer
    Kino: Film, Popcorn, Leinwand, Karte, dunkel
    Katze: miau, Tier, Maus, Fell, schnurren
    Banane: gelb, krumm, Affe, Obst, Schale
    Feuerwehr: Brand, löschen, rot, Schlauch, Sirene
    Schlafen: Bett, Nacht, müde, Augen, träumen
    Dusche: Wasser, Bad, nass, Seife, waschen
    Spiegel: sehen, Gesicht, Glas, Bad, Bild
    Brille: Augen, sehen, Nase, Gläser, Optiker
    Friseur: Haare, schneiden, Schere, Salon, waschen
    Eis: kalt, Sommer, Kugel, Waffel, schlecken
    Flugzeug: fliegen, Himmel, Flügel, Pilot, Urlaub
    Gitarre: Musik, Saiten, spielen, Instrument, Band
    Zoo: Tiere, Käfig, Löwe, besuchen, füttern
    Vampir: Blut, Zähne, Dracula, Nacht, Knoblauch
    Trampolin: springen, hüpfen, hoch, Garten, Netz
    Pinguin: Eis, Frack, Vogel, Südpol, watscheln
    Supermarkt: einkaufen, Kasse, Wagen, Lebensmittel, bezahlen
    Wecker: klingeln, morgens, aufstehen, Uhr, Zeit
    Schokolade: süß, braun, Kakao, Tafel, essen
    Osterhase: Eier, verstecken, suchen, Ohren, Nest
    Computer: Maus, Tastatur, Bildschirm, Internet, Laptop
    Kuh: Milch, muh, Weide, Euter, Bauer
    Gewitter: Blitz, Donner, Regen, laut, Wetter
    Zahnbürste: putzen, Mund, Paste, morgens, Zähne
    Detektiv: Fall, Lupe, Sherlock, suchen, Verbrecher
    Kaugummi: kauen, Blase, kleben, Mund, Minze
    Achterbahn: Freizeitpark, schnell, Looping, schreien, fahren
    Hexe: Besen, zaubern, Warze, Katze, Kessel
    Buch: lesen, Seiten, Autor, Geschichte, Papier
    Toilette: Klo, Papier, spülen, müssen, Bad
    Schwimmbad: Wasser, Becken, Rutsche, Chlor, Badehose
    Polizei: blau, verhaften, Sirene, Dieb, Uniform
    Roboter: Maschine, Metall, Computer, künstlich, Mensch
    Nase: riechen, Gesicht, putzen, Schnupfen, atmen
    Biene: Honig, stechen, gelb, summen, Blume
    Clown: Zirkus, Nase, lustig, geschminkt, lachen
    Spaghetti: Nudeln, Italien, Tomatensoße, lang, Gabel
    Taschenlampe: Licht, dunkel, Batterie, leuchten, Strahl
    Lehrer: Schule, unterrichten, Klasse, Tafel, Schüler
    Regenbogen: Farben, Sonne, bunt, Himmel, Gold
    Rakete: Weltraum, Mond, fliegen, Start, Astronaut
    Hochzeit: heiraten, Ring, Braut, Kleid, Kirche
    Zirkus: Zelt, Clown, Manege, Artisten, Tiere
    Schere: schneiden, Papier, spitz, basteln, Stein
    Dinosaurier: ausgestorben, groß, Urzeit, Knochen, Echse
    Fernseher: gucken, Programm, Sofa, Bildschirm, Serie
    Kühlschrank: kalt, Küche, Essen, Milch, Tür
    Berg: hoch, klettern, Gipfel, Alpen, wandern
    Schnecke: langsam, Haus, Schleim, kriechen, Garten
    Popcorn: Mais, Kino, süß, salzig, platzen
    Burg: Ritter, Mittelalter, König, Mauer, Turm
    Koffer: packen, Reise, Urlaub, Griff, Kleidung
    Frosch: grün, quaken, Teich, hüpfen, küssen
    Zwiebel: weinen, schneiden, Küche, Schichten, Gemüse
    Luftballon: aufblasen, platzen, Geburtstag, Helium, rund
    Mond: Nacht, Himmel, Astronaut, Erde, rund
    Socken: Füße, Schuhe, stricken, Paar, anziehen
    Tanzen: Musik, bewegen, Disco, Schritte, Walzer
    Kartoffel: Pommes, Erde, schälen, Püree, Knolle
    Gespenst: Bettlaken, spuken, weiß, Geist, erschrecken
    Baby: klein, Windel, schreien, Schnuller, Kind
    Hund: bellen, Leine, Gassi, Tier, Knochen
    Uhr: Zeit, Zeiger, Arm, ticken, Stunde
    Angeln: Fisch, Haken, Wurm, See, Rute
    Skifahren: Schnee, Berg, Winter, Piste, Lift
    Camping: Zelt, Schlafsack, Natur, Urlaub, Wohnwagen
    Zauberer: Hut, Kaninchen, Stab, Trick, Magie
    Müll: Tonne, wegwerfen, stinken, Abfall, Eimer
    Bett: schlafen, Decke, Kissen, liegen, Matratze
    Bäcker: Brot, Brötchen, Mehl, früh, Ofen
    Schatzkarte: Pirat, Kreuz, suchen, Truhe, vergraben
    Ampel: rot, grün, gelb, Straße, warten
    Tomate: rot, Ketchup, Gemüse, Salat, rund
    Schmetterling: Raupe, Flügel, bunt, fliegen, Bauch
    Krankenhaus: Arzt, Patient, Operation, Bett, gesund
    Lachen: Witz, lustig, Humor, weinen, laut
    Giraffe: Hals, lang, Afrika, Flecken, Tier
    Pommes: Kartoffel, Ketchup, frittieren, Mayo, Gabel
    Treppe: Stufen, hoch, Aufzug, gehen, Geländer
    Astronaut: Weltall, Mond, Rakete, Anzug, schweben
    Hamster: Rad, Backen, Käfig, klein, Haustier
    Marmelade: Brot, Frühstück, Erdbeere, Glas, süß
    Schach: König, Brett, Figuren, matt, Springer
    Vulkan: Lava, Berg, ausbrechen, heiß, Feuer
    Kopfhörer: Musik, Ohren, hören, Kabel, laut
    Limonade: trinken, Zitrone, sprudeln, süß, Flasche
    Kindergarten: basteln, spielen, Erzieherin, klein, Schule
    Schlüssel: Tür, Schloss, öffnen, verlieren, Bund
    Stau: Auto, Autobahn, warten, stehen, Verkehr
    Karneval: Kostüm, verkleiden, Köln, Februar, Umzug
    Sandburg: Strand, bauen, Eimer, Schaufel, Meer
    Staubsauger: putzen, Boden, laut, Beutel, Dreck
    Schaukel: Spielplatz, hin, Kette, sitzen, schwingen
    Drachen: steigen, Wind, Schnur, Herbst, Feuer
    Pfannkuchen: Pfanne, Teig, Eier, flach, wenden
    Maulwurf: Hügel, Garten, blind, graben, Erde
    Kissen: Kopf, Bett, weich, Federn, schlafen
    Nudelsuppe: Löffel, Teller, heiß, Brühe, krank
    Wassermelone: Sommer, Kerne, rot, grün, Obst
    Fallschirm: springen, Flugzeug, Himmel, fallen, Leine
    Kitzeln: lachen, Fuß, Finger, Feder, Bauch`).map(z => {
    const [w, v] = z.split(':');
    return { w: w.trim(), v: liste(v) };
  }),

  // Tätigkeiten, Tiere und Situationen zum Vorspielen
  pantomime: zeilen(`
    Zähne putzen
    Auto fahren
    Einen Kuchen backen
    Gitarre spielen
    Mit dem Hund Gassi gehen
    Ein Baby wickeln
    Schlittschuh laufen
    Eine Glühbirne wechseln
    Fensterputzer
    Gewichtheber
    Seiltänzer
    Pinguin
    Angler
    Tennis spielen
    Ein Zelt aufbauen
    Eine Spinne entdecken
    Haare föhnen
    Bogenschießen
    Kellner mit vollem Tablett
    Astronaut auf dem Mond
    Eine heiße Pizza essen
    Roboter
    Ein Selfie machen
    Im Stau stehen
    Schuhe zubinden
    Huhn
    Einen Koffer zudrücken
    Tauchen
    Ein Gespenst sehen
    Klavier spielen
    Boxer
    Schlagzeug spielen
    Zwiebeln schneiden
    Im Regen ohne Schirm
    Affe
    Dirigent
    Einen Ballon aufblasen
    Wäsche aufhängen
    Känguru
    Zauberer
    Reiten
    Ein Geschenk auspacken
    Rasen mähen
    Frisch verliebt
    Torwart beim Elfmeter
    Ein Fahrrad aufpumpen
    Schlafwandler
    Yoga
    Staubsaugen
    Eine Mücke jagen
    Spaghetti essen
    Eine Tür, die klemmt
    Krokodil
    Skifahren
    Fahrstuhl fahren
    Mit Kaugummi am Schuh laufen
    Ein Bild aufhängen
    Bademeister
    Einen Schneemann bauen
    Schlange
    Achterbahn fahren
    Computer stürzt ab
    Golf spielen
    Sich verschlafen haben
    Friseurin
    Ein Eis, das schmilzt
    Einen schweren Schrank schieben
    Hula-Hoop
    Katze, die sich putzt
    Detektiv mit Lupe
    Popcorn im Kino essen
    Den Schlüssel suchen
    Surfen
    Vampir
    Eine Suppe versalzen
    Frosch
    Bus verpasst
    Fechten
    Ein Buch lesen, das sehr traurig ist
    Müll rausbringen
    Wackeliger Turm aus Klötzen
    Elefant
    Karaoke singen
    Schluckauf haben
    Unter der Dusche singen
    Eine Kokosnuss öffnen
    Verkehrspolizist
    Seilspringen
    Ein Pflaster abziehen
    Schornsteinfeger
    Klettern
    Geheimagent
    Sich verstecken
    Mit Stäbchen essen
    Eine Kuh melken
    Einschlafen im Unterricht
    Ballett tanzen
    Einen Reifen wechseln
    Cowboy
    Ostereier suchen
    Sonnencreme auftragen
    Handy fällt ins Wasser
    Faultier
    Rudern
    Über ein Hindernis stolpern
    Einen Drachen steigen lassen
    Ein Baum im Sturm
    Königin
    Hände eiskalt im Winter
    Waschmaschine im Schleudergang
    Eine Biene verfolgt dich
    Muskelkater
    Zug verabschieden
    Gummistiefel ausziehen
    Bergsteiger am Gipfel
    Erste Tanzstunde
    Toaster
    Marionette
    Flugbegleiterin
    Ein unsichtbarer Kasten`),

  // Wird zu "Wer würde eher ...?"
  eher: zeilen(`
    im Kino einschlafen
    auf einer einsamen Insel überleben
    sein Handy im Kühlschrank vergessen
    aus Versehen das falsche Klassenzimmer betreten
    einen Streit mit einem Navi anfangen
    im Schlafanzug einkaufen gehen
    zu spät zur eigenen Geburtstagsparty kommen
    mit einer Taube Freundschaft schließen
    beim Verstecken als Erstes gefunden werden
    ein ganzes Blech Pizza allein aufessen
    berühmt werden
    zum Mond fliegen
    sich im eigenen Wohnviertel verlaufen
    einen Weltrekord aufstellen
    über den eigenen Witz am lautesten lachen
    ein geheimes Superheldenleben führen
    zehn Katzen haben
    den Geburtstag der besten Freundin vergessen
    beim Lügen sofort rot werden
    eine Quizshow gewinnen
    einen Roboter bauen, der die Hausaufgaben macht
    beim Tanzen alle anderen vergessen
    vor einer kleinen Spinne weglaufen
    das letzte Stück Kuchen heimlich nehmen
    mit vollem Mund sprechen
    im Bus an der falschen Haltestelle aussteigen
    ein Buch in einer Nacht durchlesen
    auf einem Einhorn zur Arbeit reiten
    beim Horrorfilm die Augen zuhalten
    eine Rede vor tausend Leuten halten
    vergessen, warum er gerade ins Zimmer kam
    mit den eigenen Pflanzen reden
    einen Schatz finden und wieder verlieren
    eine eigene Fernsehsendung bekommen
    bei einem traurigen Zeichentrickfilm weinen
    in eine Glastür laufen
    die Weltherrschaft übernehmen
    im Winter ein Eis kaufen
    ein Zelt verkehrt herum aufbauen
    einen Tag ohne Handy durchhalten
    beim Kochen den Rauchmelder auslösen
    sich in der Schlange aus Versehen vordrängeln
    allen im Urlaub eine Postkarte schreiben
    mit zwei verschiedenen Socken herumlaufen
    einen Ohrwurm den ganzen Tag laut singen
    einen Marathon laufen
    beim Brettspiel schummeln
    um drei Uhr nachts Nudeln kochen
    ein Restaurant eröffnen
    einem Fremden zurückwinken, der jemand anderen gemeint hat
    alle Passwörter vergessen
    eine geheime Süßigkeitenschublade haben
    den Bus knapp verpassen
    ein Tier aus dem Zoo adoptieren wollen
    ein Buch über das eigene Leben schreiben
    beim Lachen vom Stuhl rutschen
    die Fernbedienung verlieren, während er darauf sitzt
    im Lotto gewinnen und den Schein verlegen
    ein Gespenst zum Tee einladen
    am ersten Ferientag früh aufstehen
    eine Woche nur Pfannkuchen essen
    beim Karaoke nicht mehr vom Mikrofon weggehen
    einen Lachanfall in einem stillen Raum bekommen
    das kleinste Problem in ein Abenteuer verwandeln
    auf ein selbst gemachtes Floß steigen
    mit Delfinen um die Wette schwimmen
    den Regenschirm genau am Regentag vergessen
    drei Nachspeisen hintereinander bestellen
    alles in Sprichwörtern beantworten
    einen Außerirdischen als Erstes begrüßen
    im Museum etwas anfassen
    ein peinlich langes Passwort benutzen
    beim Packen den halben Kleiderschrank mitnehmen
    ohne Karte durch den Dschungel finden
    eine Erfindung machen, die niemand braucht
    die eigene Brille suchen, obwohl sie auf der Nase sitzt
    mit einem Papagei diskutieren
    Bürgermeister oder Bürgermeisterin werden
    beim Bowling die Kugel in die falsche Bahn werfen
    alle in der Runde bekochen
    den Wecker siebenmal weiterschlummern lassen
    beim Versteckspiel einschlafen
    ein altes Schloss kaufen und dort wohnen
    einen Tanz erfinden, den dann alle tanzen
    im Möbelhaus eine Stunde lang den Ausgang suchen
    den Einkaufszettel zu Hause liegen lassen
    beim Zaubertrick den Trick verraten
    auf einem Kamel durch die Wüste reiten
    in einem Baumhaus wohnen
    eine Überraschungsparty aus Versehen verraten
    ein Selfie mit einer Kuh machen
    einen halben Tag lang Seifenblasen machen
    das Puzzle fertig machen und das letzte Teil verlieren
    als Clown im Zirkus auftreten
    in Hausschuhen aus dem Haus gehen
    die Anleitung erst lesen, wenn alles schief steht
    bei einer Schneeballschlacht gewinnen
    die ganze Nacht Sterne beobachten
    auf eine Bananenschale treten
    einem Staubsaugerroboter einen Namen geben
    mit dem Fahrrad um die Welt fahren
    den Kellner aus Versehen "Mama" nennen
    im Fasching drei Kostüme übereinander tragen
    ein Lied für das eigene Haustier schreiben
    im Freizeitpark jede Achterbahn zweimal fahren
    beim Eierlaufen das Ei verlieren
    das ganze Haus für eine verlorene Socke umräumen
    in einer Zeitmaschine zu den Dinosauriern reisen
    beim Bäcker vergessen, was er wollte
    einen Preis für den lustigsten Lacher gewinnen
    einen Drachen als Haustier zähmen
    mitten im Satz vergessen, was er sagen wollte`),

  wahrheit: zeilen(`
    Welches Essen könntest du jeden Tag essen?
    Was war dein lustigster Traum?
    Welches Lied singst du heimlich mit?
    Wovor hattest du als kleines Kind Angst?
    Welches Tier wärst du gern für einen Tag?
    Was ist das Verrückteste, das du je gegessen hast?
    Welche Superkraft hättest du gern, und was machst du damit zuerst?
    Was war dein bisher schönstes Geschenk?
    Welche Angewohnheit von dir ist richtig komisch?
    Worüber hast du zuletzt so gelacht, dass dir der Bauch wehtat?
    Mit wem in der Runde würdest du für einen Tag tauschen?
    Welche Ausrede benutzt du am liebsten?
    Was würdest du mit einer Million Euro als Erstes kaufen?
    Welches Wort schreibst du immer wieder falsch?
    Was kannst du richtig gut, ohne dass es alle wissen?
    Welchen Film kannst du immer wieder schauen?
    Was wolltest du als Kind werden?
    Was war dein größtes Missgeschick in der Küche?
    Worauf bist du stolz?
    Welche Süßigkeit teilst du nur ungern?
    Was würdest du auf eine einsame Insel mitnehmen?
    Welcher Geruch erinnert dich an früher?
    Was ist dein liebster Platz auf der ganzen Welt?
    Wie hieß dein erstes Kuscheltier?
    Was findest du an der Person links von dir toll?
    Welche Regel würdest du als König oder Königin einführen?
    Welches Gemüse würdest du für immer abschaffen?
    Wann hast du dich zuletzt so richtig verlaufen?
    Wie sieht dein perfekter Sonntag aus?
    Welches Lied macht dir sofort gute Laune?
    Mit welcher erfundenen Figur wärst du gern befreundet?
    Welche Jahreszeit bist du, und warum?
    Was hast du schon ewig nicht aufgeräumt?
    Welches Spiel gewinnst du fast immer?
    Bei welchem Spiel bist du eine schlechte Verliererin oder ein schlechter Verlierer?
    Was würdest du deinen Haustieren beibringen, wenn sie sprechen könnten?
    Was war dein bester Streich?
    Welchen Beruf würdest du gern mal eine Woche ausprobieren?
    Was nervt dich, obwohl es eigentlich egal ist?
    Welche drei Dinge hast du immer dabei?
    In welche Zeit würdest du mit einer Zeitmaschine reisen?
    Was ist das Mutigste, das du je gemacht hast?
    Welches Geräusch magst du überhaupt nicht?
    Was hast du als Kind geglaubt, das gar nicht stimmt?
    Welches Fach magst oder mochtest du in der Schule am liebsten?
    Was würdest du tun, wenn du einen Tag unsichtbar wärst?
    Über welches Geschenk hast du dich nur aus Höflichkeit gefreut?
    Welchen Spitznamen hattest du schon mal?
    Was ist dein liebstes Pausenbrot?
    Wen in der Runde würdest du auf eine Schatzsuche mitnehmen?
    Was bringt dich garantiert zum Lächeln?
    Welche Farbe passt am besten zu deiner Laune heute?
    Was hast du zuletzt verloren und nie wiedergefunden?
    Was ist das Beste an deiner Familie?
    Was ist deine liebste Ausrede, um länger wach zu bleiben?
    Welches Tier findest du unheimlich süß, obwohl andere es eklig finden?
    Worüber könntest du eine Stunde lang reden?
    Was würdest du als Erstes tun, wenn du morgen fliegen könntest?
    Welche Eissorte müsste dringend erfunden werden?
    Was war dein lustigster Versprecher?
    Wie lange hast du es am längsten ohne Schlaf ausgehalten?
    Welches Buch hat dir richtig gut gefallen?
    Was würdest du gern besser können?
    Welches Kleidungsstück würdest du niemals hergeben?
    Was war dein tollster Ausflug?
    Wann hast du zuletzt etwas zum ersten Mal gemacht?
    Welche Frage würdest du einem Außerirdischen stellen?
    Bei welchem Lied musst du sofort tanzen?
    Welche Person aus einem Film würde gut in diese Runde passen?
    Was hast du schon mal repariert, und hielt es?
    Was ist dein bester Trick gegen Langeweile?
    Welche berühmte Person würdest du zum Abendessen einladen?
    Was machst du morgens als Allererstes?
    Womit kann man dich leicht erschrecken?
    Was ist das Lustigste, das dir im Urlaub passiert ist?
    Welchen Feiertag würdest du erfinden?
    Welches Haustier hättest du gern, wenn alles erlaubt wäre?
    Was hast du heute schon Nettes getan?
    Was ist der beste Rat, den du je bekommen hast?
    Welches Gericht kannst du am besten kochen?
    Wobei wirst du sofort ungeduldig?
    Was sammelst du, oder was hast du früher gesammelt?
    Welche Sprache würdest du gern über Nacht können?
    Was war dein verrücktestes Kostüm?
    Welche Szene aus einem Film kannst du auswendig?
    Was glauben viele über dich, das gar nicht stimmt?
    Was steht auf deiner Wunschliste ganz oben?
    Hast du schon mal mit einem Gegenstand geschimpft, und mit welchem?
    Wie würde dein eigenes Restaurant heißen?
    Welches Geräusch macht dich sofort glücklich?
    Was würdest du in eine Zeitkapsel legen?
    Wofür bist du heute dankbar?
    Welches Brettspiel würdest du am liebsten in echt erleben?
    Welche Person in dieser Runde bringt dich am leichtesten zum Lachen?
    Was ist das Seltsamste in deiner Tasche oder deinem Zimmer?
    Wie würde ein Buch über dein Leben heißen?
    Welche Aufgabe im Haushalt magst du am wenigsten?
    Was hast du dir mal selbst beigebracht?
    Was würdest du tun, wenn du einen Tag lang Chef oder Chefin der Welt wärst?
    Welches Fahrgeschäft im Freizeitpark ist dir zu wild?
    Was ist dein allererstes Erlebnis, an das du dich erinnerst?
    Welche Pizza würde deinen Namen tragen, und was wäre drauf?
    Was würdest du gern einmal gewinnen?
    Welches Wort findest du besonders lustig?
    Wann warst du zuletzt richtig aufgeregt?
    Welches Kompliment würdest du der Person rechts von dir machen?`),

  pflicht: zeilen(`
    Lauf wie ein Pinguin einmal durchs Zimmer.
    Sprich eine Minute lang wie ein Roboter.
    Mach ein Huhn nach, das gerade ein Ei gelegt hat.
    Sag das Alphabet rückwärts auf, so weit du kommst.
    Erfinde einen Werbespruch für einen alten Socken.
    Sing ein Kinderlied wie ein Opernstar.
    Mach der Person links von dir ein ehrliches Kompliment.
    Erzähl einen Witz. Es zählt auch, wenn keiner lacht.
    Tanz zehn Sekunden lang ohne Musik.
    Balanciere ein Kissen auf dem Kopf und zähle bis zwanzig.
    Mach ein Tiergeräusch, bis jemand das Tier errät.
    Sprich eine Minute lang nur in Fragen.
    Stell dich als Königin oder König vor und verkünde ein neues Gesetz.
    Zeichne mit geschlossenen Augen ein Gesicht in die Luft.
    Lies den letzten Satz auf einer Verpackung wie eine Gruselgeschichte vor.
    Mach die Lache einer fiesen Hexe nach.
    Spiel zehn Sekunden Luftgitarre, mit vollem Einsatz.
    Sag dreimal schnell: Fischers Fritz fischt frische Fische.
    Schau die Person gegenüber zwanzig Sekunden an, ohne zu lachen.
    Erkläre, warum Bananen krumm sind. Die Wahrheit ist egal.
    Bewege dich zehn Sekunden lang in Zeitlupe.
    Denk dir einen geheimen Handschlag aus und zeig ihn mit jemandem.
    Moderiere, was gerade im Zimmer passiert, wie ein Fußballspiel.
    Mach drei verschiedene Grimassen hintereinander.
    Begrüße einen Stuhl, als wäre er ein alter Freund.
    Erfinde einen Tanz und gib ihm einen Namen.
    Sprich eine Minute lang mit Piratenstimme.
    Mach einen Elefanten nach, der sich in ein Mauseloch zwängt.
    Zähle bis zehn und wechsle bei jeder Zahl die Stimme.
    Halte eine kurze Dankesrede für den Preis "Beste Nase der Welt".
    Sag etwas Nettes über jede Person in der Runde.
    Steh auf einem Bein und sing dabei "Alle meine Entchen".
    Spiel eine Statue, bis bis zwanzig gezählt wurde.
    Reime auf das Wort "Haus" so viele Wörter, wie du kannst.
    Sag einen Satz, in dem jedes Wort mit M beginnt.
    Verkaufe der Runde einen Löffel, als wäre er magisch.
    Mach einen Wecker nach, bis dich jemand "ausschaltet".
    Tu so, als würdest du gegen starken Wind laufen.
    Sag "Ich habe Hunger" auf drei Arten: traurig, wütend und verliebt.
    Flüstere eine Minute lang alles, was du sagst.
    Erzähl in drei Sätzen ein Märchen mit einem Toaster als Held.
    Klatsch einen Rhythmus, den alle nachklatschen müssen.
    Mach einen Affen nach, der eine Banane sucht.
    Tu so, als wäre der Boden zehn Sekunden lang aus Honig.
    Gib jedem in der Runde einen lustigen Künstlernamen.
    Beschreibe dein Mittagessen wie ein Sternekoch.
    Versuch, mit der Zunge deine Nase zu berühren.
    Mach das Geräusch eines Autos, das nicht anspringt.
    Tu so, als wärst du auf dem Mond und winke zur Erde.
    Sprich einen Satz, ohne die Lippen zu bewegen.
    Mach zehn Hampelmänner und zähle laut auf Quatschsprache.
    Spiel vor, wie du eine riesige Zwiebel schneidest.
    Sing "Zum Geburtstag viel Glück" für einen Gegenstand im Zimmer.
    Stell dich vor, als kämst du von einem anderen Planeten.
    Nenne in zehn Sekunden fünf Tiere mit K.
    Mach die Person nach, die gerade am lautesten lacht.
    Schreib deinen Namen mit der Nase in die Luft.
    Sag das Wetter für morgen an, aber für den Mars.
    Tu so, als wärst du eine Katze, die gestreichelt werden will.
    Erfinde ein neues Wort und erkläre, was es bedeutet.
    Führe ein kurzes Telefongespräch mit einer Banane.
    Mach fünf Sekunden lang das ernsteste Gesicht der Welt.
    Nenne dich eine Minute lang nur "Seine Majestät".
    Tippe mit einer Hand auf den Kopf und kreise mit der anderen auf dem Bauch.
    Spiel einen Kellner, dem alles herunterfällt.
    Ahme eine bekannte Filmfigur nach, bis sie jemand errät.
    Zähl auf, was du einem Drachen kochen würdest.
    Summe ein Lied, bis es jemand errät.
    Tu so, als würdest du an einem unsichtbaren Seil ziehen.
    Sag einen Satz rückwärts, zum Beispiel: Kuchen gern esse ich.
    Mach den Motorradfahrer: Geräusche, Kurven, alles.
    Geh wie ein Model über einen Laufsteg.
    Tu so, als wärst du ein Museumsführer für die Dinge auf dem Tisch.
    Lass dir von der Runde eine Pose geben und halte sie zehn Sekunden.
    Mach mit dem Mund ein Schlagzeug nach.
    Erkläre in drei Sätzen, wie man eine Wolke fängt.
    Lob die Person rechts von dir, als wäre sie ein Superheld.
    Spiel ein Baby, das zum ersten Mal Zitrone probiert.
    Sprich einen Zungenbrecher deiner Wahl dreimal hintereinander.
    Setz dich hin wie ein Frosch und quake dreimal.
    Tu so, als würdest du im Aufzug feststecken.
    Zeig deine beste Siegerpose.
    Erzähl, was dein linker Schuh heute erlebt hat.
    Mach eine Schlange nach, die Schluckauf hat.
    Singe deinen nächsten Satz.
    Mach ein Gesicht wie ein Fisch und halte es fünf Sekunden.
    Nenne zehn Dinge, die gelb sind, so schnell du kannst.
    Spiel einen Zauberer, dessen Trick schiefgeht.
    Erfinde eine Ausrede, warum ein Dino deine Hausaufgaben hat.
    Lauf auf Zehenspitzen durchs Zimmer wie ein Dieb im Comic.
    Gib eine Minute lang jeder Antwort das Wort "Käsekuchen" dazu.
    Wink wie die Königin aus ihrer Kutsche.
    Mach eine Welle, die durch die ganze Runde läuft.
    Tu so, als würdest du aus einem viel zu engen Pulli nicht herauskommen.
    Dirigiere die Runde: Alle summen, du gibst laut und leise vor.
    Sag drei Sätze über dich, einer ist gelogen. Die anderen raten.
    Mach dich so klein wie möglich, dann so groß wie möglich.
    Sprich mit hoher Micky-Maus-Stimme, eine Minute lang.
    Beschreibe einen Gegenstand im Zimmer, bis ihn jemand errät.
    Mach die Bewegungen der Person gegenüber zehn Sekunden wie ein Spiegel nach.
    Erfinde eine Nationalhymne für dieses Zimmer.
    Spiel einen Detektiv und finde heraus, wer zuletzt gegähnt hat.
    Sag "Guten Appetit" in einer selbst erfundenen Sprache.
    Zeig der Runde ein kleines Kunststück, das du kannst.
    Tu so, als hättest du eine Fliege auf der Nase.`),
};

// Reaktionsduell: falsche Signale, die fast wie "Jetzt!" aussehen
const FALLEN = liste('Jacke!, Jetski!, Jaguar!, Joghurt!, Jein!, Jodeln!, Jubel!, Jetlag!, Käse!, Fast!, Judo!, Jux!, Setzt!, Netz!');
