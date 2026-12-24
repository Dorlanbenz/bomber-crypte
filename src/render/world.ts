import { NAT } from './nature.ts';
import { REEL } from './reel.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, T, floodFill, type Dungeon } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import type { LevelDef, Deco } from '../data/levels.ts';
import { U, stone, lib, instances, Culler, freeTex, prep } from './assets.ts';
import type { Engine, LightSource } from './engine.ts';
import { dressOut, furnish, type Sky } from './outdoor.ts';

export const WALL_H = 3.7;
const CHUNK = 12;

/** Accumulateur de géométrie avec occlusion cuite dans les couleurs de sommets. */
class Geo {
  p: number[] = []; n: number[] = []; t: number[] = []; c: number[] = []; i: number[] = [];
  quad(v: number[][], n: number[], uv: number[][], ao: number[]): void {
    const b = this.p.length / 3;
    for (let k = 0; k < 4; k++) { this.p.push(...v[k]); this.n.push(...n); this.t.push(...uv[k]); this.c.push(ao[k], ao[k], ao[k]); }
    // Diagonale choisie selon l'occlusion pour un dégradé régulier
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); else this.i.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: number, lo = 0.6, hi = 1): void {
    const f = (v: number[][], n: number[], uv: number[][], a: number[]) => this.quad(v, n, uv, a);
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0 / s, y0 / s], [x1 / s, y0 / s], [x1 / s, y1 / s], [x0 / s, y1 / s]], [lo, lo, hi, hi]);
    f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[-x1 / s, y0 / s], [-x0 / s, y0 / s], [-x0 / s, y1 / s], [-x1 / s, y1 / s]], [lo, lo, hi, hi]);
    f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[-z1 / s, y0 / s], [-z0 / s, y0 / s], [-z0 / s, y1 / s], [-z1 / s, y1 / s]], [lo, lo, hi, hi]);
    f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[z0 / s, y0 / s], [z1 / s, y0 / s], [z1 / s, y1 / s], [z0 / s, y1 / s]], [lo, lo, hi, hi]);
    f([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0 / s, -z1 / s], [x1 / s, -z1 / s], [x1 / s, -z0 / s], [x0 / s, -z0 / s]], [hi, hi, hi, hi]);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}

/** Fusionne les morceaux d'un modèle en un seul maillage par matériau. */
export function flatten(src: THREE.Object3D): THREE.Object3D {
  src.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  src.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = m.geometry.getAttribute(k); if (!a) continue;
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
    const idx = m.geometry.index; if (idx) g.setIndex([...idx.array]);
    g.applyMatrix4(m.matrixWorld);
    const mat = m.material as THREE.Material; by.set(mat, [...(by.get(mat) ?? []), g]);
  });
  const out = new THREE.Group();
  for (const [mat, gs] of by) { const mesh = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat); mesh.castShadow = mesh.receiveShadow = true; out.add(mesh); }
  return out;
}

/** Eau de plein air : vaguelettes, reflet du ciel, écume au bord. */
const LAC = `vec2 e=vec2(.06,0.),t1=vec2(uTime*.22,uTime*.13); vec2 g=w.xz*.9; float a0=fbm(g+t1)+.6*vn(g*2.7-t1*2.),ax=fbm(g+e.xy+t1)+.6*vn((g+e.xy)*2.7-t1*2.),ay=fbm(g+e.yx+t1)+.6*vn((g+e.yx)*2.7-t1*2.);
  vec3 N=normalize(vec3((a0-ax)*1.5,1.,(a0-ay)*1.5)),V=normalize(cameraPosition-w),S=normalize(vec3(.45,.75,-.35)); float jour=clamp(dot(uFogCol,vec3(.6))*2.2,.1,1.15),fr=.04+.96*pow(1.-max(dot(N,V),0.),4.);
  float fond=smoothstep(.05,.95,c)*.7+.3*fbm(w.xz*.12+3.); col=mix(vec3(.10,.17,.12),vec3(.018,.065,.085),fond)*jour; col=mix(col,(uFogCol*.9+vec3(.05,.08,.12)*jour)*1.1,clamp(fr*1.5,0.,.75));
  col+=vec3(1.,.93,.8)*pow(max(dot(N,normalize(S+V)),0.),160.)*jour*.9; float b=1.-smoothstep(0.,.3,c+.10*sin(uTime*.9+fbm(w.xz*.8)*9.)); col+=vec3(.42,.48,.46)*b*smoothstep(.42,.62,fbm(w.xz*2.6+t1*1.5))*jour*.6;`;
