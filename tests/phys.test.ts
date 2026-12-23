import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/core/dungeon.ts';
import { Grid } from '../src/game/phys.ts';

test('un meuble collé au mur ne pousse jamais le héros dans la paroi', () => {
  const d = generate(1501, { rooms: 11, size: 58, hazard: 0.5, chests: 6, sockets: 2, traps: 1 }), R = d.rooms.find(r => r.kind === 'spawn')!;
  const x1 = (R.x + R.w) * 2, z = (R.y + R.h / 2) * 2, g = new Grid(d, [{ x: x1 - 1, z: z - 1, r: 0.7 }, { x: x1 - 0.3, z: z + 0.8, r: 0.6 }]);
  let n = 0; for (let a = 0; a < 6.28; a += 0.1) { const p = { x: x1 - 2.5, z }; for (let i = 0; i < 240; i++) { const b = a + Math.sin(i * 0.3) * 1.2; g.move(p, 0.4, Math.cos(b) * 0.12, Math.sin(b) * 0.12); if (g.solid(p.x, p.z)) n++; } }
  assert.equal(n, 0);
});

test('les flaques : huile et feu, eau et foudre, eau et gel', async () => {
  const { reaction } = await import('../src/game/pools.ts');
  assert.equal(reaction(true, 'calme', 'burn'), 'feu'); assert.equal(reaction(false, 'calme', 'shock'), 'foudre'); assert.equal(reaction(false, 'calme', 'frost'), 'glace');
  assert.ok(!reaction(false, 'calme', 'burn') || reaction(false, 'calme', 'burn') === 'calme'); assert.notEqual(reaction(true, 'sec', 'burn'), 'feu');
});
