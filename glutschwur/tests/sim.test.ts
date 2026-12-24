import { describe, expect, it } from 'vitest';
import { AI, type Level } from '../src/sim/ai';
import { Match } from '../src/sim/match';
import { B } from '../src/sim/types';
import { ROSTER, fighterById } from '../src/data/roster';
import common from '../src/data/common.json';
import { ladder } from '../src/core/arcade';
import { ARENAS } from '../src/data/arenas';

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

describe('Regeln der neuen Kämpfer', () => {
  const pair = (a: string, b: string, d = 1) => { const m = new Match(fighterById(a), fighterById(b), { skipIntro: true }); m.f[0].x = -d / 2; m.f[1].x = d / 2; return m; };
  const move = (m: Match, i: 0 | 1, id: string) => m.start(m.f[i], m.f[i].def.moves.find((x) => x.id === id)!);
  const until = (m: Match, n: number, ok: () => boolean, a = 0, b = 0) => { for (let i = 0; i < n && !ok(); i++) m.step(a, b); return ok(); };

  it('Brockmars Befehlswurf schlägt Block, Springen entkommt', () => {
    let m = pair('brockmar', 'varek'); const hp = m.f[1].hp;
    run(m, 5, 0, B.BL); move(m, 0, 'kesselpresse'); run(m, 120, 0, B.BL);
    expect(hp - m.f[1].hp).toBeGreaterThan(100);
    m = pair('brockmar', 'varek'); run(m, 6, 0, B.U); move(m, 0, 'kesselpresse'); run(m, 40);
    expect(m.f[1].hp).toBe(m.f[1].def.stats.health);
  });
  it('Tolvans Widerhall kontert Schläge, nicht Würfe', () => {
    const m = pair('tolvan', 'varek'); move(m, 0, 'widerhall'); move(m, 1, 'hp');
    expect(until(m, 60, () => m.f[1].hp < m.f[1].def.stats.health)).toBe(true);
    expect(m.f[0].hp).toBe(m.f[0].def.stats.health);
    const t = pair('tolvan', 'varek', 0.9); move(t, 0, 'widerhall'); move(t, 1, 'throw'); run(t, 80);
    expect(t.f[0].hp).toBeLessThan(t.f[0].def.stats.health);
  });
  it('Widerhall wirft Geschosse zurück', () => {
    const m = pair('tolvan', 'quint', 3); move(m, 1, 'lichtlanze');
    until(m, 60, () => m.projectiles.length > 0 && Math.abs(m.projectiles[0].x - m.f[0].x) < 1.3); move(m, 0, 'widerhall');
    expect(until(m, 90, () => m.f[1].hp < m.f[1].def.stats.health)).toBe(true);
    expect(m.f[0].hp).toBe(m.f[0].def.stats.health);
  });
  it('Fennicks Hinterhalt taucht hinter dem Gegner auf und dreht ihn um', () => {
    const m = pair('fennick', 'varek', 2); move(m, 0, 'hinterhalt'); run(m, 80);
    expect(m.f[0].x).toBeGreaterThan(m.f[1].x - 0.01); expect(m.f[0].facing).toBe(-1); expect(m.f[1].hp).toBeLessThan(m.f[1].def.stats.health);
  });
  it('Fennicks Falle wartet und schnappt zu', () => {
    const m = pair('fennick', 'varek', 3); move(m, 0, 'nebelfalle'); run(m, 60); expect(m.projectiles.length).toBe(1);
    const x = m.projectiles[0].x; m.f[1].x = x + 0.1; run(m, 20); expect(m.f[1].hp).toBeLessThan(m.f[1].def.stats.health);
  });
  describe('Corvins Kartenblatt', () => {
    const deck = fighterById('corvin').deck!;
    /** Wirft die oberste Karte auf einen stehenden Gegner */
    const cast = (m: Match, b = 0) => { move(m, 0, 'kartenwurf'); until(m, 40, () => m.projectiles.length > 0, 0, b); until(m, 140, () => m.projectiles.length === 0, 0, b); until(m, 200, () => m.f[0].free && m.f[1].free, 0, b); };
    const place = (m: Match, d: number) => { m.f[0].x = -d / 2; m.f[1].x = d / 2; };
    it('jede Karte trifft und wird anders geblockt', () => {
      const guard = (i: number, mask: number) => { const m = pair('corvin', 'varek', 2.2); m.f[0].card = i; run(m, 8, 0, mask); cast(m, mask); return m.f[1].hp >= m.f[1].def.stats.health - deck.cards[i].hit.damage! * 0.2; };
      expect([0, 1, 2].map((i) => [guard(i, 0), guard(i, B.BL), guard(i, B.BL | B.D)])).toEqual([[false, true, true], [false, true, false], [false, false, true]]);
    });
    it('nach drei verschiedenen Treffern kommt der Joker, danach beginnt das Blatt neu', () => {
      const m = pair('corvin', 'varek', 2.2), f = m.f[0];
      for (let i = 0; i < 3; i++) { expect(f.top).toBe(i); place(m, 2.2); cast(m); }
      expect(f.top).toBe(3); expect(f.landed).toBe(7);
      place(m, 2.2); const hp = m.f[1].hp; cast(m);
      expect(hp - m.f[1].hp).toBeGreaterThan(deck.joker.hit.damage! * 2.5); expect(f.landed).toBe(0); expect(f.top).toBeLessThan(3);
    });
    it('geblockte Karten zählen nicht für den Joker', () => {
      const m = pair('corvin', 'varek', 2.2); run(m, 8, 0, B.BL); cast(m, B.BL); expect(m.f[0].landed).toBe(0); expect(m.f[0].card).toBe(1);
    });
    it('Umblättern holt jede Karte nach oben', () => {
      const m = pair('corvin', 'varek', 4); move(m, 0, 'umblaettern'); run(m, 30); expect(m.f[0].top).toBe(1);
      seq(m, [[B.D, 3], [B.D | B.L, 2], [B.L | B.HP, 2]]); expect(m.f[0].move?.id).toBe('umblaettern'); run(m, 30); expect(m.f[0].top).toBe(0);
    });
    it('Kartenhaus fängt ein Geschoss ab', () => {
      const m = pair('corvin', 'quint', 4.4); move(m, 0, 'kartenhaus'); run(m, 24); expect(m.projectiles.length).toBe(1);
      move(m, 1, 'lichtlanze'); run(m, 60); expect(m.projectiles.length).toBe(0); expect(m.f[0].hp).toBe(m.f[0].def.stats.health);
    });
    it('Kartenregen geht nur im Sprung und trifft von oben', () => {
      const m = pair('corvin', 'varek', 2.4); run(m, 14, B.U); seq(m, [[B.D, 2], [B.D | B.R, 2], [B.R | B.LP, 2]]);
      expect(m.f[0].move?.id).toBe('kartenregen'); run(m, 60); expect(m.f[1].hp).toBeLessThan(m.f[1].def.stats.health); expect(until(m, 60, () => m.f[0].free)).toBe(true);
    });
  });
  it.each(['fennick', 'tolvan'])('Wurf mit Seitenwechsel: %s steht danach richtig herum', (id) => {
    const m = pair(id, 'varek', 0.9); const side = Math.sign(m.f[1].x - m.f[0].x); move(m, 0, 'throw'); run(m, 200);
    expect(Math.sign(m.f[1].x - m.f[0].x)).toBe(-side); expect(m.f[0].facing).toBe(-side); expect(m.f[1].facing).toBe(side); expect(m.f[1].hp).toBeLessThan(m.f[1].def.stats.health);
  });
  it.each(ROSTER.map((f) => f.id))('Finisher von %s läuft durch, auch an der Wand', (id) => {
    for (const x of [0, common.stageHalfWidth]) {
      const m = pair(id, 'ilva'); m.f[0].rounds = 1; m.f[1].hp = 1; m.f[1].x = x || 0.5; m.f[0].x = m.f[1].x - 0.9; move(m, 0, 'lp');
      expect(until(m, 200, () => m.phase === 'finish')).toBe(true);
      expect(until(m, 200, () => m.phase === 'finisher', m.tick % 8 < 3 ? B.SU : 0) || (tap(m, B.SU), until(m, 60, () => m.phase === 'finisher'))).toBe(true);
      expect(until(m, 900, () => m.phase === 'end')).toBe(true); expect(m.finisherDone).toBe(true); expect(Number.isFinite(m.f[0].x + m.f[1].x)).toBe(true);
    }
  });
  it('Arcade: alle anderen, dann der eigene Schatten auf der höchsten Stufe', () => {
    for (const f of ROSTER) { const l = ladder(f.id, 'mittel', 7); expect(l.length).toBe(ROSTER.length); expect(new Set(l.map((r) => r.id)).size).toBe(ROSTER.length); expect(l.at(-1)!.id).toBe(f.id); for (const r of l) expect(ARENAS.some((a) => a.id === r.arena)).toBe(true); }
  });
});
