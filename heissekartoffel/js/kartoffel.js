// Alle Bilder als SVG. stimmung: ruhig | nervoes | panik
const T = '#2b1410'; // Konturfarbe
const KNOLLE = 'M62 92C74 44 128 22 184 32c60 10 98 52 94 108-4 58-44 98-104 100-66 2-116-26-122-80-2-24 4-44 10-68z';
const strich = (d, w = 7, c = T) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flaeche = (d, f, w = 7) => `<path d="${d}" fill="${f}" stroke="${T}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;

// Gemeinsame Verläufe; stehen einmal im Dokument und dürfen nie ausgeblendet werden
const VERLAEUFE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="haut" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="#f3c078"/><stop offset=".5" stop-color="#d7934a"/><stop offset="1" stop-color="#a35c2a"/></radialGradient>
  <linearGradient id="eisen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#23262f"/><stop offset=".25" stop-color="#5a6172"/><stop offset=".55" stop-color="#353a47"/><stop offset="1" stop-color="#191b22"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe88a"/><stop offset="1" stop-color="#eb9c14"/></linearGradient>
  <clipPath id="form"><path d="${KNOLLE}"/></clipPath></defs></svg>`;

// Zwölf Erkennungszeichen, gezeichnet auf der Knolle
const FIGUREN = [
  ['Kochmütze', flaeche('M104 40c-34-8-34-56 6-56 4-34 56-42 70-14 34-14 62 22 40 50-4 8-12 12-18 14l-4 20q-46-14-90 2z', '#fff') + strich('M134 20l-4-20M166 14v-22', 5, '#c9cfd6')],
  ['Schleife', flaeche('M214 44c-34-40-58-22-54 4 2 22 30 24 54-4zM214 44c14-52 50-48 56-20 4 22-22 38-56 20z', '#ff5d8f') + flaeche('M202 36h24v20h-24z', '#d92f68')],
  ['Brille', `<g fill="#bfeaff" fill-opacity=".35" stroke="${T}" stroke-width="9"><circle cx="132" cy="122" r="31"/><circle cx="198" cy="122" r="31"/></g>` + strich('M163 118q3-5 4 0M101 116l-36-10M229 116l44-8', 9)],
  ['Schirmmütze', flaeche('M86 62C88 0 150-22 200-4c38 14 50 42 48 72-50-20-110-22-162-6z', '#2f7de1') + flaeche('M86 62c44-16 92-16 126-6-36 14-104 38-154 30-14-4 4-18 28-24z', '#1c5bb0') + `<circle cx="166" cy="-10" r="8" fill="#1c5bb0" stroke="${T}" stroke-width="6"/>`],
  ['Schnurrbart', flaeche('M166 156c-12-16-34-14-42 0-6 10-18 12-28 4 4 26 50 32 70 8 20 24 66 18 70-8-10 8-22 6-28-4-8-14-30-16-42 0z', '#5a2d16', 6)],
  ['Partyhut', flaeche('M112 44L176-60l44 96q-54-14-108 8z', '#ffcf33') + strich('M138 6l58-8M124 30l84-10', 11, '#e63b2e') + `<circle cx="176" cy="-60" r="13" fill="#fff" stroke="${T}" stroke-width="6"/>`],
  ['Kopfhörer', strich('M58 126C44-26 288-34 280 126', 20) + strich('M58 126C44-26 288-34 280 126', 8, '#e63b2e') + flaeche('M42 104h22q10 0 10 10v42q0 10-10 10H42q-12 0-12-10v-42q0-10 12-10z', '#e63b2e') + flaeche('M268 104h22q12 0 12 10v42q0 10-12 10h-22q-10 0-10-10v-42q0-10 10-10z', '#e63b2e')],
  ['Blume', `<g fill="#fff" stroke="${T}" stroke-width="6">${[0, 72, 144, 216, 288].map(w => `<ellipse cx="222" cy="22" rx="15" ry="21" transform="rotate(${w} 222 44)"/>`).join('')}</g><circle cx="222" cy="44" r="13" fill="#ffcf33" stroke="${T}" stroke-width="6"/>`],
  ['Bommelmütze', flaeche('M82 60C84-12 246-24 252 60z', '#7a4bd0') + strich('M124 20l-10 26M166 8v34M208 20l10 28', 7, '#a884ee') + flaeche('M80 48q88-28 174 0 10 4 8 16t-14 8q-80-24-160 0-14 4-16-8t8-16z', '#f4efe4') + `<circle cx="166" cy="-22" r="22" fill="#f4efe4" stroke="${T}" stroke-width="7"/>`],
  ['Augenklappe', strich('M68 82l204 32', 8) + flaeche('M106 98q28-10 56 8 2 44-30 46-30-4-26-54z', '#2b2b38')],
  ['Stirnband', flaeche('M72 78q92-46 190 2l6 26q-100-44-204 0z', '#16a37c') + strich('M74 92q94-40 190 2', 6, '#fff')],
  ['Cowboyhut', flaeche('M44 34q30 10 62 4c6-66 30-80 60-62 32-18 60 0 64 58 22 2 42-2 62-12-10 42-60 48-126 46S44 72 44 34z', '#b5723a') + strich('M108 34q60 14 122 0', 11, '#e63b2e')],
];

