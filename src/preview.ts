import * as THREE from 'three';
import { Engine } from './render/engine.ts'; import { loadAll, U } from './render/assets.ts'; import { World } from './render/world.ts'; import { Model } from './render/model.ts';
import { generate, CELL } from './core/dungeon.ts'; import { LEVELS } from './data/levels.ts';
const q = new URLSearchParams(location.search); const L = +(q.get('l') ?? 0);
const eng = new Engine(document.getElementById('c') as HTMLCanvasElement); eng.setQuality('haut'); eng.autoOn = false;
await loadAll(() => {}); const Z = await import('./story/zones.ts'), zid = q.get('z') as any, ch = +(q.get('ch') ?? 1), def = zid ? Z.defOf(zid, ch) : LEVELS[L]; const d = zid ? Z.ZONES[zid as 'pre'].make(+(q.get('s') ?? 7), ch) : generate(+(q.get('s') ?? 7), def.params);
const w = await World.build(eng, d, def, 7);
const kind = q.get('r') ?? 'spawn'; const r = d.rooms.find(o => o.kind === kind) ?? d.rooms[0];
const hero = q.has('x') ? new THREE.Vector3(+q.get('x')! * CELL, 0, +q.get('zz')! * CELL) : new THREE.Vector3((r.x + r.w / 2) * CELL, 0, (r.y + r.h / 2) * CELL + 1);
const looks = [{ char: 'Knight', right: 'sword_1handed', left: 'shield_square_color' }, { char: 'Mage', right: 'staff' }, { char: 'Rogue_Hooded', right: 'crossbow_1handed' }, { char: 'Skeleton_Warrior', right: 'Skeleton_Axe', left: 'Skeleton_Shield_Large_A' }, { char: 'Skeleton_Mage', right: 'Skeleton_Staff' }];
const ms = looks.map((l, i) => { const m = new Model({ scale: 0.82, head: 0.74, ...l }); m.root.position.copy(hero).add(new THREE.Vector3((i - 2) * 1.8, 0, -(i - 2) * 0.9)); m.root.rotation.y = 0.6; m.base(['2H_Melee_Idle', 'Idle', 'Idle', 'Idle_Combat', 'Running_A'][i]); eng.scene.add(m.root); return m; });
const D = +(q.get('d') ?? 17), P = +(q.get('p') ?? 0.82), Y = +(q.get('y') ?? 0.7);
(window as any).step = (n = 60) => { for (let i = 0; i < n; i++) { U.uTime.value += 1 / 60; w.reveal(hero.x, hero.z, 1 / 60); ms.forEach(m => m.update(1 / 60)); eng.updateLights(hero, 1 / 60); }
  U.uHero.value.copy(hero); eng.sun.position.copy(hero).add(new THREE.Vector3(-9, 20, 7)); eng.sun.target.position.copy(hero); eng.heroLight.position.copy(hero).add(new THREE.Vector3(0.6, 2.6, 0.8));
  eng.camera.position.set(hero.x + Math.sin(Y) * Math.cos(P) * D, 1 + Math.sin(P) * D, hero.z + Math.cos(Y) * Math.cos(P) * D); eng.camera.lookAt(hero.x, 1, hero.z);
  const t = performance.now(); eng.render(1 / 60, 1 / 60); const gl = eng.renderer.getContext(); gl.finish(); return { ms: performance.now() - t, calls: eng.renderer.info.render.calls, tris: eng.renderer.info.render.triangles, gpu: gl.getParameter((gl.getExtension('WEBGL_debug_renderer_info') as any).UNMASKED_RENDERER_WEBGL) }; };
(window as any).ready = true;
