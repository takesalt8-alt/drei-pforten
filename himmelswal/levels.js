'use strict';
/* Sternbilder: Punkte und Linien liegen im selben Koordinatensystem wie der Umriss (rund -120..120, y nach unten). */
const FIG = {
  anker: { name: 'Der Anker',
    pts: [[0,-82],[-42,-42],[42,-42],[0,70],[-68,22],[68,22]],
    edges: [[0,3],[1,2],[4,3],[3,5]],
    path: 'M-5,-68 L-5,-46 L-42,-46 Q-48,-42 -42,-38 L-5,-38 L-5,58 Q-45,52 -62,28 L-52,24 L-76,8 L-84,36 L-74,32 Q-50,78 0,82 Q50,78 74,32 L84,36 L76,8 L52,24 L62,28 Q45,52 5,58 L5,-38 L42,-38 Q48,-42 42,-46 L5,-46 L5,-68 A14,14 0 1 0 -5,-68 Z' },
  moewe: { name: 'Die Möwe',
    pts: [[-104,-30],[-48,-50],[0,-4],[54,-56],[106,-42],[44,14],[-30,36]],
    edges: [[0,1],[1,2],[2,3],[3,4],[2,5],[2,6],[5,6]],
    path: 'M-110,-28 Q-80,-62 -48,-56 Q-18,-44 0,-8 Q20,-46 52,-62 Q84,-68 112,-40 Q74,-46 52,-26 Q36,-8 30,8 Q44,6 54,14 L38,18 Q20,34 -6,28 L-34,44 L-30,22 Q-26,4 -42,-16 Q-66,-40 -110,-28 Z' },
  qualle: { name: 'Die Qualle',
    pts: [[-64,0],[-36,-62],[36,-62],[64,0],[-42,92],[0,64],[46,90]],
    edges: [[0,1],[1,2],[2,3],[3,0],[0,4],[0,5],[3,5],[3,6]],
    path: 'M-66,6 Q-66,-78 0,-80 Q66,-78 66,6 Q54,-6 44,6 Q33,-6 22,6 Q11,-6 0,6 Q-11,-6 -22,6 Q-33,-6 -44,6 Q-54,-6 -66,6 Z',
    lines: 'M-44,10 Q-58,40 -40,60 Q-28,78 -42,96 M-12,10 Q-24,44 -6,66 Q4,84 -6,104 M14,10 Q28,40 14,62 Q4,84 20,100 M44,10 Q58,36 42,58 Q32,76 48,92' },
  seepferd: { name: 'Das Seepferd',
    pts: [[-46,-60],[6,-84],[28,-40],[50,0],[-4,10],[24,50],[16,92],[-14,76]],
    edges: [[0,1],[1,2],[2,3],[3,5],[2,4],[4,5],[5,6],[6,7]],
    path: 'M-52,-58 Q-50,-68 -38,-68 L-20,-74 Q-14,-98 10,-96 Q34,-92 36,-66 Q40,-40 50,-20 Q62,6 44,34 Q30,52 30,70 Q30,98 4,98 Q-20,96 -20,76 Q-18,60 -4,62 Q6,64 4,76 Q0,84 10,82 Q16,76 12,62 Q8,44 2,30 Q-16,10 -8,-16 Q2,-36 -8,-48 Q-24,-50 -38,-52 Q-50,-50 -52,-58 Z' },
  baer: { name: 'Der Eisbär',
    pts: [[-98,-10],[-56,-38],[12,-50],[78,-28],[74,56],[0,16],[-20,56]],
    edges: [[0,1],[1,2],[2,3],[3,4],[1,5],[5,6],[5,3]],
    path: 'M-104,-8 Q-102,-20 -88,-24 Q-76,-42 -62,-42 Q-56,-52 -48,-42 Q-20,-56 14,-54 Q60,-56 80,-30 Q92,-12 86,14 L90,56 Q90,62 82,62 L60,62 Q58,54 64,50 L56,18 Q30,26 2,20 L-4,56 Q-4,62 -12,62 L-34,62 Q-36,54 -28,50 L-34,14 Q-48,2 -60,0 Q-76,6 -96,2 Q-104,0 -104,-8 Z' },
  fuchs: { name: 'Der Feuerfuchs',
    pts: [[-108,-14],[-84,-58],[-54,-56],[-46,-4],[44,-4],[112,-70],[84,-8],[-42,56],[48,56]],
    edges: [[0,1],[1,2],[2,3],[0,3],[3,4],[4,5],[5,6],[6,4],[3,7],[4,8]],
    path: 'M-112,-14 Q-92,-24 -84,-38 L-84,-64 L-70,-46 L-56,-64 L-52,-36 Q-36,-20 0,-20 Q30,-20 44,-10 Q60,-26 74,-52 Q90,-80 116,-74 Q118,-30 88,-4 Q70,10 54,12 Q50,26 56,58 L40,60 Q30,36 20,22 Q-8,26 -32,20 Q-36,40 -34,60 L-50,60 Q-56,30 -58,6 Q-70,2 -82,-2 Q-102,0 -112,-14 Z' },
  schiff: { name: 'Das Schiff',
    pts: [[-92,28],[92,28],[58,74],[-58,74],[0,-94],[-62,12],[70,12],[0,28]],
    edges: [[0,7],[7,1],[1,2],[2,3],[3,0],[7,4],[4,5],[4,6]],
    path: 'M-96,26 L96,26 Q88,66 60,76 L-60,76 Q-86,66 -96,26 Z M-5,22 L-5,-96 L3,-96 L3,22 Z M-14,14 L-66,14 Q-30,-30 -14,-86 Z M12,14 L72,14 Q50,-40 12,-84 Z' },
  wal: { name: 'Der Große Wal',
    pts: [[-120,-40],[-114,6],[-86,-20],[-36,-34],[24,-48],[74,-40],[110,2],[60,40],[-2,74],[74,-8]],
    edges: [[0,2],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,2],[7,8],[5,9],[9,7]],
    path: 'M112,4 Q108,-34 62,-44 Q10,-54 -36,-34 Q-66,-22 -82,-26 Q-100,-46 -126,-44 Q-118,-28 -100,-20 Q-116,-8 -118,10 Q-96,6 -82,-10 Q-60,6 -30,22 Q0,36 14,40 Q4,62 -12,78 Q22,76 42,42 Q92,40 112,4 Z' }
};

