import test from 'node:test';
import assert from 'node:assert/strict';
import { patient } from '../src/render/net.ts';

test('un fichier refusé puis servi finit par arriver', async () => { let n = 0; assert.equal(await patient(async () => { if (++n < 3) throw new Error('coupé'); return 'ok'; }, [40, 40, 40]), 'ok'); assert.equal(n, 3); });
test('une réponse qui ne vient jamais relance, puis échoue au lieu de bloquer', async () => { let n = 0; await assert.rejects(patient(() => { n++; return new Promise(() => {}); }, [15, 15, 15]), /réseau/); assert.equal(n, 3); });
test('un premier essai lent reste valable', async () => { let n = 0; const v = await patient(() => { const k = ++n; return new Promise(r => setTimeout(() => r(k), k === 1 ? 40 : 500)); }, [20, 200, 200]); assert.equal(v, 1); });
test('un refus répété remonte son erreur', async () => { await assert.rejects(patient(async () => { throw new Error('absent'); }, [10, 10]), /absent/); });
