// Allège un maillage texturé par fusion d'arêtes (erreur quadrique) : un sommet rejoint toujours un voisin existant, donc UV et poids restent exacts.
/** P : positions (3 par coin), UV (2 par coin), I : triangles, poids(i) : importance d'un coin. Renvoie un niveau par cible, tous sur les mêmes coins. */
export function simplifie(P, UV0, I, cibles, poids = () => 1) {
  const nw = P.length / 3, UV = Array.from(UV0), neuf = [], vid = new Array(nw).fill(0), wid = new Int32Array(nw), kp = new Map(), kw = new Map(), first = []; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
  const S = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), q = 60000 / S;
  for (let i = 0; i < nw; i++) {
    const k = Math.round((P[i * 3] - lo[0]) * q) * 4294967296 + Math.round((P[i * 3 + 1] - lo[1]) * q) * 65536 + Math.round((P[i * 3 + 2] - lo[2]) * q); let v = kp.get(k); if (v === undefined) { v = first.length; first.push(i); kp.set(k, v); } vid[i] = v;
    const u = v * 16777216 * 4 + Math.round(UV[i * 2] * 8191) % 8192 * 8192 + Math.round(UV[i * 2 + 1] * 8191) % 8192; let w = kw.get(u); if (w === undefined) { w = i; kw.set(u, w); } wid[i] = w;
  }
  kp.clear(); kw.clear();
  const nv = first.length, X = new Float64Array(nv * 3), Qd = new Float64Array(nv * 10), N = new Float64Array(nv * 3), nt = I.length / 3, T = new Int32Array(I.length), ok = new Uint8Array(nt), adj = Array.from({ length: nv }, () => []); let live = 0;
  for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) X[v * 3 + a] = (P[first[v] * 3 + a] - lo[a]) / S;
  const nrm = (a, b, c, o) => { const ax = X[a], ay = X[a + 1], az = X[a + 2], ux = X[b] - ax, uy = X[b + 1] - ay, uz = X[b + 2] - az, vx = X[c] - ax, vy = X[c + 1] - ay, vz = X[c + 2] - az; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; };
  const addQ = (v, x, y, z, d, w) => { const o = v * 10; Qd[o] += w * x * x; Qd[o + 1] += w * x * y; Qd[o + 2] += w * x * z; Qd[o + 3] += w * x * d; Qd[o + 4] += w * y * y; Qd[o + 5] += w * y * z; Qd[o + 6] += w * y * d; Qd[o + 7] += w * z * z; Qd[o + 8] += w * z * d; Qd[o + 9] += w * d * d; };
  const n = [0, 0, 0], m = [0, 0, 0], edges = new Map();
  for (let t = 0; t < nt; t++) {
    const A = T[t * 3] = wid[I[t * 3]], B = T[t * 3 + 1] = wid[I[t * 3 + 1]], C = T[t * 3 + 2] = wid[I[t * 3 + 2]], a = vid[A], b = vid[B], c = vid[C]; if (a === b || b === c || a === c) continue;
    ok[t] = 1; live++; adj[a].push(t); adj[b].push(t); adj[c].push(t); nrm(a * 3, b * 3, c * 3, n); const l = Math.hypot(...n) || 1e-20, x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]), w = l * poids(A);
    for (const v of [a, b, c]) { addQ(v, x, y, z, d, w); N[v * 3] += n[0]; N[v * 3 + 1] += n[1]; N[v * 3 + 2] += n[2]; }
    for (const [p, r] of [[A, B], [B, C], [C, A]]) { const k = Math.min(p, r) * 4294967296 + Math.max(p, r); edges.set(k, edges.has(k) ? -1 : t); }
  }
  // bords et coutures de texture : un plan perpendiculaire les retient
  for (const [k, t] of edges) { if (t < 0) continue; const r = k % 4294967296, p = (k - r) / 4294967296, a = vid[p] * 3, b = vid[r] * 3; nrm(vid[T[t * 3]] * 3, vid[T[t * 3 + 1]] * 3, vid[T[t * 3 + 2]] * 3, n); const ex = X[b] - X[a], ey = X[b + 1] - X[a + 1], ez = X[b + 2] - X[a + 2]; let x = ey * n[2] - ez * n[1], y = ez * n[0] - ex * n[2], z = ex * n[1] - ey * n[0]; const l = Math.hypot(x, y, z); if (!l) continue; x /= l; y /= l; z /= l; const d = -(x * X[a] + y * X[a + 1] + z * X[a + 2]), w = (ex * ex + ey * ey + ez * ez) * 0.6; addQ(a / 3, x, y, z, d, w); addQ(b / 3, x, y, z, d, w); }
  edges.clear();
  const err = (v, u) => { const x = X[u * 3], y = X[u * 3 + 1], z = X[u * 3 + 2], a = v * 10, b = u * 10, g = i => Qd[a + i] + Qd[b + i]; return x * x * g(0) + 2 * x * y * g(1) + 2 * x * z * g(2) + 2 * x * g(3) + y * y * g(4) + 2 * y * z * g(5) + 2 * y * g(6) + z * z * g(7) + 2 * z * g(8) + g(9); };
  const mark = new Int32Array(nv).fill(-1); let stamp = 0; const from = [], to = [], prol = []; let lax = false;
  /** UV du sommet u prolongée depuis le plan de texture des triangles autour du coin wv. */
  const prolonge = (v, u, wv) => { let bt = -1, ba = 0; for (const t of adj[v]) if (ok[t] && (T[t * 3] === wv || T[t * 3 + 1] === wv || T[t * 3 + 2] === wv)) { nrm(vid[T[t * 3]] * 3, vid[T[t * 3 + 1]] * 3, vid[T[t * 3 + 2]] * 3, m); const A = Math.hypot(...m); if (A > ba) { ba = A; bt = t; } } if (bt < 0) return null; const [A, B, C] = [T[bt * 3], T[bt * 3 + 1], T[bt * 3 + 2]], a = vid[A] * 3, b = vid[B] * 3, c = vid[C] * 3, p = u * 3, e = k => [X[b + k] - X[a + k], X[c + k] - X[a + k], X[p + k] - X[a + k]], E = [e(0), e(1), e(2)], d = (i, j) => E[0][i] * E[0][j] + E[1][i] * E[1][j] + E[2][i] * E[2][j], D = d(0, 0) * d(1, 1) - d(0, 1) ** 2; if (D < 1e-22) return null; const y = (d(1, 1) * d(2, 0) - d(0, 1) * d(2, 1)) / D, z = (d(0, 0) * d(2, 1) - d(0, 1) * d(2, 0)) / D, r = [0, 1].map(k => UV[A * 2 + k] + y * (UV[B * 2 + k] - UV[A * 2 + k]) + z * (UV[C * 2 + k] - UV[A * 2 + k])); return Math.hypot(r[0] - UV[wv * 2], r[1] - UV[wv * 2 + 1]) > 0.025 || r.some(q => q < 0 || q > 1) ? null : r; };
  /** Vérifie la fusion v vers u ; remplit from/to (coins). */
  const valide = (v, u) => {
    from.length = to.length = prol.length = 0; let sh = 0; stamp++;
    for (const t of adj[u]) if (ok[t]) for (let i = 0; i < 3; i++) mark[vid[T[t * 3 + i]]] = stamp;
    let com = 0; const seen = [];
    for (const t of adj[v]) { if (!ok[t]) continue; let wv = -1, wu = -1; for (let i = 0; i < 3; i++) { const w = T[t * 3 + i], x = vid[w]; if (x === v) wv = w; else if (x === u) wu = w; else if (mark[x] === stamp && !seen.includes(x)) { seen.push(x); com++; } } if (wu >= 0) { sh++; const k = from.indexOf(wv); if (k < 0) { from.push(wv); to.push(wu); } else if (to[k] !== wu) return false; } }
    if (!lax && com > sh) return false;
    for (const t of adj[v]) { if (!ok[t]) continue; const i = vid[T[t * 3]], j = vid[T[t * 3 + 1]], k = vid[T[t * 3 + 2]]; if (i === u || j === u || k === u) continue; const wv = i === v ? T[t * 3] : j === v ? T[t * 3 + 1] : T[t * 3 + 2]; if (!from.includes(wv)) { if (!lax) return false; let best = to[0], bd = 9; for (const w of to) { if (w < 0) continue; const d = Math.hypot(UV[w * 2] - UV[wv * 2], UV[w * 2 + 1] - UV[wv * 2 + 1]); if (d < bd) { bd = d; best = w; } } if (bd > 0.012) { const q = prolonge(v, u, wv); if (!q) return false; prol[to.length] = q; best = -1 - to[0]; } from.push(wv); to.push(best); }
      nrm(i * 3, j * 3, k * 3, n); nrm((i === v ? u : i) * 3, (j === v ? u : j) * 3, (k === v ? u : k) * 3, m); const l = Math.hypot(...n) * Math.hypot(...m); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.25 * l) return false; }
    return sh > 0;
  };
  const best = v => { let bu = -1, bc = Infinity; const vu = []; for (const t of adj[v]) if (ok[t]) for (let i = 0; i < 3; i++) { const u = vid[T[t * 3 + i]]; if (u !== v && !vu.includes(u)) vu.push(u); } const c = vu.map(u => { const a = v * 3, b = u * 3; return [Math.max(0, err(v, u)) + 1e-9 * ((X[a] - X[b]) ** 2 + (X[a + 1] - X[b + 1]) ** 2 + (X[a + 2] - X[b + 2]) ** 2), u]; }).sort((a, b) => a[0] - b[0]); for (const [k, u] of c) if (valide(v, u)) { bu = u; bc = k; break; } return [bc, bu]; };
  const hc = [], hv = []; // tas binaire
  const push = (c, v) => { let i = hc.length; hc.push(c); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; hv[i] = hv[p]; i = p; } hc[i] = c; hv[i] = v; };
  const pop = () => { const r = [hc[0], hv[0]], c = hc.pop(), v = hv.pop(), L = hc.length; if (L) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= L) break; if (k + 1 < L && hc[k + 1] < hc[k]) k++; if (hc[k] >= c) break; hc[i] = hc[k]; hv[i] = hv[k]; i = k; } hc[i] = c; hv[i] = v; } return r; };
  const dead = new Uint8Array(nv), out = [];
  for (const cible of cibles) {
    for (let tour = 0; tour < 6 && live > cible * 1.03; tour++) {
      lax = tour > 1; hc.length = hv.length = 0; const avant = live; for (let v = 0; v < nv; v++) if (!dead[v]) { const [c] = best(v); if (c < Infinity) push(c, v); }
      while (hc.length && live > cible) {
        const [c, v] = pop(); if (dead[v]) continue; const [k, u] = best(v); if (u < 0) continue; if (k > c * 1.0001 + 1e-15 && hc.length && k > hc[0]) { push(k, v); continue; }
        valide(v, u); for (let i = 0; i < to.length; i++) if (to[i] < 0) { neuf.push(-1 - to[i]); UV.push(...prol[i]); vid.push(u); to[i] = nw + neuf.length - 1; } const keep = adj[u].filter(t => ok[t]);
        for (const t of adj[v]) { if (!ok[t]) continue; let has = false; for (let i = 0; i < 3; i++) if (vid[T[t * 3 + i]] === u) has = true; if (has) { ok[t] = 0; live--; continue; } for (let i = 0; i < 3; i++) { const w = T[t * 3 + i]; if (vid[w] === v) T[t * 3 + i] = to[from.indexOf(w)]; } keep.push(t); }
        adj[u] = keep.filter(t => ok[t]); adj[v] = []; dead[v] = 1; for (let i = 0; i < 10; i++) Qd[u * 10 + i] += Qd[v * 10 + i]; for (let i = 0; i < 3; i++) N[u * 3 + i] += N[v * 3 + i]; const [ku] = best(u); if (ku < Infinity) push(ku, u);
      }
      if (avant - live < avant * 0.01 && lax) break;
    }
    const r = []; for (let t = 0; t < nt; t++) if (ok[t]) r.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); const nn = new Float32Array(N); out.push({ tri: r, normale: w => { const v = vid[w] * 3, l = Math.hypot(nn[v], nn[v + 1], nn[v + 2]) || 1; return [nn[v] / l, nn[v + 1] / l, nn[v + 2] / l]; } });
  }
  out.neuf = neuf; out.UV = UV; return out;
}
/** Ferme les petites fentes (boucles de bord) du maillage d'origine. Renvoie les triangles et les coins ajoutés {src, uv}. */
export function bouche(P, UV, I, max = 40) {
  const n = P.length / 3, id = new Map(), v = new Int32Array(n), aire = new Map(), src = [], uv = [], tri = []; let h = 0; for (let i = 0; i < P.length; i++) h = Math.max(h, Math.abs(P[i])); const q = 30000 / h;
  for (let i = 0; i < n; i++) { const k = (Math.round(P[i * 3] * q) + 30000) * 4294967296 + (Math.round(P[i * 3 + 1] * q) + 30000) * 65536 + Math.round(P[i * 3 + 2] * q) + 30000; let r = id.get(k); if (r === undefined) id.set(k, r = i); v[i] = r; }
  for (let t = 0; t < I.length; t += 3) for (let i = 0; i < 3; i++) { const a = v[I[t + i]], b = v[I[t + (i + 1) % 3]]; if (a !== b) aire.set(a * 4194304 + b, I[t + i]); }
  const suite = new Map(); for (const [k, w] of aire) { const b = k % 4194304, a = (k - b) / 4194304; if (aire.has(b * 4194304 + a)) continue; if (!suite.has(b)) suite.set(b, []); suite.get(b).push([a, w]); } // sens inverse : b vers a
  const pos = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], coin = new Map(); for (const L of suite.values()) for (const [a, w] of L) coin.set(a, w);
  const ferme = L => { if (L.length < 3 || L.length > max) return; const W = L.map(x => coin.get(x) ?? x), u0 = UV[W[0] * 2], v0 = UV[W[0] * 2 + 1], loin = W.some(w => Math.hypot(UV[w * 2] - u0, UV[w * 2 + 1] - v0) > 0.02), C = loin ? W.map(w => { src.push(w); uv.push(u0, v0); return n + src.length - 1; }) : W, R = L.map((_, i) => i); while (R.length > 3) { let bi = 0, bd = Infinity; for (let i = 0; i < R.length; i++) { const a = pos(L[R[(i + R.length - 1) % R.length]]), c = pos(L[R[(i + 1) % R.length]]), d = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); if (d < bd) { bd = d; bi = i; } } tri.push(C[R[(bi + R.length - 1) % R.length]], C[R[bi]], C[R[(bi + 1) % R.length]]); R.splice(bi, 1); } tri.push(C[R[0]], C[R[1]], C[R[2]]); };
  for (const s of suite.keys()) while (suite.get(s)?.length) { const L = [s], ix = new Map([[s, 0]]); let c = s; for (;;) { const e = suite.get(c)?.pop(); if (!e) break; c = e[0]; if (ix.has(c)) { const i = ix.get(c), B = L.splice(i); for (const x of B) ix.delete(x); ferme(B); if (!L.length) break; ix.set(c, L.length); L.push(c); } else { ix.set(c, L.length); L.push(c); } } }
  return { tri, src, uv };
}
