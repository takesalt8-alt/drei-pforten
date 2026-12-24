/** KI gegen KI, viele Kämpfe: npx tsx tools/balance.ts [stufe] [kämpfe] [kurz]
 *  Am Ende steht die Tabelle: Zeile gewinnt gegen Spalte in Prozent. */
import { ROSTER } from '../src/data/roster';
import { AI, type Level } from '../src/sim/ai';
import { Match } from '../src/sim/match';

const level = (process.argv[2] ?? 'schwer') as Level, n = +(process.argv[3] ?? 60), short = process.argv[4] === 'kurz';
const table: Record<string, Record<string, number>> = {}; for (const f of ROSTER) table[f.id] = {};
for (const a of ROSTER) for (const b of ROSTER) {
  if (a.id > b.id) continue;
  let wins = 0, ticks = 0, rounds = 0; const c: Record<string, number> = {}; const dmg: Record<string, Record<string, number>> = { [a.id]: {}, [b.id + '2']: {} };
  for (let i = 0; i < n; i++) {
    const flip = i % 2 === 1, m = flip ? new Match(b, a, { skipIntro: true }) : new Match(a, b, { skipIntro: true }), A = new AI(0, level, i * 7 + 1), B = new AI(1, level, i * 13 + 5);
    while (m.phase !== 'end' && m.tick < 60 * 400) {
      m.step(A.think(m), B.think(m));
      for (const e of m.events) { c[e.type] = (c[e.type] ?? 0) + 1; if (e.type === 'hit') { const at = m.f[(1 - e.who) as 0 | 1], k = (at.id === 0) !== flip ? a.id : b.id + '2', mv = at.move?.id ?? 'geschoss'; dmg[k][mv] = (dmg[k][mv] ?? 0) + e.damage; } }
      m.events.length = 0;
    }
    if (m.winner >= 0 && (m.winner === 0) !== flip) wins++; ticks += m.tick; rounds += m.round;
  }
  table[a.id][b.id] = wins / n; if (a !== b) table[b.id][a.id] = 1 - wins / n; if (short) continue;
  const f = (k: string) => ((c[k] ?? 0) / n).toFixed(1);
  console.log(`${a.id} gegen ${b.id}: ${wins}/${n}  ${(ticks / n / 60).toFixed(0)} s  Runden ${(rounds / n).toFixed(1)}  Treffer ${f('hit')} Block ${f('block')} Würfe ${f('throw')} gelöst ${f('throwBreak')} Super ${f('super')} Spezial ${f('special')}`);
  for (const [k, d] of Object.entries(dmg)) console.log('  ', k, Object.entries(d).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([q, v]) => `${q} ${Math.round(v / n)}`).join(', '));
}
console.log(level.padEnd(10), ...ROSTER.map((f) => f.id.slice(0, 7).padStart(8)), '  Schnitt');
for (const f of ROSTER) { const o = ROSTER.filter((q) => q !== f); console.log(f.id.padEnd(10), ...ROSTER.map((q) => (q === f ? '-' : String(Math.round(table[f.id][q.id] * 100))).padStart(8)), '  ', Math.round(o.reduce((x, q) => x + table[f.id][q.id], 0) / o.length * 100)); }
