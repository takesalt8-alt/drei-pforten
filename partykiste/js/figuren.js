// Alle Bilder als SVG, gezeichnet in einem Feld von 200 x 220.
// Stimmung steht als Klasse am Bild: froh | jubel | doof
const K = '#1d1238'; // Tusche
const strich = (d, w = 6, c = K) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flaeche = (d, f, w = 6) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const kreis = (x, y, r, f, w = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
const spiegel = g => g + `<g transform="matrix(-1 0 0 1 200 0)">${g}</g>`;
const auge = (x, y, r, dx = 0) => `<g class="auge">${kreis(x, y, r, '#fff', 5)}<circle cx="${x + dx}" cy="${y + 2}" r="${r * .52}" fill="${K}"/><circle cx="${x + dx + r * .2}" cy="${y - r * .16}" r="${r * .19}" fill="#fff"/></g>`;
// Zotteliger Umriss
const zotteln = (x, y, rx, ry, n, t) => 'M' + Array.from({ length: n * 2 }, (_, i) => {
  const w = i / n * Math.PI - Math.PI / 2, d = i % 2 ? t : 0;
  return `${(x + Math.cos(w) * (rx - d)).toFixed(1)} ${(y + Math.sin(w) * (ry - d)).toFixed(1)}`;
}).join('L') + 'z';

// k: Körper, f: Farbe, m: [x, y, Größe] des Munds, a: [x, y] der linken Schulter
const FIGUREN = [
  { n: 'Zottel', f: '#9a5cf5', k: zotteln(100, 122, 80, 84, 24, 13), m: [100, 142, 1.15], a: [36, 128],
    augen: auge(74, 100, 23, 4) + auge(126, 100, 23, -4),
    vor: flaeche('M82 40q-8-26 8-34 0 14 10 18 6-16 20-18-4 16-14 34z', '#6d33c9', 5) },
  { n: 'Glubschi', f: '#6fd13c', k: 'M46 206c-14-60 6-116 54-116s68 56 54 116c-34 12-74 12-108 0z', m: [100, 142, 1.1], a: [48, 140],
    hinter: strich('M82 102L62 52M118 102l20-50', 22) + strich('M82 102L62 52M118 102l20-50', 11, '#6fd13c'),
    augen: auge(58, 42, 27, 5) + auge(142, 42, 27, -5),
    haut: '<g fill="#3f9c17"><circle cx="66" cy="178" r="9"/><circle cx="136" cy="186" r="7"/><circle cx="128" cy="116" r="6"/><circle cx="70" cy="122" r="5"/></g>' },
  { n: 'Knurps', f: '#ff5a3c', k: 'M44 70q56-14 112 0 16 4 16 22v92q0 18-20 20-52 8-104 0-20-2-20-20V92q0-18 16-22z', m: [100, 142, 1.25], a: [30, 138], zahn: true,
    hinter: spiegel(flaeche('M46 84Q12 70 16 26q28 6 50 42z', '#ffe9b8')),
    augen: auge(74, 112, 20, 4) + auge(126, 112, 20, -4), vor: strich('M50 84l36 12M150 84l-36 12', 10) },
  { n: 'Blubb', f: '#2fa4ff', k: 'M30 142C22 66 60 32 100 32s78 34 70 110q-10 26-34 14-10 18-36 18t-36-18q-24 12-34-14z', m: [100, 122, 1.1], a: [36, 112],
    hinter: ['M52 140q-2 44-34 50', 'M84 150q4 44-14 56', 'M116 150q-4 44 14 56', 'M148 140q2 44 34 50'].map(d => strich(d, 27) + strich(d, 15, '#2fa4ff')).join(''),
    augen: auge(74, 88, 22, 4) + auge(126, 88, 22, -4), haut: '<g fill="#1273c9"><circle cx="58" cy="60" r="7"/><circle cx="140" cy="56" r="9"/><circle cx="124" cy="44" r="5"/></g>', fuss: '' },
  { n: 'Schnorch', f: '#ffc928', k: 'M100 44c42 0 66 44 66 88 0 48-30 74-66 74s-66-26-66-74c0-44 24-88 66-88z', m: [100, 134, 1], a: [38, 134],
    hinter: flaeche('M96 60Q58 50 58 14q18 4 26 20Q84 8 104 0q8 18 0 34 14-14 32-10-6 26-36 36z', '#ff7a1a'),
    augen: auge(74, 98, 25, 6) + auge(126, 98, 25, -6),
    mund: `<g class="mund froh jubel">${flaeche('M80 142q20 30 40 0z', '#8d1230', 5)}${flaeche('M66 134q34-32 68 0-34 18-68 0z', '#ff7a1a')}</g><g class="mund doof">${flaeche('M66 142q34-34 68 0-34-8-68 0z', '#ff7a1a')}</g>` },
  { n: 'Zyklo', f: '#19c9b4', k: 'M100 44c48 0 70 34 70 82 0 56-20 80-70 80s-70-24-70-80c0-48 22-82 70-82z', m: [100, 160, 1], a: [34, 142],
    augen: auge(100, 108, 36),
    vor: strich('M100 24V4') + `<g class="propeller">${flaeche('M100 4Q62-14 54 0q8 14 46 4zM100 4q38-18 46-4-8 14-46 4z', '#ffd023', 5)}</g>` + flaeche('M50 66q2-44 50-44t50 44q-50-18-100 0z', '#ff3f7f') + flaeche('M84 56q0-24 16-34 16 10 16 34-16-2-32 0z', '#fff', 5) },
  { n: 'Flausch', f: '#ff8cc6', k: 'M58 190c-34 4-52-32-28-52-22-28 6-58 34-48 10-36 64-38 74-4 34-10 56 26 34 52 24 24 2 58-32 52-20 20-62 20-82 0z', m: [100, 144, 1.05], a: [30, 146],
    hinter: spiegel(flaeche('M40 104Q-4 100 0 58q24-2 30 14 6-16 24-8 8 22-14 40z', '#fff')),
    augen: auge(76, 116, 19, 3) + auge(124, 116, 19, -3), vor: strich('M58 98l-10-8M66 92l-6-12M142 98l10-8M134 92l6-12', 5) },
  { n: 'Kaktino', f: '#24ab5e', k: 'M58 200V96c0-68 84-68 84 0v104q-42 8-84 0z', m: [100, 134, .95], a: [58, 146], dick: true,
    augen: auge(80, 104, 18, 3) + auge(120, 104, 18, -3),
    haut: strich('M70 72l4 8M100 56v9M130 72l-4 8M68 140l7 3M132 140l-7 3M74 164l6-3M126 164l-6-3', 4, '#0b6a35'),
    vor: flaeche('M44 172h112l-12 40q-44 8-88 0z', '#f0803c') + flaeche('M38 164h124v17H38z', '#ff9a55')
      + `<g fill="#ff4d94" stroke="${K}" stroke-width="5">${[0, 72, 144, 216, 288].map(w => `<ellipse cx="112" cy="24" rx="9" ry="13" transform="rotate(${w} 112 38)"/>`).join('')}</g>` + kreis(112, 38, 7, '#ffd023', 4), fuss: '' },
  { n: 'Drilli', f: '#ff9326', k: 'M100 26q14 0 22 16l58 130q10 26-16 30-64 8-128 0-26-4-16-30L78 42q8-16 22-16z', m: [100, 162, 1.15], a: [44, 142],
    hinter: strich('M100 32q-4-22-22-26M100 32q0-26 6-34M100 32q6-20 24-20', 7), augen: auge(100, 82, 18) + auge(70, 124, 19, 3) + auge(130, 124, 19, -3) },
  { n: 'Gespi', f: '#eee9ff', k: 'M32 202V112c0-100 136-100 136 0v90q-11 14-22 0t-23 0-23 0-23 0-23 0-22 0z', m: [100, 132, 1.1], a: [36, 132],
    augen: auge(76, 100, 21, 3) + auge(124, 100, 21, -3), vor: flaeche('M100 176l-26-14v28zM100 176l26-14v28z', '#ff3f7f', 5) + kreis(100, 176, 7, '#ffd023', 5), fuss: '' },
  { n: 'Blechi', f: '#93b2cc', k: 'M46 56h108q14 0 14 14v118q0 14-14 14H46q-14 0-14-14V70q0-14 14-14z', m: [100, 130, .85], a: [32, 150],
    hinter: strich('M100 56V24') + kreis(100, 16, 11, '#ff3f3f') + flaeche('M20 88h160v34H20z', '#5d7c99'),
    haut: `<path d="M46 72h108v84H46z" fill="#d9ecfa" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>`,
    augen: auge(76, 104, 19, 3) + auge(124, 104, 19, -3), vor: kreis(64, 179, 8, '#ff3f3f', 5) + kreis(90, 179, 8, '#ffd023', 5) + strich('M114 173h36M114 185h36', 5) },
  { n: 'Pilzi', f: '#fff0cf', k: 'M54 84h92q18 72 6 114-52 16-104 0-12-42 6-114z', m: [100, 150, 1], a: [50, 148],
    augen: auge(80, 122, 18, 3) + auge(120, 122, 18, -3),
    vor: flaeche('M12 92C14 4 186 4 188 92q-88 26-176 0z', '#f5323c') + `<g fill="#fff" stroke="${K}" stroke-width="5"><ellipse cx="62" cy="58" rx="16" ry="13"/><ellipse cx="116" cy="44" rx="18" ry="13"/><ellipse cx="156" cy="76" rx="12" ry="10"/><ellipse cx="102" cy="82" rx="10" ry="7"/></g>` },
];

// Zuschneideformen stehen einmal im Dokument und dürfen nie ausgeblendet werden
const FORMEN = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${FIGUREN.map((f, i) => `<clipPath id="form${i}"><path d="${f.k}"/></clipPath>`).join('')}</defs></svg>`;

function mund([x, y, s], zahn) {
  const z = zahn ? `<path d="M-20 1l5 12 7-10zM20 1l-5 12-7-10z" fill="#fff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>` : '';
  const offen = g => `<g transform="scale(${g})">${flaeche('M-24 0q24 9 48 0-2 28-24 28T-24 0z', '#8d1230', 5)}<path d="M-13 21q13-11 26 0-6 5-13 5t-13-5z" fill="#ff7d8e"/>${z}</g>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="mund froh">${offen(1)}</g><g class="mund jubel">${offen(1.3)}</g><g class="mund doof">${strich('M-20 18q20-22 40 0', 7)}</g></g>`;
}
// ohne: Hut, Brauen und anderes Zubehör weglassen (für Verkleidungen)
function koerper(i, { ohne, augen, mund: eigen, farbe } = {}) {
  const f = farbe ? { ...FIGUREN[i], f: farbe, hinter: '' } : FIGUREN[i], [ax, ay] = f.a, [d, e] = f.dick ? [34, 21] : [22, 11];
  const arm = p => spiegel(strich(p, d) + strich(p, e, f.f));
  return `<g class="koerper">
    ${f.fuss ?? spiegel(flaeche('M60 198q-22 0-24 16h42v-16z', f.f))}
    <g class="arme unten">${arm(`M${ax + 8} ${ay}q-26 8-24 36`)}</g><g class="arme oben">${arm(`M${ax + 8} ${ay}q-34-10-32-48`)}</g>
    ${f.hinter || ''}
    <path d="${f.k}" fill="${f.f}"/>
    <g clip-path="url(#form${i})"><path d="M0 190q130 20 190-120l40 160H0z" fill="${K}" opacity=".16"/><path d="M44 128q-4-50 32-76" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".45"/>${f.haut || ''}</g>
    <path d="${f.k}" fill="none" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
    ${augen ?? f.augen}${eigen ?? f.mund ?? mund(f.m, f.zahn)}${ohne ? '' : f.vor || ''}</g>`;
}
const figur = (i, stimmung = 'froh', klasse = '') => `<svg class="figur ${stimmung} ${klasse}" viewBox="-6 -14 212 236" aria-hidden="true">${koerper(i)}</svg>`;
// Figur an eine Stelle in einem größeren Bild setzen
const setz = (i, x, y, s, stimmung = 'froh', opt) => `<g class="figur ${stimmung}" transform="translate(${x} ${y}) scale(${s})">${koerper(i, opt)}</g>`;