function knolle(figur) {
  const arm = d => strich(d, 23) + strich(d, 11, '#d08a44');
  return `<g class="koerper">
    <path d="${KNOLLE}" fill="url(#haut)"/>
    <g clip-path="url(#form)">
      <path class="glut" d="${KNOLLE}" fill="#f0431c"/>
      <path d="M40 190c60 44 170 40 246-76v140H40z" fill="#5c2410" opacity=".2"/>
      <path d="M82 92c10-26 34-42 66-45" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".55"/><circle cx="168" cy="46" r="6" fill="#fff" opacity=".55"/>
      <g fill="#7c421c" opacity=".55"><ellipse cx="240" cy="82" rx="8" ry="5" transform="rotate(34 240 82)"/><ellipse cx="86" cy="186" rx="8" ry="5"/><ellipse cx="244" cy="182" rx="9" ry="5" transform="rotate(-30 244 182)"/><circle cx="256" cy="122" r="4"/><circle cx="76" cy="132" r="4"/><circle cx="222" cy="206" r="4"/></g>
      <g class="backen" fill="#f0603a"><ellipse cx="100" cy="158" rx="16" ry="10"/><ellipse cx="232" cy="158" rx="16" ry="10"/></g>
    </g>
    <path d="${KNOLLE}" fill="none" stroke="${T}" stroke-width="8"/>
    <ellipse cx="134" cy="122" rx="21" ry="25" fill="#fff" stroke="${T}" stroke-width="5"/><ellipse cx="196" cy="122" rx="21" ry="25" fill="#fff" stroke="${T}" stroke-width="5"/>
    <g class="pupillen"><circle cx="138" cy="126" r="11" fill="${T}"/><circle cx="192" cy="126" r="11" fill="${T}"/><circle cx="142" cy="121" r="4" fill="#fff"/><circle cx="196" cy="121" r="4" fill="#fff"/></g>
    <g class="brauen" fill="none" stroke="${T}" stroke-width="8" stroke-linecap="round"><path class="b1" d="M112 88q18-10 36 0"/><path class="b2" d="M182 88q18-10 36 0"/></g>
    <g class="mund m-ruhig">${flaeche('M134 162q32 10 64 0-4 32-32 32t-32-32z', '#7d1b16', 6)}<path d="M148 186q18-12 36 0-8 6-18 6t-18-6z" fill="#ff8b7a"/></g>
    <g class="mund m-nervoes">${strich('M136 176q8-12 16 0t16 0 16 0 14 0', 8)}</g>
    <g class="mund m-panik"><path d="M132 166q34-16 68 0 4 40-34 42-38-2-34-42z" fill="${T}"/><path d="M146 196q20-14 40 0-8 11-20 11t-20-11z" fill="#ff8b7a"/></g>
    ${FIGUREN[figur][1]}
    <g class="schweiss" fill="#8fdcff" stroke="${T}" stroke-width="4"><path d="M78 74q-16 24 0 30 16-6 0-30z"/><path d="M262 62q-16 24 0 30 16-6 0-30z"/><path d="M290 130q-13 19 0 24 13-5 0-24z"/></g>
    <g class="arme-unten">${arm('M62 172Q34 182 36 212')}${arm('M270 172Q298 182 296 212')}</g>
    <g class="arme-oben">${arm('M58 156Q22 146 20 104')}${arm('M274 156Q312 146 314 104')}</g>
  </g>`;
}
const kopf = figur => `<svg class="kopf ruhig" viewBox="22 -78 290 326" aria-hidden="true">${knolle(figur)}</svg>`;

