// Toutes les salles restent-elles accessibles une fois les meubles posés ? node scripts/passages.mjs [graines par étage] [première graine]
import puppeteer from 'puppeteer-core';
const N = +(process.argv[2] ?? 6), S0 = +(process.argv[3] ?? 100);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); let bad = 0, n = 0;
for (let t = 0; t < 5; t++) for (let i = 0; i < N; i++) {
  const s = i === 0 && S0 === 100 ? 6387 : S0 + t * 50 + i; await p.goto(`http://localhost:5199/?t=${t}&h=mage&d=1&s=${s}&lvl=6&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  const r = await p.evaluate(() => {
    const g = window.game, d = g.d, S = 8, W = d.w * S, H = d.h * S, R = 0.4, out = [];
    const soft = new Set(g.things.list.filter(o => /vase|barrel|crate|powder|chest|mimic/.test(o.kind)).map(o => o.disc));
    const ok = (x, z) => { const cx = Math.floor(x / 2), cy = Math.floor(z / 2); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = cx + u, b = cy + v, t = d.tiles[b * d.w + a]; if (t === 1 || t === 3) continue; const qx = Math.max(a * 2, Math.min(a * 2 + 2, x)), qz = Math.max(b * 2, Math.min(b * 2 + 2, z)); if (Math.hypot(x - qx, z - qz) < R - 0.02) return false; } for (const c of g.grid.near[cy * d.w + cx]) if (!soft.has(c) && Math.hypot(x - c.x, z - c.z) < c.r + R - 0.02) return false; return true; };
    const see = new Uint8Array(W * H), k = 2 / S, q = [Math.round(g.hero.z / k) * W + Math.round(g.hero.x / k)]; see[q[0]] = 1;
    for (let a = 0; a < q.length; a++) for (const o of [1, -1, W, -W]) { const j = q[a] + o; if (see[j]) continue; see[j] = 1; if (ok((j % W) * k, Math.floor(j / W) * k)) q.push(j); else see[j] = 2; }
    for (const r of d.rooms) { if (r.kind === 'secret') continue; let tot = 0, got = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (d.tiles[y * d.w + x] !== 1) continue; tot++; let hit = false; for (let v = 0; v < S && !hit; v++) for (let u = 0; u < S && !hit; u++) if (see[(y * S + v) * W + x * S + u] === 1) hit = true; if (hit) got++; } if (got < tot * 0.8) out.push(`${r.kind} ${r.id} : ${got}/${tot}`); }
    for (const o of g.things.list) if (/chest|shrine|merchant|forge|rack|nest/.test(o.kind) && d.rooms[o.room]?.kind !== 'secret') { let hit = false; for (let a = 0; a < 24 && !hit; a++) { const X = o.x + Math.sin(a / 24 * 6.283) * 1.7, Z = o.z + Math.cos(a / 24 * 6.283) * 1.7; if (see[Math.round(Z / k) * W + Math.round(X / k)] === 1) hit = true; } if (!hit) out.push(`${o.kind} hors d’atteinte en ${o.x.toFixed(1)},${o.z.toFixed(1)}`); }
    return out;
  });
  n++; if (r.length) { bad++; console.log(`étage ${t + 1} graine ${s} : ${r.join(' ; ')}`); }
}
console.log(`${n} donjons, ${bad} avec un passage fermé`); await b.close();
