/** Étoiles d'impact et traits de coupe façon animé : un seul appel de dessin pour tous. */
import * as THREE from 'three';

const N = 28;
export function impactMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iPos; attribute vec4 iA; attribute vec4 iB; varying vec2 q; varying vec4 A; varying vec3 C;
      void main(){ q=position.xy*2.; A=iA; C=iB.rgb; vec4 v=viewMatrix*vec4(iPos,1.); float k=iA.x; float s=iA.y; float a=iA.z; vec2 p=q;
        if(iA.w>.5) p*=vec2(s*(.55+.75*min(1.,k*5.)),.16*s*(1.-k)); else p*=s*(.45+.75*(1.-pow(1.-k,4.)));
        v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*p; v.z+=.6; gl_Position=k>=1.?vec4(2.,2.,2.,1.):projectionMatrix*v; }`,
    fragmentShader: `varying vec2 q; varying vec4 A; varying vec3 C;
      void main(){ float k=A.x,f; if(A.w>.5){ float t=1.-q.x*q.x; f=smoothstep(1.,.0,abs(q.y)/max(t,.001))*step(0.,t); gl_FragColor=vec4(mix(C,vec3(1.),f)*f*1.7,1.); return; }
        float r=length(q),a=atan(q.y,q.x); float ray=pow(abs(cos(a*2.)),18.)+.55*pow(abs(cos(a*2.+.785)),26.)+.3*pow(abs(sin(a*5.+A.z*7.)),14.);
        float R=.16+.84*ray; float hole=smoothstep(k*1.05-.25,k*1.05,r); f=smoothstep(R,R*.35,r)*hole*(1.-k*k); gl_FragColor=vec4(mix(C,vec3(1.),smoothstep(.55,.0,r))*f*1.9,1.); }` });
}
export class Impacts {
  mesh: THREE.Mesh; private g = new THREE.InstancedBufferGeometry(); private p = new Float32Array(N * 3); private a = new Float32Array(N * 4); private b = new Float32Array(N * 4); private life = new Float32Array(N); private i = 0; private live = 0;
  constructor(scene: THREE.Scene) {
    const q = new THREE.PlaneGeometry(1, 1); this.g.index = q.index; this.g.setAttribute('position', q.getAttribute('position')); for (let i = 0; i < N; i++) this.a[i * 4] = 1;
    for (const [n, d, s] of [['iPos', this.p, 3], ['iA', this.a, 4], ['iB', this.b, 4]] as const) { const t = new THREE.InstancedBufferAttribute(d, s); t.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(n, t); }
    this.g.instanceCount = N; this.mesh = new THREE.Mesh(this.g, impactMat()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false; scene.add(this.mesh);
  }
  private put(x: number, y: number, z: number, size: number, rot: number, cut: number, color: number, life: number): void {
    const i = this.i = (this.i + 1) % N, c = new THREE.Color(color); this.p.set([x, y, z], i * 3); this.a.set([0, size, rot, cut], i * 4); this.b.set([c.r, c.g, c.b, 1], i * 4); this.life[i] = life; this.live = Math.max(this.live, life); this.mesh.visible = true; for (const n of ['iPos', 'iB']) this.g.getAttribute(n).needsUpdate = true;
  }
  star(x: number, y: number, z: number, size: number, color: number, life = 0.2): void { this.put(x, y, z, size, Math.random() * 1.57, 0, color, life); }
  cut(x: number, y: number, z: number, len: number, color: number, rot = (Math.random() - 0.5) * 2.4, life = 0.24): void { this.put(x, y, z, len, rot, 1, color, life); }
  /** `dt` en temps réel : l'étoile vit même pendant l'arrêt sur image. */
  update(dt: number): void { if (this.live <= 0) { this.mesh.visible = false; return; } this.live -= dt; for (let i = 0; i < N; i++) if (this.a[i * 4] < 1) this.a[i * 4] = Math.min(1, this.a[i * 4] + dt / this.life[i]); this.g.getAttribute('iA').needsUpdate = true; }
  dispose(): void { this.mesh.removeFromParent(); this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
