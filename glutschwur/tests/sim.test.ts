import { describe, expect, it } from 'vitest';
import { AI, type Level } from '../src/sim/ai';
import { Match } from '../src/sim/match';
import { B } from '../src/sim/types';
import { ROSTER, fighterById } from '../src/data/roster';
import common from '../src/data/common.json';

const varek = fighterById('varek'), ilva = fighterById('ilva');
/** Werte kommen aus den Datendateien, damit Balancing die Tests nicht bricht */
const HP = ilva.stats.health;
const dmg = (id: string) => { const m = varek.moves.find((x) => x.id === id)!; return m.script ? (m.script.hits ?? []).reduce((a, h) => a + h.damage, 0) : m.damage; };
const near = (d = 0.95, opt = {}) => {
  const m = new Match(varek, ilva, { skipIntro: true, ...opt });
  m.f[0].x = -d / 2; m.f[1].x = d / 2;
  return m;
};
const run = (m: Match, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) m.step(a, b); };
const tap = (m: Match, a: number, b = 0) => { m.step(a, b); m.step(0, b); };
/** Spielt eine Folge [maske, ticks] für Spieler 1 */
const seq = (m: Match, s: [number, number][], b = 0) => s.forEach(([k, n]) => run(m, n, k, b));

describe('Daten', () => {
  it.each(ROSTER)('$name ist vollständig und schlüssig', (d) => {
    const ids = new Set(d.moves.map((m) => m.id));
    expect(ids.size).toBe(d.moves.length);
    for (const m of d.moves) {
      for (const n of Object.values(m.next ?? {})) expect(ids.has(n), `${m.id} -> ${n}`).toBe(true);
      if (m.onHit) expect(ids.has(m.onHit)).toBe(true);
      if (m.counter) expect(ids.has(m.counter.into)).toBe(true);
      for (const w of m.windows ?? []) expect(w.to).toBeLessThanOrEqual(m.startup + m.active);
    }
    expect(d.moves.filter((m) => m.kind === 'special').length).toBeGreaterThanOrEqual(3);
    for (const k of ['super', 'throw', 'finisher']) expect(d.moves.some((m) => m.kind === k), k).toBe(true);
    for (const id of ['lp', 'hp', 'lk', 'hk', 'c_lp', 'c_hp', 'c_lk', 'c_hk', 'j_lp', 'j_hp', 'j_lk', 'j_hk', 'throw']) expect(ids.has(id), id).toBe(true);
  });
});

describe('Kampfregeln', () => {
  it('Schlag trifft genau nach der Vorbereitungszeit', () => {
    const m = near();
    m.step(B.LP, 0);
    const hp = m.f[1].hp;
    const lp = varek.moves.find((x) => x.id === 'lp')!;
    run(m, lp.startup);
    expect(m.f[1].hp).toBe(hp);
    run(m, 1);
    expect(m.f[1].hp).toBe(hp - lp.damage);
    expect(m.f[1].state).toBe('hitstun');
  });
  it('Blocken verhindert Schaden, tief und hoch zählen', () => {
    let m = near(); run(m, 3, 0, B.BL); m.step(B.HP, B.BL); run(m, 20, 0, B.BL);
    expect(m.f[1].hp).toBe(HP);
    m = near(); run(m, 3, 0, B.BL); m.step(B.D | B.LK, B.BL); run(m, 20, B.D, B.BL);
    expect(m.f[1].hp).toBeLessThan(HP); // tiefer Tritt gegen hohen Block
    m = near(); run(m, 3, 0, B.BL | B.D); m.step(B.D | B.LK, B.BL | B.D); run(m, 20, B.D, B.BL | B.D);
    expect(m.f[1].hp).toBe(HP);
    m = near(); run(m, 3, 0, B.BL | B.D); m.step(B.R | B.HP, B.BL | B.D); run(m, 40, 0, B.BL | B.D);
    expect(m.f[1].hp).toBeLessThan(HP); // Überkopf gegen tiefen Block
  });
  it('Dreierkombo läuft durch', () => {
    const m = near(0.9);
    let best = 0;
    tap(m, B.LP);
    for (let i = 0; i < 70; i++) { m.step(i % 6 < 2 ? (m.f[0].move?.id === 'lp2' ? B.HP : B.LP) : 0, 0); best = Math.max(best, m.f[1].combo); }
    expect(best).toBe(3);
    expect(m.f[1].hp).toBeLessThan(HP - dmg('lp') - dmg('lp2') - 1);
  });
  it('Spezialattacke per Tastenfolge, Geschoss trifft', () => {
    const m = near(3);
    seq(m, [[B.D, 3], [B.D | B.R, 2], [B.R | B.LP, 2]]);
    expect(m.f[0].move?.id).toBe('glutstoss');
    run(m, 60);
    expect(m.f[1].hp).toBe(HP - dmg('glutstoss'));
    expect(m.projectiles.length).toBe(0);
  });
  it('Tastenfolgen spiegeln sich mit der Blickrichtung', () => {
    const m = near(3);
    run(m, 3, 0, B.D); run(m, 2, 0, B.D | B.L); run(m, 2, 0, B.L | B.LP);
    expect(m.f[1].move?.id).toBe('kurzschluss');
  });
  it('Aufwärtshaken schleudert hoch, Jonglieren ist begrenzt', () => {
    const m = near();
    seq(m, [[B.D, 2], [B.D | B.HP, 2]]);
    run(m, 34);
    expect(m.f[1].state).toBe('launched');
    expect(m.f[1].y).toBeGreaterThan(0.5);
    run(m, 200);
    expect(m.f[1].free).toBe(true);
  });
  it('Beinfeger wirft um, Aufstehen ist unverwundbar', () => {
    const m = near();
    seq(m, [[B.D, 2], [B.D | B.HK, 2]]);
    let down = false;
    for (let i = 0; i < 80; i++) { m.step(0, 0); down ||= m.f[1].state === 'down'; if (m.f[1].state === 'getup') break; }
    expect(down).toBe(true);
    m.step(0, 0);
    expect(m.f[1].invuln).toBeGreaterThan(0);
  });
  it('Wurf schlägt Block und lässt sich lösen', () => {
    let m = near(0.8); run(m, 2, 0, B.BL); m.step(B.TH, B.BL); run(m, 100, 0, B.BL);
    expect(m.f[1].hp).toBe(HP - dmg('throw'));
    m = near(0.8); m.step(B.TH, 0); run(m, 8); m.step(0, B.TH); run(m, 60);
    expect(m.f[1].hp).toBe(HP);
  });
  it('Super kostet die Leiste und spielt die Trefferfolge ab', () => {
    const m = near(1.4); m.f[0].meter = 100;
    m.step(B.SU, 0);
    expect(m.f[0].move?.id).toBe('super');
    expect(m.f[0].meter).toBe(0);
    run(m, 240);
    expect(m.f[1].hp).toBeLessThan(HP - dmg('super') - 100);
  });
  it('Dash legt die eingestellte Strecke zurück', () => {
    const m = near(5); const x = m.f[0].x;
    seq(m, [[B.R, 2], [0, 3], [B.R, 1], [0, 30]]);
    const walked = (varek.stats.walkF * 2) / 60;
    expect(m.f[0].x - x).toBeGreaterThan(varek.stats.dashF.dist * 0.95);
    expect(m.f[0].x - x).toBeLessThan(varek.stats.dashF.dist * 1.05 + walked + 0.05);
  });
  it('Zwei Siege, dann Finisher', () => {
    const m = near(1.5); m.f[0].rounds = 1; m.f[1].hp = 5; m.f[0].x = -0.45; m.f[1].x = 0.45;
    m.step(B.HP, 0); run(m, 120);
    expect(m.phase).toBe('finish');
    expect(m.f[1].state).toBe('dizzy');
    m.step(B.SU, 0); m.step(0, 0);
    expect(m.phase).toBe('finisher');
    run(m, 600);
    expect(m.phase).toBe('end');
    expect(m.finisherDone).toBe(true);
  });
  it('Kämpfer bleiben in der Arena und überlappen nicht', () => {
    const m = near(1);
    run(m, 600, B.R, B.R);
    expect(m.f[1].x).toBeLessThanOrEqual(common.stageHalfWidth);
    expect(m.f[1].x - m.f[0].x).toBeGreaterThan(0.5);
  });
});

