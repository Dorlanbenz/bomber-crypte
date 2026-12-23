import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dangers, plan, spiral, type Board, type Charge } from '../src/core/bomber.ts';
import { blastCells, T } from '../src/core/dungeon.ts';

const W = 15, H = 13, at = (x: number, y: number) => y * W + x;
function board(fill: number, rnd: () => number): Board {
  const tiles = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) tiles[at(x, y)] = x % 2 === 0 && y % 2 === 0 ? T.PILLAR : rnd() < fill ? T.BLOCK : T.FLOOR;
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [W - 2, H - 2], [W - 3, H - 2], [W - 2, H - 3], [W - 2, 1], [W - 3, 1], [W - 2, 2], [1, H - 2], [2, H - 2], [1, H - 3]]) tiles[at(x, y)] = T.FLOOR; return { w: W, h: H, tiles };
}
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };

test('une bombe touchée par une autre explose avec elle', () => {
  const b = board(0, () => 1), D = dangers(b, [{ cell: at(1, 1), range: 2, left: 0.5 }, { cell: at(3, 1), range: 2, left: 2 }]);
  assert.equal(D[at(2, 1)], 0.5); assert.ok(D[at(5, 1)] < 0.6); assert.equal(D[at(5, 5)], Infinity);
});

test('les poseurs ne se tuent pas tout seuls et finissent par ouvrir la grille', () => {
  let suicides = 0, broken = 0, bombs = 0;
  for (let s = 1; s <= 40; s++) {
    const rnd = seeded(s * 97), b = board(0.6, rnd), start = b.tiles.filter(t => t === T.BLOCK).length, live: Charge[] = [], step = 0.4; let cell = at(1, 1), alive = true;
    for (let t = 0; t < 60 && alive; t += step) {
      const m = plan(b, { cell, step, bombs: 2 - live.length, range: 2, fuse: 2.2 }, live, [], [], 0.5, rnd);
      if (m.bomb) { live.push({ cell, range: 2, left: 2.2 }); bombs++; } else cell = m.to;
      for (const c of live) c.left -= step;
      for (const c of live.filter(q => q.left <= 0)) { live.splice(live.indexOf(c), 1); for (const q of blastCells(b, c.cell % W, Math.floor(c.cell / W), c.range)) { const i = at(q.x, q.y); if (i === cell) alive = false; if (b.tiles[i] === T.BLOCK) b.tiles[i] = T.FLOOR; } }
    }
    if (!alive) suicides++; broken += (start - b.tiles.filter(t => t === T.BLOCK).length) / start;
  }
  assert.ok(suicides <= 1, `${suicides} suicides`); assert.ok(broken / 40 > 0.45, `${broken / 40} des caisses, ${bombs} bombes`);
});

test('les murs tombent en spirale sans doublon et laissent le centre libre', () => {
  const s = spiral(4, 4, 13, 11, 5), k = new Set(s.map(c => `${c.x},${c.y}`)); assert.equal(k.size, s.length); assert.ok(!k.has('10,9')); assert.deepEqual(s[0], { x: 4, y: 4 });
});
