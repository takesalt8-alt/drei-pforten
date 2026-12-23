// Farbwelten und Pisten. x, w, g: Werte alle 60 m. kicks: [s, u, Höhe, Breite]. obs: [Art, s, u, Größe]
export const THEMES = {
  morgen: { top: '#1f6fb4', mid: '#7fc4e4', haze: '#f6e7c8', sun: '#fff0cf', sunI: 3.7, dir: [-.62, .45, -.66], sky: '#7fb0f0', gnd: '#cfdcf4', amb: 1.75, snow: '#fdfaf3', near: 130, far: 430, rock: '#4d5f86', rays: .1, tree: '#1f5a4c' },
  schnee: { top: '#5f91a8', mid: '#a9cbd2', haze: '#e6ece6', sun: '#fff6e4', sunI: 1.5, dir: [.5, .7, -.5], sky: '#a3c4dc', gnd: '#d5e0ea', amb: 2.2, snow: '#f8fbfb', near: 50, far: 270, rock: '#6c8694', rays: 0, fall: 1, tree: '#235448' },
  abend: { top: '#34337c', mid: '#e8705c', haze: '#ffc98c', sun: '#ffb06e', sunI: 4.6, dir: [.55, .24, -.8], sky: '#8f82da', gnd: '#d3aecb', amb: 1.65, snow: '#fff0e6', near: 130, far: 440, rock: '#5a3f74', rays: .16, tree: '#27494f' },
  nacht: { top: '#050a22', mid: '#122656', haze: '#1f3d70', sun: '#9fbcf5', sunI: .75, dir: [-.45, .6, -.6], sky: '#33509a', gnd: '#2a3f78', amb: 1.15, snow: '#e6eefc', near: 90, far: 360, rock: '#101d42', rays: 0, night: 1, fall: .25, tree: '#1c3d4a' },
  sturm: { top: '#34506a', mid: '#7f9aab', haze: '#c3d0d4', sun: '#eef4ff', sunI: 1.5, dir: [-.6, .55, -.5], sky: '#86a5c4', gnd: '#aabccd', amb: 1.75, snow: '#f2f7fa', near: 28, far: 210, rock: '#4a6072', rays: 0, fall: 2.2, tree: '#1f4245' },
  lawine: { top: '#0b6a86', mid: '#6fcbc9', haze: '#fbe8c2', sun: '#fff0c6', sunI: 3.6, dir: [.7, .43, -.6], sky: '#86bfe6', gnd: '#cfdfee', amb: 1.7, snow: '#fcfbf4', near: 120, far: 400, rock: '#33657a', rays: .1, tree: '#1d5a50' }
};

