// Vérifie les vraies musiques (pc, tel ou sans) : lieu, combat, gardien, scène imposée, secours synthétisé si les fichiers manquent.
import puppeteer from 'puppeteer-core';
const quoi = process.argv[2] ?? 'pc', b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--enable-gpu', '--use-angle=d3d11'], defaultViewport: { width: 640, height: 360 } });
const run = async (block, url) => {
  const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); if (block) { await p.setRequestInterception(true); p.on('request', r => r.url().includes('/music/') ? r.abort() : r.continue()); }
  await p.goto('http://localhost:5199/' + url); await p.waitForFunction('window.ready', { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const s = window.game.snd; s.start(); const w = ms => new Promise(f => setTimeout(f, ms)), M = s.music, a = s.ctx.createAnalyser(); a.fftSize = 2048; s.mus.connect(a); const lvl = () => { const d = new Float32Array(2048); a.getFloatTimeDomainData(d); let q = 0; for (const x of d) q += x * x; return +Math.sqrt(q / 2048).toFixed(4); }; const out = [];
    const see = async (n, h, boss, ms) => { for (let i = 0; i < ms / 50; i++) { s.heat = h; s.boss = boss; await w(50); } let m = 0; for (let i = 0; i < 6; i++) { m = Math.max(m, lvl()); await w(40); } out.push([n, M.now, M.live, m, [...M.buf.keys()].join('+')]); };
    await see('calme', 0, false, 2500); await see('combat', 0.8, false, 2500); await see('gardien', 1, true, 2500); await see('retour', 0, false, 6500); s.force('triste'); await see('triste', 0, false, 2500); s.force(null); await see('fin', 0, false, 2500); return out;
  }); console.log(block ? 'SANS FICHIERS' : url); for (const l of r) console.log('  ', l.join(' | ')); await p.close();
};
await run(quoi === 'sans', quoi === 'tel' ? '?t=0&h=mage&touch' : '?t=0&h=mage'); await b.close();
