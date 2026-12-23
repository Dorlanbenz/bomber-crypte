// Fabrique BomberCrypte.exe : npm run exe, ou node scripts/exe.mjs autre-chemin.exe (compilateur C# livré avec Windows, rien à installer)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import puppeteer from 'puppeteer-core';
const root = path.resolve(import.meta.dirname, '..'), OUT = path.resolve(root, process.argv[2] ?? 'BomberCrypte.exe'), L = path.join(root, 'launcher'), out = [], names = fs.readdirSync(path.join(root, 'dist'), { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name));
const int = n => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; }; out.push(int(names.length));
for (const f of names) { const n = Buffer.from(path.relative(path.join(root, 'dist'), f).replaceAll('\\', '/')), d = zlib.gzipSync(fs.readFileSync(f), { level: 9 }); out.push(int(n.length), n, int(d.length), d); }
fs.writeFileSync(path.join(L, 'jeu.pak'), Buffer.concat(out));
const ico = path.join(L, 'icone.ico');
if (!fs.existsSync(ico)) {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), p = await b.newPage(), svg = fs.readFileSync(path.join(L, 'icone.svg'), 'utf8'), im = [];
  for (const s of [256, 48, 32, 16]) { await p.setViewport({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); im.push([s, Buffer.from(await p.screenshot({ type: 'png', omitBackground: true }))]); }
  await b.close(); const hd = Buffer.alloc(6 + 16 * im.length); hd.writeUInt16LE(1, 2); hd.writeUInt16LE(im.length, 4); let at = hd.length;
  im.forEach(([s, d], i) => { const o = 6 + 16 * i; hd[o] = hd[o + 1] = s % 256; hd.writeUInt16LE(1, o + 4); hd.writeUInt16LE(32, o + 6); hd.writeUInt32LE(d.length, o + 8); hd.writeUInt32LE(at, o + 12); at += d.length; }); fs.writeFileSync(ico, Buffer.concat([hd, ...im.map(q => q[1])]));
}
execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001', '/r:System.Windows.Forms.dll', '/win32icon:' + ico, '/resource:' + path.join(L, 'jeu.pak') + ',jeu.pak', '/out:' + OUT, path.join(L, 'Lanceur.cs')], { stdio: 'inherit' });
console.log('BomberCrypte.exe', (fs.statSync(OUT).size / 1e6).toFixed(1), 'Mo');