const LIQ: Record<string, string> = {
  water: 'col=mix(vec3(.01,.03,.035),vec3(.05,.13,.14),n); col+=vec3(.35,.5,.5)*pow(max(n2,0.),7.)*1.3;',
  deep: 'col=mix(vec3(.004,.012,.05),vec3(.03,.1,.28),n); col+=vec3(.3,.55,1.)*pow(max(n2,0.),6.)*2.;',
  poison: 'col=mix(vec3(.01,.05,.01),vec3(.1,.32,.05),n); col+=vec3(.5,1.,.25)*pow(max(n2,0.),5.)*1.6;',
  lava: 'float cr=smoothstep(.42,.72,n*(.35+.65*c)); col=mix(vec3(.035,.012,.008),vec3(1.1,.16,.01),cr); col+=vec3(1.5,.5,.06)*pow(max(n2,0.),5.)*(.25+cr)*c;',
  void: 'col=mix(vec3(.01,.0,.03),vec3(.22,.05,.5),n); col+=vec3(.8,.35,1.4)*pow(max(n2,0.),6.)*2.4;',
};
export const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.7)*.28+vn(p*4.3+9.1)*.17;}`;

/** Cadre bois ou pierre, flammes, poussières : tout ce qui habille le donjon. */
export class World {
  group = new THREE.Group();
  vis: Float32Array; seen: Uint8Array; visTex: THREE.DataTexture; private visBuf: Uint8Array;
  lights: LightSource[] = [];
  colliders: { x: number; z: number; r: number }[] = [];
  /** Raccourcit la portée de vue de l'étage (présage « Nuit épaisse »). */
  sight(k: number): void { U.uSight.value *= k; }
  blocks = new Map<number, THREE.Object3D>();
  /** Ciel des lieux ouverts. */
  sky: Sky | null = null;
  private flames: THREE.InstancedMesh | null = null;
  private lastCell = -1;
  private owned: { dispose(): void }[] = []; private cull = new Culler(); private sift = (c: THREE.PerspectiveCamera) => this.cull.run(c);

  d: Dungeon; def: LevelDef; private eng: Engine;

  private constructor(d: Dungeon, def: LevelDef, eng: Engine) {
    this.d = d; this.def = def; this.eng = eng;
    this.vis = new Float32Array(d.w * d.h); this.seen = new Uint8Array(d.w * d.h); this.visBuf = new Uint8Array(d.w * d.h);
    this.visTex = new THREE.DataTexture(this.visBuf, d.w, d.h, THREE.RedFormat); this.visTex.magFilter = this.visTex.minFilter = THREE.LinearFilter; this.visTex.unpackAlignment = 1; this.visTex.needsUpdate = true;
  }

  static async build(eng: Engine, d: Dungeon, def: LevelDef, seed: number): Promise<World> {
    const w = new World(d, def, eng);
    const vrai = REEL && def.floor === 'stone_tiles_02' ? '../pc/tex/cobblestone_floor_04' : def.floor; freeTex(new Set([def.wall, vrai, ...NAT.textures(def)])); await NAT.load(def, o => w.owned.push(o));
    const [wallM, floorM] = await Promise.all([stone(def.wall, def.wallTint, 0.95, 1.5, true), stone(vrai, def.floorTint, def.floorRough, 1.2, false)]);
    w.owned.push(wallM, floorM);
    w.stoneWork(wallM, floorM);
    w.dress(new Rng(seed ^ 0x5bd1e995), wallM);
    if (def.out) w.sky = dressOut(w, def.out, seed, o => w.owned.push(o), im => w.cull.add(im)); else furnish(w.group, d, o => w.owned.push(o));
    U.uVis.value = w.visTex; U.uVisSize.value.set(d.w * CELL, d.h * CELL);
    U.uFogCol.value.set(def.fog); U.uFogH.value = def.fogH; U.uRim.value.set(def.rim); U.uSight.value = def.sight; U.uOut.value = def.out ? 1 : 0; U.uFar.value.set(def.out?.far ?? 0);
    if (def.out) { w.seen.fill(1); w.vis.fill(1); w.visBuf.fill(255); w.visTex.needsUpdate = true; }
    eng.sun.color.set(def.sun[0]); eng.sun.intensity = def.sun[1] * 2.1; eng.hemi.color.set(def.sky[0]); eng.hemi.groundColor.set(def.sky[1]); eng.hemi.intensity = def.sky[2] * 2.6;
    eng.heroLight.color.set(def.hero); eng.heroLight.intensity = def.heroK ?? 15; eng.scene.environmentIntensity = def.env; eng.setGrade(def.grade); eng.setAir(NAT.ciel, NAT.tour); if (NAT.c) { eng.scene.environmentIntensity = NAT.c.env; eng.hemi.intensity *= 0.42; eng.sun.intensity *= NAT.c.soleil; }
    eng.scene.add(w.group); eng.before.add(w.sift);
    return w;
  }

  private stoneWork(wallM: THREE.Material, floorM: THREE.Material): void {
    const { d, def } = this; const ws = def.wallScale, fs = def.floorScale;
    const t = (x: number, y: number) => x < 0 || y < 0 || x >= d.w || y >= d.h ? T.WALL : d.tiles[y * d.w + x];
    const solid = (x: number, y: number) => t(x, y) === T.WALL;
    const liquid = new Geo();
    for (let cy = 0; cy < d.h; cy += CHUNK) for (let cx = 0; cx < d.w; cx += CHUNK) {
      const F = new Geo(), W = new Geo();
      if (!cx && !cy) for (const s of d.slab ?? []) { const put = (v: number[][], a: number[]) => F.quad(v, [0, 1, 0], v.map(p => [p[0] / fs, -p[2] / fs]), a);
        if (s.r) { const [x0, z0, x1, z1] = s.r; for (let z = z0; z < z1 - 0.01; z += 1) for (let x = x0; x < x1 - 0.01; x += 1) { const u = Math.min(x1, x + 1), v = Math.min(z1, z + 1), e = (a: number, b: number) => (a <= x0 || a >= x1 ? (x1 - x0 < z1 - z0 ? 0.7 : 1) : 1) * (b <= z0 || b >= z1 ? (z1 - z0 < x1 - x0 ? 0.7 : 1) : 1); put([[x, 0.004, v], [u, 0.004, v], [u, 0.004, z], [x, 0.004, z]], [e(x, v), e(u, v), e(u, z), e(x, z)]); } }
        if (s.c) { const [x, z, rx, rz] = s.c, n = 40, m = 5; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = (i: number, j: number) => { const a = (i / n) * 6.2832; return [x + (Math.sin(a) * rx * j) / m, 0.007, z + (Math.cos(a) * rz * j) / m]; }; put([q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), q(i, j)], j === m - 1 ? [0.72, 0.72, 1, 1] : [1, 1, 1, 1]); } } }
      for (let y = cy; y < Math.min(d.h, cy + CHUNK); y++) for (let x = cx; x < Math.min(d.w, cx + CHUNK); x++) {
        const X = x * CELL, Z = y * CELL, k = t(x, y);
        if (def.out && k === T.WALL) continue;
        if (k !== T.WALL) {
          const haz = k === T.HAZARD;
          // Occlusion en neuf points : coins, milieux d'arêtes, centre
          const s = (i: number, j: number) => { const v = t(x + i, y + j); return v === T.WALL ? 1 : v === T.PILLAR ? 0.55 : 0; };
          const corner = (i: number, j: number) => 1 - 0.62 * Math.min(1, (s(i, 0) + s(0, j) + s(i, j)) / 1.7);
          const edge = (i: number, j: number) => 1 - 0.6 * s(i, j);
          const self = k === T.PILLAR ? 0.45 : 1;
          const a = [[corner(-1, -1), edge(0, -1), corner(1, -1)], [edge(-1, 0), 1, edge(1, 0)], [corner(-1, 1), edge(0, 1), corner(1, 1)]];
          if (haz) {
            { const h = (i: number, j: number) => (t(x + i, y + j) === T.HAZARD ? 1 : 0); const co = (i: number, j: number) => Math.min(h(i, 0), h(0, j), h(i, j));
              const sh = [[co(-1, -1), h(0, -1), co(1, -1)], [h(-1, 0), 1, h(1, 0)], [co(-1, 1), h(0, 1), co(1, 1)]];
              for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) liquid.quad([[X + i, -0.16, Z + j + 1], [X + i + 1, -0.16, Z + j + 1], [X + i + 1, -0.16, Z + j], [X + i, -0.16, Z + j]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [sh[j + 1][i], sh[j + 1][i + 1], sh[j][i + 1], sh[j][i]]); }
            const side = (v: number[][], n: number[]) => W.quad(v, n, [[0, 0], [CELL / ws, 0], [CELL / ws, 0.12], [0, 0.12]], [0.3, 0.3, 0.8, 0.8]);
            if (t(x, y - 1) !== T.HAZARD) side([[X, -0.5, Z], [X + CELL, -0.5, Z], [X + CELL, 0, Z], [X, 0, Z]], [0, 0, 1]);
            if (t(x - 1, y) !== T.HAZARD) side([[X, -0.5, Z + CELL], [X, -0.5, Z], [X, 0, Z], [X, 0, Z + CELL]], [1, 0, 0]);
            if (t(x + 1, y) !== T.HAZARD) side([[X + CELL, -0.5, Z], [X + CELL, -0.5, Z + CELL], [X + CELL, 0, Z + CELL], [X + CELL, 0, Z]], [-1, 0, 0]);
            if (t(x, y + 1) !== T.HAZARD) side([[X + CELL, -0.5, Z + CELL], [X, -0.5, Z + CELL], [X, 0, Z + CELL], [X + CELL, 0, Z + CELL]], [0, 0, -1]);
          } else if (!def.out) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
            const x0 = X + i, x1 = x0 + 1, z0 = Z + j, z1 = z0 + 1;
            F.quad([[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], [0, 1, 0], [[x0 / fs, -z1 / fs], [x1 / fs, -z1 / fs], [x1 / fs, -z0 / fs], [x0 / fs, -z0 / fs]],
              [a[j + 1][i] * self, a[j + 1][i + 1] * self, a[j][i + 1] * self, a[j][i] * self]);
          }
          if (k === T.PILLAR && !this.def.out) this.pillar(W, X + CELL / 2, Z + CELL / 2, !!d.low || d.rooms[d.roomAt[y * d.w + x]]?.kind === 'bomber');
          continue;
        }
        // Dessus du mur : clair au bord, noir vers l'intérieur
        const near = (vx: number, vy: number) => !solid(vx, vy) || !solid(vx - 1, vy) || !solid(vx, vy - 1) || !solid(vx - 1, vy - 1);
        const L = [near(x, y + 1), near(x + 1, y + 1), near(x + 1, y), near(x, y)].map(b => (b ? 0.4 : 0));
        if (L.some(v => v > 0)) W.quad([[X, WALL_H, Z + CELL], [X + CELL, WALL_H, Z + CELL], [X + CELL, WALL_H, Z], [X, WALL_H, Z]], [0, 1, 0],
          [[X / ws, -(Z + CELL) / ws], [(X + CELL) / ws, -(Z + CELL) / ws], [(X + CELL) / ws, -Z / ws], [X / ws, -Z / ws]], L);
        this.faces(W, x, y, solid, ws);
      }
      for (const [g, m] of [[F, floorM], [W, wallM]] as const) if (g.i.length) {
        const geo = g.build(); this.owned.push(geo);
        const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; mesh.castShadow = m === wallM; mesh.matrixAutoUpdate = false; this.group.add(mesh);
      }
    }
    if (liquid.i.length) {
      const g = liquid.build(); this.owned.push(g);
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uVis: U.uVis, uVisSize: U.uVisSize, uHero: U.uHero, uFogCol: U.uFogCol },
        vertexShader: 'attribute vec3 color; varying vec3 w; varying float c; void main(){ c=color.x; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
        fragmentShader: `varying vec3 w; varying float c; uniform float uTime; uniform sampler2D uVis; uniform vec2 uVisSize; uniform vec3 uHero,uFogCol; ${NOISE}
          void main(){ vec2 p=w.xz*.55; vec2 q=vec2(fbm(p+uTime*.07),fbm(p+5.2-uTime*.06)); float n=fbm(p+q*1.6+uTime*.04); float n2=1.-abs(2.*vn(p*2.2+q*2.5+uTime*.15)-1.);
          vec3 col; ${d.open && def.hazard === 'water' ? `${LAC} col=mix(uFogCol,col,1.-.75*smoothstep(26.,60.,length(w.xz-uHero.xz)));` : `${LIQ[def.hazard]} float v=texture2D(uVis,w.xz/uVisSize).r; col*=.35+.65*smoothstep(0.,.5,c); col*=v*v*(1.-.8*smoothstep(12.,26.,length(w.xz-uHero.xz)));`} gl_FragColor=vec4(col,1.); }`,
      });
      this.owned.push(m); this.group.add(new THREE.Mesh(g, m));
      if (def.hazard === 'lava' || def.hazard === 'void' || def.hazard === 'poison') {
        const col = def.hazard === 'lava' ? 0xff5a18 : def.hazard === 'void' ? 0x8040ff : 0x60ff60; const done: [number, number][] = [];
        for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (t(x, y) === T.HAZARD && !done.some(o => Math.hypot(o[0] - x, o[1] - y) < 4)) { done.push([x, y]); this.light((x + 0.5) * CELL, 0.8, (y + 0.5) * CELL, col, def.hazard === 'lava' ? 26 : 13, 10, 0.12); }
      }
    }
    // Murs fissurés et blocs cassables : un objet chacun, pour pouvoir les faire sauter
    const mk = (h: number, s: number, tint: number) => { const g = new Geo(); g.box(-s, 0, -s, s, h, s, ws, 0.5 * tint, tint); const b = g.build(); this.owned.push(b); return b; };
    const crackG = mk(WALL_H - 0.35, 0.98, 0.9), blockG = mk(1.35, 0.86, 0.95);
    const crackM = (wallM as THREE.MeshStandardMaterial).clone(); crackM.color.multiplyScalar(0.72); prep(crackM, { cut: true }); this.owned.push(crackM);
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      const k = t(x, y); if (k !== T.CRACKED && k !== T.BLOCK) continue;
      const m = new THREE.Mesh(k === T.CRACKED ? crackG : blockG, k === T.CRACKED ? crackM : wallM); m.castShadow = m.receiveShadow = true;
      const o = new THREE.Group(); o.add(m); o.position.set((x + 0.5) * CELL, 0, (y + 0.5) * CELL);
      if (k === T.CRACKED) {
        // Fissures lumineuses et gravats : un indice discret pour l'œil attentif
        for (const [rx, rz, s] of [[0.75, 1.2, 3], [-0.6, 1.25, 2.4], [0.7, -1.2, 2.6], [-1.2, 0.5, 2.6], [1.2, -0.4, 2.8]]) { const r = lib.decor.get('rock_07')!.clone(true); r.position.set(rx, 0, rz); r.scale.setScalar(s); r.rotation.y = rx * 9; o.add(r); }
        const cg = new THREE.PlaneGeometry(1.7, 2.8); const cm = crackMat(); this.owned.push(cg, cm);
        for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(cg, cm); const a = (i * Math.PI) / 2; c.position.set(Math.sin(a) * 0.995, 1.6, Math.cos(a) * 0.995); c.rotation.y = a; o.add(c); }
      } else o.rotation.y = ((x * 7 + y * 13) % 4) * Math.PI / 2;
      this.group.add(o); this.blocks.set(y * d.w + x, o);
    }
  }

  private faces(W: Geo, x: number, y: number, solid: (x: number, y: number) => boolean, ws: number): void {
    const X = x * CELL, Z = y * CELL, H = WALL_H;
    const dirs: [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1]];
    for (const [dx, dy] of dirs) {
      if (solid(x + dx, y + dy)) continue;
      // Repère local : a = début, b = fin du mur vu de face
      const px = dy, pz = -dx;                         // direction latérale
      const cx = X + 1 + dx, cz = Z + 1 + dy;          // centre de la face
      const inL = solid(x + dx - px, y + dy - pz) ? 0.55 : 1, inR = solid(x + dx + px, y + dy + pz) ? 0.55 : 1;
      const P = (s: number, h: number, o = 0) => [cx + px * s + dx * o, h, cz + pz * s + dy * o];
      const u = (s: number) => (px ? (cx + px * s) * px : (cz + pz * s) * pz) / ws;
      const rows: [number, number][] = [[0, 0.42], [0.8, 0.85], [2.6, 1], [H, 0.8]];
      for (let r = 0; r < 3; r++) for (const [s0, s1] of [[-1, 0], [0, 1]]) {
        const [h0, a0] = rows[r], [h1, a1] = rows[r + 1];
        const k = (s: number) => (s < 0 ? inL : s > 0 ? inR : 1);
        W.quad([P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1)], [dx, 0, dy], [[u(s0), h0 / ws], [u(s1), h0 / ws], [u(s1), h1 / ws], [u(s0), h1 / ws]], [a0 * k(s0), a0 * k(s1), a1 * k(s1), a1 * k(s0)]);
      }
      const bx = (s0: number, s1: number, h0: number, h1: number, o: number, lo: number, hi: number) => {
        const A = P(s0, h0, 0), B = P(s1, h1, o); W.box(Math.min(A[0], B[0]), h0, Math.min(A[2], B[2]), Math.max(A[0], B[0]), h1, Math.max(A[2], B[2]), ws, lo, hi);
      };
      bx(-1, 1, 0, 0.32, 0.12, 0.5, 0.85);              // plinthe
      bx(-1, 1, H - 0.34, H + 0.06, 0.16, 0.7, 0.75);   // corniche
      if (((x * 3 + y * 5) % 4) === 0) { bx(-0.38, 0.38, 0, H - 0.3, 0.3, 0.5, 1); bx(-0.5, 0.5, 0, 0.5, 0.4, 0.5, 0.95); bx(-0.5, 0.5, H - 0.75, H - 0.3, 0.4, 0.8, 0.9); }
    }
  }

  private pillar(W: Geo, x: number, z: number, low: boolean): void {
    const H = low ? 1.7 : WALL_H, s = this.def.wallScale;
    W.box(x - 0.8, 0, z - 0.8, x + 0.8, 0.4, z + 0.8, s, 0.5, 0.9);
    const N = 10, r = low ? 0.62 : 0.52;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, m = (a0 + a1) / 2;
      const c0 = Math.sin(a0), s0 = Math.cos(a0), c1 = Math.sin(a1), s1 = Math.cos(a1);
      W.quad([[x + c0 * r, 0.4, z + s0 * r], [x + c1 * r, 0.4, z + s1 * r], [x + c1 * r, H - 0.35, z + s1 * r], [x + c0 * r, H - 0.35, z + s0 * r]], [Math.sin(m), 0, Math.cos(m)],
        [[(i * 0.34) / s, 0.1], [((i + 1) * 0.34) / s, 0.1], [((i + 1) * 0.34) / s, H / s], [(i * 0.34) / s, H / s]], [0.65, 0.65, 1, 1]);
    }
    W.box(x - 0.72, H - 0.35, z - 0.72, x + 0.72, H, z + 0.72, s, 0.8, low ? 0.9 : 0.5);
  }

  light(x: number, y: number, z: number, c: number, p: number, r: number, f = 0.15): LightSource { const l = this.eng.addLight(new THREE.Vector3(x, y, z), c, p, r, f); this.lights.push(l); return l; }

  private dress(rng: Rng, wallM: THREE.Material): void {
    const { d, def } = this; const flames: number[][] = [];
    const M = (x: number, y: number, z: number, ry: number, s: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    const add = (src: THREE.Object3D, ms: THREE.Matrix4[], shadow = true) => { if (ms.length) for (const im of instances(src, ms)) { im.castShadow = shadow; this.group.add(im); this.owned.push(im); this.cull.add(im); } };
    // Torches
    const tm: THREE.Matrix4[] = [], bm: THREE.Matrix4[] = [];
    for (const t of d.torches) {
      const x = (t.x + 0.5) * CELL + t.dx * 1.02, z = (t.y + 0.5) * CELL + t.dy * 1.02, a = Math.atan2(t.dx, t.dy);
      if (((t.x * 3 + t.y * 5) % 4) === 0) { continue; }
      if (rng.chance(0.22)) { bm.push(M(x, 0.35, z, a, 0.88)); continue; }
      tm.push(M(x, 1.75, z, a, 0.8)); flames.push([x + t.dx * 0.42, 2.42, z + t.dy * 0.42, 0.62]);
      this.light(x + t.dx * 0.95, 2.6, z + t.dy * 0.95, def.torch[0], def.torch[1] * 1.5, 15, 0.14);
    }
    add(lib.props.get('torch_mounted')!, tm, false); add(lib.props.get(def.banner)!, bm, false);
    // Décor de salle
    const by = new Map<string, { d: Deco; m: THREE.Matrix4[] }>();
    const table = def.deco.map(o => [o, o.w] as const);
    for (const th of d.things) {
      if (th.kind !== 'deco') continue;
      const o = rng.weighted(table); let x = (th.x + 0.5) * CELL, z = (th.y + 0.5) * CELL;
      const nx = -Math.sin(th.rot), nz = -Math.cos(th.rot);
      const back = o.r > 0.6 ? 0.98 - o.r * 0.55 : 0.62; x += nx * (o.r === 0 ? 0.9 : back); z += nz * (o.r === 0 ? 0.9 : back);
      const key = o.name; if (!by.has(key)) by.set(key, { d: o, m: [] });
      by.get(key)!.m.push(M(x, o.y ?? 0, z, th.rot + (o.r < 0.5 && o.r > 0 ? rng.range(-0.5, 0.5) : 0), o.scale * rng.range(0.93, 1.07)));
      if (o.r > 0) this.colliders.push({ x, z, r: o.r });
      if (o.light) this.light(x, (o.y ?? 0) + o.light[3], z, o.light[0], o.light[1], o.light[2], 0.2);
      if (o.flame) flames.push([x, 0.72, z, o.flame]);
    }
    for (const { d: o, m } of by.values()) add(flatCache(o.from, o.name), m);
    // Arches aux portes des grandes salles et puits de lumière
    const shaftG = new THREE.CylinderGeometry(1.1, 2.5, 7, 20, 1, true); const shaftM = shaftMat(def.sun[0]); this.owned.push(shaftG, shaftM);
    for (const r of d.rooms) {
      if (d.paint || def.out || r.w < 8 || r.h < 8 || (r.kind !== 'guardian' && r.kind !== 'shrine' && r.kind !== 'spawn' && !rng.chance(0.4))) continue;
      const x = (r.x + r.w / 2 + (r.kind === 'combat' ? rng.range(-2, 2) : 0)) * CELL, z = (r.y + r.h / 2 + (r.kind === 'combat' ? rng.range(-2, 2) : 0)) * CELL;
      const s = new THREE.Mesh(shaftG, shaftM); s.position.set(x - 0.7, 3.4, z - 0.4); s.rotation.set(0.12, 0, -0.2); s.renderOrder = 5; this.group.add(s);
      this.light(x, 3, z, def.sun[0], 16, 9, 0);
    }
    // Petits débris au sol
    const rocks: THREE.Matrix4[] = [];
    for (let i = 0; i < 130; i++) { const x = rng.int(1, d.w - 2), y = rng.int(1, d.h - 2); if (d.tiles[y * d.w + x] === T.FLOOR && (d.tiles[y * d.w + x + 1] === T.WALL || d.tiles[(y - 1) * d.w + x] === T.WALL)) rocks.push(M((x + rng.range(0.1, 0.9)) * CELL, 0, (y + rng.range(0.1, 0.9)) * CELL, rng.range(0, 6), rng.range(0.7, 2.1))); }
    add(flatCache('decor', 'rock_07'), rocks);
    for (const [x, y, z, c, p, r, f] of d.lamps ?? []) { this.light(x, y, z, c, p, r, f ? 0.14 : 0.04); if (f) flames.push([x, y - f * 0.35, z, f]); }
    if (flames.length) this.flames = this.makeFlames(flames, def.flame);
    // Poussières en suspension, toujours autour du héros
    const N = 260, g = new THREE.BufferGeometry(); const p = new Float32Array(N * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uHero: U.uHero, col: { value: new THREE.Color(def.hazard === 'lava' ? 0xff7a30 : def.sun[0]) }, up: { value: def.hazard === 'lava' ? 0.09 : 0.012 } },
      vertexShader: `uniform float uTime,up; uniform vec3 uHero; varying float a; void main(){ vec3 s=vec3(22.,5.5,22.); vec3 q=position+vec3(sin(uTime*.1+position.y*30.)*.01,uTime*up,uTime*.004);
        vec3 w=(fract(q-uHero/s)-.5)*s+uHero; w.y=fract(q.y)*5.5; vec4 v=viewMatrix*vec4(w,1.); a=(.35+.65*sin(uTime*1.4+position.x*80.))*smoothstep(11.,6.,length(w.xz-uHero.xz)); gl_PointSize=(1.+position.z*2.2)*22./-v.z*1.6; gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(col*max(a,0.)*smoothstep(.5,.0,d)*.7,1.); }' });
    const pts = new THREE.Points(g, dm); pts.frustumCulled = false; this.group.add(pts); this.owned.push(g, dm);
    void wallM;
  }

  /** Une lampe sur pied, posée pendant la partie : chaque chantier du village en allume une. */
  lantern(x: number, z: number): void { const g = new THREE.Group(), m = prep(new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 })), a = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 6), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.34), m), c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.6), fog: false })); a.position.y = 0.85; b.position.y = 1.72; c.position.y = 1.88; c.scale.y = 1.5; g.add(a, b, c); this.owned.push(m, a.geometry, b.geometry, c.geometry, c.material as THREE.Material); g.position.set(x, 0, z); a.castShadow = true; this.group.add(g); this.light(x, 2, z, 0xffa850, 5, 5); }
  makeFlames(list: number[][], col: [number, number]): THREE.InstancedMesh {
    const g = new THREE.PlaneGeometry(1, 1.7); g.translate(0, 0.42, 0); const m = flameMat(col[0], col[1]); this.owned.push(g, m);
    const im = new THREE.InstancedMesh(g, m, list.length); const t = new THREE.Matrix4();
    list.forEach((f, i) => im.setMatrixAt(i, t.makeScale(f[3], f[3], f[3]).setPosition(f[0], f[1], f[2])));
    im.frustumCulled = false; im.renderOrder = 6; this.group.add(im); return im;
  }

  /** Dévoile la salle ou le couloir autour du héros. */
  reveal(x: number, z: number, dt: number): void {
    if (this.def.out) return;
    const { d } = this; const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL), c = cy * d.w + cx;
    if (c !== this.lastCell && cx >= 0 && cy >= 0 && cx < d.w && cy < d.h) {
      this.lastCell = c; const f = floodFill(d, cx, cy), r = d.roomAt[c];
      for (let i = 0; i < f.length; i++) if ((f[i] >= 0 && f[i] <= 6) || (r >= 0 && d.roomAt[i] === r)) {
        const ix = i % d.w, iy = (i / d.w) | 0;
        for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const j = (iy + v) * d.w + ix + u; if (ix + u >= 0 && ix + u < d.w && iy + v >= 0 && iy + v < d.h) this.seen[j] = 1; }
      }
    }
    let ch = false;
    for (let i = 0; i < this.vis.length; i++) if (this.seen[i] && this.vis[i] < 1) { this.vis[i] = Math.min(1, this.vis[i] + dt * 1.8); this.visBuf[i] = this.vis[i] * 255; ch = true; }
    if (ch) this.visTex.needsUpdate = true;
  }
  forceReveal(): void { this.lastCell = -1; }

  removeBlock(cell: number): THREE.Object3D | undefined { const o = this.blocks.get(cell); if (o) { this.group.remove(o); this.blocks.delete(cell); } return o; }

  dispose(): void {
    this.eng.before.delete(this.sift); this.eng.scene.remove(this.group); this.lights.forEach(l => this.eng.removeLight(l)); this.owned.forEach(o => o.dispose()); this.visTex.dispose();
  }
}

