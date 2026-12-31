// Alle Werte, an denen man fürs Balancing dreht.
export const TS = 16, W = 80, H = 60, PW = W * TS, PH = H * TS, CX = 40, CY = 30;
export const BOX = { x0: 28, y0: 22, x1: 51, y1: 37 }; // Bauraster 24 x 16
export const TURM = { x: 39, y: 28, w: 2, h: 2 };
export const TAGE = 10;

export const ROH = { holz: 'Holz', musch: 'Muscheln', met: 'Metall', food: 'Essen' };

// Höchster Wasserstand der Flut je Tag. Strand 9 bis 14, Wiese 17 bis 22, Hügel 28 bis 30.
const SPITZE = [7, 11.5, 15.2, 18, 19.8, 21.4, 23.5, 26, 28.8, 33.5];
export const peakOf = d => d <= TAGE ? SPITZE[d - 1] : 32.5 + (d - TAGE) * .9;
export const lowOf = d => -19 - Math.min(d, 10) * 1.5;
export const floodLen = d => d === TAGE ? 80 : 60;
export const FOGDAYS = d => d === 4 || d === 7 || d === 9 || d > TAGE && d % 3 === 0;

export const STUFEN = [
  { id: 'ruhig', name: 'Ruhig', text: 'Mehr Zeit bei Ebbe, sanfte Wellen.', ebbe: 120, dmg: .6, krabben: .5 },
  { id: 'normal', name: 'Normal', text: 'So ist das Meer gemeint.', ebbe: 100, dmg: 1, krabben: 1 },
  { id: 'rau', name: 'Rau', text: 'Kurze Ebbe, harte Wellen, freche Krabben.', ebbe: 85, dmg: 1.45, krabben: 1.6 }
];

export const BAU = {
  damm: { name: 'Damm', k: { holz: 2 }, hp: 100, text: 'Hält 6 Stufen Wasser ab. Ziehen baut mehrere. Mit Werkstatt nochmal antippen: Steindamm.' },
  steg: { name: 'Steg', k: { holz: 1 }, hp: 100, text: 'Schneller laufen und trockene Füße, auch über Treibsand. Geht überall.' },
  lager: { name: 'Lager', k: { holz: 5, met: 1 }, hp: 90, text: 'Zweiter Ort zum Abladen, dazu 30 Platz mehr.' },
  werk: { name: 'Werkstatt', k: { holz: 6, met: 4 }, hp: 110, text: 'Bauen wird ein Viertel billiger. Schaltet Steindämme und Pumpen frei.', eins: true },
  garten: { name: 'Garten', k: { holz: 2, musch: 3 }, hp: 40, text: 'Jeden Abend 2 Essen. Nur auf Wiese. Salzwasser bringt ihn um.' },
  reuse: { name: 'Fischreuse', k: { holz: 2, met: 1 }, hp: 160, text: 'Bringt 1 Essen, wenn die Flut darübergeht. Nur am Strand.' },
  pumpe: { name: 'Pumpe', k: { holz: 2, met: 4 }, hp: 110, text: 'Saugt eingedrungenes Wasser im Umkreis weg.', braucht: 'werk' },
  laterne: { name: 'Laterne', k: { holz: 1, met: 1 }, hp: 70, text: 'Licht bei Nacht und Nebel. Krabben machen einen Bogen darum.' }
};
export const STARK = { musch: 2, met: 1 };

export const TURMBAU = [
  { name: 'Fundament', k: { holz: 8, musch: 4 }, vorteil: 'Weiter sehen: Pfeile zeigen auf Wracks und Kisten.' },
  { name: 'Glockenstube', k: { holz: 11, musch: 7, met: 4 }, vorteil: 'Die Glocke warnt 10 Sekunden früher.' },
  { name: 'Wohnstube', k: { holz: 14, musch: 10, met: 7 }, vorteil: 'Endlich ausgeschlafen: 15 % schneller laufen.' },
  { name: 'Galerie', k: { holz: 15, musch: 14, met: 11 }, vorteil: 'Die Mauern brechen die Wellen: Dämme halten ein Drittel länger.' },
  { name: 'Lampe', k: { holz: 12, musch: 17, met: 15 }, linse: true, vorteil: 'Das Leuchtfeuer brennt. Nebel und Krabben verziehen sich.' }
];

