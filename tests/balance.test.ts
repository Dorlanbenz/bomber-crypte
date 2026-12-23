import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Balance, BALANCE } from '../src/core/balance.ts';

/** Un joueur qui tape sans arrêt : part du combat où le boss est ouvert. */
const spam = (diff: number, dps: number, jolt = 0) => {
  const b = new Balance(1, diff), dt = 1 / 60; let hp = 1, t = 0, open = 0, run = 0, max = 0;
  while (hp > 0 && t < 600) { t += dt; hp -= dps * dt; if (b.open > 0) { open += dt; run += dt; max = Math.max(max, run); } else run = 0; b.hit(dps * dt, jolt * dt); b.tick(dt); }
  return { part: open / t, max, falls: b.falls, t };
};

test('un boss ouvert ou qui vient de se relever ne peut pas être renversé', () => {
  const b = new Balance(1, 2); assert.ok(b.hit(1) > 0); assert.equal(b.hit(1, 5), 0); let rises = 0, t = 0;
  while (b.steady) { assert.equal(b.hit(1, 5), 0, 'ouvert ou solide'); if (b.tick(1 / 60)) rises++; t += 1 / 60; if (t > 20) break; }
  assert.equal(rises, 1); assert.ok(Math.abs(t - BALANCE[2].open - BALANCE[2].hold) < 0.1); assert.equal(b.falls, 1); assert.ok(b.left > 0.99); assert.ok(b.hit(1) > 0);
});

test('chaque chute est plus dure à obtenir que la précédente, surtout en cauchemar', () => {
  const rise = (d: number) => { const b = new Balance(1, d), c = b.cost; b.hit(9); return b.cost / c; };
  assert.ok(rise(0) > 1); assert.ok(rise(1) > rise(0)); assert.ok(rise(2) > rise(1));
});

test('même en frappant sans arrêt, le boss reste debout la plupart du temps', () => {
  for (const d of [0, 1, 2]) for (const sec of [10, 30, 60, 120]) for (const jolt of [0, 0.2, 1]) {
    const r = spam(d, 1 / sec, jolt); assert.ok(r.part < [0.45, 0.35, 0.28][d], `diff ${d}, ${sec} s, secousses ${jolt} : ${r.part.toFixed(2)}`); assert.ok(r.max < 3.1);
  }
});