export const TRACKS = [
  {
    id: 'sonne', name: 'Sonnenhang', grade: 'blau', nr: 3, theme: 'morgen', seed: 11, L: 1020, medals: [50, 57, 70],
    info: 'Breit, sanft und frisch gewalzt. Gut zum Einfahren.',
    x: [0, 0, 6, 22, 30, 16, -8, -26, -30, -12, 14, 30, 26, 8, -10, -16, -8, 0], w: [13, 14, 15, 15, 14, 14, 15, 16, 15, 14, 14, 15, 15, 14, 14, 15, 16, 16],
    g: [.24, .27, .26, .24, .27, .3, .28, .24, .26, .3, .27, .24, .27, .3, .28, .25, .2, .14], bank: [.42, .5], trees: .8, lift: 1,
    gates: { from: 75, every: 34, amp: 4.5, hw: 3.6 }, kicks: [[300, 0, 1.4, 8], [600, 2, 1.7, 8], [860, 0, 1.9, 9]],
    obs: [['m', 190, 11], ['m', 520, -12], ['m', 760, 11]]
  },
  {
    id: 'wald', name: 'Waldschneise', grade: 'blau', nr: 7, theme: 'schnee', seed: 23, L: 1260, medals: [60, 68, 85],
    info: 'Schmaler Weg zwischen Fichten, dazu dichter Schneefall.',
    x: [0, 4, -12, -34, -40, -18, 10, 34, 40, 16, -12, -34, -24, 6, 32, 44, 22, -8, -30, -22, -4, 0], w: [11, 11, 10, 9.5, 10, 9.5, 9, 9.5, 10, 9.5, 9, 9.5, 10, 9, 9, 9.5, 10, 9.5, 9.5, 11, 12, 14],
    g: [.27, .3, .3, .28, .32, .34, .31, .28, .31, .35, .32, .29, .33, .36, .32, .29, .32, .34, .31, .27, .22, .14], bank: [.55, .55], trees: 1.7,
    gates: { from: 80, every: 32, amp: 4.2, hw: 3.3 }, kicks: [[345, 0, 1.6, 7], [730, 0, 1.9, 7], [1010, 0, 1.8, 7]],
    obs: [['r', 262, 7, .9], ['r', 500, -7, 1], ['t', 640, 6.5, 1], ['m', 455, 7.5], ['m', 690, -7.5], ['m', 1130, 8], ['r', 905, -6.5, 1.1], ['t', 958, 7, .9]]
  },
  {
    id: 'grat', name: 'Abendgrat', grade: 'rot', nr: 12, theme: 'abend', seed: 37, L: 1500, medals: [68, 78, 98],
    info: 'Links geht es tief hinunter. Fünf große Schanzen für Tricks.',
    x: [0, -4, -22, -30, -12, 14, 34, 28, 4, -24, -38, -20, 8, 30, 22, -4, -26, -34, -10, 18, 34, 20, -2, -14, -6, 0], w: [12, 12, 11, 11, 12, 12, 11, 12, 12, 11, 11, 12, 13, 12, 11, 12, 12, 11, 12, 12, 12, 12, 12, 13, 14, 16],
    g: [.3, .34, .32, .3, .35, .38, .33, .3, .36, .38, .33, .31, .36, .39, .34, .31, .36, .4, .34, .31, .35, .38, .33, .28, .22, .14], bank: [-.75, .6], trees: .55,
    gates: { from: 85, every: 36, amp: 5, hw: 3.4 }, kicks: [[250, 0, 2.2, 8], [550, 0, 2.5, 8], [800, 0, 2.4, 8], [1100, 0, 2.8, 9], [1370, 0, 2.4, 9]],
    obs: [['m', 180, 9], ['r', 455, -7, 1.1], ['m', 700, 9], ['r', 985, 7, 1.2], ['m', 1020, -9], ['r', 1250, -6, 1.2]]
  },
  {
    id: 'nacht', name: 'Nachtslalom', grade: 'rot', nr: 19, theme: 'nacht', seed: 53, L: 1260, medals: [70, 80, 100],
    info: 'Enge Tore im Flutlicht. Der Rhythmus entscheidet.',
    x: [0, 2, 14, 30, 24, 2, -22, -32, -18, 6, 26, 32, 12, -14, -32, -26, -4, 18, 24, 10, 0, 0], w: [11, 11, 11, 11, 11, 10.5, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 12, 13, 15],
    g: [.3, .33, .35, .33, .35, .37, .34, .33, .36, .38, .35, .33, .36, .38, .35, .33, .36, .37, .33, .28, .22, .14], ice: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], bank: [.5, .5], trees: .8,
    gates: { from: 70, every: 28, amp: 4.8, hw: 2.9 }, kicks: [[430, 0, 1.7, 8], [850, 0, 2, 8]],
    obs: [['m', 330, 9], ['m', 560, -9], ['m', 1000, 9]]
  },
  {
    id: 'wand', name: 'Schwarze Wand', grade: 'schwarz', nr: 1, theme: 'sturm', seed: 71, L: 1740, medals: [88, 100, 125],
    info: 'Steil, vereist und mitten im Schneesturm.',
    x: [0, 0, -16, -40, -34, -4, 28, 44, 24, -10, -40, -48, -20, 14, 42, 36, 4, -28, -46, -26, 10, 40, 46, 16, -16, -30, -16, 0, 4, 0], w: [11, 11, 10, 10, 10, 9.5, 10, 10, 10, 9.5, 10, 10, 10, 9.5, 10, 10, 9.5, 10, 10, 10, 9.5, 10, 10, 10, 10, 11, 11, 12, 13, 15],
    g: [.36, .42, .44, .4, .43, .47, .42, .4, .45, .48, .43, .4, .46, .5, .44, .4, .45, .48, .43, .41, .46, .5, .45, .42, .45, .42, .36, .28, .2, .14], ice: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], bank: [.6, -.8], trees: 1,
    gates: { from: 85, every: 36, amp: 4.4, hw: 3.2 }, kicks: [[470, 0, 2, 7], [900, 0, 2.4, 7], [1330, 0, 2.6, 8]],
    obs: [['r', 230, 6, 1.1], ['t', 330, -7, 1], ['r', 410, -5, 1], ['m', 600, 8], ['t', 655, 6.5, 1], ['r', 745, -6, 1.2], ['t', 840, 7, 1], ['r', 1010, 0, 1.2], ['m', 1090, -8], ['t', 1160, -6.5, 1], ['r', 1245, 6, 1.2], ['t', 1440, 0, 1], ['m', 1500, 8], ['r', 1555, -6, 1]]
  }
];
export const AVALANCHE = { id: 'lawine', name: 'Lawine', grade: 'gelb', theme: 'lawine', seed: 5, endless: true, x: [0], bank: [.55, .55], trees: 1.1, info: 'Kein Ziel, kein Halt. Wie weit kommst du, bevor sie dich holt?', gates: null };