/* Farben je Gebiet: Himmel oben, Mitte, Horizont, Gestirn, Wasser oben, Mitte, tief, Hügel */
const PAL = {
  daemmer:  { c: ['#2b3a78','#a85a8c','#ffb27a','#ffe9bd','#3aa8a2','#1b617c','#0b2740','#7b4a73'], stars: .45, cloud: .7, sun: [.24,-210,95] },
  laternen: { c: ['#1c1a4a','#74398a','#ff8d8a','#ffe0c9','#4585ab','#2a4a86','#141d46','#4c2c66'], stars: .7, cloud: .5, sun: [-.2,-420,60] },
  quallen:  { c: ['#0d3450','#1c7f86','#bfe9b8','#f4ffd9','#2fc1b0','#17758e','#0f2f5a','#1f6a78'], stars: .5, cloud: .45, sun: [.18,-330,70] },
  graben:   { c: ['#0e1836','#264877','#8fb7c9','#e9f6ff','#1f7288','#0f3f5c','#04121f','#23436a'], stars: .9, cloud: .3, sun: [-.22,-520,48] },
  eis:      { c: ['#27477f','#6f97c4','#f3c6c4','#ffe4b8','#62c6cf','#2a7aa2','#10355b','#a9c4de'], stars: .35, cloud: .8, sun: [-.23,-230,80] },
  nord:     { c: ['#07132e','#0f3a52','#3fa58d','#e4fff0','#1a7a78','#0e4560','#061a33','#0c2c40'], stars: 1, cloud: .15, sun: [.2,-560,42] },
  sturm:    { c: ['#1b232e','#434f5e','#b9b08a','#f3ecc4','#3c6f6c','#204450','#0b1b26','#2c3742'], stars: .15, cloud: 1.5, sun: [-.18,-260,60] },
  leere:    { c: ['#0b0618','#34104a','#b0346a','#ffc2d2','#62307c','#2d1656','#0a0520','#260b38'], stars: .8, cloud: .4, sun: [.2,-380,75] }
};

