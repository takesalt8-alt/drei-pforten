const K = 'talwaerts1', D = { set: { ton: .8, musik: .5, geist: true, links: false, wackeln: true, grafik: 'auto' }, best: {}, frei: 1, lawine: 0, anzug: 0, wahl: 0, tipp: 0 };
let s; try { s = JSON.parse(localStorage.getItem(K)); } catch (e) { }
export const save = { ...D, ...s, set: { ...D.set, ...(s && s.set) } };
export const store = () => { try { localStorage.setItem(K, JSON.stringify(save)); } catch (e) { } };
