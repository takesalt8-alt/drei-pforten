// Die Kartoffel als SVG. stimmung: ruhig | nervoes | panik | sieger
const KNOLLE = 'M62 92C74 44 128 22 184 32c60 10 98 52 94 108-4 58-44 98-104 100-66 2-116-26-122-80-2-24 4-44 10-68z';
let kartoffelNr = 0; // eigene IDs je Bild, sonst fehlen Farbe und Zuschnitt, sobald das erste Bild ausgeblendet ist
function kartoffel(stimmung) {
  const nr = ++kartoffelNr;
  return `<svg class="kartoffel ${stimmung}" viewBox="0 -40 330 320" aria-hidden="true">
  <defs>
    <linearGradient id="haut${nr}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#d99a50"/><stop offset="1" stop-color="#b5713a"/></linearGradient>
    <clipPath id="form${nr}"><path d="${KNOLLE}"/></clipPath>
  </defs>
  <g class="dampf" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round">
    <path d="M118 12c-12-12 12-20 0-34"/><path d="M166 4c-12-12 12-20 0-36"/><path d="M214 10c-12-12 12-20 0-34"/>
  </g>
  <ellipse cx="168" cy="250" rx="106" ry="15" fill="#3a1508" opacity=".25"/>
  <g class="koerper">
    <path d="${KNOLLE}" fill="url(#haut${nr})"/>
    <g clip-path="url(#form${nr})">
      <path class="glut" d="${KNOLLE}" fill="#f0431c"/>
      <path d="M40 176c50 50 160 54 250-50v130H40z" fill="#5c2410" opacity=".22"/>
      <path d="M84 84c14-26 44-40 78-40" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".38"/>
      <g fill="#7c421c" opacity=".6"><ellipse cx="222" cy="66" rx="9" ry="5" transform="rotate(24 222 66)"/><ellipse cx="88" cy="180" rx="8" ry="5"/><ellipse cx="238" cy="182" rx="9" ry="5" transform="rotate(-30 238 182)"/><ellipse cx="146" cy="222" rx="10" ry="4"/><circle cx="250" cy="108" r="4"/><circle cx="82" cy="126" r="4"/><circle cx="196" cy="214" r="4"/></g>
    </g>
    <path d="${KNOLLE}" fill="none" stroke="#3a1508" stroke-width="7"/>
    <g class="augen"><ellipse cx="134" cy="122" rx="21" ry="25" fill="#fff" stroke="#3a1508" stroke-width="5"/><ellipse cx="196" cy="122" rx="21" ry="25" fill="#fff" stroke="#3a1508" stroke-width="5"/>
      <g class="pupillen" fill="#3a1508"><circle cx="138" cy="126" r="9.5"/><circle cx="192" cy="126" r="9.5"/></g></g>
    <g class="brauen" fill="none" stroke="#3a1508" stroke-width="8" stroke-linecap="round"><path class="b1" d="M112 88q18-10 36 0"/><path class="b2" d="M182 88q18-10 36 0"/></g>
    <path class="mund m-ruhig" d="M136 164q30 30 60 0" fill="none" stroke="#3a1508" stroke-width="8" stroke-linecap="round"/>
    <path class="mund m-nervoes" d="M136 176q8-12 16 0t16 0 16 0 14 0" fill="none" stroke="#3a1508" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="mund m-panik"><path d="M132 166q34-16 68 0 4 40-34 42-38-2-34-42z" fill="#3a1508"/><path d="M146 196q20-14 40 0-8 11-20 11t-20-11z" fill="#f2857a"/></g>
    <g class="schweiss" fill="#8fdcff" stroke="#3a1508" stroke-width="4"><path d="M80 78q-14 20 0 25 14-5 0-25z"/><path d="M256 58q-14 20 0 25 14-5 0-25z"/><path d="M60 128q-12 18 0 22 12-4 0-22z"/></g>
    <path class="krone" d="M112 40l-8-58 32 26 26-42 28 40 32-28-6 62q-52-16-104 0z" fill="#e8402a" stroke="#3a1508" stroke-width="7" stroke-linejoin="round"/>
  </g></svg>`;
}
function brei() {
  return `<svg class="brei" viewBox="0 0 360 280" aria-hidden="true">
  <path d="M180 4l22 52 48-38 0 58 66-14-36 50 72 24-68 24 44 54-68-14-6 62-46-46-32 56-24-60-56 34 10-60-70 2 46-46L8 118l68-18-30-54 62 20 8-56 40 44z" fill="#ffd23c" stroke="#3a1508" stroke-width="7" stroke-linejoin="round"/>
  <path d="M94 150c-20-40 22-66 46-46 12-32 62-28 70 2 38-18 76 14 54 46 26 24-2 62-36 48-16 28-66 26-78 2-42 16-78-22-56-52z" fill="#f6dfa0" stroke="#3a1508" stroke-width="7"/>
  <path d="M108 174c24 24 100 34 150-4-2 22-20 34-34 28-14 24-60 24-74 0-24 8-42-6-42-24z" fill="#dcb56a"/>
  <g fill="#b5713a" stroke="#3a1508" stroke-width="5"><path d="M52 60q18-16 30 2-14 16-30-2z"/><path d="M286 66q18-14 28 4-16 12-28-4z"/><path d="M290 226q-20-14-30 4 14 14 30-4z"/><path d="M66 232q14-20 32-6-10 18-32 6z"/></g>
  <g stroke="#3a1508" stroke-width="8" stroke-linecap="round" fill="none"><path d="M138 128l22 22m0-22l-22 22M200 128l22 22m0-22l-22 22"/><path d="M158 178q22-16 44 0"/></g></svg>`;
}
const minikartoffel = '<svg viewBox="0 0 24 20" aria-hidden="true"><path d="M3 8C5 3 10 1 15 2c5 1 8 5 7 9-1 5-5 7-10 7S2 15 3 8z"/></svg>';
