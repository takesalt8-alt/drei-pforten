// Kategorien mit Buchstabe: [Wort, erlaubte Anfangsbuchstaben].
// Nur Buchstaben eintragen, zu denen einer Runde mindestens acht Antworten einfallen.
const MIT_BUCHSTABE = [
  ['Hobbys', 'PSTBKMRLF'],
  ['Tiere', 'ABEFGHKLMPRSW'],
  ['Essen', 'ABEFGHKLMPRSTWZ'],
  ['Vornamen', 'ABCDEFGHIJKLMNOPRSTV'],
  ['Städte', 'ABDEFGHKLMNOPRSW'],
  ['Länder', 'ABGIKMNPST'],
  ['Berufe', 'ABFGHKLMPST'],
  ['Sportarten', 'BFHKRST'],
  ['Getränke', 'BCKMSW'],
  ['Kleidung', 'BHKPS'],
  ['Obst und Gemüse', 'ABKMPRS'],
  ['Süßkram', 'KMS'],
  ['Körperteile', 'ABFHKS'],
  ['Pflanzen', 'GKLRST'],
  ['Dinge in der Küche', 'BGKMPST'],
  ['Dinge im Badezimmer', 'BHKSW'],
  ['Dinge in der Schule', 'BFHKLPST'],
  ['Dinge im Supermarkt', 'BEFGHKMPSTWZ'],
  ['Dinge im Kinderzimmer', 'BKPST'],
  ['Dinge im Koffer', 'BHKRST'],
  ['Dinge auf der Straße', 'ABKMPRST'],
  ['Dinge aus Holz', 'BKST'],
  ['Dinge, die man werfen kann', 'BKST'],
  ['Eigenschaften', 'ABDEFGHKLMNRSTUVWZ'],
  ['Verben', 'ABDEFGHKLMNPRSTUVWZ'],
  ['Berühmte Personen', 'ABCEHJKLMSTW'],
  ['Filme und Serien', 'ABDFHMSTW'],
  ['Marken', 'ABCDHLMNPSV'],
  ['Harmlose Schimpfwörter', 'DHKST'],
  ['Pizzabeläge und Zutaten', 'KPS'],
  ['Fahrzeuge', 'BKLMRST'],
  ['Spiele', 'BKMSU'],
  ['Geräusche und Laute', 'BKPS'],
  ['Märchenfiguren und Fantasiewesen', 'DEHKRSWZ'],
  ['Wörter mit drei Silben', 'ABEGKMPST'],
  ['Zusammengesetzte Wörter', 'ABFHKSTW'],
];

// Kategorien ohne Buchstabe
const OHNE_BUCHSTABE = `Automarken
Eissorten
Dinge im Kühlschrank
Dinge, die rund sind
Dinge, die stinken
Dinge, die kleben
Dinge, die fliegen
Dinge, die rot sind
Dinge, die gelb sind
Dinge, die piepen
Dinge, die man verleiht und nie zurückbekommt
Dinge, die man im Dunkeln macht
Dinge, die man nicht zur Oma sagt
Dinge, die unter dem Bett liegen
Dinge, die in jede Handtasche gehören
Dinge, die man auf ein Brot legen kann
Dinge, die teurer geworden sind
Dinge, die man nur einmal benutzt
Dinge, die schmelzen
Dinge mit Rädern
Dinge mit Knöpfen
Dinge mit Löchern
Dinge mit Batterien
Ausreden, wenn man zu spät kommt
Ausreden für vergessene Hausaufgaben
Gründe, früher nach Hause zu gehen
Gründe, nicht ans Telefon zu gehen
Pizzabeläge
Brotsorten und Brötchen
Käsesorten
Nudelsorten
Soßen und Dips
Gewürze und Kräuter
Zutaten für einen Salat
Musikinstrumente
Musikrichtungen
Tänze
Bands und Gruppen
Lieder, die jeder mitsingen kann
Weihnachtslieder
Zeichentrickfiguren
Disney-Filme
Superhelden und Schurken
Videospiele
Brett- und Kartenspiele
Apps auf dem Handy
Emojis beschreiben
Fernsehsendungen
Bekannte Paare
Kosenamen
Haustiernamen
Hunderassen
Tiere im Zoo
Tiere im Meer
Tiere mit Hörnern oder Geweih
Insekten und Krabbeltiere
Vögel
Dinosaurier und ausgestorbene Tiere
Hauptstädte
Deutsche Städte
Flüsse
Inseln
Reiseziele am Meer
Sehenswürdigkeiten
Sprachen
Olympische Sportarten
Fußballvereine
Fußballspieler
Schulfächer
Dinge im Federmäppchen
Werkzeuge
Möbelstücke
Dinge in der Garage
Dinge im Garten
Dinge auf dem Spielplatz
Dinge im Schwimmbad
Dinge am Strand
Dinge beim Zelten
Dinge auf einem Jahrmarkt
Dinge im Krankenhaus
Dinge im Flugzeug
Dinge auf einer Hochzeit
Dinge auf einer Geburtstagsfeier
Geschenke, über die sich niemand freut
Kostüme für Fasching
Kleidungsstücke für den Winter
Schmuck und Accessoires
Farben
Wetterwörter
Wörter für Geld
Wörter, die sich auf Haus reimen
Wörter, die sich auf Tasche reimen
Wörter, die sich auf Hand reimen
Wörter mit doppeltem S
Wörter, die mit -ung enden
Teile vom Auto
Teile vom Fahrrad
Putz- und Hausarbeiten
Dinge, die man morgens macht
Dinge, vor denen man Angst haben kann
Dinge, die man sammeln kann
Sachen, die Lehrer sagen
Sachen, die Eltern ständig sagen
Traumberufe von Kindern`.split('\n');