export const LEUTE = {
  fischerin: { name: 'Fischerin', text: 'Fängt jeden Tag 2 Essen.', fund: '„Du hast dir Zeit gelassen.“ Die Fischerin zieht auf die Insel und fängt ab jetzt jeden Tag 2 Essen.' },
  zimmermann: { name: 'Zimmermann', text: 'Flickt bei Flut Dämme von allein.', fund: '„Wer hat denn die Dämme gebaut? Ach, du.“ Der Zimmermann flickt ab jetzt bei Flut deine Dämme.' },
  funkerin: { name: 'Funkerin', text: 'Kennt den Wasserstand von übermorgen, warnt vor Nebel und findet mehr Kisten.', fund: '„Endlich jemand, der antwortet.“ Die Funkerin sagt ab jetzt das Wetter voraus und ortet zusätzliche Kisten.' }
};
// Wracks: Richtung in Grad, Tiefe als Bodenhöhe
export const WRACKS = [
  { id: 'fischerin', name: 'Fischkutter', art: 'kutter', w: 200, h: -13 },
  { id: 'zimmermann', name: 'Segler', art: 'segler', w: -28, h: -20 },
  { id: 'funkerin', name: 'Frachter', art: 'frachter', w: 35, h: -23 },
  { id: 'linse', name: 'Tonnenleger', art: 'frachter', w: 152, h: -26.3 }
];

export const PLUS = [
  { id: 'stiefel', name: 'Gummistiefel', text: 'Du läufst 10 % schneller.', max: 3 },
  { id: 'rucksack', name: 'Großer Rucksack', text: 'Du trägst 4 Teile mehr.', max: 3 },
  { id: 'haende', name: 'Flinke Hände', text: 'Durchsuchen, Flicken und Reparieren geht 35 % schneller.', max: 2 },
  { id: 'weste', name: 'Schwimmweste', text: 'Erwischt dich die Flut, verlierst du nur ein Viertel der Ladung.', max: 1 },
  { id: 'sand', name: 'Sandschuhe', text: 'Treibsand bremst dich kaum noch.', max: 1 },
  { id: 'harz', name: 'Baumharz', text: 'Dämme nehmen 30 % weniger Schaden.', max: 2 },
  { id: 'sparsam', name: 'Sparsam gebaut', text: 'Ein Damm kostet 1 Holz weniger.', max: 1 },
  { id: 'daumen', name: 'Grüner Daumen', text: 'Gärten bringen 1 Essen mehr.', max: 2 },
  { id: 'lampe', name: 'Sturmlampe', text: 'Dein Licht reicht weiter und ist schneller wieder bereit.', max: 1 },
  { id: 'nase', name: 'Gute Nase', text: 'Bei Ebbe liegen 20 % mehr Funde.', max: 2 },
  { id: 'frueh', name: 'Frühaufsteher', text: 'Die Ebbe dauert 10 Sekunden länger.', max: 2 },
  { id: 'treibgut', name: 'Treibgutfänger', text: 'Jede Flut spült dir 5 Holz vor die Tür.', max: 2 },
  { id: 'magnet', name: 'Magnet', text: 'Jeder Metallfund bringt 1 Metall mehr.', max: 1 }
];

export const ABEND = [
  'Du bist nicht ertrunken. Das zählt als guter Tag.', 'Die Möwen haben zugesehen und nichts gesagt.', 'Der Sand ist überall. Wirklich überall.',
  'Das Meer hat angerufen. Es kommt morgen wieder.', 'Niemand hat heute um Hilfe gerufen. Außer dir.', 'Zum Abendbrot gibt es Horizont.',
  'Eine Krabbe hat dich heute respektiert. Vielleicht.', 'Du riechst inzwischen wie die Insel.', 'Morgen kommt die Sturmflut. Schlaf gut.', 'Der Sturm ist durch. Du auch.'
];