const FLAMME = 'M34 330C8 270 44 250 38 196c30 18 36 44 34 66 22-26 16-62 6-92 40 24 50 62 48 88 14-22 18-40 14-64 34 22 42 46 42 68 14-26 14-58-2-92 46 22 60 62 54 96 16-14 20-34 18-52 36 40 58 84 42 116z';
function szene(stimmung, figur, extra = '') {
  return `<svg class="szene ${stimmung}" viewBox="-24 -86 384 426" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <g class="dampf" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M20 60c-14-14 14-24 0-42"/><path d="M314 44c-14-14 14-24 0-42"/><path d="M340 96c-12-12 12-20 0-34"/></g>
  <g class="feuer"><path d="${FLAMME}" fill="#f4511e"/><g transform="translate(33 66) scale(.8)"><path d="${FLAMME}" fill="#ff9d1c"/></g></g>
  <ellipse cx="166" cy="214" rx="150" ry="22" fill="#14161c" stroke="${T}" stroke-width="7"/>
  <g class="flug">${knolle(figur)}</g>
  <path d="M14 222q-34-4-34 14t40 16M318 222q34-4 34 14t-40 16" fill="none" stroke="${T}" stroke-width="21" stroke-linecap="round"/><path d="M14 222q-34-4-34 14t40 16M318 222q34-4 34 14t-40 16" fill="none" stroke="#4a5060" stroke-width="9" stroke-linecap="round"/>
  ${flaeche('M14 214c10 30 294 30 304 0l-16 56q-5 18-26 18H56q-21 0-26-18z', 'url(#eisen)')}
  <path d="M34 238q132 22 264 0" fill="none" stroke="#fff" stroke-width="4" opacity=".28" stroke-linecap="round"/>
  <g class="feuer vorn" fill="#ffd23c"><path d="M74 332c-10-20 8-28 6-46 18 14 22 32 14 46zM126 332c-12-22 8-30 6-50 22 16 26 34 16 50zM184 332c-10-22 8-30 6-50 22 14 26 34 16 50zM238 332c-8-20 8-28 4-46 20 12 24 32 14 46z"/></g>
  <path d="M-4 338h340" stroke="#0d0e12" stroke-width="16" stroke-linecap="round"/>
  ${extra}</svg>`;
}
const POKAL = `<g class="pokal" transform="translate(262 190)">${strich('M8 14q-26-2-20 22t32 22M74 14q26-2 20 22t-32 22', 17)}${strich('M8 14q-26-2-20 22t32 22M74 14q26-2 20 22t-32 22', 6, '#f5b82e')}${flaeche('M2 0h78q2 72-28 82v24h20v24H10v-24h20V82Q0 72 2 0z', 'url(#gold)')}${strich('M16 16q0 26 10 40', 6, '#fff6c8')}</g>`;

function brei(figur) {
  return `<svg class="brei" viewBox="-10 -50 380 340" aria-hidden="true">
  ${flaeche('M180 4l22 52 48-38 0 58 66-14-36 50 72 24-68 24 44 54-68-14-6 62-46-46-32 56-24-60-56 34 10-60-70 2 46-46L8 118l68-18-30-54 62 20 8-56 40 44z', '#ffcf33', 8)}
  <path d="M180 48l16 34 34-24v40l44-8-24 32 48 16-46 16 28 36-46-10-4 42-32-32-22 38-16-40-38 24 8-42-48 2 32-30-50-18 46-12-20-36 42 14 6-38 26 30z" fill="#ff8a1c"/>
  ${flaeche('M94 150c-20-40 22-66 46-46 12-32 62-28 70 2 38-18 76 14 54 46 26 24-2 62-36 48-16 28-66 26-78 2-42 16-78-22-56-52z', '#fbe7b0')}
  <path d="M106 172c24 24 104 36 154-6 2 26-18 40-34 34-14 24-62 24-76 0-24 8-46-6-44-28z" fill="#dcae62"/>${strich('M112 134q4-16 20-16', 8, '#fff')}
  <g stroke="${T}" stroke-width="6" stroke-linejoin="round" fill="#c98240"><path d="M34 60q24-24 42 0-18 24-42 0z"/><path d="M290 60q26-20 40 6-24 18-40-6z"/><path d="M286 232q-8-28 24-24 10 28-24 24z"/><path d="M46 236q8-30 36-14 0 28-36 14z"/></g>
  <g transform="translate(15 17)">${FIGUREN[figur][1]}</g>
  ${strich('M138 128l24 24m0-24l-24 24M200 128l24 24m0-24l-24 24', 9)}${flaeche('M160 184q21-20 42 0-20 10-42 0z', '#7d1b16', 6)}</svg>`;
}
const minikartoffel = '<svg viewBox="0 0 24 20" aria-hidden="true"><path d="M3 8C5 3 10 1 15 2c5 1 8 5 7 9-1 5-5 7-10 7S2 15 3 8z"/></svg>';

// Küchengeräte an der Stange hinter dem Titel
const GERAETE = `<svg class="geraete" viewBox="0 0 400 190" aria-hidden="true"><g stroke="${T}" stroke-linejoin="round" stroke-linecap="round" stroke-width="5">
  <path d="M38 8v98" stroke-width="13"/><path d="M38 8v98" stroke="#cdd9db" stroke-width="5"/><path d="M12 106h52q0 34-26 34t-26-34z" fill="#cdd9db"/><path d="M22 114q2 12 8 16" fill="none" stroke="#fff"/>
  <path d="M362 8v70" stroke-width="13"/><path d="M362 8v70" stroke="#e63b2e" stroke-width="5"/><path d="M362 78c-34 30-28 74 0 74s34-44 0-74z" fill="#cdd9db" fill-opacity=".25"/><path d="M362 78c-14 30-12 74 0 74s14-44 0-74zM362 78v74" fill="none"/></g></svg>`;
