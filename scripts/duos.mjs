// Vérifie chaque alliance de reliques : node scripts/duos.mjs [dossier captures]
import puppeteer from 'puppeteer-core';
const dir = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
await p.goto('http://localhost:5199/?t=1&h=chevalier&lvl=8&s=7'); await p.waitForFunction('window.ready', { timeout: 60000 });
const T = {
  vapeur: ['braise', 'flocon', `f.freeze(3); f.hurt(20,{elem:'burn',src:'skill'}); step(12); return {pv: hp0-f.hp, voisin: v0-v.hp}`],
  supra: ['cable', 'flocon', `f.hurt(20,{elem:'shock',src:'skill'}); step(40); return {touches: L.filter(q=>q.hp<q.max).length, geles: L.filter(q=>q.frozen>0).length}`],
  terre: ['sacoche', 'braise', `g.combat.bomb(h.x+2,h.z,2,60,false,0.1); step(20); const m=f.hp; for(const q of L){q.x=h.x+2;q.z=h.z;} step(90); return {feux: m-f.hp}`],
  artifice: ['meche', 'poudre', `h.st='dodge'; h.t=0.05; h.perfDone=false; h.hurt(5,{x:f.x,z:f.z,foe:f}); step(6); if(shot) return 0; step(50); return {touches: L.filter(q=>q.hp<q.max).length}`],
  rose: ['miroir', 'ronce', `h.st='guard'; h.guardUp=true; h.t=0.05; h.rot=Math.atan2(f.x-h.x,f.z-h.z); const r=h.hurt(5,{x:f.x,z:f.z,foe:f,parry:true}); step(4); return {r, touches: L.filter(q=>q.hp<q.max).length}`],
  vent: ['bottes', 'plume', `for(const q of L){q.x=h.x+(q.x-h.x)*0.6;q.z=h.z+(q.z-h.z)*0.6;} h.charges=1; g.input.bot.x=1; g.input.press('dodge'); step(20); g.input.bot.x=0; return {coupes: L.filter(q=>q.hp<q.max).length}`],
  mot: ['livre', 'encrier', `const o=[]; for(let i=0;i<3;i++){h.cds={};h.st='free';g.run.mp=80;const m=g.run.mp;g.input.press('q');step(3);o.push(Math.round(m-g.run.mp));step(60);} return {cout:o}`],
  fievre: ['gant', 'oeil', `h.cds={x:5}; f.hurt(5,{crit:true}); return {recharge:h.cds.x}`],
  festin: ['dent', 'crane', `g.run.hp=40; f.hurt(9999,{src:'skill'}); return {pv:g.run.hp, sur:g.duos.sure, max:g.sheet.maxHp}`],
  fournaise: ['coeur', 'braise', `g.run.hp=20; step(12); return {touches: L.filter(q=>q.hp<q.max).length}`],
};
for (const [id, [a, c, js]] of Object.entries(T)) for (const on of [false, true]) {
  const r = await p.evaluate(async (a, c, js, on) => { const g = window.game, h = g.hero, step = n => window.step(n); if (g.state === 'cine') step(230); g.god = false; for (const f of g.foes) { f.vanish(); } step(2); h.st = 'free'; h.inv = 0; h.counter = 0; h.cds = {}; g.run.relics = on ? [] : [a]; g.refresh(); g.sheet.crit = 0; g.run.hp = g.sheet.maxHp; if (on) { g.run.relics.push(a); g.things.giveRelic(c, false); } g.sheet.crit = 0; g.sheet.burn = g.sheet.frost = g.sheet.shock = 0; g.input.bot = { x: 0, y: 0, aim: null, held: new Set() };
    const L = []; for (let i = 0; i < 5; i++) { const t = i * 1.25, q = g.grid.free(h.x + Math.sin(t) * 2.6, h.z + Math.cos(t) * 2.6, 0.6), f = g.spawn('minion', q.x, q.z, { alert: true }); f.hp = f.max = 900; f.stunT = 0; f.st = 'chase'; f.speedK = 0.01; f.cds = f.cds.map(() => 99); L.push(f); } step(1); const [f, v] = L, hp0 = f.hp, v0 = v.hp, shot = false; return await new (Object.getPrototypeOf(async function () {}).constructor)('g', 'h', 'step', 'L', 'f', 'v', 'hp0', 'v0', 'shot', js)(g, h, step, L, f, v, hp0, v0, shot); }, a, c, js, on);
  console.log(id.padEnd(10), on ? 'AVEC' : 'sans', JSON.stringify(r)); if (on && dir) await p.screenshot({ path: `${dir}/duo-${id}.jpg`, type: 'jpeg', quality: 80 });
}
if (dir) { await p.evaluate(() => { const g = window.game; g.run.relics = ['braise', 'flocon', 'sacoche', 'miroir', 'livre']; g.refresh(); g.ui.inv(); }); await new Promise(r => setTimeout(r, 500)); await p.screenshot({ path: `${dir}/duo-sac.jpg`, type: 'jpeg', quality: 80 }); }
await b.close();