function duel(a: number, b: number, la: Level, lb: Level, seed: number) {
  const m = new Match(ROSTER[a], ROSTER[b], { skipIntro: true });
  const x = new AI(0, la, seed), y = new AI(1, lb, seed * 7 + 3);
  const log = { hits: 0, blocks: 0, throws: 0, supers: 0, specials: 0, finisher: 0, maxCombo: 0, ticks: 0 };
  while (m.phase !== 'end' && log.ticks < 60 * 60 * 8) {
    m.step(x.think(m), y.think(m));
    log.ticks++;
    for (const e of m.events) {
      if (e.type === 'hit') { log.hits++; log.maxCombo = Math.max(log.maxCombo, e.combo); }
      if (e.type === 'block') log.blocks++;
      if (e.type === 'throw') log.throws++;
      if (e.type === 'super') log.supers++;
      if (e.type === 'special') log.specials++;
      if (e.type === 'finisher') log.finisher++;
    }
    m.events.length = 0;
    for (const f of m.f) if (!Number.isFinite(f.x + f.y + f.hp) || Math.abs(f.x) > 6.6) throw new Error('Zustand kaputt');
  }
  return { winner: m.winner, ...log, phase: m.phase };
}

describe('KI-Duelle', () => {
  it('jeder Kampf endet sauber und ist wiederholbar', () => {
    for (let s = 1; s <= 12; s++) {
      const r = duel(s % 2, (s + 1) % 2, 'mittel', 'mittel', s);
      expect(r.phase).toBe('end');
      expect(r.hits).toBeGreaterThan(8);
    }
    expect(duel(0, 1, 'schwer', 'mittel', 5)).toEqual(duel(0, 1, 'schwer', 'mittel', 5));
  });
  it('schwer schlägt leicht deutlich', () => {
    let w = 0;
    for (let s = 1; s <= 16; s++) if (duel(s % 2, (s + 1) % 2, 'schwer', 'leicht', s * 31).winner === 0) w++;
    expect(w).toBeGreaterThanOrEqual(13);
  });
  it('Bilanz', () => {
    let v = 0; const all: ReturnType<typeof duel>[] = [];
    for (let s = 1; s <= 40; s++) { const r = duel(0, 1, 'schwer', 'schwer', s * 17); all.push(r); if (r.winner === 0) v++; }
    const avg = (k: 'hits' | 'blocks' | 'throws' | 'supers' | 'specials' | 'maxCombo' | 'ticks') => (all.reduce((a, r) => a + r[k], 0) / all.length).toFixed(1);
    console.log(`Varek gewinnt ${v}/40 · Treffer ${avg('hits')} · Blocks ${avg('blocks')} · Würfe ${avg('throws')} · Super ${avg('supers')} · Spezial ${avg('specials')} · längste Combo ${avg('maxCombo')} · Dauer ${(+avg('ticks') / 60).toFixed(0)}s`);
  });
});
