/** Flaques au sol : eau et huile, avec leurs trois états (foudre, glace, feu). */
import * as THREE from 'three';
import { U } from './assets.ts';

const PLANE = new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2);
export type PoolMat = THREE.ShaderMaterial & { uniforms: { K: { value: number }; Z: { value: number }; I: { value: number }; F: { value: number }; A: { value: number }; D: { value: number } } };
export function poolMesh(r: number, oil: boolean): THREE.Mesh<THREE.BufferGeometry, PoolMat> {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    uniforms: { K: { value: oil ? 1 : 0 }, Z: { value: 0 }, I: { value: 0 }, F: { value: 0 }, A: { value: 1 }, D: { value: 0 }, S: { value: Math.random() * 40 }, uTime: U.uTime, uVis: U.uVis, uVisSize: U.uVisSize },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=position.xz*1.0; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; uniform float K,Z,I,F,A,D,S,uTime; uniform sampler2D uVis; uniform vec2 uVisSize;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.55+n(p*2.1+3.7)*.3+n(p*4.3+9.1)*.15; }
      void main(){ float r=length(u)+(fb(u*1.7+S)-.5)*.75; float b=smoothstep(1.,.93,r); if(b<.01) discard; float rim=smoothstep(.78,.98,r)*b; vec2 q=w.xz; float t=uTime;
        float e=.02; vec2 fl=vec2(t*.22,t*.13); float a0=fb(q*2.2+fl)+fb(q*3.1-fl*1.3); vec2 g=vec2(fb((q+vec2(e,0))*2.2+fl)+fb((q+vec2(e,0))*3.1-fl*1.3)-a0, fb((q+vec2(0,e))*2.2+fl)+fb((q+vec2(0,e))*3.1-fl*1.3)-a0)/e; float amp=mix(.3,.07,K)*(1.-I);
        vec3 N=normalize(vec3(-g.x*amp,1.,-g.y*amp)); vec3 V=normalize(cameraPosition-w); vec3 H=normalize(V+normalize(vec3(-.35,.8,-.5))); float sp=pow(max(dot(N,H),0.),mix(110.,60.,K)); float fr=pow(1.-max(dot(N,V),0.),3.);
        vec3 wat=mix(vec3(.012,.05,.075),vec3(.04,.14,.18),fr)+vec3(.5,.7,.8)*sp*.55+vec3(.10,.2,.24)*rim*.5; float irid=fb(q*1.3+N.xz*1.6+t*.04)*9.; vec3 oil=vec3(.012,.010,.014)+(.5+.5*cos(irid+vec3(0.,2.1,4.2)))*vec3(.10,.07,.11)*(.35+fr*1.4)+vec3(.9,.8,.6)*sp*.12;
        vec3 c=mix(wat,oil,K); float o=mix(.72,.93,K);
        if(I>0.){ vec2 p=q*1.6; float cr=min(abs(fb(p)-.5),abs(fb(p*1.7+5.)-.5)); vec3 ice=mix(vec3(.09,.19,.26),vec3(.20,.34,.42),fb(q*3.))+smoothstep(.02,.0,cr)*.22+vec3(.6,.8,.9)*sp*.35; c=mix(c,ice,I); o=mix(o,.88,I); }
        if(Z>0.){ float k=floor(t*16.); float l=0.; for(int i=0;i<3;i++){ float f=float(i); l+=smoothstep(.045,.0,abs(fb(q*(1.5+f*.5)+k*1.7+f*7.)-.5)); } c+=vec3(.45,.8,1.6)*(l*.6+.05)*Z*(.6+.4*h(vec2(k,2.))); o=max(o,min(1.,l)*Z); }
        if(D>0.){ c=mix(c,vec3(.014,.011,.010),D); o=mix(o,.8*(1.-smoothstep(.5,1.,r)),D); }
        if(F>0.){ float f=fb(q*2.4+vec2(t*.4,t*2.1))+fb(q*4.6+vec2(-t*.7,t*2.9))*.5; float s=smoothstep(.55,1.05,f+.25*(1.-r)); c=mix(c,mix(vec3(.7,.12,.02),vec3(1.5,.68,.14),s),F*(.35+.65*s)); o=mix(o,1.,F*.6); }
        float v=texture2D(uVis,w.xz/uVisSize).r; gl_FragColor=vec4(c,o*b*A*v); }` }) as PoolMat;
  const o = new THREE.Mesh(PLANE, m); o.scale.setScalar(r); o.position.y = 0.035; o.renderOrder = 2; return o;
}