const LEVELS = [
  { id: 'anker', place: 'Dämmerbucht', pal: 'daemmer', fig: 'anker', scale: 2.1, cy: -330, W: 4096, depth: 900, waves: 8, boat: 700, goalT: 60, goalJ: 3,
    story: ['In einer einzigen Nacht sind die Sterne ins Meer gefallen.', 'Du bist noch ein kleiner Wal. Deine Mutter war am Himmel zu Hause, und jetzt ist es dort dunkel.', 'Also bringst du die Sterne zurück. Einen nach dem anderen.'] },
  { id: 'moewe', place: 'Laternenbucht', pal: 'laternen', fig: 'moewe', scale: 2.5, cy: -620, W: 4096, depth: 980, waves: 8, boat: -900, lanterns: 9, goalT: 65, goalJ: 5,
    story: ['Die Menschen am Ufer haben gesehen, was du tust.', 'Heute lassen sie Laternen steigen, damit du den Weg findest.'],
    hint: 'Laternen tragen dich ein Stück höher und geben dir einen neuen Flossenschlag.' },
  { id: 'qualle', place: 'Quallengarten', pal: 'quallen', fig: 'qualle', scale: 2.6, cy: -690, W: 4608, depth: 1050, waves: 9, jellies: 6, goalT: 75, goalJ: 5,
    story: ['Hier schlafen die Quallen dicht unter den Wellen.', 'Sie sind weich. Sehr weich.'],
    hint: 'Lande von oben auf einer Qualle, dann wirft sie dich wieder hoch.' },
  { id: 'seepferd', place: 'Der Graben', pal: 'graben', fig: 'seepferd', scale: 2.8, cy: -720, W: 4608, depth: 1450, waves: 9, geysers: 4, shadows: 4, goalT: 95, goalJ: 5,
    story: ['So tief unten war lange niemand.', 'Etwas wohnt hier, das Licht nicht erträgt. Es greift nach allem, was leuchtet.'],
    hint: 'Schattenkalmare stehlen Sterne. Ramme sie mit einem Flossenschlag, dann lösen sie sich auf.' },
  { id: 'baer', place: 'Packeis', pal: 'eis', fig: 'baer', scale: 2.7, cy: -640, W: 4608, depth: 1050, waves: 5, ice: .72, lanterns: 4, goalT: 80, goalJ: 5,
    story: ['Der Winter hat einen Deckel auf das Meer gelegt.', 'Du kannst den Himmel sehen. Du musst nur hindurch.'],
    hint: 'Eis bricht nur, wenn du schnell genug bist. Nimm aus der Tiefe Anlauf.' },
  { id: 'fuchs', place: 'Nordlicht', pal: 'nord', fig: 'fuchs', scale: 3, cy: -1150, W: 5120, depth: 1050, waves: 8, aurora: [[-560,150],[-1010,130]], shadows: 2, goalT: 110, goalJ: 6,
    story: ['Weit im Norden erzählt man von einem Fuchs, der mit dem Schwanz über den Schnee fegt.', 'Jeder Funke wird zu Licht. Und in diesem Licht kann man schwimmen.'],
    hint: 'Das Nordlicht trägt dich wie Wasser. Spring hinein und schwimm darin weiter.' },
  { id: 'schiff', place: 'Sturmkap', pal: 'sturm', fig: 'schiff', scale: 3, cy: -800, W: 5120, depth: 1150, waves: 24, storm: 5, wind: 260, lanterns: 4, geysers: 3, goalT: 100, goalJ: 6,
    story: ['Der Sturm hat gemerkt, dass der Himmel wieder heller wird.', 'Er ist nicht einverstanden.'],
    hint: 'Wo eine Wolke flackert, schlägt gleich der Blitz ein. Er kostet dich Sterne.' },
  { id: 'wal', place: 'Die Leere', pal: 'leere', fig: 'wal', scale: 3.1, cy: -760, W: 5120, depth: 1250, waves: 12, boss: 1, lanterns: 5, geysers: 3, goalT: 180, goalJ: 10,
    story: ['Hier hängt das Sternbild deiner Mutter. Zehn Sterne, neun davon liegen im Meer.', 'Den letzten trägt der Sternenfresser vor sich her. Er war einmal selbst ein Stern. Jetzt hat er nur noch Hunger.'],
    hint: 'Ramme das Licht vor seinem Maul mit einem Flossenschlag. Dreimal.' }
];

const ENDING = ['Zehn Sterne. Ein Umriss, den du kennst.', 'Und dann bewegt er sich.', '„Da bist du ja“, singt sie. „Ich habe dich von oben gesehen. Jeden Sprung.“', 'Der Sternenfresser leuchtet jetzt auch wieder. Er ist ihr Auge geworden, und er ist satt.', 'Ihr schwimmt nebeneinander, bis es hell wird. Und noch ein bisschen länger.'];

/* Farbkleider des Wals, freigeschaltet mit gesammelten Monden */
const SKINS = [
  { id: 'blau',  name: 'Kleiner Blauer', need: 0,  back: '#3f86c9', dark: '#1b4a80', belly: '#e2f5f2', fin: '#2d6aa8', spot: '#c9f8ff' },
  { id: 'rose',  name: 'Abendrot',       need: 4,  back: '#e07f95', dark: '#93385f', belly: '#fff0e2', fin: '#c25a7c', spot: '#ffe9b8' },
  { id: 'orca',  name: 'Orca',           need: 8,  back: '#262b3a', dark: '#0f121c', belly: '#ffffff', fin: '#1a1e2a', spot: '#ffffff', patch: 1 },
  { id: 'koi',   name: 'Koi',            need: 12, back: '#fff2e4', dark: '#e6c9b4', belly: '#fffdf8', fin: '#ff8a5c', spot: '#f2552c', koi: 1 },
  { id: 'narwal',name: 'Narwal',         need: 16, back: '#8fa9bf', dark: '#536a83', belly: '#f1f7fb', fin: '#728ba3', spot: '#40546c', horn: 1 },
  { id: 'stern', name: 'Sternenkind',    need: 21, back: '#4a35a0', dark: '#150d3d', belly: '#a792ff', fin: '#3a2788', spot: '#fff1b8', glow: 1 }
];