/* ---------- Die Kiste ---------- */
// Die Spielerfiguren gucken oben heraus, der Titel steht als Schrift auf der Vorderseite
function kiste(figuren) {
  const n = Math.min(figuren.length, 6), l = figuren.slice(0, n);
  const breite = 340 / Math.max(3, n);
  const kopf = (f, i) => {
    const s = n > 4 ? .52 : n > 3 ? .62 : .7, x = 200 + (i - (n - 1) / 2) * breite - 100 * s;
    return `<g class="guck" style="--i:${i}">${setz(f, x, (i % 2 ? 34 : 52) + (n > 4 ? 34 : n > 3 ? 14 : 0), s, i % 2 ? 'froh' : 'jubel')}</g>`;
  };
  return `<svg class="kiste" viewBox="0 -6 400 336" aria-hidden="true">
    ${flaeche('M34 176L54 90q146-22 292 0l20 86z', '#7a3a12', 7)}
    ${[...l.keys()].sort((a, b) => b % 2 - a % 2).map(i => kopf(l[i], i)).join('')}
    <g class="bretter">${flaeche('M18 170h364l-14 146H32z', '#e8872b', 8)}
    ${flaeche('M10 164h380v28H10z', '#ffab4a', 7)}
    ${strich('M28 292h344', 6)}${strich('M60 306h40M290 304h50M44 214v30M356 210v26', 4, '#a9520f')}
    ${[[26, 178], [374, 178], [42, 304], [358, 304]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${K}"/>`).join('')}</g></svg>`;
}

/* ---------- Bilder zu den Minispielen ---------- */
const hut = (f, b) => flaeche('M56 58Q58 4 82 8q18 10 36 0 24-4 26 50-44 16-88 0z', f) + flaeche('M55 46q45 16 90 0l1 14q-46 16-92 0z', b, 5) + flaeche('M22 62q78 30 156 0 8-2 4 8-82 40-164 0-4-10 4-8z', f);
const stift = `<g>${flaeche('M-13-120h26V0h-26z', '#ff3f7f')}${strich('M0-104V-8', 5, '#ff9dbf')}${flaeche('M-13-140q13-10 26 0v20h-26z', '#fff')}${flaeche('M-13 0h26L0 34z', '#ffe0ae')}<path d="M-5 22L0 34l5-12z" fill="${K}"/></g>`;
const hand = (f = '#ffd9b3') => `<g>${flaeche('M-40-20h32q4-14 20-14l62-2q13 1 13 13T74-11l-36 1q14 2 12 13 0 9-10 11 6 10-4 17 0 13-16 13h-34q-10 0-14-8h-12z', f)}${strich('M12 3h24M10 17h26M8 31h20', 4)}${flaeche('M-74-26h34v62h-34z', '#2fa4ff')}</g>`;
const blitz = flaeche('M14-66l-44 74h28l-14 62 52-82H8l22-54z', '#ffd023');
const lupe = `<path d="M34 34l44 46" stroke="${K}" stroke-width="24" stroke-linecap="round"/><path d="M42 42l36 38" stroke="#ff3f7f" stroke-width="11" stroke-linecap="round"/><circle r="46" fill="#cdf1ff" stroke="${K}" stroke-width="7"/><circle r="32" fill="#fff" stroke="${K}" stroke-width="5"/><circle cx="-4" cy="2" r="17" fill="${K}"/><circle cx="3" cy="-6" r="6" fill="#fff"/><path d="M-32-14q8-18 24-22" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;

