// Série de parties complètes : node scripts/serie.mjs dossier minutes [première graine]. Résume chaque partie en une ligne.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs';
const [dir, min, s0] = process.argv.slice(2), end = Date.now() + min * 60000; let s = +(s0 ?? 3000), i = 0;
while (Date.now() < end) {
  const h = ['chevalier', 'artificier', 'mage'][i % 3], d = [1, 0, 2, 1][i % 4]; i++; s += 17; const t = Date.now();
  const o = spawnSync(process.execPath, ['scripts/campaign.mjs', h, String(d), String(s)], { encoding: 'utf8', timeout: 900000 }).stdout ?? ''; fs.writeFileSync(`${dir}/serie-${h}-${d}-${s}.txt`, o);
  const L = o.split('\n'), fin = L.find(l => /VICTOIRE|SANS FIN/.test(l)) ?? 'PAS FINI', err = L.filter(l => /ERREUR|bloqué c/.test(l)), lents = L.filter(l => l.includes('"etat":"play"')).length, blo = [...o.matchAll(/"bloqué ([^"]+)"/g)].map(m => m[1]), etages = [...o.matchAll(/"etage":(\d)/g)].at(-1)?.[1];
  console.log(`${h} d${d} g${s} : ${fin} (étage ${etages}, ${Math.round((Date.now() - t) / 1000)} s) lents ${lents} ${blo.length ? 'bloqués ' + [...new Set(blo)].slice(0, 3).join(' | ') : ''} ${err.slice(0, 2).join(' ').slice(0, 300)}`);
}
