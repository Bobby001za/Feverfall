// The 3D dream: sky, floating realms, models, camera and dice. It knows how things look, not what the rules are.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { HEROES, PLACES } from './data.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h), TAU = Math.PI * 2;
export const ease = { out: t => 1 - (1 - t) ** 3, in: t => t ** 3, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };
function rng(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ look
const steps = new THREE.DataTexture(new Uint8Array([70, 70, 150, 150, 235, 255]), 6, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
const RIM = `totalEmissiveRadiance += vec3(.34,.22,.95) * smoothstep(.55, .8, pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6)) * .34;`;
function ink(m, glow) {
  m.onBeforeCompile = s => {
    if (glow) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', RIM + '\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, vColor.rgb * 1.25, vGlow); diffuseColor.rgb *= 1. - vGlow;'); }
    else s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', RIM);
  }; m.customProgramCacheKey = () => 'ink' + !!glow; return m;
}
const toonMat = ink(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps }), true);
const flashMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const iceMat = new THREE.MeshToonMaterial({ color: '#8fe8ff', gradientMap: steps, emissive: '#2f8fd0', emissiveIntensity: .7 });
const lineU = { uW: { value: .0026 }, uInk: { value: C('#120820') } };
const lineMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: lineU, vertexShader: `attribute vec3 aSmooth; uniform float uW; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vec3 n = normalize(normalMatrix * aSmooth); p.xyz += n * uW * clamp(-p.z, 4., 40.); gl_Position = projectionMatrix * p; }`, fragmentShader: `uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk,1.); }` });

function smoothNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = map.get(k) || map.set(k, [0, 0, 0]).get(k); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = map.get(key(i)), l = Math.hypot(...a) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  g.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3)); return g;
}
/** Give a plain geometry the attributes our cartoon material needs. */
export function paint(g, color, glow = 0) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, c = C(color), col = new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); return smoothNormals(g);
}

