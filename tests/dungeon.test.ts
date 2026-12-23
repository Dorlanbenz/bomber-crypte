import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, floodFill, blastCells, T } from '../src/core/dungeon.ts';
import { LEVELS } from '../src/data/levels.ts';

const P = { rooms: 11, size: 58, hazard: 0.5, chests: 6, sockets: 2, traps: 1 };

test('200 donjons : tout est relié, gardien et sortie atteignables sans bombe', () => {
  for (let s = 0; s < 200; s++) {
    const d = generate(s * 31 + 5, { ...P, finalBoss: s % 5 === 4 });
    const r = floodFill(d, d.spawn.x, d.spawn.y, t => t === T.FLOOR);
    assert.ok(r[d.exit.y * d.w + d.exit.x] >= 0); assert.ok(r[d.guardian.y * d.w + d.guardian.x] >= 0);
    assert.ok(d.rooms.some(x => x.kind === 'secret')); assert.ok(d.things.some(t => t.kind === 'chest')); assert.ok(d.torches.length > 10);
    for (const t of d.things) assert.equal(d.tiles[t.y * d.w + t.x], T.FLOOR, t.kind);
  }
});
test('même graine, même donjon', () => assert.deepEqual(generate(42, P), generate(42, P)));
test('une bombe est arrêtée par un mur et par le premier bloc cassable', () => {
  const tiles = new Uint8Array(49).fill(T.FLOOR); tiles[3 * 7 + 4] = T.WALL; tiles[3 * 7 + 2] = T.BLOCK;
  const c = blastCells({ w: 7, h: 7, tiles }, 3, 3, 3).map(o => `${o.x},${o.y}`);
  assert.ok(!c.includes('4,3')); assert.ok(c.includes('2,3')); assert.ok(!c.includes('1,3')); assert.ok(c.includes('3,0'));
});
test('toutes les salles, sauf la sortie, se visitent sans traverser celle du gardien', () => {
  for (let L = 0; L < LEVELS.length; L++) for (let s = 0; s < 60; s++) {
    const d = generate(s * 53 + 11, LEVELS[L].params), G = d.rooms.find(r => r.kind === 'guardian')!;
    const inG = (i: number) => { const x = i % d.w, y = (i / d.w) | 0; return x >= G.x && x < G.x + G.w && y >= G.y && y < G.y + G.h; };
    const mid = (r: typeof G) => (r.y + (r.h >> 1)) * d.w + r.x + (r.w >> 1);
    const all = floodFill(d, d.spawn.x, d.spawn.y), f = floodFill({ w: d.w, h: d.h, tiles: d.tiles.map((t, i) => inG(i) ? T.WALL : t) }, d.spawn.x, d.spawn.y);
    for (const r of d.rooms) if (r !== G && r.kind !== 'exit' && r.kind !== 'secret' && all[mid(r)] >= 0) assert.ok(f[mid(r)] >= 0, `étage ${L + 1}, graine ${s * 53 + 11}, salle ${r.kind}`);
  }
});
test('aucun coffre ni meuble devant un mur fissuré', () => {
  for (let s = 0; s < 200; s++) {
    const d = generate(s * 31 + 5, P), w = d.w;
    for (const t of d.things) if (d.rooms[t.room].kind !== 'secret') for (const o of [1, -1, w, -w]) assert.notEqual(d.tiles[t.y * w + t.x + o], T.CRACKED, `graine ${s} : ${t.kind}`);
  }
});