const BILDER = {
  kritzeln: () => `<path d="M24 190c30-60 50 30 78-20s-60-60-30-86 80 40 118-24" fill="none" stroke="#2fa4ff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" class="gekritzel"/>`
    + setz(4, 66, 34, .82, 'jubel') + `<g class="wackel" style="transform-origin:62px 150px"><g transform="translate(46 186) rotate(28)">${stift}</g></g>`,
  spion: () => setz(5, 12, 26, .9, 'froh', { ohne: true, augen: '' }) + `<g transform="translate(12 24) scale(.9)">${hut('#4b3f8f', '#ffd023')}</g><g class="wackel" style="transform-origin:100px 120px"><g transform="translate(100 122) scale(.86)">${lupe}</g></g>`,
  stirn: () => setz(2, 20, 38, .86, 'jubel', { ohne: true }) + `<g class="wackel" style="transform-origin:106px 80px"><g transform="translate(106 62) rotate(-7)">${flaeche('M-66-38H66q8 0 8 8v60q0 8-8 8H-66q-8 0-8-8v-60q0-8 8-8z', K)}<path d="M-60-30H56v60H-60z" fill="#fff"/><text y="22" text-anchor="middle" font-family="Titan,sans-serif" font-size="62" fill="#ff3f7f">?!?</text></g></g>`,
  verboten: () => setz(8, 18, 26, .9, 'jubel', { mund: `<g transform="translate(100 164) rotate(-6)">${flaeche('M-40-14l6 5 74-5-5 8 5 8-5 8 5 8-74-4-6 4 4-8-4-8 4-8z', '#dfe6ee', 5)}${strich('M-14-7l24 16M10-7l-22 16', 6, '#f5323c')}</g>` })
    + `<g class="wackel" style="transform-origin:170px 60px"><circle cx="168" cy="56" r="32" fill="#fff" stroke="${K}" stroke-width="24"/><circle cx="168" cy="56" r="32" fill="#fff" stroke="#f5323c" stroke-width="13"/>${strich('M146 78l44-44', 13, '#f5323c')}</g>`,
  pantomime: () => `<g transform="translate(16 26) scale(.9)"><g class="figur froh">${koerper(9, { ohne: true })}</g><g clip-path="url(#form9)">${[164, 182, 200].map(y => `<path d="M20 ${y}h160" stroke="${K}" stroke-width="9"/>`).join('')}</g><path d="M66 114l8 16M132 114l-6 16" stroke="${K}" stroke-width="5" stroke-linecap="round"/>${flaeche('M44 58Q40 12 104 14q62 0 52 40-56-16-112 4z', '#f5323c')}${strich('M102 14l4-14', 7)}</g>`
    + spiegel(`<g class="wackel" style="transform-origin:26px 120px">${flaeche('M8 136q-10-26-6-46 6-6 10 0l3 18 0-32q6-8 11 0l2 30 5-30q7-6 11 1l-3 34 8-14q8-3 9 5l-14 36q-14 14-36-2z', '#fff', 5)}</g>`),
  eher: () => setz(6, 45, 62, .55, 'doof') + `<g transform="translate(46 62) rotate(34) scale(.62)">${hand()}</g><g transform="translate(158 58) rotate(146) scale(.62 -.62)">${hand('#a9683c')}</g><g transform="translate(42 192) rotate(-28) scale(.62)">${hand('#ffb98a')}</g><g transform="translate(162 190) rotate(208) scale(.62 -.62)">${hand('#ffe1c4')}</g>`,
  wahrheit: () => setz(3, 18, 40, .88, 'jubel') + `<ellipse cx="70" cy="42" rx="30" ry="10" fill="none" stroke="${K}" stroke-width="16"/><ellipse cx="70" cy="42" rx="30" ry="10" fill="none" stroke="#ffd023" stroke-width="7"/>` + flaeche('M126 70q-4-30 24-46 14 26 2 58z', '#f5323c') + strich('M176 176q30-6 20-40', 8) + flaeche('M184 136l14-22 12 24z', '#f5323c', 5),
  tauchen: () => `<g opacity=".9">${[[30, 40, 9], [170, 30, 12], [184, 66, 7], [18, 84, 6]].map(([x, y, q]) => kreis(x, y, q, '#d8f5ff', 4)).join('')}</g>` + setz(4, 30, 42, .72, 'jubel', { ohne: true })
    + `<circle cx="102" cy="112" r="64" fill="#c9f1ff" opacity=".35"/><circle cx="102" cy="112" r="64" fill="none" stroke="${K}" stroke-width="16"/><circle cx="102" cy="112" r="64" fill="none" stroke="#ffcf1f" stroke-width="7"/>${strich('M62 84q12-20 32-24', 8, '#fff')}`
    + flaeche('M50 166q52 28 104 0l10 18q-62 32-124 0z', '#ff8a1f') + `<g class="wackel" style="transform-origin:170px 180px"><g transform="translate(142 150) scale(.5)">${TIERE.krill().replace(/<\/?svg[^>]*>/g, '')}</g></g>`,
  finger: () => [['#f5323c', 22, 188], ['#ffcf1f', 74, 206], ['#24ab5e', 128, 206], ['#2fa4ff', 180, 188], ['#ffcf1f', 16, 70], ['#24ab5e', 184, 66]].map(([f, x, y]) => `<ellipse cx="${x}" cy="${y}" rx="23" ry="14" fill="${f}" stroke="${K}" stroke-width="6"/>`).join('')
    + ['M70 122Q112 150 128 204', 'M130 122Q88 150 74 204', 'M64 112Q30 140 22 186', 'M136 112Q170 140 180 186', 'M58 96Q20 100 16 68', 'M142 96Q184 104 184 64'].map(d => strich(d, 25) + strich(d, 14, '#9a5cf5')).join('') + setz(3, 38, 4, .62, 'doof', { ohne: true, farbe: '#9a5cf5' }),
  duell: () => setz(0, -8, 74, .56, 'jubel') + setz(5, 96, 74, .56, 'jubel') + `<g class="wackel" style="transform-origin:100px 70px"><g transform="translate(100 74) scale(.95)">${blitz}</g></g>` + flaeche('M58 214q0-20 42-20t42 20z', '#8a94a8') + flaeche('M72 198q0-24 28-24t28 24q-28 8-56 0z', '#f5323c'),
};
// Meeresbewohner für den Tauchgang
const TIERE = {
  fisch: (f = '#ff8a1f') => `<svg viewBox="0 0 120 80">${flaeche('M84 40l32-26q-8 26 0 52z', f)}${flaeche('M6 42Q34 2 88 38 46 82 6 42z', f)}${strich('M52 22q12 18 0 40', 5, '#fff')}<circle cx="28" cy="36" r="8" fill="#fff" stroke="${K}" stroke-width="4"/><circle cx="26" cy="36" r="3.5" fill="${K}"/></svg>`,
  schildkroete: () => `<svg viewBox="0 0 140 100">${flaeche('M44 66q-22 6-28 24 22 4 40-16zM92 66q22 6 28 24-22 4-40-16z', '#6fd13c')}${flaeche('M100 50q8-26 26-22 16 6 8 22-10 14-30 12z', '#6fd13c')}${flaeche('M20 62Q26 14 66 14t46 48q-46 18-92 0z', '#1d8a4c')}${strich('M50 22l-6 44M84 22l6 44M30 42h74', 5, '#0b5a2e')}<circle cx="122" cy="40" r="4" fill="${K}"/></svg>`,
  qualle: () => `<svg viewBox="0 0 100 140">${strich('M24 60q-10 24 2 40t-2 34M42 62q-8 26 2 42t0 32M60 62q8 26-2 42t2 32M78 60q10 24-2 40t4 34', 7, '#ffb3dc')}${flaeche('M10 62Q12 8 50 8t40 54q-10 10-20 0-10 10-20 0-10 10-20 0-10 10-20 0z', '#ff8cc6')}<circle cx="38" cy="42" r="5" fill="${K}"/><circle cx="62" cy="42" r="5" fill="${K}"/>${strich('M42 52q8 6 16 0', 4)}</svg>`,
  angler: () => `<svg viewBox="0 0 160 120"><circle cx="34" cy="22" r="26" fill="#fff7a8" opacity=".35"/>${strich('M84 38Q74 2 38 20', 5)}<circle cx="34" cy="22" r="9" fill="#fff36b" stroke="${K}" stroke-width="4"/>${flaeche('M126 66l30-24q-6 26 2 50z', '#5b4a8a')}${flaeche('M10 70Q28 26 84 34q48 8 48 38 0 34-56 40Q18 112 10 70z', '#5b4a8a')}${flaeche('M12 74q34-14 62 2-8 26-34 26T12 74z', '#8d1230', 5)}<path d="M18 74l5 13 6-15 7 14 6-15 7 15 6-13 6 13 5-11M26 100l6-12 7 14 7-13 7 9" fill="#fff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><circle cx="66" cy="54" r="10" fill="#fff" stroke="${K}" stroke-width="4"/><circle cx="63" cy="54" r="4" fill="${K}"/></svg>`,
  kalmar: () => `<svg viewBox="0 0 100 170">${strich('M32 92q-16 30-4 64M44 96q-8 36 2 66M58 96q8 36-2 66M70 92q16 30 4 64', 9)}${strich('M32 92q-16 30-4 64M44 96q-8 36 2 66M58 96q8 36-2 66M70 92q16 30 4 64', 3.5, '#ff6f61')}${flaeche('M50 6q30 26 32 50l-8 44q-24 10-48 0l-8-44Q20 32 50 6z', '#ff6f61')}<circle cx="38" cy="78" r="9" fill="#fff" stroke="${K}" stroke-width="4"/><circle cx="62" cy="78" r="9" fill="#fff" stroke="${K}" stroke-width="4"/><circle cx="38" cy="79" r="4" fill="${K}"/><circle cx="62" cy="79" r="4" fill="${K}"/></svg>`,
  krill: () => `<svg viewBox="0 0 120 70">${strich('M24 24Q8 8 0 12M24 26Q8 24 2 30', 4)}${strich('M42 46l-6 18M56 48l-4 18M70 48v18M82 44l4 18', 4)}${flaeche('M18 30q20-24 54-18t38 34l-10 8Q70 56 42 48 22 44 18 30z', '#ff9d8a')}${strich('M52 14l-4 34M70 14l-2 38M88 24l-6 28', 3, '#c9503c')}<circle cx="30" cy="28" r="5" fill="${K}"/></svg>`,
};
const bild = id => `<svg class="bild" viewBox="0 0 200 224" aria-hidden="true">${BILDER[id]()}</svg>`;
