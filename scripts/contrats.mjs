// Les quatre contrats de la guilde, du départ à la paie : node scripts/contrats.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio'], defaultViewport: { width: 640, height: 360 } });
const one = async ([kind, zone]) => {
  const p = await b.newPage(), err = []; p.on('pageerror', e => err.push(e.message.slice(0, 200)));
  await p.goto(`http://localhost:5199/?hist=16&lvl=14&riche&contrat=${kind}&zone=${zone}&n=${kind === 'gardien' ? 1 : 3}&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  const r = await p.evaluate(() => {
    const g = window.game, T = g.tale, log = []; let last = ''; log.push(g.d.rooms.map(r => r.kind).join());
    for (let i = 0; i < 260; i++) {
      window.step(12); if (T.dir.busy ?? g.state === 'cine') T.dir.skip(); g.hero.hp !== undefined; g.run.hp = g.sheet.maxHp;
      const c = T.story.contract, s = c ? `${c.k}/${c.n}` : 'payé'; if (s !== last) { log.push(`${s}@${i}`); last = s; } if (!c || T.zone.id === 'lumignon' || T.zone.id === 'village') break;
      if (c.k >= c.n) { T.leave(); continue; }
      if (c.kind === 'cueillette') { const q = T.berries[0]; if (q) g.hero.place(q.x, q.z, 0); else { const f = g.foes.find(f => !f.gone); if (f) f.hurt(99999); } }
      else { const f = g.foes.find(f => !f.gone && (c.kind !== 'gardien' || f.boss)); if (f) f.hurt(99999); else if (c.kind === 'gardien') { const rm = g.d.rooms.find(r => ['guardian', 'boss'].includes(r.kind)); if (rm) g.hero.place((rm.x + rm.w / 2) * 2, (rm.y + (rm.h ?? 6) / 2) * 2, 0); } }
    }
    return { log: log.join(' '), or: g.run.gold, rep: T.story.rep, done: T.story.done, zone: T.zone.id, state: g.state };
  }); console.log(kind, JSON.stringify(r), err.length ? err : ''); await p.close();
};
for (const L of process.argv[2] ? [[process.argv[2].split(':')]] : [[['chasse', 'bois'], ['cueillette', 'bois']], [['gardien', 'bois'], ['defense', 'siege']]]) await Promise.all(L.map(x => one(x).catch(e => console.log(x[0], 'ÉCHEC', e.message.slice(0, 300))))); await b.close();