const flat = new Map<string, THREE.Object3D>();
export function flatCache(from: 'decor' | 'props', name: string): THREE.Object3D { const k = from + name; if (!flat.has(k)) flat.set(k, flatten(lib[from].get(name)!)); return flat.get(k)!; }

export function flameMat(a: number, b: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uVis: U.uVis, uVisSize: U.uVisSize, A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) } },
    vertexShader: `varying vec2 vUv; varying float s; varying vec3 o; void main(){ vUv=uv;
      #ifdef USE_INSTANCING
        mat4 m=modelMatrix*instanceMatrix;
      #else
        mat4 m=modelMatrix;
      #endif
      vec3 c=m[3].xyz; float k=length(m[0].xyz); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 w=c+r*position.x*k+vec3(0.,position.y*k,0.); s=c.x*3.1+c.z*1.7; o=c; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float s; varying vec3 o; uniform float uTime; uniform vec3 A,B; uniform sampler2D uVis; uniform vec2 uVisSize; ${NOISE}
      void main(){ vec2 p=vUv; float n=fbm(vec2(p.x*3.2+s,p.y*2.4-uTime*2.1+s)); p.x+=(n-.5)*.42*p.y; float w=.30*pow(max(1.-p.y,0.),.75)*smoothstep(0.,.12,p.y); float d=abs(p.x-.5);
      float f=smoothstep(w,w*.15,d+(n-.42)*.16*p.y*2.); f*=smoothstep(1.,.45,p.y+n*.25); vec3 c=mix(B*1.3,A*2.6,f*f)*f; float v=texture2D(uVis,o.xz/uVisSize).r; gl_FragColor=vec4(c*v,1.); }` });
}
function shaftMat(c: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uVis: U.uVis, uVisSize: U.uVisSize, C: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec3 n,v,w; varying vec2 u; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 n,v,w; varying vec2 u; uniform float uTime; uniform vec3 C; uniform sampler2D uVis; uniform vec2 uVisSize; ${NOISE} void main(){ float f=pow(abs(dot(normalize(n),normalize(v))),2.2); float k=smoothstep(0.,.5,u.y)*smoothstep(1.,.7,u.y); float m=.55+.6*vn(vec2(u.x*26.,uTime*.12))*vn(vec2(u.x*9.+uTime*.05,2.)); gl_FragColor=vec4(C*f*k*m*.15*texture2D(uVis,w.xz/uVisSize).r,1.); }` });
}
function crackMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uVis: U.uVis, uVisSize: U.uVisSize },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; uniform float uTime; uniform sampler2D uVis; uniform vec2 uVisSize; ${NOISE} void main(){ vec2 p=u*vec2(3.,5.); float a=abs(vn(p+fbm(p*2.)*1.5)-.5); float e=smoothstep(.055,.0,a)*smoothstep(.62,.2,length((u-.5)*vec2(1.2,1.)));
      float v=texture2D(uVis,w.xz/uVisSize).r; vec3 c=mix(vec3(0.),vec3(1.5,.6,.15)*(.5+.3*sin(uTime*2.)),smoothstep(.03,.0,a)*.8); gl_FragColor=vec4(c*v,e*.95); }` });
}
