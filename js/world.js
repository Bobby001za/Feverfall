// The 3D dream: sky, the one big board, models, camera and dice. It knows how things look, not what the rules are.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/addons/postprocessing/ShaderPass.js';
import { HEROES } from './data.js';
import { map } from './engine.js';

const S = 2.2; // how far apart the spaces are
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let ground = () => 0;
/** Put a point n above the land under it. */
THREE.Vector3.prototype.over = function (n) { return this.setY(ground(this.x, this.z) + n); };
const C = h => new THREE.Color(h), TAU = Math.PI * 2;
const DECO = [['deadtree', .42], ['grave', .5], ['skulls', .5], ['candles', .62], ['eyestalk', .48], ['ribs', .42], ['monolith', .5], ['shroom', .55], ['deadtree', .5], ['rocks', .7], ['lamp', .5]];
export const ease = { out: t => 1 - (1 - t) ** 3, in: t => t ** 3, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };
function rng(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ look
// Everything wears one small home-made texture, so the dream looks like a grainy CGI film from the year 2000.
// red: cracked stone, green: bark, hair and cloth, blue: skin and metal, alpha: distance to the gaps between cobbles
const tex = (() => {
  const N = 256, r = rng(9), G = Array.from({ length: 4 }, () => Float32Array.from({ length: 65536 }, r)), d = new Uint8Array(N * N * 4), pts = Array.from({ length: 36 }, () => [r(), r()]);
  const n = (g, x, y, px, py) => { const X = x * px, Y = y * py, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), at = (a, b) => G[g][(((a % px) + px) % px) * 251 + (((b % py) + py) % py) & 65535]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  const fbm = (g, x, y, px, py, o) => { let t = 0, k = .5; for (let i = 0; i < o; i++) { t += k * n(g, x, y, px, py); px *= 2; py *= 2; k *= .56; } return t / (1.13 - 1.13 * .56 ** o); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, k = (y * N + x) * 4, w = fbm(0, u, v, 4, 4, 5), ridge = 1 - Math.abs(2 * fbm(1, u + w * .12, v, 5, 5, 4) - 1); d[k] = 255 * Math.min(1, Math.max(0, (w - .28) * 1.75 - (ridge > .9 ? (ridge - .9) * 5 : 0)));
    d[k + 1] = 255 * Math.min(1, Math.max(0, (fbm(2, u + fbm(0, u, v, 3, 3, 2) * .09, v, 26, 3, 4) - .24) * 1.9)); d[k + 2] = 255 * Math.min(1, Math.max(0, (fbm(3, u, v, 7, 7, 5) - .2) * 1.6));
    const cx = u * 6 | 0, cy = v * 6 | 0; let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = pts[((cx + i + 6) % 6) * 6 + (cy + j + 6) % 6], q = Math.hypot(cx + i + p[0] - u * 6, cy + j + p[1] - v * 6); if (q < a) { b = a; a = q; } else if (q < b) b = q; } d[k + 3] = 255 * Math.min(1, (b - a) * 1.6);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
// what a colour is made of: 0 stone, 1 fibre, 2 skin and metal, 3 cobbles, 4 stone with light in its cracks
const kindOf = n => /^(bark|dead|hay|leaf|moss|teal|ink)/.test(n) ? 1 : /^(stone|grey|warm|brick)/.test(n) ? 0 : 2;
const lookU = { uTex: { value: tex }, uVein: { value: C('#7a5cff') }, uT: { value: 0 } };
function aged(m, scale = .55, lift = 0) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lookU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow, aKind; varying float vGlow, vKind; varying vec3 vP, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vKind = aKind; vP = position; vN = normal;\n#ifdef USE_INSTANCING\nvP = (instanceMatrix * vec4(position, 1.)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTex; uniform vec3 uVein; uniform float uT; varying float vGlow, vKind; varying vec3 vP, vN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 tw = pow(abs(normalize(vN)), vec3(4.)); tw /= tw.x + tw.y + tw.z; vec3 tp = vP * ${scale.toFixed(3)}; vec4 T = texture2D(uTex, tp.zy) * tw.x + texture2D(uTex, tp.xz) * tw.y + texture2D(uTex, tp.xy) * tw.z; float vein = 0., hgt = vKind < .5 ? T.r : vKind < 1.5 ? T.g : vKind < 2.5 ? .45 + T.b * .5 : T.r;
if (vKind > 2.5 && vKind < 3.5) hgt = T.r * .5 + .5 * smoothstep(.04, .3, T.a) ; if (vKind > 4.5) hgt = mix(T.r * .9 + .05, .42 + (T.b * .5 + T.g * .3 + T.r * .3 - .5) * .55, smoothstep(-.01, .07, diffuseColor.g - max(diffuseColor.r, diffuseColor.b))); else if (vKind > 3.5) { vein = smoothstep(.16, .0, T.a) * (.55 + .45 * sin(uT * 1.3 + vP.x * .7 + vP.y)); }
{ float l = dot(diffuseColor.rgb, vec3(.3, .55, .15)); vec3 aged = mix(vec3(l) * vec3(.86, .88, 1.12), diffuseColor.rgb, .74); diffuseColor.rgb = mix(aged * mix(.16, 1.38, hgt), diffuseColor.rgb, vGlow); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 e = -vViewPosition, dx = dFdx(e), dy = dFdy(e); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal - gr * .05 * (1. - vGlow)); }`)
      .replace('#include <emissivemap_fragment>', `float rim = pow(clamp(1. - dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += rim * vec3(.13, .10, .42) * (1. - vGlow) * ${lift > .3 ? '2.2' : lift ? '.35' : '1.'} + uVein * vein * 1.5 + diffuseColor.rgb * ${lift.toFixed(2)};
totalEmissiveRadiance = mix(totalEmissiveRadiance, vColor.rgb * 1.7, vGlow); diffuseColor.rgb *= 1. - vGlow;`);
  }; m.customProgramCacheKey = () => 'aged' + scale + lift; return m;
}
const phong = o => new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#5a5fa8', shininess: 26, ...o });
const toonMat = aged(phong({})), actorMat = aged(phong({}), .8, .55), farMat = aged(phong({ fog: false, emissive: '#0c0a2c', emissiveIntensity: .7 }), .8);
const plantMat = aged(phong({ side: THREE.DoubleSide }), .9, .3);
// the ground: grass, rock and snow, with every kingdom's colour soaked into it. The spaces have no tiles, only soft wandering borders.
const landU = { uScar: { value: null }, uOwn: { value: null }, uMark: { value: null }, uN: { value: 5 }, uRot: { value: new THREE.Vector2(1, 0) } };
const landMat = aged(phong({ shininess: 8, specular: '#20243f' }), .5); { const base = landMat.onBeforeCompile; landMat.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, landU); s.fragmentShader = s.fragmentShader.replace('uniform sampler2D uTex;', 'uniform sampler2D uTex, uOwn, uMark, uScar; uniform float uN; uniform vec2 uRot; vec4 sp(sampler2D t, vec2 c){ ivec2 i = ivec2(c) + int(uN); int m = int(uN) * 2; return i.x < 0 || i.y < 0 || i.x > m || i.y > m ? vec4(0.) : texelFetch(t, i, 0); }').replace('float rim = pow(', `
{ vec2 w = vP.xz + (vec2(texture2D(uTex, vP.xz * .09).r, texture2D(uTex, vP.zx * .09 + .37).r) - .5) * .95; vec2 r = vec2(w.x * uRot.x - w.y * uRot.y, w.x * uRot.y + w.y * uRot.x) / ${S.toFixed(2)}; vec2 a = vec2(r.x - r.y / .8660254 * .5, r.y / .8660254), k = floor(a + .5), c1 = k, c2 = k; float b1 = 9., b2 = 9.;
for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = k + vec2(i, j), d = vec2(c.x + c.y * .5, c.y * .8660254) - r; float q = dot(d, d); if (q < b1) { b2 = b1; c2 = c1; b1 = q; c1 = c; } else if (q < b2) { b2 = q; c2 = c; } }
float e = (b2 - b1) * .5; vec4 A = sp(uOwn, c1), B = sp(uOwn, c2), M = sp(uMark, c1); float lum = dot(diffuseColor.rgb, vec3(.3, .55, .15)), own = step(.9, A.a), flat1 = smoothstep(.55, .8, normalize(vN).y);
vec4 Z = sp(uScar, c1); if (Z.a > .1) diffuseColor.rgb = mix(diffuseColor.rgb, Z.rgb * (lum * 1.6 + .25), Z.a * (.3 + .55 * smoothstep(.0, .3, e)) * (.55 + .6 * texture2D(uTex, vP.xz * .35).g));
if (Z.a > .98) { float gap = texture2D(uTex, vP.xz * .23).a, hot = smoothstep(.13, .02, gap) * smoothstep(.02, .2, e); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .028, .05) * (.6 + lum * 1.5), .8 * smoothstep(-.02, .12, e)); totalEmissiveRadiance += hot * vec3(.75, .1, .3) * (.5 + .3 * sin(uT * 1.4 + vP.x + vP.z)); }
if (own > .5) { diffuseColor.rgb = mix(diffuseColor.rgb, A.rgb * (lum * 2.1 + .1), .66); if (distance(A.rgb, B.rgb) > .02) totalEmissiveRadiance += A.rgb * (smoothstep(.085, .03, e) * 1.25 + smoothstep(.34, .0, e) * .34); }
else if (A.a > .4 && B.a > .4) { float dash = smoothstep(.35, .6, texture2D(uTex, vP.xz * .8).b + .12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .36, .24), smoothstep(.034, .012, e) * .5 * dash * flat1); }
if (M.a > .1) { float u = .75 + .25 * sin(uT * 5.); totalEmissiveRadiance += M.rgb * (.13 + smoothstep(.2, .0, e) * .25 + smoothstep(.07, .035, e) * .75) * u; } }
float rim = pow(`); }; landMat.customProgramCacheKey = () => 'land'; }
const flashMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const iceMat = new THREE.MeshPhongMaterial({ color: '#8fe8ff', emissive: '#2f8fd0', emissiveIntensity: .7, shininess: 80 });

/** Give a plain geometry the attributes our material needs. */
export function paint(g, color, glow = 0, kind = 0) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, c = C(color), col = new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1)); return g;
}

// ------------------------------------------------------------------ models
const LIB = {};
export async function loadModels(names, tick) {
  const L = new GLTFLoader(); let done = 0;
  await Promise.all(names.map(async n => {
    const { scene } = await L.loadAsync(`assets/models/${n}.glb`); scene.updateMatrixWorld(true); const by = {};
    scene.traverse(o => {
      if (!o.isMesh) return; const node = o.parent.name && o.parent.name !== n && o.parent.type === 'Group' && o.parent !== scene ? o.parent : o; const nm = (node.name || 'body').replace(/_\d+$/, ''), g = o.geometry.clone();
      const a = paint(g, '#' + o.material.color.getHexString(), /^g_/.test(o.material.name) ? 1 : 0, kindOf(o.material.name)); (by[nm] ||= { gs: [], pos: node.getWorldPosition(V()) }).gs.push(a);
    });
    LIB[n] = Object.entries(by).map(([name, b]) => { const geo = b.gs.length > 1 ? mergeGeometries(b.gs) : b.gs[0]; geo.computeBoundingSphere(); return { name, geo, pos: b.pos }; }); tick?.(++done / names.length);
  }));
}
export function make(name, scale = 1, { shadow = true, mat = actorMat } = {}) {
  const g = new THREE.Group(); g.parts = {}; g.kind = name; g.seed = Math.random() * 9;
  for (const p of LIB[name]) { const m = new THREE.Mesh(p.geo, mat); m.castShadow = shadow; m.receiveShadow = shadow; m.position.copy(p.pos); m.home = p.pos; g.parts[p.name] = m; g.add(m); }
  g.scale.setScalar(scale); g.base = scale; return g;
}
export function setMat(g, which, ms = 0) { const m = { flash: flashMat, ice: iceMat, toon: actorMat }[which]; g?.traverse(o => { if (o.isMesh && (o.material === actorMat || o.material === flashMat || o.material === iceMat)) o.material = m; }); if (ms) setTimeout(() => setMat(g, 'toon'), ms); }
/** Many still models in one draw call. */
function bake(list, mat) {
  const gs = []; for (const [n, x, y, z, ry, s] of list) for (const p of LIB[n]) { const g = p.geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z).add(p.pos.clone().multiplyScalar(s).applyAxisAngle(V(0, 1, 0), ry)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s))); gs.push(g); }
  const m = solid(mergeGeometries(gs)); if (mat) { m.material = mat; m.castShadow = m.receiveShadow = false; } return m;
}
const WHITE = new THREE.Color(1, 1, 1);
/** Many copies of one model for the price of one. list: [x, y, z, turn, size] */
function crowd(name, list, mat = plantMat) { const g = new THREE.Group(), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; for (const p of LIB[name]) { const m = new THREE.InstancedMesh(p.geo, mat, list.length); list.forEach(([x, y, z, a, k], i) => { o.position.copy(p.pos).multiplyScalar(k).applyAxisAngle(V(0, 1, 0), a).add(V(x, y, z)); o.rotation.y = a; o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, WHITE); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); } g.list = list; return g; }
export function solid(geo) { const m = new THREE.Mesh(geo, toonMat); m.castShadow = m.receiveShadow = true; return m; }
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
const SKY = { violet: ['#04030f', '#1b1470', '#7a6cff'], red: ['#0c0206', '#5a0a1e', '#ff4a3a'], cyan: ['#020812', '#0a3a78', '#5ad8ff'], gold: ['#0c0608', '#5a2a18', '#ffb45a'], grey: ['#07070f', '#2a2a48', '#9a9ac8'], blue: ['#02040f', '#14289a', '#6aa0ff'], pink: ['#0a0214', '#5a0f78', '#ff7ad8'] };
const skyU = { uT: { value: 0 }, a: { value: C(SKY.violet[0]) }, b: { value: C(SKY.violet[1]) }, c: { value: C(SKY.violet[2]) }, uM: { value: V(-.42, .3, -.86).normalize() }, uTex: lookU.uTex };
const NOISE = `float h(vec3 p){ p = fract(p*vec3(.3183,.3679,.2915)+vec3(.1,.37,.71)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f(vec3 p){ float s=0.,k=.5; for(int i=0;i<5;i++){ s+=k*n(p); p=p*2.1+3.1; k*=.52; } return s; }`;
// clouds are pulled into a slow whirlpool around the moon
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `
varying vec3 d; uniform float uT; uniform vec3 a,b,c,uM; ${NOISE}
vec3 star(vec3 v, float s, float cut){ vec3 g=floor(v*s), q=fract(v*s)-.5; float k=h(g); if(k<cut) return vec3(0.); float tw=.55+.45*sin(uT*(1.+3.*h(g+7.))+k*90.), r=length(q); return vec3(.85,.88,1.)*tw*(smoothstep(.22,.0,r)*1.6+smoothstep(.5,.0,r)*.12); }
void main(){ vec3 v=normalize(d); float m=dot(v,uM), r=acos(clamp(m,-1.,1.)), an=1.5/(r+.45)+uT*.012; vec3 p=v*cos(an)+cross(uM,v)*sin(an)+uM*m*(1.-cos(an)); vec3 q=p*vec3(2.4,3.4,2.4); float w=f(q+f(q*1.4+uT*.015)*1.5);
 vec3 col=mix(a,b,smoothstep(.4,.72,w)); col=mix(col,c,smoothstep(.62,.95,w)*.55); float e=f(q*2.6+9.); col*=.3+.75*e; col+=(star(v,46.,.985)+star(v+.3,90.,.988)*.6)*(1.-smoothstep(.5,.75,w)*.8);
 col+=c*(.42*exp(-r*6.)+.05*exp(-r*1.8)); gl_FragColor=vec4(col,1.); }` });
// the river of stars the board floats in
const seaU = { uK: { value: C('#000000') }, uT: skyU.uT, b: skyU.b, c: skyU.c, uTex: lookU.uTex };
const seaMat = new THREE.ShaderMaterial({ uniforms: seaU, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `
varying vec3 w; uniform float uT; uniform vec3 b,c,uK; uniform sampler2D uTex;
void main(){ vec2 p=w.xz*.17; vec2 o=texture2D(uTex,p*.6+uT*.006).rb*.22; float x=texture2D(uTex,p+o+vec2(uT*.02,uT*.012)).r, y=texture2D(uTex,p*1.7-o-vec2(uT*.016,-uT*.02)).r; float l=pow(max(0.,x*y*1.7),2.4);
 vec3 col=uK*(.55+x*.9)+b*.10+b*l*1.1+c*l*l*1.2; vec2 g=w.xz*7.+o*9., k=floor(g), f=fract(g)-.5; float s=fract(sin(dot(k,vec2(12.9898,78.233)))*43758.5453); float tw=pow(max(0.,sin(uT*1.6+s*180.)),6.); col+=step(.8,s)*tw*(smoothstep(.34,.0,length(f))+smoothstep(.06,.0,min(abs(f.x),abs(f.y)))*smoothstep(.5,.0,length(f))*.7)*vec3(.85,.9,1.)*1.6; gl_FragColor=vec4(col,1.); }` });
const riverMat = seaMat.clone(); riverMat.uniforms = { ...seaU, uK: { value: C('#1766b8') } }; riverMat.side = THREE.DoubleSide;
const fallMat = new THREE.ShaderMaterial({ uniforms: seaU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `
varying vec2 u; uniform float uT; uniform vec3 b,c; uniform sampler2D uTex; void main(){ float d=1.-u.y; float s=texture2D(uTex,vec2(d*.35-uT*.11,u.x*3.)).g*texture2D(uTex,vec2(u.x*2.3,d*.5-uT*.16)).r; float gap=smoothstep(.42,.62,texture2D(uTex,vec2(u.x*.8,.2)).r+.12); float a=pow(max(0.,s*2.1),2.)*gap*pow(clamp(u.y,0.,1.),1.4); gl_FragColor=vec4((b*1.2+c*.8)*a,1.); }` });
const wallU = () => ({ uT: skyU.uT, uTex: lookU.uTex, uC: { value: C('#fff') }, uK: { value: 1 } });
const wallShader = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec2 u; varying vec3 w; uniform float uT,uK; uniform vec3 uC; uniform sampler2D uTex; void main(){ float x=texture2D(uTex,vec2((w.x+w.z)*.3,w.y*.35-uT*.09)).r; float a=(pow(clamp(1.-u.y,0.,1.),2.2)*(.35+x*1.1)+smoothstep(.06,.0,u.y)*.8)*uK; gl_FragColor=vec4(uC*a*.75,1.); }' };
// the last touch on every picture: hard contrast, cold shadows, film grain, and a wobble that grows with your fever
const Grade = { uniforms: { tDiffuse: { value: null }, uT: skyU.uT, uF: { value: 0 }, uR: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `
varying vec2 u; uniform sampler2D tDiffuse; uniform float uT,uF,uR; float r(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 q=u-.5, w=vec2(sin(u.y*9.+uT*.9)+sin(u.y*23.-uT*1.3)*.4,cos(u.x*8.-uT*.8)+cos(u.x*19.+uT)*.4)*(.0004+.0024*uF)*smoothstep(.12,.6,length(q)); vec2 p=u+w, ca=q*dot(q,q)*(.006+.022*uF);
 vec3 c=clamp(vec3(texture2D(tDiffuse,p+ca).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-ca).b),0.,1.); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.42); c+=vec3(.010,.006,.035)*(1.-l); c*=1.-.62*smoothstep(.28,.86,length(q*vec2(min(1.,uR),min(1.,1./uR))*1.25)); c=mix(c,c*vec3(1.15,.8,.95),uF*smoothstep(.25,.7,length(q)));
 c+=(r(floor(gl_FragCoord.xy/1.5)+fract(uT)*61.)-.5)*.055*(1.-l*.6); gl_FragColor=vec4(c,1.); }` };

// ------------------------------------------------------------------ the stage
// how each strike breaks the ground: d depth, r width, how the trees go, and the colour they turn
const WRECK = { longwinter: { d: 0, r: 1.2, how: 'ice', tint: '#bfe4ff' }, skycrack: { d: .4, r: 1.05, how: 'char', tint: '#1a1420' }, wildfire: { d: .16, r: 1.25, how: 'char', tint: '#140b0a' }, quake: { d: .8, r: 1.35, how: 'fell', tint: '#8a7768' }, starflood: { d: .24, r: 1.25, how: 'wash', tint: '#6f8fb0' }, moonfall: { d: 1.15, r: 1.75, how: 'fell', tint: '#4a3a66' }, meteor: { d: .7, r: 1.3, how: 'char', tint: '#170d0c' }, parade: { d: .12, r: 1.2, how: 'char', tint: '#2a1c4a' } };
export class World {
  constructor(canvas) {
    const lowPref = localStorage.getItem('ff-quality'); this.phone = matchMedia('(pointer:coarse)').matches; this.high = lowPref ? lowPref === 'high' : !this.phone || (navigator.deviceMemory || 4) >= 4;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#060420', 30, 84); this.cam = new THREE.PerspectiveCamera(38, 1, .8, 480); this.t = 0; this.tweens = new Set(); this.live = new Set(); this.shakeK = 0;
    this.scene.add(this.dome = new THREE.Mesh(new THREE.SphereGeometry(230, 40, 24), skyMat), new THREE.HemisphereLight('#7f86d8', '#142030', 1.25));
    const sun = this.sun = new THREE.DirectionalLight('#d6dcff', 3.3); sun.position.set(-11, 15, 6); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 2, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; this.scene.add(sun, sun.target);
    this.spark = new THREE.PointLight('#ff9a3c', 0, 14, 1.6); this.scene.add(this.spark); this.look = { th: 0, ph: .82, d: 30, ox: 0, oy: 0, at: V() }; this.goal = { ...this.look, at: V() }; this.orbit = 0; this.board = new THREE.Group(); this.scene.add(this.board);
    this.setQuality(this.high); addEventListener('resize', () => this.size()); this.input(canvas); this.last = performance.now(); this.loop = this.loop.bind(this); r.setAnimationLoop(this.loop);
  }
  setQuality(high) { this.high = high; try { localStorage.setItem('ff-quality', high ? 'high' : 'low'); } catch {} const s = high ? 2048 : 1024; this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.r.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1.25)); this.comp?.dispose(); this.comp = null; if (high) { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(this.r, t); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .6, .82)); this.comp.addPass(new OutputPass()); this.comp.addPass(this.grade = new ShaderPass(Grade)); this.grade.uniforms.uT = skyU.uT; this.fever(this.fv || 0); } document.body.classList.toggle('plain', !high); this.size(); }
  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.comp?.setPixelRatio(this.r.getPixelRatio()); this.comp?.setSize(w, h); if (this.grade) this.grade.uniforms.uR.value = w / h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.seats && !this.orbit) { this.focus(this.focused ?? -1, true); this.hang(); } }
  /** 0 to 1: how badly the picture swims. */
  fever(k) { this.fv = k; if (this.grade) this.grade.uniforms.uF.value = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : k; }
  // --- the board: one continent of stone spaces in a river of stars
  build(v, me) {
    this.clear(); this.n = v.players.length; this.N = v.n; this.me = me; const raw = t => [(t.q + t.r / 2) * S, t.r * S * .8660254], c = raw(v.tiles[v.players[me].castle]), E = (v.n + .72) * S, rot = this.rot = Math.atan2(c[1], c[0]) - Math.PI / 2, cs = Math.cos(rot), sn = Math.sin(rot), r = rng(v.tiles.length * 31 + this.n), M = map(v.n), T = v.tiles.length;
    this.pts = v.tiles.map(t => { const [x, z] = raw(t); return V(x * cs + z * sn, (t.h || 0) ** 1.3 * 2 + (t.hi ? 1 : 0) + (t.castle >= 0 ? .5 : 0) + .1, -x * sn + z * cs); }); this.peaks = v.tiles.map(t => !!t.peak); this.E = E; this.col = v.players.map(p => C(HEROES[p.hero].col));
    const W2 = v.n * 2 + 1, dt = () => { const t = new THREE.DataTexture(new Uint8Array(W2 * W2 * 4), W2, W2); t.needsUpdate = true; return t; }; this.cell = v.tiles.map(t => ((t.r + v.n) * W2 + t.q + v.n) * 4); landU.uOwn.value?.dispose(); landU.uMark.value?.dispose(); landU.uScar.value?.dispose(); landU.uScar.value = dt(); this.omens = []; landU.uOwn.value = dt(); landU.uMark.value = dt(); landU.uN.value = v.n; landU.uRot.value.set(cs, sn);
    this.cloth = null; this.owner = []; v.tiles.forEach(t => this.setOwner(t.i, t.o));
    this.terrain(v, r, E); const F = E + 4.6, W = (rad, y) => (k, u) => { const a = k * Math.PI / 24, b = a + Math.PI / 24; return [(Math.cos(a) * (1 - u) + Math.cos(b) * u) * rad, y, (Math.sin(a) * (1 - u) + Math.sin(b) * u) * rad]; }; this.edge = F;
    { const g = new THREE.CircleGeometry(F, 48).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, seaMat); m.position.y = -.75; this.board.add(m); }
    { const p = [], uv = [], at = [W(F, -.75), W(F * 1.02, -1.5), W(F * 1.035, -14)]; for (let k = 0; k < 48; k++) for (let j = 0; j < 2; j++) { const a = at[j], b = at[j + 1], y0 = j ? .92 : 1, y1 = j ? 0 : .92; p.push(...a(k, 0), ...a(k, 1), ...b(k, 0), ...a(k, 1), ...b(k, 1), ...b(k, 0)); const A = k / 8, B = A + 1 / 8; uv.push(A, y0, B, y0, A, y1, B, y0, B, y1, A, y1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.board.add(new THREE.Mesh(g, fallMat)); }
    { const g = new THREE.CylinderGeometry(F * .985, F * .3, 11, 48, 7, true).translate(0, -6.4, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = (y > -1.1 ? 1 : .9 + .14 * Math.sin(a * 9 + y * 2) + .08 * Math.sin(a * 23)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } const f = g.toNonIndexed(); f.computeVertexNormals(); const m = solid(paint(f, '#3a3566', 0, 4)); m.castShadow = false; this.board.add(m); }
    const list = []; this.spots = v.tiles.map(t => { const p = this.pts[t.i], g = new THREE.Group(); g.position.copy(p); this.board.add(g); const s = { g, defs: new Map(), fire: null }; if (t.castle >= 0) { const H = HEROES[v.players[t.castle].hero]; s.land = make(H.keep, .8); s.land.position.set(0, 0, -.3); s.king = make(H.model, .56); s.king.position.set(.14, 0, .8); g.add(s.king); this.live.add(s.king); } else if (t.land) { s.land = make(t.land, { door: .78, well: .74, farm: .74, camp: .76 }[t.land]); s.land.position.set(0, 0, t.land === 'door' ? -.35 : -.36); } if (s.land) { g.add(s.land); this.live.add(s.land); } else if (t.peak || t.had) { /* the mountain itself is part of the land */ } else if (r() < .2) { const [n, k] = DECO[r() * DECO.length | 0], a = -Math.PI / 2 + (r() - .5) * 2.4, q = .66; list.push([n, p.x + Math.cos(a) * q, p.y - .02, p.z + Math.sin(a) * q, r() * TAU * .25, k * (.8 + r() * .4)]); if (r() < .4) list.push([DECO[r() * DECO.length | 0][0], p.x + Math.cos(a + 1.1) * .78, p.y - .02, p.z + Math.sin(a + 1.1) * .78, r() * TAU, .24]); } return s; });
    this.door = this.spots[v.tiles.findIndex(t => t.land === 'door')]?.land; this.deco = null; if (list.length) { const m = bake(list); this.board.add(m); this.deco = { g: m.geometry, base: Float32Array.from(m.geometry.attributes.position.array) }; }
    // the hands that hold it all up, and odd things on the horizon
    const far = [], ring = [[0, 1], [Math.PI, -1], [-Math.PI / 2, 1]]; for (const [a] of ring) { const d = F * (Math.abs(Math.sin(a)) > .5 ? .95 : .92) + 1, h = make('hand', F * .3, { shadow: false, mat: toonMat }); h.position.set(Math.cos(a) * d, -2.2, Math.sin(a) * d); h.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); this.board.add(h); }
    for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (r() - .5) * 5.2, d = F + 16 + r() * 40; far.push([['rocks', 'shroom', 'monolith', 'deadtree', 'keep_raven', 'shroom', 'keep_ember'][i % 7], Math.cos(a) * d, -18 - r() * 12 - d * .2, Math.sin(a) * d, r() * TAU, [7, 5, 4, 4, 3.4, 8, 3][i % 7] * (.7 + r() * .7)]); } this.board.add(bake(far));
    this.moon = make('moonface', 9, { shadow: false, mat: farMat }); this.giant = make('colossus', 7, { shadow: false, mat: farMat }); this.board.add(this.moon, this.giant); this.awake = 0;
    this.walls = v.players.map((p, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...wallShader, uniforms: wallU() })); m.material.uniforms.uC.value.copy(this.col[i]); m.frustumCulled = false; m.shown = ''; this.board.add(m); return m; }); this.setWalls(v);
    this.plant(); this.dice ||= [this.die(), this.die()]; this.dice.forEach(x => { x.visible = false; this.board.add(x); }); this.seats = v.players.map(p => ({ i: p.castle, avatar: this.spots[p.castle].king })); this.focus(innerWidth / innerHeight < .8 ? -2 : -1, true); this.hang();
  }
  /** The land between and around the spaces: slopes, mountain ranges and the wild coast. */
  terrain(v, r, E) {
    const P = this.pts, cone = [], F = E + 4.6, g2 = Array.from({ length: 1024 }, r), nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, h = z - j, u = f * f * (3 - 2 * f), w = h * h * (3 - 2 * h), at = (a, b) => g2[((a * 57 + b * 131) % 1024 + 1024) % 1024]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w; }, fb = (x, z) => nz(x, z) * .55 + nz(x * 2.1 + 5, z * 2.1) * .3 + nz(x * 4.3, z * 4.3 + 9) * .15;
    v.tiles.forEach((t, i) => { if (t.peak) cone.push([P[i].x + (r() - .5) * .3, P[i].z + (r() - .5) * .3, 1.75 + r() * 1.35, 1.5]); });
    // wild mountains past the edge, tall at the back and low in front so they never hide the board
    for (let k = 0; k < v.n * 11; k++) { const a = r() * TAU, d = E + .9 + r() * 2.3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (P.some(p => Math.hypot(p.x - x, p.z - z) < 2.1)) continue; const back = Math.max(0, -z / d); cone.push([x, z, .7 + back * 2.7 * (.5 + r() * .6) + r() * .5, 1.5 + back * .8]); }
    const river = [], smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const land = (x, z, dry) => {
      let near = 1e9, w = 0, y = 0, m = 0; for (const p of P) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < near) near = q; } for (let i = 0; i < P.length; i++) { const p = P[i], q = (p.x - x) ** 2 + (p.z - z) ** 2 - near; if (q > 12) continue; const k = Math.exp(-q / 1.7); w += k; y += p.y * k; }
      const e = Math.sqrt(near), out = Math.max(0, e - 1.2), rim = Math.max(0, Math.hypot(x, z) - F + 2.2); y = y / w + (fb(x * .5, z * .5) - .5) * (.25 + Math.min(1.2, out * .9)) - rim * rim * .42;
      for (const [cx, cz, h, w2] of cone) { const q = Math.hypot(cx - x, cz - z); if (q < w2) { const k = 1 - q / w2; m = Math.max(m, h * k ** 1.25 * (.74 + .52 * fb(x * 1.7 + cx, z * 1.7)) + k * Math.abs(fb(x * 2.6, z * 2.6) - .5) * 1.1); } }
      let wet = 9; if (!dry) { let b = null; for (const c of river) { const q = (c.x - x) ** 2 + (c.z - z) ** 2; if (q < wet) { wet = q; b = c; } } wet = Math.sqrt(wet); if (b && wet < 1) { const t = 1 - smooth(.55, 1.05, wet); y += (b.y - .3 - y) * t; m *= 1 - t; } } return [y + m, m, wet];
    };
    // a river that wanders between the spaces, through the low ground and well away from the kings
    { const K = new Map(), R3 = S / Math.sqrt(3), key = (x, z) => Math.round(x * 5) + ',' + Math.round(z * 5), node = (x, z) => { const k = key(x, z); if (!K.has(k)) K.set(k, { x, z, to: new Map(), n: 0, bad: 0 }); return K.get(k); }; const seats = v.players.map(p => P[p.castle]);
      v.tiles.forEach((t, i) => { const c = Array.from({ length: 6 }, (_, k) => { const a = (k * 60 - 30) * Math.PI / 180 - this.rot; return node(P[i].x + Math.cos(a) * R3, P[i].z + Math.sin(a) * R3); }); c.forEach((n, k) => { const q = c[(k + 1) % 6], cost = .5 + P[i].y * 1.6 + (t.peak ? 4 : 0) + (t.zone >= 0 ? 60 : 0) + r() * .6; n.n++; n.to.set(q, (n.to.get(q) || 0) + cost); q.to.set(n, n.to.get(q)); }); });
      const all = [...K.values()], rimN = all.filter(n => n.n < 3 && seats.every(s => Math.hypot(s.x - n.x, s.z - n.z) > S * 2.4)); if (rimN.length > 1) { const a = rimN[r() * rimN.length | 0], b = rimN.reduce((m, n) => Math.hypot(n.x - a.x, n.z - a.z) > Math.hypot(m.x - a.x, m.z - a.z) ? n : m), D = new Map([[a, 0]]), prev = new Map(), open = new Set([a]); while (open.size) { let u = null; for (const n of open) if (!u || D.get(n) < D.get(u)) u = n; open.delete(u); if (u === b) break; for (const [q, w] of u.to) { const d = D.get(u) + w; if (d < (D.get(q) ?? 1e9)) { D.set(q, d); prev.set(q, u); open.add(q); } } }
        const path = [b]; while (prev.has(path[0])) path.unshift(prev.get(path[0])); const far = n => { const q = Math.hypot(n.x, n.z); return [q + 1.6, F + .2].map(d => V(n.x / q * d + (r() - .5), 0, n.z / q * d + (r() - .5))); }, L = [...far(a).reverse(), ...path.map(n => V(n.x, 0, n.z)), ...far(b)], curve = new THREE.CatmullRomCurve3(L, false, 'centripetal'), N = L.length * 9; for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N); p.y = Math.max(-.72, land(p.x, p.z, true)[0] - land(p.x, p.z, true)[1] - .16); river.push(p); }
        for (let k = 0; k < 9; k++) for (let i = 1; i < N; i++) river[i].y = (river[i - 1].y + river[i].y + river[i + 1].y) / 3; for (const p of river) p.y = Math.max(p.y, -.72);
        const pos = [], id = []; river.forEach((p, i) => { const d = river[Math.min(N, i + 1)].clone().sub(river[Math.max(0, i - 1)]).setY(0).normalize(), w = .62; pos.push(p.x - d.z * w, p.y, p.z + d.x * w, p.x + d.z * w, p.y, p.z - d.x * w); if (i) id.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); this.board.add(new THREE.Mesh(g, riverMat));
        const br = []; for (let i = 2; i < path.length - 2; i += 4) { const a = path[i], b = path[i + 1], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, q = river.reduce((m, p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (m.x - x) ** 2 + (m.z - z) ** 2 ? p : m); br.push(['bridge', q.x, q.y + .12, q.z, Math.atan2(b.z - a.z, -(b.x - a.x)), .74]); } if (br.length) this.board.add(bake(br)); } }
    this.pts.forEach(p => { p.top = land(p.x, p.z)[0]; });
    const st = .27, n = Math.ceil(F * 2 / st), pos = [], tops = [], idx = [], ok = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -F + i * st + (j % 2 ? st / 2 : 0), z = -F + j * st, inside = Math.hypot(x, z) < F - .25, L = inside ? land(x, z) : [-3, 0, 9]; ok.push(inside); pos.push(x, L[0], z); tops.push(L); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; for (const t of j % 2 ? [[a, d, e], [a, e, b]] : [[a, d, b], [b, d, e]]) if (t.every(k => ok[k])) idx.push(...t); }
    this.dents = []; this.woods = []; this.tufts = []; this.dead = new Set();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const NN = g.attributes.normal, col = [], kind = [], G1 = C('#46a045'), G2 = C('#a9d650'), G3 = C('#2a7a4a'), ROCK = C('#6a6888'), SNOW = C('#f2f5ff'), SAND = C('#a8946a'), DARK = C('#2a2540'), c = new THREE.Color();
    tops.forEach(([y, m, wet], i) => { const x = pos[i * 3], z = pos[i * 3 + 2], f = fb(x * .8 + 3, z * .8); c.lerpColors(G1, G2, smooth(.32, .68, f + Math.min(.2, y * .06))); c.lerp(G3, smooth(.55, .7, fb(x * .45 + 20, z * .45)) * .7); const rock = Math.max(smooth(.35, .9, m), smooth(.8, .62, NN.getY(i)) * .8, smooth(-.35, -.7, y)); if (rock > .02) { c.lerp(y < 0 && m < .3 ? DARK : ROCK, rock); } const s = m - 1.15 - (fb(x * 2.2, z * 2.2) - .5) * 1.4; if (s > 0) { c.lerp(SNOW, Math.min(1, s / .2)); } if (wet < .95) c.lerp(SAND, smooth(.95, .6, wet) * .75); col.push(c.r, c.g, c.b); kind.push(5); });
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(kind.length), 1)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1)); const lm = solid(g); lm.material = landMat; this.board.add(lm); P.forEach(p => { p.y = p.top; }); ground = (x, z) => land(x, z)[0] + this.dent(x, z); this.soil = { g, base: Float32Array.from(pos), wet: Float32Array.from(tops, t => smooth(.5, 1.15, t[2])) };
    // woods, homes, grass and flowers
    const W = { roundtree: [], pine: [], autumntree: [], deadtree: [], mound: [], hut: [], shroom: [], rocks: [] }, grow = (n, x, z, k) => { const [y, m, wet] = land(x, z); if (wet > .85 && m < .5 && y > -.3) W[n].push([x, y - .03, z, r() * TAU, k]); return wet > .85; }, tree = (x, z, y, k) => grow(r() < .06 ? 'deadtree' : r() < .07 ? 'autumntree' : y > 1.3 || fb(x * .3 + 40, z * .3) > .55 ? 'pine' : 'roundtree', x, z, k * (.8 + r() * .5)), much = !this.high ? .4 : this.phone ? .6 : 1, seen = new Set();
    v.tiles.forEach((t, i) => { if (t.peak || t.zone >= 0) return; for (let k = 0; k < 6; k++) { const a = (k * 60 - 30) * Math.PI / 180 - this.rot, x = P[i].x + Math.cos(a) * 1.27, z = P[i].z + Math.sin(a) * 1.27, key = Math.round(x * 4) + ',' + Math.round(z * 4); if (seen.has(key)) continue; seen.add(key); const f = fb(x * .42 + 11, z * .42); if (f > .47) for (let j = 0; j < 1 + (f > .54) * 2 + (f > .6); j++) { if (r() < much) tree(x + (r() - .5) * .62, z + (r() - .5) * .62, P[i].y, .34); } else if (r() < .1) grow(['mound', 'hut', 'rocks', 'shroom'][r() * 4 | 0], x, z, .36); } });
    for (let i = 0; i < 620 * much; i++) { const a = r() * TAU, d = E - .3 + r() * 4, x = Math.cos(a) * d, z = Math.sin(a) * d; if (P.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.7)) continue; const f = fb(x * .42 + 11, z * .42); if (f > .46) tree(x, z, 0, .42); else if (r() < .07) grow(r() < .6 ? 'mound' : 'hut', x, z, .55); }
    for (const k in W) { if (/mound|hut/.test(k)) W[k].forEach(o => { o[3] = (r() - .5) * 1.4; }); if (W[k].length) { const c = crowd(k, W[k]); this.woods.push(c); this.board.add(c); } }
    { const b = []; for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * .05, z = Math.sin(a) * .05, w = .016; b.push(x - w, 0, z, x + w, 0, z, x * 2.4, .15 + i % 2 * .05, z * 2.4); } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(b.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const o = new THREE.Object3D();
      for (const [cl, cnt, k0] of [['#8ec85a', 2600, 1], ['#ffd96a', 130, .9], ['#ff9ad0', 130, .9], ['#d9e4ff', 130, .9]]) { const fl = cnt < 500, geo = fl ? paint(new THREE.IcosahedronGeometry(.045, 0).translate(0, .12, 0), cl, .55, 2) : paint(tg, cl, 0, 2), m = new THREE.InstancedMesh(geo, plantMat, cnt * much | 0); let q = 0; for (let i = 0; i < m.count; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (F - 1), x = Math.cos(a) * d, z = Math.sin(a) * d, [y, mm, wet] = land(x, z); if (mm > .25 || wet < .8 || y < -.2) continue; o.position.set(x, y - .01, z); o.rotation.y = r() * TAU; o.scale.setScalar(k0 * (.7 + r() * .8)); o.updateMatrix(); m.setMatrixAt(q++, o.matrix); } m.count = q; this.tufts.push(m); m.receiveShadow = true; m.frustumCulled = false; this.board.add(m); } }
    const sh = this.sun.shadow.camera, k = E + 1; Object.assign(sh, { left: -k, right: k, top: k, bottom: -k, near: 1, far: k * 4 }); sh.updateProjectionMatrix(); this.sun.position.set(-11, 17, 7).multiplyScalar(k / 13);
  }
  /** How far the ground has sunk here. Craters have a soft bowl and a raised lip. */
  dent(x, z) { let y = 0; for (const d of this.dents) { const q = Math.hypot(x - d.x, z - d.z) / d.r; if (q > 1.4) continue; y -= d.now * (q < 1 ? (1 - q * q) ** 1.5 : 0) - d.now * .24 * Math.max(0, 1 - Math.abs(q - 1.02) / .36); } return y; }
  /** Break the land around one space for good. kind: see WRECK. sec 0 puts it there at once (when you come back to a game). */
  async wreck(i, kind, sec = .6) {
    const near = kind[0] === '~', K = WRECK[kind.replace('~', '')], p = this.pts[i], S0 = this.spots[i]; if (!K) return; const deep = S0.king ? 0 : K.d * (near ? .16 : 1), r = near ? 1.05 : K.r, reach = r * 1.4, jobs = [], old = p.y;
    if (deep) { const D = { x: p.x, z: p.z, r, now: 0 }; this.dents.push(D); const hit = o => { const L = [], b = o.base; for (let k = 0; k < b.length; k += 3) if ((b[k] - p.x) ** 2 + (b[k + 2] - p.z) ** 2 < reach * reach) L.push(k); return L; }, close = this.pts.map((q, j) => [q, this.spots[j]]).filter(([q, s]) => !s.king && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < reach * reach), parts = [this.soil, this.deco].filter(Boolean).map(o => [o, hit(o)]).filter(x => x[1].length); jobs.push(k => { D.now = deep * k; for (const [o, L] of parts) { const a = o.g.attributes.position; for (const v of L) a.array[v + 1] = o.base[v + 1] + this.dent(o.base[v], o.base[v + 2]) * (o.wet ? o.wet[v / 3] : 1); a.needsUpdate = true; if (o.wet) o.g.computeVertexNormals(); } for (const [q, s] of close) { q.y = q.top + this.dent(q.x, q.z); s.g.position.y = q.y; } }); }
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(), ax = V(), col = C(K.tint), R0 = near ? 1.5 : 1.75;
    for (const w of this.woods) w.list.forEach((o, n) => { const dx = o[0] - p.x, dz = o[2] - p.z; if (dx * dx + dz * dz > R0 * R0) return; const seed = Math.abs(Math.sin(o[0] * 91 + o[2] * 37)); if (o.down || (near && seed > .72 && K.how !== 'ice')) return; const ice = K.how === 'ice'; if (!ice) o.down = 1; const was = w.children.map(c => { const M = new THREE.Matrix4(); c.getMatrixAt(n, M); return M; }), tilt = ice ? 0 : 1.15 + seed * .4, a = K.how === 'wash' ? -Math.PI / 2 + (seed - .5) : Math.atan2(dz, dx) + Math.PI / 2, to = K.how === 'char' && seed < .5 ? .25 : tilt; ax.set(-Math.sin(a - Math.PI / 2), 0, Math.cos(a - Math.PI / 2)); const axis = ax.clone(), c0 = new THREE.Color();
      jobs.push(k => { const e = ease.in(Math.min(1, k * 1.05)); w.children.forEach((c, j) => { m.makeTranslation(o[0] + (K.how === 'wash' ? e * .5 : 0), o[1] + this.dent(o[0], o[2]) - e * .03, o[2]).multiply(q.makeRotationAxis(axis, to * e)).multiply(q.makeScale(1, K.how === 'char' ? 1 - e * .3 : 1, 1)).multiply(q.makeTranslation(-o[0], -o[1], -o[2])).multiply(was[j]); c.setMatrixAt(n, m); c.instanceMatrix.needsUpdate = true; c.setColorAt(n, c0.lerpColors(WHITE, col, Math.min(1, k * 1.4))); c.instanceColor.needsUpdate = true; }); }); });
    if (K.how !== 'ice') for (const t of this.tufts) { const a = t.instanceMatrix.array; for (let k = 0; k < t.count; k++) { const o = k * 16; if ((a[o + 12] - p.x) ** 2 + (a[o + 14] - p.z) ** 2 < (near ? .8 : 1.7)) a[o + 13] = -40; } t.instanceMatrix.needsUpdate = true; }
    const all = k => jobs.forEach(f => f(k)); if (sec) await this.tween(sec, all, ease.lin); else all(1);
  }
  /** Dead land loses its owner's colour, and whatever stood there falls down. */
  kill(i, sec = .7) { if (this.dead.has(i)) return; this.dead.add(i); this.tint(i, this.owner[i]); const s = this.spots[i], l = s.land; if (!l || s.king) return; s.land = null; const y = l.position.y, gone = () => { s.g.remove(l); this.live.delete(l); }; if (!sec) return gone(); this.tween(sec, k => { l.position.y = y - k * 1.5; l.rotation.z = k * .5; l.rotation.x = k * .2; }, ease.in).then(gone); }
  clear() { for (const c of [...this.board.children]) this.board.remove(c); this.live.clear(); this.tweens.clear(); this.seats = null; }
  /** Colour one space for its owner. */
  tint(i, o, k = 1, from) { if (this.dead?.has(i)) { const d = landU.uOwn.value.image.data, j = this.cell[i]; d[j] = d[j + 1] = d[j + 2] = 0; d[j + 3] = 60; landU.uOwn.value.needsUpdate = true; return; } const d = landU.uOwn.value.image.data, j = this.cell[i], c = o < 0 ? C('#000000') : this.col[o].clone(); if (k < 1) c.lerp(C('#ffffff'), (1 - k) * .8); d[j] = c.r * 255; d[j + 1] = c.g * 255; d[j + 2] = c.b * 255; d[j + 3] = o < 0 && k >= 1 ? this.peaks[i] ? 60 : 128 : 255; landU.uOwn.value.needsUpdate = true; }
  /** Light up spaces the player can choose. */
  mark(list) { const t = landU.uMark.value; if (!t) return; const d = t.image.data; d.fill(0); this.marks = list; for (const [i, col] of [...(this.omens || []), ...list]) { const c = C(col), j = this.cell[i]; d[j] = c.r * 255; d[j + 1] = c.g * 255; d[j + 2] = c.b * 255; d[j + 3] = 255; } t.needsUpdate = true; }
  /** What a storm left behind on the ground. list: [space, colour, strength] */
  scar(list) { const t = landU.uScar.value, d = t.image.data; d.fill(0); for (const [i, col, k] of list) { const c = C(col), j = this.cell[i]; d[j] = c.r * 255; d[j + 1] = c.g * 255; d[j + 2] = c.b * 255; d[j + 3] = 255 * k; } t.needsUpdate = true; }
  setOwner(i, o) { this.owner[i] = o; this.tint(i, o); this.flag(i); }
  /** A flag in its owner's colour stands on every space that somebody holds. Yours are bigger. */
  plant() {
    const n = this.pts.length, pole = paint(new THREE.CylinderGeometry(.035, .045, 1.25, 6).translate(0, .62, 0), '#f3e7cf'), knob = paint(new THREE.IcosahedronGeometry(.085, 0).translate(0, 1.28, 0), '#ffd24a', .4), cloth = new THREE.PlaneGeometry(.66, .42, 6, 1).translate(.35, 1.0, 0), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .68; p.setZ(i, Math.sin(x * 6) * .07 * x); p.setY(i, p.getY(i) + (p.getY(i) - 1) * -x * .35); } cloth.computeVertexNormals();
    this.poles = [pole, knob].map(g => new THREE.InstancedMesh(g, plantMat, n)); this.cloth = new THREE.InstancedMesh(cloth, new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0, shininess: 12 }), n);
    for (const m of [...this.poles, this.cloth]) { m.frustumCulled = false; m.castShadow = true; this.board.add(m); } for (let i = 0; i < n; i++) { this.cloth.setColorAt(i, C('#ffffff')); this.flag(i); }
  }
  flag(i, k = 1) {
    if (!this.cloth) return; const o = this.owner[i], q = this.pts[i], castle = !!this.spots?.[i]?.king, on = o >= 0 && !castle && !this.dead?.has(i), z = on ? (o === this.me ? 1.12 : .84) * k + .0001 : 0, m = new THREE.Matrix4().makeRotationY(-.25).scale(V(z, z, z)).setPosition(q.x - .62, q.y - .03, q.z + .12);
    for (const x of [...this.poles, this.cloth]) { x.setMatrixAt(i, m); x.instanceMatrix.needsUpdate = true; } if (on) { this.cloth.setColorAt(i, this.col[o]); this.cloth.instanceColor.needsUpdate = true; }
  }
  flags() { this.pts?.forEach((_, i) => this.flag(i)); }
  /** Every capital stands behind a glowing wall: its locked defence. */
  setWalls(v) {
    const M = map(v.n); v.players.forEach((p, i) => { const m = this.walls[i], mine = [v.tiles[p.castle]], shut = p.alive, key = shut ? 'on' : '';if (key === m.shown) return; m.shown = key; m.visible = !!shut; if (!shut) return; const p3 = [], uv = [], c = V(); mine.forEach(t => c.add(this.pts[t.i])); c.divideScalar(mine.length); const rad = Math.max(...mine.map(t => Math.hypot(this.pts[t.i].x - c.x, this.pts[t.i].z - c.z))) + .95, n = 56, at = k => { const a = k / n * TAU, x = c.x + Math.cos(a) * rad, z = c.z + Math.sin(a) * rad; return [x, ground(x, z), z]; };
      for (let k = 0; k < n; k++) { const A = at(k), B = at(k + 1), h = .95; p3.push(A[0], A[1] - .1, A[2], B[0], B[1] - .1, B[2], A[0], A[1] + h, A[2], B[0], B[1] - .1, B[2], B[0], B[1] + h, B[2], A[0], A[1] + h, A[2]); uv.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1); }
      const g = m.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(p3, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); });
  }
  pos(i, y = 0) { const p = this.pts[i]; return V(p.x, p.y + y, p.z); }
  /** Hang the moon and the giant where this window shows them, whatever its shape. */
  hang() { if (!this.moon) return; const G = this.goal, w = innerWidth, h = innerHeight, tall = w / h < .8, c = this.cam.clone(); c.clearViewOffset(); c.position.set(G.at.x + Math.sin(G.th) * Math.cos(G.ph) * G.d, G.at.y + Math.sin(G.ph) * G.d, G.at.z + Math.cos(G.th) * Math.cos(G.ph) * G.d); c.lookAt(G.at); c.setViewOffset(w, h, -G.ox, -G.oy, w, h); c.updateMatrixWorld(); const put = (m, x, y, d, s) => { const p = V(x, y, .5).unproject(c).sub(c.position).normalize(); m.position.copy(c.position).addScaledVector(p, d); m.scale.setScalar(s); m.lookAt(c.position); return p; }; const [mx, my, ms] = this.sky3 || (tall ? [0, .5, 8] : [-.42, .62, 9]), [gx, gy, gs] = this.giant3 || (tall ? [.75, -.5, 4] : [.66, .3, 7]); const far = G.d + (this.edge || 10) + 26, p = put(this.moon, mx, my, far, ms * far / 74); skyU.uM.value.copy(p); put(this.giant, gx, gy, far - 6, gs * far / 72); this.moon.rotateZ(-.12); this.lid(this.awake); }
  /** 0 asleep, 1 staring. */
  lid(k) { this.awake = k; for (const m of [this.moon, this.giant]) { const l = m?.parts.lids; if (l) { l.position.set(0, l.home.y + k * .12, l.home.z - k * .16); l.scale.set(1, 1 - k * .5, 1); } } }
  wake(k) { const a = this.awake || 0; if (a !== k) this.tween(1.4, x => this.lid(a + (k - a) * x)); }
  defSlot(i) { const a = Math.PI / 2 + [0, 1, -1][i % 3] * 1.05 + .5; return [Math.cos(a) * .8, Math.sin(a) * .8, a]; }
  // --- dice
  die() {
    const g = new THREE.IcosahedronGeometry(.8, 0), c = document.createElement('canvas'); c.width = 1280; c.height = 1024; const x = c.getContext('2d'), uv = []; x.fillStyle = '#1a1238'; x.fillRect(0, 0, 1280, 1024); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 20; i++) { const cx = i % 5 * 256 + 128, cy = (i / 5 | 0) * 256 + 128; x.strokeStyle = '#140b22'; x.lineWidth = 14; x.beginPath(); x.moveTo(cx, cy - 112); x.lineTo(cx - 112, cy + 82); x.lineTo(cx + 112, cy + 82); x.closePath(); x.fillStyle = i === 19 ? '#ffcf4a' : i % 2 ? '#3d2a86' : '#2c1d66'; x.fill(); x.stroke(); x.fillStyle = i === 19 ? '#4a1030' : '#fff6d8'; x.font = `800 ${i > 8 ? 116 : 136}px "Grenze Gotisch", serif`; x.fillText(i + 1, cx, cy + 22); if (i === 5 || i === 8) x.fillRect(cx - 22, cy + 62, 44, 6); uv.push(cx / 1280, 1 - (cy - 112) / 1024, (cx - 112) / 1280, 1 - (cy + 82) / 1024, (cx + 112) / 1280, 1 - (cy + 82) / 1024); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })); m.castShadow = true; return m;
  }
  dieQuat(d, face) { const p = d.geometry.attributes.position, i = (face - 1) * 3, a = V().fromBufferAttribute(p, i), b = V().fromBufferAttribute(p, i + 1), c = V().fromBufferAttribute(p, i + 2), m = a.clone().add(b).add(c).divideScalar(3), z = m.clone().normalize(), y = a.clone().sub(m).normalize(), x = V().crossVectors(y, z), local = new THREE.Matrix4().makeBasis(x, y, z); const w = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)).makeRotationFromQuaternion(this.cam.quaternion); return new THREE.Quaternion().setFromRotationMatrix(w.multiply(local.invert())); }
  async throwDice([a, b]) {
    const cam = this.cam, z = this.look.d * .42, k0 = z * Math.tan(cam.fov * Math.PI / 360), sc = k0 * .21, at = (x, y) => V(x * k0, y * k0, -z).applyQuaternion(cam.quaternion).add(cam.position), from = at(0, -1.2), upw = V(0, 1, 0).applyQuaternion(cam.quaternion); await Promise.all(this.dice.slice(0, b ? 2 : 1).map((d, i) => { const end = at(b ? (i ? .3 : -.3) : 0, .1), q = this.dieQuat(d, i ? b : a), ax = V(Math.random() - .5, Math.random(), Math.random() - .5).normalize(); d.visible = true; d.scale.setScalar(sc); return this.tween(1.15 + i * .12, k => { const b1 = k < .55 ? k / .55 : k < .8 ? (k - .55) / .25 : (k - .8) / .2, h = k < .55 ? (1 - b1 * b1) * 5 : k < .8 ? 4 * b1 * (1 - b1) * 1.1 : 4 * b1 * (1 - b1) * .3; d.position.lerpVectors(from, end, ease.out(Math.min(1, k * 1.15))); d.position.addScaledVector(upw, h * sc * .8); d.quaternion.copy(q); d.rotateOnWorldAxis(ax, (1 - ease.out(k)) * 22); }, ease.lin); })); clearTimeout(this.dt); this.dt = setTimeout(() => this.dice.forEach(d => { this.tween(.25, k => d.scale.setScalar(sc * (1.001 - k))).then(() => { d.visible = false; }); }), 1500 / (this.speed || 1));
  }
  // --- camera
  /** The part of the window the panels leave free: [left, top, right, bottom]. */
  free() { const w = innerWidth, h = innerHeight, tall = w / h < .8; if (tall) return [2, 214, w - 2, h - 236]; if (h < 521) return [130, 14, w - 120, h - 100]; return [w > 1100 ? 90 : 30, 40, w - (w > 1100 ? 90 : 30), h - 266]; }
  /** Point the camera so the given places fill the free part of the window. */
  frame(pts, th, ph) {
    const w = innerWidth, h = innerHeight, [l, t, r, b] = this.free(), at = V(); pts.forEach(p => at.add(p)); at.divideScalar(pts.length); const f = h / 2 / Math.tan(this.cam.fov * Math.PI / 360), back = V(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)), right = V(Math.cos(th), 0, -Math.sin(th)), up = V().crossVectors(back, right);
    const box = d => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = p.clone().sub(at), z = Math.max(1, d - q.dot(back)), x = q.dot(right) * f / z, y = -q.dot(up) * f / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
    let lo = 9, hi = 120; for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, q = box(d); if (q[2] - q[0] > r - l || q[3] - q[1] > b - t) lo = d; else hi = d; } const q = box(hi); Object.assign(this.goal, { th, ph, d: hi, ox: (l + r) / 2 - w / 2 - (q[0] + q[2]) / 2, oy: (t + b) / 2 - h / 2 - (q[1] + q[3]) / 2 }); this.goal.at.copy(at);
  }
  /** Lean in on some places while something happens there. rest() goes back to the view the player had. */
  peek(list) {
    clearTimeout(this.restT); if (!this.seats || !list.length) return; if (!this.saved) this.saved = { ...this.goal, at: this.goal.at.clone() }; const pts = [], r = innerWidth / innerHeight < .8 ? 3.9 : 5.6; for (const k of list) { const c = this.pos(k); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pts.push(V(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r)); } pts.push(c.add(V(0, 2.4, 0))); }
    this.frame(pts, this.saved.th, Math.min(this.saved.ph, .74)); this.goal.d = Math.min(this.goal.d, this.saved.d);
  }
  rest(ms = 0) { clearTimeout(this.restT); this.restT = setTimeout(() => { if (this.saved) { Object.assign(this.goal, this.saved); this.saved = null; } }, ms); }
  /** While a card is being dragged: show every space it could go to. unwide() goes back. */
  wide(list) {
    clearTimeout(this.restT); if (this.saved) { Object.assign(this.goal, this.saved); this.saved = null; } const was = { ...this.goal, at: this.goal.at.clone() }, c = this.cam.clone(), [l, t, r, b] = this.free(), G = this.goal, w = innerWidth, h = innerHeight; c.clearViewOffset(); c.position.set(G.at.x + Math.sin(G.th) * Math.cos(G.ph) * G.d, G.at.y + Math.sin(G.ph) * G.d, G.at.z + Math.cos(G.th) * Math.cos(G.ph) * G.d); c.lookAt(G.at); c.setViewOffset(w, h, -G.ox, -G.oy, w, h); c.updateMatrixWorld();
    const out = list.some(i => { const q = this.pos(i).project(c), x = (q.x * .5 + .5) * w, y = (.5 - q.y * .5) * h; return x < l + 14 || x > r - 14 || y < t || y > b + 20; }); if (!out) return; const f = this.focused; this.focus(-1); this.focused = f; this.back = was;
  }
  unwide() { if (this.back) { Object.assign(this.goal, this.back); this.back = null; } }
  focus(p = -1, snap) {
    clearTimeout(this.restT); this.saved = null; this.focused = p; if (!this.seats) return; const tall = innerWidth / innerHeight < .8, pts = [], near = p === -2 ? this.pts.filter(q => q.distanceTo(this.pts[this.seats[this.me].i]) < S * (tall ? 4.1 : 5.6)) : p < 0 ? this.pts : [this.seats[p].i, ...map(this.N).nb[this.seats[p].i]].map(i => this.pts[i]); near.forEach(q => { for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pts.push(V(q.x + x * 1.05, q.y, q.z + z * 1.05)); }); this.seats.forEach((s, i) => { if (p === -1 || p === i || p === -2 && i === this.me) pts.push(this.pos(s.i, 1.7)); });
    if (p >= 0) this.frame(pts, .2, .62); else this.frame(pts, tall ? .0 : .16, tall ? 1 : .82); if (snap) { const { at, ...g } = this.goal; Object.assign(this.look, g); this.look.at.copy(at); }
  }
  input(el) {
    const pts = new Map(); let moved = 0, pinch = 0, twist = 0, turn = false; el.addEventListener('contextmenu', e => e.preventDefault()); let held = false; el.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; if (held) { held = false; this.onGrab?.(null); } else held = pts.size === 1 && e.button === 0 && !e.shiftKey && !!this.onGrab?.(this.at(e.clientX, e.clientY), e); turn = e.button === 2 || e.shiftKey; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]); if (held) return; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); const an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (pinch) { this.saved = null; this.zoom(pinch / d); let q = an - twist; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; this.goal.th += q; this.pan(dx / 2, dy / 2); } pinch = d; twist = an; } else if (moved > 6) { this.saved = null; clearTimeout(this.restT); if (turn) { this.goal.th -= dx * .005; this.goal.ph = Math.min(1.3, Math.max(.45, this.goal.ph + dy * .004)); } else this.pan(dx, dy); } });
    const up = e => { if (pts.has(e.pointerId) && moved < 8 && e.type === 'pointerup' && e.button === 0) this.tap(e.clientX, e.clientY); pts.delete(e.pointerId); pinch = 0; held = false; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(1 + Math.sign(e.deltaY) * .08); }, { passive: false });
  }
  /** Slide over the land, as if the finger held it. */
  pan(dx, dy) { const G = this.goal, k = 2 * G.d * Math.tan(this.cam.fov * Math.PI / 360) / innerHeight, x = -dx * k, z = -dy * k / Math.max(.5, Math.sin(G.ph)), c = Math.cos(G.th), n = Math.sin(G.th); G.at.x += x * c + z * n; G.at.z += -x * n + z * c; const q = Math.hypot(G.at.x, G.at.z), m = this.E || 12; if (q > m) { G.at.x *= m / q; G.at.z *= m / q; } Object.assign(this.look, { ox: this.look.ox, oy: this.look.oy }); }
  zoom(k) { this.goal.d = Math.min(110, Math.max(9, this.goal.d * k)); }
  tap(x, y) { if (this.seats) this.onTap?.(this.at(x, y)); }
  /** How far up the ground is here. */
  soilAt(x, z) { return ground(x, z); }
  /** Which space is under this point of the window? -1 for none. */
  at(x, y) { if (!this.seats) return -1; const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.cam); const o = ray.ray.origin, d = ray.ray.direction, R0 = S * .56; let best = -1, bk = 1e9; this.pts.forEach((p, i) => { const k = (p.y + (this.peaks[i] ? .9 : 0) - o.y) / d.y; if (k > 0 && k < bk && Math.hypot(p.x - o.x - d.x * k, p.z - o.z - d.z * k) < R0) { bk = k; best = i; } }); return best; }
  toScreen(v) { const q = v.clone().project(this.cam); return [(q.x * .5 + .5) * innerWidth, (.5 - q.y * .5) * innerHeight, q.z < 1]; }
  sky(name = 'violet', ms = 1.6) { const t = (SKY[name] || SKY.violet).map(C), f = ['a', 'b', 'c'].map(k => skyU[k].value.clone()); this.tween(ms, k => ['a', 'b', 'c'].forEach((u, i) => skyU[u].value.lerpColors(f[i], t[i], k))); }
  shake(k) { this.shakeK = Math.max(this.shakeK, k); }
  flash(pos, color, power = 60, s = .5) { this.spark.color.set(color); this.spark.position.copy(pos); this.tween(s, k => { this.spark.intensity = power * .3 * (1 - k); }, ease.lin); }
  /** Run f(0..1) over some seconds. Finishes at once when the tab is hidden, so a game never stalls. */
  tween(sec, f, e = ease.io) { return new Promise(res => { if (document.hidden) { f(1); return res(); } const w = { t: 0, sec, f, e, res }; f(e(0)); this.tweens.add(w); }); }
  loop(now) {
    if (now - this.last > 4000 && this.tweens.size) { for (const w of [...this.tweens]) { w.f(1); w.res(); } this.tweens.clear(); }
    const raw = now - this.last; if (this.high && this.seats && !document.hidden && raw < 400 && this.t > 3) { this.slow = (this.slow ?? 16) * .985 + raw * .015; if (this.slow > 42 && (this.bad = (this.bad || 0) + raw) > 3000) { this.bad = 0; this.setQuality(false); } }
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt; skyU.uT.value = this.t; const sp = this.speed || 1;
    for (const w of [...this.tweens]) { w.t += dt * sp; const k = Math.min(1, w.t / w.sec); w.f(w.e(k)); if (k >= 1) { this.tweens.delete(w); w.res(); } }
    for (const m of this.live) act(m, this.t, m.walk); this.onFrame?.(dt, this.t);
    const L = this.look, G = this.goal, q = 1 - Math.exp(-dt * 4.2); if (this.orbit) G.th += dt * this.orbit; if (this.sway) G.th = .4 + Math.sin(this.t * .16) * .16; L.th += (G.th - L.th) * q; L.ph += (G.ph - L.ph) * q; L.d += (G.d - L.d) * q; L.at.lerp(G.at, q); L.ox += (G.ox - L.ox) * q; L.oy += (G.oy - L.oy) * q; this.cam.setViewOffset(innerWidth, innerHeight, -L.ox, -L.oy, innerWidth, innerHeight); this.shakeK *= Math.exp(-dt * 5); const s = this.shakeK, j = () => (Math.random() - .5) * s;
    this.cam.position.set(L.at.x + Math.sin(L.th) * Math.sin(Math.PI / 2 - L.ph + .0) * L.d + j(), L.at.y + Math.sin(L.ph) * L.d + j(), L.at.z + Math.cos(L.th) * Math.cos(L.ph) * L.d + j()); this.cam.lookAt(L.at); lookU.uT.value = this.t; this.dome.position.copy(this.cam.position); this.scene.fog.near = L.d + 4; this.scene.fog.far = L.d + 62;
    this.comp ? this.comp.render(dt) : this.r.render(this.scene, this.cam); this.afterFrame?.();
  }
}
export { THREE };
