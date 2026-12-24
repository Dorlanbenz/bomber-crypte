// Armes, arbres, plantes et rochers réalistes de la version PC : modèles libres (CC0) de Poly Haven → public/a/pc/*.glb légers. node scripts/decor.mjs [motif]
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { simplifie } from './simplifie.mjs';
const SRC = (process.env.POLY ?? 'G:/CLAUDE/bomber-crypte-modeles/polyhaven') + '/', OUT = 'public/a/pc/', motif = new RegExp(process.argv[2] ?? '.');
let graine = 7; const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };

/** Ouvre un gltf à fichiers séparés ; ne lit que les morceaux demandés (certains font 1 Go). */
function ouvre(nom) {
  const d = `${SRC}modeles/${nom}/`, j = JSON.parse(fs.readFileSync(`${d}${nom}.gltf`)), fd = fs.openSync(d + decodeURIComponent(j.buffers[0].uri));
  const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], b = Buffer.alloc(a.count * k * T.BYTES_PER_ELEMENT); fs.readSync(fd, b, 0, b.length, (v.byteOffset ?? 0) + (a.byteOffset ?? 0)); return new T(b.buffer, b.byteOffset, a.count * k); };
  const img = t => t && d + decodeURIComponent(j.images[j.textures[t.index].source].uri);
  const mats = j.materials.map(m => ({ nom: m.name, c: img(m.pbrMetallicRoughness?.baseColorTexture), m: img(m.pbrMetallicRoughness?.metallicRoughnessTexture), n: img(m.normalTexture) }));
  const noeuds = j.nodes.filter(q => q.mesh !== undefined).map(q => ({ nom: q.name, prims: j.meshes[q.mesh].primitives.map(p => ({ mat: p.material, tris: j.accessors[p.indices].count / 3, lit: () => { const P = Float32Array.from(acc(p.attributes.POSITION)), s = q.scale ?? [1, 1, 1], [x, y, z, w] = q.rotation ?? [0, 0, 0, 1]; for (let i = 0; i < P.length; i += 3) { const a = P[i] * s[0], b = P[i + 1] * s[1], c = P[i + 2] * s[2], tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); P[i] = a + w * tx + y * tz - z * ty; P[i + 1] = b + w * ty + z * tx - x * tz; P[i + 2] = c + w * tz + x * ty - y * tx; } return { P, UV: p.attributes.TEXCOORD_0 === undefined ? new Float32Array(P.length / 3 * 2) : Float32Array.from(acc(p.attributes.TEXCOORD_0)), I: Uint32Array.from(acc(p.indices)) }; } })) }));
  return { mats, noeuds, ferme: () => fs.closeSync(fd) };
}
/** Morceaux séparés d'un maillage : feuilles, brindilles, branches. */
function morceaux({ P, I }) {
  const u = new Int32Array(P.length / 3).map((_, i) => i), f = x => { while (u[x] !== x) x = u[x] = u[u[x]]; return x; }; for (let t = 0; t < I.length; t += 3) { const a = f(I[t]); u[f(I[t + 1])] = a; u[f(I[t + 2])] = a; }
  const m = new Map(); for (let t = 0; t < I.length; t += 3) { const r = f(I[t]); let q = m.get(r); if (!q) m.set(r, q = []); q.push(t); }
  return [...m.values()].map(ts => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const t of ts) for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) { const x = P[I[t + k] * 3 + e]; if (x < a[e]) a[e] = x; if (x > b[e]) b[e] = x; } return { ts, a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }; });
}
/** Solide : garde les plus gros morceaux, puis fusionne des arêtes jusqu'à la cible. */
function solide(g, cible, max = 150000, nb = 1e9) {
  let { P, UV, I } = g; if (I.length / 3 > max || nb < 1e9) { const l = morceaux(g).sort((a, b) => b.l - a.l), k = []; for (const q of l) { if (k.length / 3 + q.ts.length > max || nb-- <= 0) break; for (const t of q.ts) k.push(I[t], I[t + 1], I[t + 2]); } I = new Uint32Array(k); }
  { const m = new Map(), o = []; I = I.map(w => { let k = m.get(w); if (k === undefined) { k = o.length; m.set(w, k); o.push(w); } return k; }); const p = new Float32Array(o.length * 3), u = new Float32Array(o.length * 2); o.forEach((w, i) => { p.set(P.subarray(w * 3, w * 3 + 3), i * 3); u.set(UV.subarray(w * 2, w * 2 + 2), i * 2); }); P = p; UV = u; }
  let a = [1e9, 1e9], b = [-1e9, -1e9]; for (let i = 0; i < UV.length; i++) { a[i % 2] = Math.min(a[i % 2], UV[i]); b[i % 2] = Math.max(b[i % 2], UV[i]); } const o = [Math.floor(a[0]), Math.floor(a[1])], s = [Math.ceil(b[0] - o[0] + 1e-4) || 1, Math.ceil(b[1] - o[1] + 1e-4) || 1]; for (let i = 0; i < UV.length; i++) UV[i] = (UV[i] - o[i % 2]) / s[i % 2];
  const R = simplifie(P, UV, I, [Math.min(cible, I.length / 3)]), L = R[0], n0 = P.length / 3, out = { P: [], N: [], UV: [], I: [] }, m = new Map();
  for (const w of L.tri) { let k = m.get(w); if (k === undefined) { k = m.size; m.set(w, k); let i = w; while (i >= n0) i = R.neuf[i - n0]; out.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); out.N.push(...L.normale(w)); out.UV.push(R.UV[w * 2] * s[0], R.UV[w * 2 + 1] * s[1]); } out.I.push(k); }
  return out;
}
/** Petite plante gardée telle quelle : normales tournées vers le ciel, pied plus sombre. */
function plante({ P, UV, I }) {
  const n = P.length / 3, N = new Float32Array(n * 3), C = []; let b = 0; for (let i = 1; i < P.length; i += 3) b = Math.max(b, P[i]); for (let t = 0; t < I.length; t += 3) { const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(e => P[j + e] - P[i + e]), v = [0, 1, 2].map(e => P[k + e] - P[i + e]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; for (const q of [i, j, k]) for (let e = 0; e < 3; e++) N[q + e] += m[e] / l * (m[1] < 0 ? -1 : 1); }
  for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, v = [N[i * 3] / l * 0.5, N[i * 3 + 1] / l * 0.5 + 0.8, N[i * 3 + 2] / l * 0.5], q = Math.hypot(...v); for (let e = 0; e < 3; e++) N[i * 3 + e] = v[e] / q; const c = Math.round(255 * (0.4 + 0.6 * Math.min(1, Math.max(0, P[i * 3 + 1]) / b * 1.6))); C.push(c, c, c, 255); }
  return { P: Array.from(P), N: Array.from(N), UV: Array.from(UV), C, I: Array.from(I) };
}
/** Feuillage : chaque brindille devient une petite carte pliée, on en garde `n` et on les agrandit d'autant ; plus sombres au coeur de l'arbre. */
function feuilles(g, n, k, seuil = 0.4) {
  const { P, UV, I } = g; let l = morceaux(g); const t = l.map(q => q.l).sort((a, b) => a - b)[Math.floor(l.length * seuil)]; const g9 = l.map(q => q.l).sort((a, b) => a - b)[Math.floor(l.length * 0.93)] * 1.15; l = l.filter(q => q.l >= t && q.l <= g9); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const out = { P: [], N: [], UV: [], C: [], I: [] }, c = [0, 0, 0]; let hy = -1e9, by = 1e9; for (const q of l) { for (let e = 0; e < 3; e++) c[e] += (q.a[e] + q.b[e]) / 2 / l.length; hy = Math.max(hy, q.b[1]); by = Math.min(by, q.a[1]); }
  const R = new Float32Array(13); for (const q of l) { const y = Math.floor((q.a[1] - by) / (hy - by) * 12), r = Math.hypot((q.a[0] + q.b[0]) / 2 - c[0], (q.a[2] + q.b[2]) / 2 - c[2]); if (r > R[y]) R[y] = r; }
  let faits = 0; for (const q of l) { if (faits >= n) break;
    const S = new Set(); for (const t of q.ts) for (let e = 0; e < 3; e++) S.add(I[t + e]); const m = [0, 0, 0], w = [0, 0]; for (const i of S) { for (let e = 0; e < 3; e++) m[e] += P[i * 3 + e] / S.size; w[0] += UV[i * 2] / S.size; w[1] += UV[i * 2 + 1] / S.size; }
    let uu = 0, uv = 0, vv = 0, a = [0, 0, 0], b = [0, 0, 0], x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of S) { const x = UV[i * 2] - w[0], y = UV[i * 2 + 1] - w[1]; uu += x * x; uv += x * y; vv += y * y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let e = 0; e < 3; e++) { a[e] += x * (P[i * 3 + e] - m[e]); b[e] += y * (P[i * 3 + e] - m[e]); } }
    const d = uu * vv - uv * uv; if (!(d > 1e-12)) continue; const A = a.map((z, e) => (z * vv - b[e] * uv) / d), B = b.map((z, e) => (z * uu - a[e] * uv) / d); let er = 0; for (const i of S) { const x = UV[i * 2] - w[0], y = UV[i * 2 + 1] - w[1]; for (let e = 0; e < 3; e++) er += (P[i * 3 + e] - m[e] - A[e] * x - B[e] * y) ** 2; } if (Math.sqrt(er / S.size) > q.l * 0.22) continue;
    let N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const nl = Math.hypot(...N); if (!(nl > 0)) continue; N = N.map(z => z / nl * (N[1] < 0 ? -1 : 1));
    const h = (m[1] - by) / (hy - by), rr = Math.hypot(m[0] - c[0], m[2] - c[2]) / (R[Math.min(11, Math.floor(h * 12))] || 1), o = [m[0] - c[0], (m[1] - c[1]) * 0.9 + (hy - by) * 0.18, m[2] - c[2]], ol = Math.hypot(...o) || 1, n3 = N.map((z, e) => z * 0.45 + o[e] / ol), n4 = Math.hypot(...n3), ombre = (0.42 + 0.58 * Math.min(1, rr) ** 1.3) * (0.72 + 0.28 * h), lon = Math.hypot(...A) * (x1 - x0) > Math.hypot(...B) * (y1 - y0), base = out.P.length / 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = lon ? x0 + (x1 - x0) * i / 2 : j ? x1 : x0, y = lon ? (j ? y1 : y0) : y0 + (y1 - y0) * i / 2, pli = (i === 1 ? 0.09 : -0.03) * q.l * k; for (let e = 0; e < 3; e++) { out.P.push(m[e] + (A[e] * x + B[e] * y) * k + N[e] * pli); out.N.push(n3[e] / n4); } out.UV.push(x + w[0], y + w[1]); const v = Math.round(ombre * 255); out.C.push(v, v, v, 255); }
    for (const z of [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]) out.I.push(base + z); faits++;
  } return out;
}
const brut = (f, n, pix) => execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-vf', `scale=${n}:${n}:flags=area`, '-f', 'rawvideo', '-pix_fmt', pix, '-'], { maxBuffer: 1 << 28 });
const webp = (b, n, q) => execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${n}x${n}`, '-i', '-', '-c:v', 'libwebp', '-quality', String(q), '-f', 'webp', '-'], { input: b, maxBuffer: 1 << 28 });
/** Couleur des feuilles prolongée sous le vide : pas de liseré noir au loin. */
function etend(c, a, n) { const niv = [{ n, c: Float32Array.from({ length: n * n * 4 }, (_, i) => { const p = i >> 2, w = a[p] > 90 ? 1 : 0; return i % 4 === 3 ? w : c[p * 3 + i % 4] * w; }) }]; while (niv.at(-1).n > 1) { const p = niv.at(-1), m = p.n >> 1, d = new Float32Array(m * m * 4); for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) for (let e = 0; e < 4; e++) d[((y >> 1) * m + (x >> 1)) * 4 + e] += p.c[(y * p.n + x) * 4 + e]; niv.push({ n: m, c: d }); }
  const o = Buffer.alloc(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let l = 0; l < niv.length; l++) { const p = niv[l], i = ((y >> l) * p.n + (x >> l)) * 4; if (p.c[i + 3] > 0) { for (let e = 0; e < 3; e++) o[(y * n + x) * 3 + e] = p.c[i + e] / p.c[i + 3]; break; } } return o; }
function ecrire(file, variantes, mats) {
  const bufs = [], bv = [], ac = []; let off = 0; const put = (a, target) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; bufs.push(b, Buffer.alloc(pad)); bv.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); off += b.length + pad; return bv.length - 1; }, A = (a, type, ct, x = {}, t = 34962) => ac.push({ bufferView: put(a, t), componentType: ct, count: a.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], type, ...x }) - 1;
  const images = [], textures = [], T = b => b && { index: textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: images.push({ mimeType: 'image/webp', bufferView: put(new Uint8Array(b)) }) - 1 } } }) - 1 };
  const materials = mats.map(m => ({ name: m.nom, doubleSided: !!m.a, pbrMetallicRoughness: { baseColorTexture: T(m.c), ...(m.m ? { metallicRoughnessTexture: T(m.m) } : { metallicFactor: 0, roughnessFactor: 0.8 }) }, ...(m.n ? { normalTexture: T(m.n) } : {}), ...(m.a ? { occlusionTexture: T(m.a) } : {}) }));
  const meshes = variantes.map(v => ({ name: v.nom, primitives: v.prims.map(p => { const P = new Float32Array(p.P), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { a[i % 3] = Math.min(a[i % 3], P[i]); b[i % 3] = Math.max(b[i % 3], P[i]); } const N = new Int8Array(P.length / 3 * 4); for (let i = 0; i < P.length / 3; i++) for (let e = 0; e < 3; e++) N[i * 4 + e] = Math.round(p.N[i * 3 + e] * 127);
    const ni = { bufferView: put(N, 34962), componentType: 5120, normalized: true, count: P.length / 3, type: 'VEC3' }; bv[ni.bufferView].byteStride = 4; const n = ac.push(ni) - 1, gros = P.length / 3 > 65535; return { material: p.mat, attributes: { POSITION: A(P, 'VEC3', 5126, { min: a, max: b }), NORMAL: n, TEXCOORD_0: A(new Float32Array(p.UV), 'VEC2', 5126), ...(p.C ? { COLOR_0: A(new Uint8Array(p.C), 'VEC4', 5121, { normalized: true }) } : {}) }, indices: A(gros ? new Uint32Array(p.I) : new Uint16Array(p.I), 'SCALAR', gros ? 5125 : 5123, {}, 34963) }; }) }));
  const j = { asset: { version: '2.0', extras: { source: 'Poly Haven, CC0' } }, extensionsUsed: ['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: meshes.map((m, i) => ({ name: m.name, mesh: i })), meshes, materials, samplers: [{ magFilter: 9729, minFilter: 9987 }], images, textures, accessors: ac, bufferViews: bv, buffers: [{ byteLength: off }] };
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(off, 0); h2.write('BIN\0', 4); fs.writeFileSync(file, Buffer.concat([h, js, h2, ...bufs]));
}
const etire = (bas, haut, k, l = 1, g = 1) => (x, y, z) => y < bas ? [x * g, y * g, z * g] : [x * (y > haut ? g : l), bas * g + (Math.min(y, haut) - bas) * k + Math.max(0, y - haut) * g, z * (y > haut ? g : l)];
const tour = (f = (x, y, z) => [x, y, z]) => (x, y, z) => { const p = f(x, y, z); return [-p[2], p[1], p[0]]; };
/** Une fiche par fichier produit. d : déformation, t : triangles, px : taille des textures, f : [cartes, agrandissement] des feuillages, h : hauteur voulue. */
const LISTE = {
  epee: { s: 'ornate_medieval_dagger', n: /^((?!sca|she|cov).)*$/i, d: (x, y, z) => y < 0.062 ? [x * 3.1, y * 3.3, z * 3.6] : [x * 3.4, 0.2046 + (y - 0.062) * 5.6, z * 3.4], t: 2600, px: 512 },
  espadon: { s: 'ornate_medieval_dagger', n: /^((?!sca|she|cov).)*$/i, d: (x, y, z) => y < 0.062 ? [x * 4.4, y * 5.2, z * 4.2] : [x * 4.6, 0.3224 + (y - 0.062) * 7.8, z * 4.2], t: 2600, px: 512 },
  dague: { s: 'ornate_medieval_dagger', n: /^((?!sca|she|cov).)*$/i, d: (x, y, z) => [x * 2.7, y * 2.9, z * 2.9], t: 1800, px: 512 },
  estoc: { s: 'antique_estoc', d: (x, y, z) => [x * 1.3, y * 1.12, z * 1.3], t: 2400, px: 512 },
  hache: { s: 'wooden_axe', d: tour((x, y, z) => [x * 2.1, y * 1.9, z * 2.2]), t: 2000, px: 512 },
  cognee: { s: 'wooden_axe_02', d: tour(etire(0.05, 0.2, 5, 2.4, 2.7)), t: 2000, px: 512 },
  masse: { s: 'ornate_medieval_mace', d: (x, y, z) => [x * 2.4, y * 1.95, z * 2.4], t: 3200, px: 512 },
  marteau: { s: 'ornate_war_hammer', d: (x, y, z) => [x * 2.6, y * 2.3, z * 2.6], t: 2600, px: 512 },
  baton: { s: 'ornate_medieval_mace', d: (x, y, z) => { const g = 1.7; return y < 0.3 ? [x * g, (y - 0.12) * 5 + 0.1, z * g] : [x * 2.6, 1 + (y - 0.3) * 2, z * 2.6]; }, t: 3000, px: 512 },
  ecu: { s: 'kite_shield', un: 1, d: (x, y, z) => [x * 1.62, y * 1.12, z * 1.5 + 0.05], t: 3200, px: 1024 },
  frene: { s: 'jacaranda_tree', h: 7.4, t: 1100, f: [1500, 5.6], px: 1024, v: 2 },
  sapin: { s: 'fir_tree_01', n: /_[bc]_/, h: 9, t: 700, f: [1900, 10], px: 1024 },
  sapineau: { s: 'fir_sapling_medium', n: /_[ac]_/, h: 5, t: 500, f: [1700, 7.5], px: 512 },
  arbuste: { s: 'shrub_02', px: 512, plante: 1, h: 1.35 }, buisson: { s: 'shrub_03', px: 512, plante: 1 },
  herbe: { s: 'grass_medium_01', px: 1024, plante: 1 }, herbe2: { s: 'grass_medium_02', px: 512, plante: 1 }, fougere: { s: 'fern_02', px: 512, plante: 1 },
  ortie: { s: 'nettle_plant', px: 512, plante: 1 }, pissenlit: { s: 'dandelion_01', px: 512, plante: 1 }, celandine: { s: 'celandine_01', px: 512, plante: 1 },
  rochers: { s: 'rock_moss_set_01', t: 1100, px: 1024 }, rochers2: { s: 'rock_moss_set_02', t: 900, px: 1024 }, falaise: { s: 'rock_face_01', t: 3500, px: 1024 }, falaise2: { s: 'rock_face_02', t: 3500, px: 1024 },
  souche: { s: 'tree_stump_01', t: 1600, px: 1024 }, tronc: { s: 'dead_tree_trunk_02', t: 1800, px: 1024 }, racines: { s: 'pine_roots', t: 2500, px: 1024 }, fort: { s: 'modular_fort_01', t: 2400, px: 1024 },
  tonneau: { s: 'wine_barrel_01', t: 1500, px: 512 }, tonneaux: { s: 'wooden_barrels_01', t: 2500, px: 512 }, lanterne: { s: 'wooden_lantern_01', t: 1800, px: 512 }, canon: { s: 'cannon_01', t: 3000, px: 512 },
};
fs.mkdirSync(OUT, { recursive: true });
for (const [nom, o] of Object.entries(LISTE)) { if (!motif.test(nom)) continue; const t0 = Date.now(); graine = 7;
  try { const g = ouvre(o.s), alpha = g.mats.map(m => { const f = m.c && `${SRC}alpha/${m.c.split('/').pop().replace(/_diff_1k\.jpg/, '_alpha.png')}`; return f && fs.existsSync(f) ? f : null; }), vus = new Set(), variantes = []; let noeuds = g.noeuds.filter(q => !o.n || o.n.test(q.nom)); if (o.un) noeuds = noeuds.slice(0, 1); if (o.v) noeuds = Array.from({ length: o.v }, () => noeuds[0]);
    noeuds.forEach((q, vi) => { let prims = []; for (const p of q.prims) { const m = p.lit(); if (vi && o.v) for (let i = 0; i < m.P.length; i += 3) { const x = m.P[i]; m.P[i] = m.P[i + 2] * 1.12; m.P[i + 2] = x * 0.94; m.P[i + 1] *= 0.86; } if (o.d) for (let i = 0; i < m.P.length; i += 3) m.P.set(o.d(m.P[i], m.P[i + 1], m.P[i + 2]), i);
        const r = alpha[p.mat] && o.f ? feuilles(m, ...o.f) : o.plante ? { ...plante(m) } : solide(m, Math.max(60, Math.round((o.t ?? 2000) * (o.f ? (/dead/.test(g.mats[p.mat].nom) ? 0.12 : 1) : p.tris / q.prims.reduce((a, b) => a + b.tris, 0)))), 150000, o.f ? o.b ?? 40 : 1e9); if (r.I.length) { prims.push({ ...r, mat: p.mat }); } }
      if (o.h) { let a = 1e9, b = -1e9; for (const p of prims) for (let i = 1; i < p.P.length; i += 3) { a = Math.min(a, p.P[i]); b = Math.max(b, p.P[i]); } const k = o.h / (b - Math.max(a, o.f ? 0 : a)); for (const p of prims) for (let i = 0; i < p.P.length; i++) p.P[i] *= k; }
      prims.forEach(p => vus.add(p.mat)); variantes.push({ nom: q.nom.replace(/_LOD0$/, '') + (vi && o.v ? '_' + vi : ''), prims }); }); g.ferme();
    const ids = [...vus], mats = ids.map(i => { const m = g.mats[i], n = o.px, a = alpha[i] && brut(alpha[i], n, 'gray'); let c = brut(m.c, n, 'rgb24'); if (a) c = etend(c, a, n); return { nom: m.nom, c: webp(c, n, 86), ...(a ? { a: webp(Buffer.from(Uint8Array.from({ length: n * n * 3 }, (_, k) => a[Math.floor(k / 3)])), n, 80) } : { m: webp(brut(m.m, n / 2, 'rgb24'), n / 2, 80), n: webp(brut(m.n, n, 'rgb24'), n, 90) }) }; });
    for (const v of variantes) for (const p of v.prims) p.mat = ids.indexOf(p.mat); ecrire(`${OUT}${nom}.glb`, variantes, mats); console.log(nom, variantes.map(v => v.prims.reduce((a, p) => a + p.I.length / 3, 0)).join('/'), 'triangles', (fs.statSync(`${OUT}${nom}.glb`).size / 1e6).toFixed(2), 'Mo', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  } catch (e) { console.log(nom, 'ÉCHEC', e.stack.split('\n').slice(0, 3).join(' ')); }
}
