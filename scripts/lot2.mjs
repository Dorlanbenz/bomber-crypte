// Test des salles spéciales : node scripts/lot2.mjs <préfixe>
import puppeteer from 'puppeteer-core';
const pre = process.argv[2]; const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1280,720'], defaultViewport: { width: 1280, height: 720 } });
const only = process.argv[3];
const go = async (q, steps) => { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 500))); await p.goto('http://localhost:5199/?' + q); await p.waitForFunction('window.ready', { timeout: 60000 });
  await p.evaluate(() => { const g = window.game; window.st = n => { const r = g.eng.render; g.eng.render = () => {}; window.step(n); g.eng.render = r; window.step(2); }; window.q = n => g.things.list.filter(t => t.kind === n); window.tp = (x, z) => { const p = g.grid.free(x, z); g.hero.x = p.x; g.hero.z = p.z; }; if (g.state === 'cine') window.st(240); g.hero.hurt = () => {}; window.clean = r => { for (const f of [...g.foes]) if (!f.gone && f.room === r) f.hurt(99999, { src: 'melee' }); }; });
  for (const [js, shot] of steps) { console.log(await p.evaluate(s => JSON.stringify(new Function('g', s)(window.game)), js) ?? '-'); if (shot) { await new Promise(r => setTimeout(r, 400)); await p.screenshot({ path: `${pre}-${shot}.jpg`, type: 'jpeg', quality: 85 }); } } await p.close(); };
if (!only || only === 'cell') await go('t=0&h=chevalier&s=5', [
  ["const c=q('cell')[0]; tp(c.x+2.4,c.z+2.2); g.extra.free(c); const early=c.used; clean(c.room); st(100); return ['refus avec geôliers', !early, c.data, c.label]", 'cell'],
  ["const c=q('cell')[0]; g.extra.free(c); st(100); return ['compagnon', !!g.extra.ally, g.extra.souls, g.run.souls]", 'ally'],
  ["const r=g.d.rooms.find(r=>r.kind==='combat'), a=g.extra.ally; tp((r.x+r.w/2)*2,(r.y+r.h/2)*2); a.x=g.hero.x+1; a.z=g.hero.z+1; const L=g.foes.filter(f=>!f.gone&&f.room===r.id), v=()=>L.reduce((s,f)=>s+(f.gone?0:f.hp),0), h0=v(); for(const f of L) f.wake?.(); st(420); return ['pv ennemis', Math.round(h0), Math.round(v()), 'distance', Math.hypot(a.x-g.hero.x,a.z-g.hero.z).toFixed(1)]", 'allyfight'],
  ["const r=g.d.rooms.find(r=>r.kind==='exit'); clean(-1); const h=g.hero, a=g.extra.ally; const far=g.d.rooms.find(o=>o.kind==='spawn'); tp((far.x+far.w/2)*2,(far.y+far.h/2)*2); st(400); return ['rattrape', Math.hypot(a.x-h.x,a.z-h.z).toFixed(1)]"]]);
if (!only || only === 'gong') await go('t=1&h=mage&s=5', [
  ["const c=q('gong')[0]; tp(c.x+1.6,c.z+2); clean(c.room); st(60); return c.label", 'gong0'],
  ["const c=q('gong')[0]; g.extra.gong(c); st(150); return [g.fight&&[g.fight.waves,g.fight.left],g.extra.gold,g.extra.silver,g.extra.trialT]", 'gong1'],
  ["const c=q('gong')[0]; for(let i=0;i<12&&g.fight;i++){ for(const f of [...g.foes]) if(!f.gone&&f.st!=='dead') f.hurt(99999,{src:'melee'}); st(80);} return [!!g.fight, g.extra.trialT, q('chest').filter(t=>t.room===c.room).map(t=>t.data)]", 'gong2']]);
if (!only || only === 'seal') await go('t=2&h=artificier&s=5', [
  ["const s=q('seal'), r=g.d.rooms[s[0].room]; clean(r.id); tp((r.x+r.w/2)*2,(r.y+r.h/2)*2); st(60); g.things.blast(s[0].x,s[0].z,2); g.things.blast(s[1].x,s[1].z,2); st(20); return [s.length,g.extra.sealsN,g.extra.sealsT]", 'seal0'],
  ["st(18*60); return ['éteints', g.extra.sealsN]"],
  ["const s=q('seal'); for(const t of s) g.combat.bomb(t.x,t.z,2,10,null,0.5); st(100); return ['tous', s.map(t=>t.used), q('chest').filter(t=>t.room===s[0].room).map(t=>t.data)]", 'seal1']]);
await b.close();