// ------------------------------------------------------------------ models
const LIB = {};
export async function loadModels(names, tick) {
  const L = new GLTFLoader(); let done = 0;
  await Promise.all(names.map(async n => {
    const { scene } = await L.loadAsync(`assets/models/${n}.glb`); scene.updateMatrixWorld(true); const by = {};
    scene.traverse(o => {
      if (!o.isMesh) return; const node = o.parent.name && o.parent.name !== n && o.parent.type === 'Group' && o.parent !== scene ? o.parent : o; const nm = (node.name || 'body').replace(/_\d+$/, ''), g = o.geometry.clone();
      const a = paint(g, '#' + o.material.color.getHexString(), /^g_/.test(o.material.name) ? 1 : 0); (by[nm] ||= { gs: [], pos: node.getWorldPosition(V()) }).gs.push(a);
    });
    LIB[n] = Object.entries(by).map(([name, b]) => { const geo = smoothNormals(b.gs.length > 1 ? mergeGeometries(b.gs) : b.gs[0]); geo.computeBoundingSphere(); return { name, geo, pos: b.pos }; }); tick?.(++done / names.length);
  }));
}
export function make(name, scale = 1, { line = true, shadow = true } = {}) {
  const g = new THREE.Group(); g.parts = {}; g.kind = name; g.seed = Math.random() * 9;
  for (const p of LIB[name]) { const m = new THREE.Mesh(p.geo, toonMat); m.castShadow = shadow; m.receiveShadow = shadow; m.position.copy(p.pos); m.home = p.pos; if (line) { const l = new THREE.Mesh(p.geo, lineMat); l.isLine2 = true; l.raycast = () => {}; m.add(l); } g.parts[p.name] = m; g.add(m); }
  g.scale.setScalar(scale); g.base = scale; return g;
}
export function setMat(g, which, ms = 0) { const m = { flash: flashMat, ice: iceMat, toon: toonMat }[which]; g.traverse(o => { if (o.isMesh && !o.isLine2 && (o.material === toonMat || o.material === flashMat || o.material === iceMat)) o.material = m; }); if (ms) setTimeout(() => setMat(g, 'toon'), ms); }
/** Many still models in one draw call. */
function bake(list) {
  const gs = []; for (const [n, x, y, z, ry, s] of list) for (const p of LIB[n]) { const g = p.geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z).add(p.pos.clone().multiplyScalar(s).applyAxisAngle(V(0, 1, 0), ry)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s))); g.attributes.aSmooth.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().makeRotationY(ry))); gs.push(g); }
  return solid(mergeGeometries(gs));
}
export function solid(geo) { const m = new THREE.Mesh(geo, toonMat); m.castShadow = m.receiveShadow = true; const l = new THREE.Mesh(geo, lineMat); l.isLine2 = true; m.add(l); return m; }
/** Small acting: limbs swing, wings flap, flames flicker. */
export function act(g, t, walk = 0) {
  const p = g.parts, s = t + g.seed, w = walk ? 9 : 2.2, a = walk ? .75 : .09;
  if (p.legL) p.legL.rotation.x = walk ? Math.sin(s * w) * .8 : 0; if (p.legR) p.legR.rotation.x = walk ? -Math.sin(s * w) * .8 : 0; if (p.legL2) p.legL2.rotation.x = -(walk ? Math.sin(s * w) * .7 : 0); if (p.legR2) p.legR2.rotation.x = walk ? Math.sin(s * w) * .7 : 0;
  if (p.armL) p.armL.rotation.x = -Math.sin(s * w) * a; if (p.armR) p.armR.rotation.x = Math.sin(s * w) * a; if (p.head) { p.head.rotation.z = Math.sin(s * 1.7) * .06; p.head.position.y = p.head.home.y + Math.sin(s * 2.2) * .012; }
  if (p.wingL) { const f = Math.sin(s * (g.kind === 'dragon' ? 4 : g.kind === 'gargoyle' ? .8 : 13)) * (g.kind === 'gargoyle' ? .12 : .6); p.wingL.rotation.z = f; p.wingR.rotation.z = -f; }
  if (p.flame) p.flame.scale.set(1 + Math.sin(s * 11) * .07, 1 + Math.sin(s * 8.3) * .14, 1 + Math.cos(s * 9) * .07); if (p.float) { p.float.position.y = p.float.home.y + Math.sin(s * 1.3) * .09; p.float.rotation.y = Math.sin(s * .6) * .5; }
  if (p.bell) p.bell.rotation.x = Math.sin(s * 1.6) * .18; if (p.flag) p.flag.rotation.y = Math.sin(s * 3) * .35; if (p.cape) p.cape.rotation.x = .08 + Math.sin(s * (walk ? 7 : 2)) * .07; if (p.hat) p.hat.rotation.z = Math.sin(s * 2.4) * .12; if (p.neck) p.neck.rotation.x = Math.sin(s * 1.5) * .06; if (p.bird) p.bird.position.y = p.bird.home.y + Math.max(0, Math.sin(s * 3)) * .02;
  if (p.arm) p.arm.rotation.x = Math.sin(s * 1.2) * .03; for (const k in p) if (k.startsWith('spin')) p[k].rotation.x = walk ? s * 5 : 0;
}

// ------------------------------------------------------------------ sky
const SKY = { violet: ['#0a0428', '#4417b8', '#9a5cff'], red: ['#1d0310', '#8f1030', '#ff5a3c'], cyan: ['#04122e', '#0f55a8', '#63e0ff'], gold: ['#22103a', '#a4511a', '#ffd766'], grey: ['#151326', '#4c4870', '#a9a3cc'], blue: ['#040a30', '#1f3fd0', '#7db4ff'], pink: ['#1a0634', '#a01a92', '#ff8fd2'] };
const skyU = { uT: { value: 0 }, a: { value: C(SKY.violet[0]) }, b: { value: C(SKY.violet[1]) }, c: { value: C(SKY.violet[2]) }, uM: { value: V(-.42, .3, -.86).normalize() } };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `
varying vec3 d; uniform float uT; uniform vec3 a,b,c,uM;
float h(vec3 p){ p = fract(p*vec3(.3183,.3679,.2915)+vec3(.1,.37,.71)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f(vec3 p){ float s=0.,k=.5; for(int i=0;i<4;i++){ s+=k*n(p); p=p*2.1+3.1; k*=.5; } return s; }
void main(){ vec3 v=normalize(d); vec3 p=v*vec3(2.2,4.2,2.2); p.xz+=uT*.012; float w=f(p+f(p*1.3+uT*.02)*1.4);
 float q=floor(w*11.+.5)/11.; float k=mix(w,q,.6); vec3 col=mix(a,b,smoothstep(.3,.56,k)); col=mix(col,c,smoothstep(.56,.8,k)*.8);
 vec3 g=floor(v*70.); float st=step(.9935,h(g)); vec3 fp=fract(v*70.)-.5; col+=st*smoothstep(.34,.0,length(fp))*(.6+.4*sin(uT*2.+h(g+3.)*40.))*vec3(1.,.95,.85)*(1.-smoothstep(.5,.62,k));
 float m=dot(v,uM); float r=acos(clamp(m,-1.,1.)); col+=mix(c,vec3(1.,.95,.8),.4)*.5*exp(-r*7.); float disc=smoothstep(.152,.148,r); vec3 mc=mix(vec3(1.,.96,.85),vec3(.84,.77,.92),smoothstep(.52,.56,n(v*26.))); col=mix(col,mc,disc);
 gl_FragColor=vec4(col,1.); }` });

