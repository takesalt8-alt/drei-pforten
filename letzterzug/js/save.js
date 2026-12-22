const K = 'letzterzug1', D = { set: { vol: .8, bright: 1, sens: 1, q: 'auto', subs: true, guide: true, shake: true, inv: false, left: false }, run: null, ends: {}, best: 0, warned: false };
let s; try { s = JSON.parse(localStorage.getItem(K)); } catch (e) { }
export const save = { ...D, ...s, set: { ...D.set, ...(s && s.set) } };
export const store = () => { try { localStorage.setItem(K, JSON.stringify(save)); } catch (e) { } };