// ------------------------------------------------------------------ realms
const REALM = {
  knight: { top: '#3aa680', dark: '#2a8069', lite: '#5fc99b', path: '#8d93c4', rock: '#3b3f78', rim: '#2f8f70', trees: [['pine', 1.05], ['pine', .8], ['rocks', .9], ['pine', 1.25], ['torch', .9]] },
  wizard: { top: '#57ad48', dark: '#3f8c3c', lite: '#86cf55', path: '#cdb27a', rock: '#6a4a3a', rim: '#3f9340', trees: [['roundtree', 1], ['shroom', .8], ['roundtree', 1.3], ['rocks', .8], ['shroom', .55]] },
  scholar: { top: '#6a5a68', dark: '#54475a', lite: '#806c72', path: '#a99aa2', rock: '#463a52', rim: '#b4512c', trees: [['autumntree', 1], ['lamp', 1], ['autumntree', 1.25], ['grave', .8], ['lamp', .9]] },
  hollow: { top: '#4d3a80', dark: '#3b2b69', lite: '#654d9e', path: '#8f80b4', rock: '#2c2150', rim: '#5f3fb0', trees: [['deadtree', 1], ['grave', .9], ['deadtree', 1.25], ['torch', 1], ['shroom', .7]] },
};
export const SPOT = { keep: [0, -1.55], farm: [-2.55, .45], camp: [0, 2.15], well: [2.55, .45] };
const RAD = 4.35, edge = a => RAD * (1 + .045 * Math.sin(a * 3 + 1) + .035 * Math.sin(a * 7) + .02 * Math.sin(a * 13));
function groundTex(R, seed) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(seed), u = v => (v / (RAD * 1.12) * .5 + .5) * S, k = S / (RAD * 2.24);
  x.fillStyle = R.top; x.fillRect(0, 0, S, S); const blob = (cx, cy, rad, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, q = rad * (.75 + r() * .4); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q * .8); } x.fill(); };
  for (let i = 0; i < 26; i++) blob(r() * S, r() * S, 30 + r() * 80, i % 2 ? R.dark : R.lite);
  const stone = (a, b, n, w) => { for (let i = 0; i < n; i++) for (let j = -1; j <= 1; j++) { const t = (i + (j & 1) * .5) / n, px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, X = u(px + nx * j * w), Y = u(py + ny * j * w); x.save(); x.translate(X, Y); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() - .5) * .25); const sw = k * .15 * (.8 + r() * .4), sh = k * w * .44; x.fillStyle = '#170b28'; x.beginPath(); x.roundRect(-sw - 3, -sh - 3, sw * 2 + 6, sh * 2 + 6, 9); x.fill(); x.fillStyle = R.path; x.globalAlpha = .8 + r() * .2; x.beginPath(); x.roundRect(-sw, -sh, sw * 2, sh * 2, 7); x.fill(); x.globalAlpha = .35; x.fillStyle = '#fff'; x.fillRect(-sw + 4, -sh + 3, sw * 1.1, 3); x.restore(); } };
  stone([0, -.6], [0, 4.3], 14, .24); stone([0, .45], [-2.4, .45], 7, .22); stone([0, .45], [2.4, .45], 7, .22);
  x.strokeStyle = '#170b28'; x.lineCap = 'round'; for (let i = 0; i < 150; i++) { const X = r() * S, Y = r() * S; x.globalAlpha = .5; x.lineWidth = 2.6; x.beginPath(); for (const d of [-7, 0, 7]) { x.moveTo(X + d * .5, Y); x.lineTo(X + d * 1.3, Y - 9 - r() * 7); } x.stroke(); } x.globalAlpha = 1;
  for (let i = 0; i < 60; i++) { x.fillStyle = ['#fff3c9', R.lite, '#c9a6ff'][i % 3]; x.beginPath(); x.arc(r() * S, r() * S, 3 + r() * 3, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function island(hero, seed) {
  const R = REALM[hero], g = new THREE.Group(), r = rng(seed * 77 + 5), N = 72;
  { const p = [0, 0, 0], uv = [.5, .5], ix = []; for (let ring = 1; ring <= 6; ring++) for (let i = 0; i < N; i++) { const a = i / N * TAU, q = edge(a) * ring / 6; p.push(Math.cos(a) * q, ring === 6 ? -.07 : 0, Math.sin(a) * q); uv.push(Math.cos(a) * q / (RAD * 2.24) + .5, .5 - Math.sin(a) * q / (RAD * 2.24)); }
    for (let i = 0; i < N; i++) ix.push(0, 1 + (i + 1) % N, 1 + i); for (let k = 0; k < 5; k++) for (let i = 0; i < N; i++) { const a = 1 + k * N + i, b = 1 + k * N + (i + 1) % N; ix.push(a, b, a + N, b, b + N, a + N); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, new THREE.MeshToonMaterial({ map: groundTex(R, seed + 3), gradientMap: steps })); m.receiveShadow = true; g.add(m); }
  { const parts = [], ring = (rows, col, sharp) => { const p = []; for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) { const P = (kk, ii) => rows[kk](ii % N / N * TAU, ii % N); const a = P(k, i), b = P(k, i + 1), c = P(k + 1, i), d = P(k + 1, i + 1); p.push(...a, ...b, ...c, ...b, ...d, ...c); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); parts.push(paint(q, col)); };
    const at = (f, y) => (a, i) => [Math.cos(a) * edge(a) * f, typeof y === 'function' ? y(a, i) : y, Math.sin(a) * edge(a) * f], drip = Array.from({ length: N }, (_, i) => -.35 - .32 * Math.abs(Math.sin(i * .9)) - r() * .16), jag = Array.from({ length: N }, () => .86 + r() * .22);
    ring([at(1, -.07), at(1.035, -.16), at(1.03, (a, i) => drip[i]), at(.97, (a, i) => drip[i] - .02)], R.rim);
    ring([at(.99, -.2), (a, i) => { const j = jag[(i >> 2) * 2]; return at(.9 * j, -1.1)(a, i); }, (a, i) => { const j = jag[(i >> 3) * 3 % N]; return at(.62 * j, -2.2)(a, i); }, (a, i) => at(.3 * jag[(i >> 3) * 5 % N], -3.4)(a, i), at(.02, -4.5)], R.rock); const s = solid(mergeGeometries(parts)); s.castShadow = false; g.add(s); }
  const list = []; for (let i = 0; i < 17; i++) { const a = -Math.PI / 2 + (i / 16 - .5) * TAU * .8, [n, s] = R.trees[i % R.trees.length], q = edge(a) * (.86 + r() * .06), x = Math.cos(a) * q, z = Math.sin(a) * q; if (Math.abs(x) < 1.3 && z < 0 && /tree|pine/.test(n)) continue; list.push([n, x, -.02, z, r() * TAU, s * .62 * (.85 + r() * .3)]); }
  g.add(bake(list)); if (hero === 'scholar') { const f = make('fountain', .55); f.position.set(-1.35, 0, 1.75); g.add(f); } return g;
}

// ------------------------------------------------------------------ the stage
export class World {
  constructor(canvas) {
    const lowPref = localStorage.getItem('ff-quality'); this.phone = matchMedia('(pointer:coarse)').matches; this.high = lowPref ? lowPref === 'high' : !this.phone || (navigator.deviceMemory || 4) >= 4;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .5, 260); this.t = 0; this.tweens = new Set(); this.live = new Set(); this.shakeK = 0;
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), skyMat), new THREE.HemisphereLight('#a79bff', '#40206e', 1.5));
    const sun = this.sun = new THREE.DirectionalLight('#fff0dc', 2.5); sun.position.set(-9, 20, 10); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 2, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; this.scene.add(sun, sun.target);
    this.spark = new THREE.PointLight('#ff9a3c', 0, 14, 1.6); this.scene.add(this.spark); this.look = { th: 0, ph: .82, d: 30, ox: 0, oy: 0, at: V() }; this.goal = { ...this.look, at: V() }; this.orbit = 0; this.board = new THREE.Group(); this.scene.add(this.board);
    const debris = []; const q = rng(4); for (let i = 0; i < 26; i++) { const a = q() * TAU, d = 17 + q() * 26; debris.push(['rocks', Math.cos(a) * d, -7 + q() * 9, Math.sin(a) * d, q() * 6, .8 + q() * 3]); } this.debris = debris;
    this.setQuality(this.high); addEventListener('resize', () => this.size()); this.input(canvas); this.last = performance.now(); this.loop = this.loop.bind(this); r.setAnimationLoop(this.loop);
  }
  setQuality(high) { this.high = high; try { localStorage.setItem('ff-quality', high ? 'high' : 'low'); } catch {} const s = high ? 2048 : 1024; this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.r.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1.25)); this.comp?.dispose(); this.comp = null; if (high) { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(this.r, t); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, .9)); this.comp.addPass(new OutputPass()); } this.size(); }
  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.comp?.setPixelRatio(this.r.getPixelRatio()); this.comp?.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.seats && !this.orbit) this.focus(this.focused ?? -1, true); }
  // --- board
  build(players, me) {
    this.clear(); const n = this.n = players.length; this.me = me; this.D = n === 2 ? 7.5 : n === 3 ? 8.3 : 9.1; this.seats = players.map((p, i) => {
      const rel = (i - me + n) % n, a = Math.PI / 2 + rel / n * TAU, g = new THREE.Group(); g.position.set(Math.cos(a) * this.D, 0, Math.sin(a) * this.D); g.rotation.y = -Math.PI / 2 - a; g.add(island(p.hero, i + 1)); this.board.add(g);
      const s = { g, a, hero: p.hero, places: {}, defs: {}, fires: {} }; for (const k of PLACES) this.setPlace(s, k, p.places[k].hp > 0); const h = s.avatar = make(p.hero === 'x' ? '' : HEROES[p.hero].model, .72); h.position.set(1.15, 0, -.15); h.rotation.y = 0; g.add(h); this.live.add(h);
      const b = make('bridge', 1); b.scale.set(1, 1, (this.D - RAD - 1.9) / 2.2); b.position.set(Math.cos(a) * (this.D - RAD + 1.95) / 2, -.12, Math.sin(a) * (this.D - RAD + 1.95) / 2); b.rotation.y = -Math.PI / 2 - a; this.board.add(b); return s;
    });
    const hub = new THREE.Group(), top = paint(new THREE.CylinderGeometry(2.1, 2.0, .34, 24), '#5a5677'), un = paint(new THREE.ConeGeometry(1.95, 2.6, 12).rotateX(Math.PI).translate(0, -1.4, 0), '#3b3468'), ring = paint(new THREE.TorusGeometry(1.62, .06, 6, 40).rotateX(Math.PI / 2).translate(0, .18, 0), '#a06bff', 1), rn = []; for (let i = 0; i < 8; i++) rn.push(paint(new THREE.BoxGeometry(.07, .03, .3).translate(0, .18, 1.86).rotateY(i / 8 * TAU), '#7df3ff', 1)); hub.add(solid(mergeGeometries([top, un, ring, ...rn]))); this.board.add(hub);
    const d = this.door = make('door', .95); d.position.set(0, .15, -.95); this.board.add(d); this.board.add(bake(this.debris)); this.dice ||= [this.die(), this.die()]; this.dice.forEach((x, i) => { x.visible = true; x.position.set(i ? .85 : -.85, .9, .6); this.board.add(x); });
    this.focus(-1, true);
  }
  clear() { for (const c of [...this.board.children]) this.board.remove(c); this.live.clear(); this.tweens.clear(); this.seats = null; }
  setPlace(s, k, up) {
    const old = s.places[k]; if (old) { s.g.remove(old); this.live.delete(old); } const [x, z] = SPOT[k], m = make(up ? (k === 'keep' ? HEROES[s.hero].keep : k) : 'rubble', k === 'keep' ? (up ? .66 : 1.5) : 1.02); m.position.set(x, 0, z); m.up = up; s.places[k] = m; s.g.add(m); this.live.add(m); return m;
  }
  placePos(p, k, y = 0) { const s = this.seats[p], [x, z] = SPOT[k]; return s.g.localToWorld(V(x, y, z)); }
  /** Where the i-th defence stands around a place. */
  defSlot(k, i) { const [x, z] = SPOT[k], order = [0, 1, -1, 2, -2, 3, -3], o = order[i % 7], base = k === 'keep' ? 1.75 : 1.32, side = k === 'farm' ? -.35 : k === 'well' ? .35 : 0, a = Math.PI / 2 + side + o * (k === 'keep' ? .5 : .62); return [x + Math.cos(a) * base * (k === 'keep' ? 1.1 : 1), z + Math.sin(a) * base * .95, a]; }
  // --- dice
  die() {
    const g = new THREE.IcosahedronGeometry(.8, 0), c = document.createElement('canvas'); c.width = 1280; c.height = 1024; const x = c.getContext('2d'), uv = []; x.fillStyle = '#6a3fd1'; x.fillRect(0, 0, 1280, 1024); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 20; i++) { const cx = i % 5 * 256 + 128, cy = (i / 5 | 0) * 256 + 128; x.strokeStyle = '#140b22'; x.lineWidth = 14; x.beginPath(); x.moveTo(cx, cy - 112); x.lineTo(cx - 112, cy + 82); x.lineTo(cx + 112, cy + 82); x.closePath(); x.fillStyle = i === 19 ? '#ffcf4a' : i % 2 ? '#7a4be6' : '#6a3fd1'; x.fill(); x.stroke(); x.fillStyle = i === 19 ? '#4a1030' : '#fff6d8'; x.font = `800 ${i > 8 ? 116 : 136}px "Grenze Gotisch", serif`; x.fillText(i + 1, cx, cy + 22); if (i === 5 || i === 8) x.fillRect(cx - 22, cy + 62, 44, 6); uv.push(cx / 1280, 1 - (cy - 112) / 1024, (cx - 112) / 1280, 1 - (cy + 82) / 1024, (cx + 112) / 1280, 1 - (cy + 82) / 1024); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); smoothNormals(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })); m.castShadow = true; const l = new THREE.Mesh(g, lineMat); l.isLine2 = true; m.add(l); return m;
  }
  dieQuat(d, face) { const p = d.geometry.attributes.position, i = (face - 1) * 3, a = V().fromBufferAttribute(p, i), b = V().fromBufferAttribute(p, i + 1), c = V().fromBufferAttribute(p, i + 2), m = a.clone().add(b).add(c).divideScalar(3), z = m.clone().normalize(), y = a.clone().sub(m).normalize(), x = V().crossVectors(y, z), local = new THREE.Matrix4().makeBasis(x, y, z); const w = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)).makeRotationFromQuaternion(this.cam.quaternion); return new THREE.Quaternion().setFromRotationMatrix(w.multiply(local.invert())); }
  async throwDice([a, b]) {
    const from = V(0, 5.5, 7); await Promise.all(this.dice.map((d, i) => { const end = V(i ? .9 : -.9, 1, .75), q = this.dieQuat(d, i ? b : a), ax = V(Math.random() - .5, Math.random(), Math.random() - .5).normalize(); d.visible = true; return this.tween(1.15 + i * .12, k => { const b1 = k < .55 ? k / .55 : k < .8 ? (k - .55) / .25 : (k - .8) / .2, h = k < .55 ? (1 - b1 * b1) * 5 : k < .8 ? 4 * b1 * (1 - b1) * 1.1 : 4 * b1 * (1 - b1) * .3; d.position.lerpVectors(from, end, ease.out(Math.min(1, k * 1.15))); d.position.y = end.y + h; d.quaternion.copy(q); d.rotateOnWorldAxis(ax, (1 - ease.out(k)) * 22); }, ease.lin); }));
  }
  // --- camera
  /** The part of the window the panels leave free: [left, top, right, bottom]. */
  free() { const w = innerWidth, h = innerHeight, tall = w / h < .8; if (tall) return [-14, this.n > 2 ? 190 : 176, w + 14, h - (this.n > 2 ? 268 : 212)]; if (h < 521) return [150, 14, w - 120, h - 96]; return [w > 1100 ? 120 : 30, 34, w - (w > 1100 ? 120 : 30), h - 176]; }
  /** Point the camera so the given places fill the free part of the window. */
  frame(pts, th, ph) {
    const w = innerWidth, h = innerHeight, [l, t, r, b] = this.free(), at = V(); pts.forEach(p => at.add(p)); at.divideScalar(pts.length); const f = h / 2 / Math.tan(this.cam.fov * Math.PI / 360), back = V(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)), right = V(Math.cos(th), 0, -Math.sin(th)), up = V().crossVectors(back, right);
    const box = d => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = p.clone().sub(at), z = Math.max(1, d - q.dot(back)), x = q.dot(right) * f / z, y = -q.dot(up) * f / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
    let lo = 9, hi = 90; for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, q = box(d); if (q[2] - q[0] > r - l || q[3] - q[1] > b - t) lo = d; else hi = d; } const q = box(hi); Object.assign(this.goal, { th, ph, d: hi, ox: (l + r) / 2 - w / 2 - (q[0] + q[2]) / 2, oy: (t + b) / 2 - h / 2 - (q[1] + q[3]) / 2 }); this.goal.at.copy(at);
  }
  /** Lean in on some places while something happens there. rest() goes back to the view the player had. */
  peek(list) {
    clearTimeout(this.restT); if (!this.seats) return; if (!this.saved) this.saved = { ...this.goal, at: this.goal.at.clone() }; const pts = [], r = innerWidth / innerHeight < .8 ? 2.3 : 3.1; for (const [p, k] of list) { const c = this.placePos(p, k, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pts.push(V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r)); } pts.push(c.setY(k === 'keep' ? 4 : 2.8)); }
    this.frame(pts, this.saved.th, Math.min(this.saved.ph, .68)); this.goal.d = Math.min(this.goal.d, this.saved.d);
  }
  rest(ms = 0) { clearTimeout(this.restT); this.restT = setTimeout(() => { if (this.saved) { Object.assign(this.goal, this.saved); this.saved = null; } }, ms); }
  focus(p = -1, snap) {
    clearTimeout(this.restT); this.saved = null; this.focused = p; if (!this.seats) return; const tall = innerWidth / innerHeight < .8, n = this.n, pts = []; this.seats.forEach((s, i) => { if (p >= 0 && p !== i) return; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; pts.push(V(s.g.position.x + Math.cos(a) * RAD * .98, 0, s.g.position.z + Math.sin(a) * RAD * .98)); } pts.push(this.placePos(i, 'keep', 3)); });
    if (p >= 0) this.frame(pts, tall ? .2 : .35, .72); else this.frame(pts, tall ? (n === 2 ? .24 : n === 3 ? .3 : .62) : n === 2 ? .82 : n === 3 ? .3 : .5, tall ? (n === 2 ? .8 : 1.02) : n === 2 ? .6 : .7);
    if (snap) { const { at, ...g } = this.goal; Object.assign(this.look, g); this.look.at.copy(at); }
  }
  input(el) {
    const pts = new Map(); let moved = 0, pinch = 0; el.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / d); pinch = d; } else if (moved > 6) { this.goal.th -= dx * .005; this.goal.ph = Math.min(1.25, Math.max(.25, this.goal.ph - dy * .004)); } });
    const up = e => { if (pts.has(e.pointerId) && moved < 8 && e.type === 'pointerup') this.tap(e.clientX, e.clientY); pts.delete(e.pointerId); pinch = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(1 + Math.sign(e.deltaY) * .08); }, { passive: false });
  }
  zoom(k) { this.goal.d = Math.min(75, Math.max(9, this.goal.d * k)); }
  tap(x, y) { if (!this.seats || !this.onTap) return; const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.cam); let best = null; this.seats.forEach((s, p) => PLACES.forEach(k => { const h = ray.intersectObject(s.places[k], true)[0], c = this.placePos(p, k, .5), d = h ? h.distance : ray.ray.distanceToPoint(c) < 1.1 ? c.distanceTo(this.cam.position) + 2 : 0; if (d && (!best || d < best.d)) best = { d, p, k }; })); this.onTap(best); }
  toScreen(v) { const q = v.clone().project(this.cam); return [(q.x * .5 + .5) * innerWidth, (.5 - q.y * .5) * innerHeight, q.z < 1]; }
  sky(name = 'violet', ms = 1.6) { const t = (SKY[name] || SKY.violet).map(C), f = ['a', 'b', 'c'].map(k => skyU[k].value.clone()); this.tween(ms, k => ['a', 'b', 'c'].forEach((u, i) => skyU[u].value.lerpColors(f[i], t[i], k))); }
  shake(k) { this.shakeK = Math.max(this.shakeK, k); }
  flash(pos, color, power = 60, s = .5) { this.spark.color.set(color); this.spark.position.copy(pos); this.tween(s, k => { this.spark.intensity = power * (1 - k); }, ease.lin); }
  /** Run f(0..1) over some seconds. Finishes at once when the tab is hidden, so a game never stalls. */
  tween(sec, f, e = ease.io) { return new Promise(res => { if (document.hidden) { f(1); return res(); } const w = { t: 0, sec, f, e, res }; f(e(0)); this.tweens.add(w); }); }
  loop(now) {
    if (now - this.last > 4000 && this.tweens.size) { for (const w of [...this.tweens]) { w.f(1); w.res(); } this.tweens.clear(); }
    const raw = now - this.last; if (this.high && this.seats && !document.hidden && raw < 400 && this.t > 3) { this.slow = (this.slow ?? 16) * .985 + raw * .015; if (this.slow > 42 && (this.bad = (this.bad || 0) + raw) > 3000) { this.bad = 0; this.setQuality(false); } }
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt; skyU.uT.value = this.t; const sp = this.speed || 1;
    for (const w of [...this.tweens]) { w.t += dt * sp; const k = Math.min(1, w.t / w.sec); w.f(w.e(k)); if (k >= 1) { this.tweens.delete(w); w.res(); } }
    for (const m of this.live) act(m, this.t, m.walk); this.onFrame?.(dt, this.t);
    const L = this.look, G = this.goal, q = 1 - Math.exp(-dt * 4.2); if (this.orbit) G.th += dt * this.orbit; L.th += (G.th - L.th) * q; L.ph += (G.ph - L.ph) * q; L.d += (G.d - L.d) * q; L.at.lerp(G.at, q); L.ox += (G.ox - L.ox) * q; L.oy += (G.oy - L.oy) * q; this.cam.setViewOffset(innerWidth, innerHeight, -L.ox, -L.oy, innerWidth, innerHeight); this.shakeK *= Math.exp(-dt * 5); const s = this.shakeK, j = () => (Math.random() - .5) * s;
    this.cam.position.set(L.at.x + Math.sin(L.th) * Math.sin(Math.PI / 2 - L.ph + .0) * L.d + j(), L.at.y + Math.sin(L.ph) * L.d + j(), L.at.z + Math.cos(L.th) * Math.cos(L.ph) * L.d + j()); this.cam.lookAt(L.at); if (this.board.visible && this.seats) this.seats.forEach((z, i) => z.g.position.y = Math.sin(this.t * .7 + i * 1.9) * .07);
    this.comp ? this.comp.render(dt) : this.r.render(this.scene, this.cam); this.afterFrame?.();
  }
}
export { THREE };
