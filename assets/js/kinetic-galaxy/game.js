// Kinetic Galaxy: fly from the Sun to Neptune. Loaded by gate.js after the member check.
import * as THREE from '../../vendor/three-r165/three.module.min.js';
import { EffectComposer } from '../../vendor/three-r165/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three-r165/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/three-r165/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/three-r165/addons/postprocessing/OutputPass.js';
{
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const wait = () => new Promise(r => setTimeout(r, 0));
const SELFTEST = location.hash === '#selftest';

/* ---------------- settings ---------------- */
const opt = { mode: 'cadet', auto: true, speak: true, sound: true, flipX: false, flipY: false, swap: false, narrator: 'clip:heart' };
let best = 0;
function loadSaved(d) {
  try { const s = JSON.parse(localStorage.getItem('kinetic-galaxy') || '{}'); Object.assign(opt, s.opt || {}); best = s.best || 0; } catch (e) {}
  if (d && d.opt) Object.assign(opt, d.opt);
  if (d && d.best) best = Math.max(best, d.best);
}
function save() { try { localStorage.setItem('kinetic-galaxy', JSON.stringify({ opt, best })); } catch (e) {} }

/* ---------------- noise ---------------- */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const G3 = new Float32Array([1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1]);
function makeNoise(seed) {
  const r = mulberry(seed), p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512), pm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm[i] = (perm[i] % 12) * 3; }
  const F = 1 / 3, G = 1 / 6;
  return (x, y, z) => {
    const s = (x + y + z) * F, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
    else { if (y0 < z0) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
    const x1 = x0 - i1 + G, y1 = y0 - j1 + G, z1 = z0 - k1 + G, x2 = x0 - i2 + 2 * G, y2 = y0 - j2 + 2 * G, z2 = z0 - k2 + 2 * G, x3 = x0 - 1 + 3 * G, y3 = y0 - 1 + 3 * G, z3 = z0 - 1 + 3 * G;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0, q, g;
    q = 0.6 - x0*x0 - y0*y0 - z0*z0; if (q > 0) { g = pm[ii + perm[jj + perm[kk]]]; q *= q; n += q * q * (G3[g]*x0 + G3[g+1]*y0 + G3[g+2]*z0); }
    q = 0.6 - x1*x1 - y1*y1 - z1*z1; if (q > 0) { g = pm[ii + i1 + perm[jj + j1 + perm[kk + k1]]]; q *= q; n += q * q * (G3[g]*x1 + G3[g+1]*y1 + G3[g+2]*z1); }
    q = 0.6 - x2*x2 - y2*y2 - z2*z2; if (q > 0) { g = pm[ii + i2 + perm[jj + j2 + perm[kk + k2]]]; q *= q; n += q * q * (G3[g]*x2 + G3[g+1]*y2 + G3[g+2]*z2); }
    q = 0.6 - x3*x3 - y3*y3 - z3*z3; if (q > 0) { g = pm[ii + 1 + perm[jj + 1 + perm[kk + 1]]]; q *= q; n += q * q * (G3[g]*x3 + G3[g+1]*y3 + G3[g+2]*z3); }
    return 32 * n;
  };
}
const N1 = makeNoise(11), N2 = makeNoise(29), N3 = makeNoise(47);
function fbm(N, x, y, z, o) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * N(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }
function ramp(st, t, c) {
  if (t <= st[0][0]) { c[0] = st[0][1]; c[1] = st[0][2]; c[2] = st[0][3]; return; }
  for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const a = st[i - 1], b = st[i], k = (t - a[0]) / (b[0] - a[0]); c[0] = a[1] + (b[1] - a[1]) * k; c[1] = a[2] + (b[2] - a[2]) * k; c[2] = a[3] + (b[3] - a[3]) * k; return; }
  const l = st[st.length - 1]; c[0] = l[1]; c[1] = l[2]; c[2] = l[3];
}
function mixTo(c, r, g, b, k) { c[0] += (r - c[0]) * k; c[1] += (g - c[1]) * k; c[2] += (b - c[2]) * k; }
function craters(n, seed, rmin, rmax) {
  const r = mulberry(seed), L = [];
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - u * u), rad = rmin + (rmax - rmin) * r() ** 3; L.push([s * Math.cos(th), u, s * Math.sin(th), rad, Math.cos(rad * 1.3)]); }
  return L;
}
function craterShade(L, x, y, z) {
  let m = 1;
  for (const c of L) { const d = x * c[0] + y * c[1] + z * c[2]; if (d < c[4]) continue; const q = Math.acos(Math.min(1, d)) / c[3]; m *= q < 0.85 ? 0.74 + 0.2 * q : q < 1.08 ? 1.16 : 1 - 0.05 * (1.3 - q) / 0.22; }
  return m;
}

/* ---------------- planet surfaces (painted with noise) ---------------- */
const OCEAN = [[0, 34, 98, 150], [0.25, 16, 62, 126], [1, 6, 26, 78]];
const LAND = [[0, 78, 118, 52], [0.22, 48, 96, 40], [0.5, 108, 98, 62], [0.78, 140, 128, 110], [1, 228, 228, 230]];
const DESERT = [[0, 208, 178, 124], [0.45, 188, 148, 98], [1, 150, 120, 92]];
const MARS = [[0, 92, 40, 24], [0.35, 148, 68, 38], [0.6, 188, 98, 54], [0.85, 214, 142, 92], [1, 232, 178, 132]];
const ROCK = [[0, 70, 66, 62], [0.5, 128, 122, 114], [1, 186, 180, 170]];
const VENUS = [[0, 170, 128, 74], [0.45, 222, 186, 122], [0.75, 240, 214, 160], [1, 250, 238, 205]];
const JUP = [[0, 140, 96, 68], [0.22, 186, 146, 106], [0.45, 226, 206, 172], [0.62, 242, 232, 214], [0.8, 204, 168, 126], [1, 166, 116, 80]];
const SAT = [[0, 176, 146, 102], [0.5, 222, 198, 148], [1, 242, 228, 190]];
const SUN = [[0, 255, 104, 18], [0.4, 255, 160, 44], [0.72, 255, 210, 104], [1, 255, 246, 204]];
const merC = craters(90, 3, 0.02, 0.22), moonC = craters(70, 5, 0.02, 0.25), marsC = craters(30, 7, 0.02, 0.1);

const SHADERS = {
  sun(x, y, z, lat, lon, c) { const n = fbm(N1, x * 9, y * 9, z * 9, 4) + 0.5 * fbm(N2, x * 2.5, y * 2.5, z * 2.5, 3); ramp(SUN, 0.5 + n * 1.2, c); },
  mercury(x, y, z, lat, lon, c) { ramp(ROCK, 0.5 + fbm(N1, x * 3, y * 3, z * 3, 5) * 1.1, c); const m = craterShade(merC, x, y, z); c[0] *= m; c[1] *= m * 0.98; c[2] *= m * 0.95; },
  venus(x, y, z, lat, lon, c) { const q = fbm(N1, x * 2, y * 2, z * 2, 4); ramp(VENUS, 0.62 + fbm(N2, x * 0.9 + q * 1.4, y * 2.6 + q, z * 0.9 + q * 1.4, 4) * 0.8, c); },
  earth(x, y, z, lat, lon, c) {
    const e = fbm(N1, x * 1.15, y * 1.15, z * 1.15, 6) + 0.05 * fbm(N2, x * 4, y * 4, z * 4, 3), al = Math.abs(lat) / DEG, sea = -0.01;
    if (e < sea) ramp(OCEAN, (sea - e) / 0.35, c);
    else { const m = fbm(N2, x * 2.5 + 7, y * 2.5, z * 2.5, 4), h = (e - sea) / 0.4; if (al > 12 && al < 35 && m < -0.04) ramp(DESERT, h, c); else ramp(LAND, h, c); }
    const ice = al + fbm(N2, x * 4, y * 4, z * 4, 3) * 16; if (ice > 70) mixTo(c, 236, 242, 248, smooth(70, 76, ice));
  },
  clouds(x, y, z, lat, lon, c) { const w = fbm(N3, x * 1.4, y * 1.4, z * 1.4, 3), v = fbm(N3, x * 2.4 + w * 1.1, y * 3.2 + w * 0.8, z * 2.4 + w * 1.1, 5); c[0] = c[1] = c[2] = 255; c[3] = smooth(0.06, 0.42, v) * 220; },
  moon(x, y, z, lat, lon, c) { ramp(ROCK, 0.62 + fbm(N1, x * 3, y * 3, z * 3, 5) * 0.9, c); if (fbm(N2, x * 1.3, y * 1.3, z * 1.3, 3) < -0.06) { c[0] *= 0.68; c[1] *= 0.68; c[2] *= 0.7; } const m = craterShade(moonC, x, y, z); c[0] *= m; c[1] *= m; c[2] *= m; },
  mars(x, y, z, lat, lon, c) {
    const e = fbm(N1, x * 2, y * 2, z * 2, 6), d = fbm(N2, x * 1.2, y * 1.2, z * 1.2, 3);
    ramp(MARS, 0.52 + e * 1.1 - (d > 0.08 ? 0.22 : 0), c); const m = craterShade(marsC, x, y, z); c[0] *= m; c[1] *= m; c[2] *= m;
    const al = Math.abs(lat) / DEG + fbm(N2, x * 5, y * 5, z * 5, 2) * 8; if (al > 78) mixTo(c, 240, 236, 232, smooth(78, 82, al));
  },
  jupiter(x, y, z, lat, lon, c) {
    const t1 = fbm(N1, x * 3, y * 3, z * 3, 5), b = Math.sin(lat * 15 + t1 * 0.75), b2 = Math.sin(lat * 37 + t1 * 1.5);
    ramp(JUP, 0.5 + 0.38 * b + 0.08 * b2 + fbm(N2, x * 8, y * 22, z * 8, 3) * 0.16, c);
    let dl = lon - 2.4; dl -= Math.round(dl / TAU) * TAU;
    const dx = dl * Math.cos(lat) / 0.2, dy = (lat + 0.38) / 0.09, e = dx * dx + dy * dy;
    if (e < 1.6) { const k = smooth(1.6, 0.4, e), s = 0.86 + 0.14 * Math.sin(e * 9 + t1 * 4); mixTo(c, 196 * s, 92 * s, 58 * s, k * 0.92); }
  },
  saturn(x, y, z, lat, lon, c) { const t1 = fbm(N1, x * 3, y * 3, z * 3, 4); ramp(SAT, 0.5 + 0.3 * Math.sin(lat * 11 + t1 * 0.6) + 0.08 * Math.sin(lat * 29) + fbm(N2, x * 6, y * 18, z * 6, 3) * 0.15, c); },
  uranus(x, y, z, lat, lon, c) { const k = 1 + 0.035 * Math.sin(lat * 8) + 0.03 * fbm(N1, x * 3, y * 8, z * 3, 3); c[0] = 158 * k; c[1] = 218 * k; c[2] = 226 * k; mixTo(c, 200, 238, 240, smooth(55, 80, Math.abs(lat) / DEG) * 0.5); },
  neptune(x, y, z, lat, lon, c) {
    const t1 = fbm(N1, x * 3, y * 3, z * 3, 4), b = Math.sin(lat * 9 + t1);
    c[0] = 46 + b * 10; c[1] = 86 + b * 14; c[2] = 196 + b * 16;
    let dl = lon - 1; dl -= Math.round(dl / TAU) * TAU; const dx = dl * Math.cos(lat) / 0.16, dy = (lat + 0.35) / 0.08, e = dx * dx + dy * dy;
    if (e < 1.3) mixTo(c, 22, 40, 118, smooth(1.3, 0.4, e) * 0.85);
    const s = fbm(N2, x * 2, y * 12, z * 2, 3); if (s > 0.34) mixTo(c, 236, 244, 255, smooth(0.34, 0.55, s) * 0.7);
  },
  sky(x, y, z, lat, lon, c) {
    // Milky Way: a soft band of light with dust lanes, brightest toward the galaxy's center
    const nx = 0.32, ny = 0.88, nz = 0.35, d = x * nx + y * ny + z * nz;
    const gc = Math.max(0, x * 0.9 - z * 0.42 - y * 0.12);
    const cl = 0.55 + 0.45 * fbm(N1, x * 5, y * 5, z * 5, 5);
    let band = Math.exp(-d * d / 0.018) * (0.35 + 0.9 * gc * gc) * cl;
    band *= 1 - 0.75 * Math.exp(-(d - 0.015) * (d - 0.015) / 0.0012) * smooth(-0.1, 0.3, fbm(N2, x * 9, y * 9, z * 9, 4));
    const neb = Math.max(0, fbm(N3, x * 2.2, y * 2.2, z * 2.2, 4) - 0.14) * 0.6;
    c[0] = 8 + band * (60 + 120 * gc) + neb * 50; c[1] = 10 + band * (64 + 86 * gc) + neb * 16; c[2] = 22 + band * (96 + 40 * gc) + neb * 70;
  }
};

const progress = { done: 0, total: 1 };
async function paint(W, H, shade, alpha) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data, c = [0, 0, 0, 255];
  for (let y = 0; y < H; y++) {
    const lat = Math.PI / 2 - (y + 0.5) / H * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = (x + 0.5) / W * TAU; c[3] = 255;
      shade(cl * Math.cos(lon), sl, -cl * Math.sin(lon), lat, lon, c);
      const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3];
    }
    if ((y & 15) === 15) { progress.done += W * 16; $('prog').style.width = (100 * progress.done / progress.total).toFixed(1) + '%'; await wait(); }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------------- renderer and scene ---------------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 1, 40000);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.82);
composer.addPass(bloom); composer.addPass(new OutputPass());
let useBloom = true;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 74 : 62; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const SUN_POS = new THREE.Vector3(-650, 60, -420), SUN_R = 260;
scene.add(new THREE.AmbientLight(0x8a9cc8, 0.16));
const sunLight = new THREE.PointLight(0xfff2e2, 3.2, 0, 0); sunLight.position.copy(SUN_POS); scene.add(sunLight);

function glowTexture(stops) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(s => gr.addColorStop(s[0], s[1])); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const dotTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.85)'], [0.6, 'rgba(255,255,255,.15)'], [1, 'rgba(255,255,255,0)']]);

/* stars: three layers of points that stay around the camera */
const sky = new THREE.Group(); scene.add(sky);
function starLayer(n, size, bandBias) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new THREE.Vector3(), tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
    if (Math.random() < bandBias) { const d = v.x * 0.32 + v.y * 0.88 + v.z * 0.35; v.x -= d * 0.32 * 0.92; v.y -= d * 0.88 * 0.92; v.z -= d * 0.35 * 0.92; }
    v.normalize().multiplyScalar(24000); pos.set([v.x, v.y, v.z], i * 3);
    const t = Math.random(); tint.setRGB(...(t < 0.15 ? [0.7, 0.8, 1] : t < 0.75 ? [1, 1, 1] : t < 0.92 ? [1, 0.93, 0.78] : [1, 0.75, 0.55]));
    const b = rand(0.45, 1); col.set([tint.r * b, tint.g * b, tint.b * b], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size, sizeAttenuation: false, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(g, m); p.frustumCulled = false; sky.add(p);
}
starLayer(6000, 1.6, 0.45); starLayer(1400, 2.6, 0.3); starLayer(180, 4.2, 0.2);
const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, color: 0x000000 });
const skyBall = new THREE.Mesh(new THREE.SphereGeometry(25000, 48, 32), skyMat); skyBall.renderOrder = -1; sky.add(skyBall);

/* the Sun */
const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.45, 1.2) });
const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), sunMat); sun.position.copy(SUN_POS); scene.add(sun);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,230,170,1)'], [0.18, 'rgba(255,190,90,.7)'], [0.4, 'rgba(255,130,40,.22)'], [1, 'rgba(255,90,20,0)']]), color: new THREE.Color(1.4, 1.2, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
sunGlow.scale.setScalar(SUN_R * 5.2); sunGlow.position.copy(SUN_POS); scene.add(sunGlow);

/* atmosphere glow shader */
function atmosphere(radius, color, strength, power) {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(...color) }, sunPos: { value: SUN_POS }, strength: { value: strength }, power: { value: power } },
    vertexShader: 'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 color;uniform vec3 sunPos;uniform float strength;uniform float power;varying vec3 vN;varying vec3 vW;void main(){vec3 V=normalize(cameraPosition-vW);vec3 N=normalize(vN);float rim=pow(1.0-abs(dot(N,V)),power);float lit=smoothstep(-0.35,0.45,dot(N,normalize(sunPos-vW)));gl_FragColor=vec4(color*rim*strength*lit,1.0);}',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), m);
}

/* rings for Saturn and Uranus */
function ringTexture(kind) {
  const W = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = 4; const g = cv.getContext('2d'), img = g.createImageData(W, 4);
  for (let i = 0; i < W; i++) {
    const r = i / W; let d = 0, br = 1;
    if (kind === 'saturn') {
      if (r < 0.18) { d = 0.16 + 0.12 * r / 0.18; br = 0.72; }
      else if (r < 0.47) d = 0.78 + 0.18 * Math.sin(r * 90);
      else if (r < 0.52) d = 0.05;
      else if (r < 0.78) { d = 0.52 + 0.12 * Math.sin(r * 140); br = 0.92; }
      else if (r > 0.9 && r < 0.915) d = 0.4;
      if (r > 0.725 && r < 0.738) d = 0.04;
      d = clamp(d + (Math.random() - 0.5) * 0.14, 0, 1);
    } else { for (const k of [0.25, 0.4, 0.55, 0.7, 0.95]) if (Math.abs(r - k) < 0.008) d = 0.55; }
    for (let y = 0; y < 4; y++) { const o = (y * W + i) * 4; img.data[o] = 222 * br; img.data[o + 1] = 202 * br; img.data[o + 2] = 160 * br; img.data[o + 3] = d * 255; }
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ringMesh(inner, outer, tex, color) {
  const geo = new THREE.RingGeometry(inner, outer, 160, 1), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - inner) / (outer - inner), 0.5);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

/* the route from the Sun to Neptune. km = distance from the Sun in millions of km */
const PLANETS = [
  { id: 'mercury', name: 'Mercury', r: 28, z: -1700, side: 1, y: 10, tilt: 0, km: 58, tex: [512, 256],
    fact: 'Mercury is the closest planet to the Sun. A year there is only 88 Earth days long.' },
  { id: 'venus', name: 'Venus', r: 52, z: -3200, side: -1, y: -15, tilt: 177, km: 108, tex: [512, 256], atm: [[1, 0.84, 0.55], 1.2, 2.4],
    fact: 'Venus is the hottest planet, about 465 °C (870 °F), because its thick clouds trap the Sun\'s heat.' },
  { id: 'earth', name: 'Earth', r: 56, z: -4700, side: 1, y: 20, tilt: 23, km: 150, tex: [1024, 512], atm: [[0.32, 0.6, 1], 1.6, 2.6], clouds: true, moon: true,
    fact: 'Earth is home! It is the only planet we know with life, and about 71 percent of it is covered by water.' },
  { id: 'mars', name: 'Mars', r: 38, z: -6200, side: -1, y: -10, tilt: 25, km: 228, tex: [512, 256], atm: [[1, 0.6, 0.4], 0.7, 3],
    fact: 'Mars looks red because its dust has rusty iron in it. It has Olympus Mons, the biggest volcano we know of.' },
  { id: 'jupiter', name: 'Jupiter', r: 230, z: -8800, side: 1, y: -30, tilt: 3, km: 778, tex: [1024, 512], atm: [[0.95, 0.82, 0.62], 0.7, 3],
    fact: 'Jupiter is the biggest planet. Its Great Red Spot is a giant storm wider than Earth.' },
  { id: 'saturn', name: 'Saturn', r: 190, z: -10500, side: -1, y: -60, tilt: 26, km: 1434, tex: [1024, 512], atm: [[0.96, 0.86, 0.62], 0.7, 3], rings: 'saturn', off: 530,
    fact: 'Saturn\'s rings are made of chunks of ice and rock. Saturn is so light for its size that it would float in a giant bathtub.' },
  { id: 'uranus', name: 'Uranus', r: 110, z: -12100, side: 1, y: 30, tilt: 98, km: 2871, tex: [256, 128], atm: [[0.5, 0.9, 1], 1.1, 2.5], rings: 'uranus', off: 330,
    fact: 'Uranus spins tipped over on its side, so it rolls around the Sun like a ball.' },
  { id: 'neptune', name: 'Neptune', r: 105, z: -13700, side: -1, y: -10, tilt: 28, km: 4495, tex: [512, 256], atm: [[0.36, 0.56, 1], 1.2, 2.5],
    fact: 'Neptune has the fastest winds in the solar system, faster than 2,000 km per hour.' }
];
const BELT = { name: 'Asteroid belt', fact: 'Between Mars and Jupiter is the asteroid belt, where millions of space rocks circle the Sun. Watch out!' };
const SUN_FACT = 'The Sun is a star. About 1.3 million Earths could fit inside it.';
const START_Z = 260, FINISH_Z = -14450;
const sphereGeo = new THREE.SphereGeometry(1, 96, 64);

for (const p of PLANETS) {
  p.x = p.side * (p.off || p.r * 1.15 + 70);
  p.group = new THREE.Group(); p.group.position.set(p.x, p.y, p.z); scene.add(p.group);
  p.spin = new THREE.Group(); p.spin.rotation.z = p.tilt * DEG; if (p.id === 'saturn') p.spin.rotation.x = 0.28; if (p.id === 'uranus') { p.spin.rotation.set(Math.PI / 2 - 0.15, 0, 0.2); }
  p.group.add(p.spin);
  p.mat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1, metalness: 0 });
  p.mesh = new THREE.Mesh(sphereGeo, p.mat); p.mesh.scale.setScalar(p.r); p.spin.add(p.mesh);
  if (p.atm) p.group.add(atmosphere(p.r * (p.r > 100 ? 1.025 : 1.04), ...p.atm));
  if (p.rings === 'saturn') p.spin.add(ringMesh(p.r * 1.24, p.r * 2.35, ringTexture('saturn'), 0xf2eadc));
  if (p.rings === 'uranus') p.spin.add(ringMesh(p.r * 1.6, p.r * 2.0, ringTexture('uranus'), 0x9fb6bf));
  if (p.clouds) { p.cloudMat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1 }); p.cloud = new THREE.Mesh(sphereGeo, p.cloudMat); p.cloud.scale.setScalar(p.r * 1.012); p.cloud.visible = false; p.spin.add(p.cloud); }
  if (p.moon) { p.moonMat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 1 }); p.moonMesh = new THREE.Mesh(sphereGeo, p.moonMat); p.moonMesh.scale.setScalar(15); p.moonMesh.position.set(150, 55, 300); p.group.add(p.moonMesh); }
  const l = document.createElement('div'); l.className = 'lbl'; l.textContent = p.name; $('labels').appendChild(l); p.label = l;
}
PLANETS.find(p => p.id === 'earth').label.textContent = 'Earth';
const moonLabel = document.createElement('div'); moonLabel.className = 'lbl'; moonLabel.textContent = 'The Moon'; moonLabel.style.fontSize = '17px'; $('labels').appendChild(moonLabel);
const sunLabel = document.createElement('div'); sunLabel.className = 'lbl'; sunLabel.textContent = 'The Sun'; $('labels').appendChild(sunLabel);
const MARS_Z = -6200, JUP_Z = -8800, SAT_Z = -10500;

async function buildWorld() {
  const jobs = [[1024, 512, 'sky', t => { skyMat.map = t; skyMat.color.set(0xffffff); skyMat.needsUpdate = true; }],
    [512, 256, 'sun', t => { sunMat.map = t; sunMat.needsUpdate = true; }]];
  for (const p of PLANETS) {
    jobs.push([p.tex[0], p.tex[1], p.id, t => { p.mat.map = t; p.mat.color.set(0xffffff); p.mat.needsUpdate = true; }]);
    if (p.clouds) jobs.push([1024, 512, 'clouds', t => { p.cloudMat.map = t; p.cloud.visible = true; p.cloudMat.needsUpdate = true; }]);
    if (p.moon) jobs.push([512, 256, 'moon', t => { p.moonMat.map = t; p.moonMat.color.set(0xffffff); p.moonMat.needsUpdate = true; }]);
  }
  progress.total = jobs.reduce((s, j) => s + j[0] * j[1], 0);
  for (const [w, h, k, set] of jobs) set(await paint(w, h, SHADERS[k]));
}

/* ---------------- the ship ---------------- */
function makeShip() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xeef2f8, metalness: 0.35, roughness: 0.35, emissive: 0x26344c, emissiveIntensity: 0.7 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff7a2f, metalness: 0.2, roughness: 0.45, emissive: 0x6a2400, emissiveIntensity: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a3346, metalness: 0.6, roughness: 0.4, emissive: 0x0b1020 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x58d8ff, metalness: 0.1, roughness: 0.1, emissive: 0x1a6a90, emissiveIntensity: 1 });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.95, 0.75, 4.6, 18), white, 0, 0, 0, Math.PI / 2);
  add(new THREE.ConeGeometry(0.75, 2.2, 18), white, 0, 0, -3.4, -Math.PI / 2);
  add(new THREE.CylinderGeometry(0.98, 0.9, 0.55, 18), orange, 0, 0, -0.9, Math.PI / 2);
  const cp = add(new THREE.SphereGeometry(0.62, 18, 12), glass, 0, 0.5, -1.7); cp.scale.set(0.9, 0.75, 1.7);
  for (const s of [1, -1]) {
    const sh = new THREE.Shape(); sh.moveTo(0.6 * s, -0.5); sh.lineTo(3.7 * s, 1.0); sh.lineTo(3.7 * s, 1.9); sh.lineTo(0.6 * s, 2.0); sh.closePath();
    const w = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }), white); w.rotation.x = Math.PI / 2; w.position.y = 0.08; g.add(w);
    add(new THREE.BoxGeometry(0.28, 0.38, 1.2), orange, 3.7 * s, 0, 1.45);
    add(new THREE.CylinderGeometry(0.38, 0.44, 1.3, 14), dark, 0.9 * s, -0.12, 2.3, Math.PI / 2);
    const glow = add(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 4) }), 0.9 * s, -0.12, 2.96); glow.scale.z = 0.4;
    const fl = add(new THREE.ConeGeometry(0.3, 2.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 3), transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }), 0.9 * s, -0.12, 4.2, Math.PI / 2);
    (g.userData.flames ||= []).push(fl);
  }
  add(new THREE.BoxGeometry(0.14, 1.4, 1.3), orange, 0, 0.85, 1.6);
  return g;
}
const ship = makeShip(); scene.add(ship);

/* ---------------- game objects ---------------- */
const rockGeos = [];
for (let v = 0; v < 6; v++) {
  const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, N = makeNoise(100 + v), seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = x.toFixed(3) + y.toFixed(3) + z.toFixed(3);
    let k = seen.get(key); if (k === undefined) { k = 1 + 0.32 * N(x * 1.4, y * 1.4, z * 1.4) + 0.1 * N(x * 4, y * 4, z * 4); seen.set(key, k); }
    p.setXYZ(i, x * k * (v % 2 ? 1.25 : 1), y * k, z * k * (v % 3 ? 0.85 : 1));
  }
  geo.computeVertexNormals(); rockGeos.push(geo);
}
const rockMats = [0x8c8278, 0x6e645b, 0x9a8c7c, 0x7a6a58].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
const iceMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ef, roughness: 0.6, flatShading: true, emissive: 0x13303a });
const crystalGeo = new THREE.OctahedronGeometry(1, 0), crystalMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: new THREE.Color(1.6, 1.05, 0.15), roughness: 0.3, metalness: 0.2, flatShading: true });
const shieldMat = new THREE.MeshStandardMaterial({ color: 0x5ef0a0, emissive: new THREE.Color(0.3, 1.7, 0.7), transparent: true, opacity: 0.9 });
const gateMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.0, 3.0) }), gateGeo = new THREE.TorusGeometry(6, 0.45, 10, 48);
const boltGeo = new THREE.CylinderGeometry(0.13, 0.13, 3.2, 6), boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 3.4, 1.6) });

let rocks = [], items = [], bolts = [], gates = [], decor = [];
function addRock(x, y, z, s, solid = true) {
  const m = new THREE.Mesh(rockGeos[Math.floor(Math.random() * 6)], S && S.z < SAT_Z + 800 ? iceMat : rockMats[Math.floor(Math.random() * 4)]);
  m.position.set(x, y, z); m.scale.setScalar(0.01); m.rotation.set(rand(0, TAU), rand(0, TAU), 0); scene.add(m);
  const r = { m, s, hp: s > 5.5 ? 2 : 1, age: 0, vx: rand(-1, 1) * 2, vy: rand(-1, 1) * 1.5, vz: solid ? rand(0, CFG.rockVz) : 0, ax: rand(-1, 1), ay: rand(-1, 1), solid };
  (solid ? rocks : decor).push(r); return r;
}
function addItem(kind, x, y, z) {
  let m;
  if (kind === 'crystal') { m = new THREE.Mesh(crystalGeo, crystalMat); m.scale.set(1.1, 1.5, 1.1); S.crystalsSpawned++; }
  else { m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 2), shieldMat)); const t = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 32), gateMat); m.add(t); }
  m.position.set(x, y, z); scene.add(m); items.push({ m, kind, t: rand(0, 6) });
}
function addGate(x, y, z) { const m = new THREE.Mesh(gateGeo, gateMat); m.position.set(x, y, z); scene.add(m); gates.push({ m, done: false }); }
function clearObjects() { for (const L of [rocks, items, bolts, gates, decor]) for (const o of L) scene.remove(o.m); rocks = []; items = []; bolts = []; gates = []; decor = []; }

/* particles: sparks and dust from explosions */
const PN = 1200, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pBase = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN);
let pHead = 0;
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 1.1, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
parts.frustumCulled = false; scene.add(parts);
function burst(x, y, z, n, col, speed, life) {
  for (let i = 0; i < n; i++) {
    const k = pHead; pHead = (pHead + 1) % PN; const o = k * 3;
    const u = rand(-1, 1), th = rand(0, TAU), s = Math.sqrt(1 - u * u), sp = speed * rand(0.25, 1);
    pPos[o] = x; pPos[o + 1] = y; pPos[o + 2] = z; pVel[o] = s * Math.cos(th) * sp; pVel[o + 1] = u * sp; pVel[o + 2] = s * Math.sin(th) * sp - S.speed * 0.6;
    pBase[o] = col[0] * rand(0.7, 1.2); pBase[o + 1] = col[1] * rand(0.7, 1.2); pBase[o + 2] = col[2]; pMax[k] = pLife[k] = life * rand(0.5, 1);
  }
}
function updateParticles(dt) {
  for (let k = 0; k < PN; k++) {
    const o = k * 3;
    if (pLife[k] <= 0) { pCol[o] = pCol[o + 1] = pCol[o + 2] = 0; continue; }
    pLife[k] -= dt; const f = Math.max(0, pLife[k] / pMax[k]), d = Math.pow(0.35, dt);
    pPos[o] += pVel[o] * dt; pPos[o + 1] += pVel[o + 1] * dt; pPos[o + 2] += pVel[o + 2] * dt; pVel[o] *= d; pVel[o + 1] *= d; pVel[o + 2] *= d;
    pCol[o] = pBase[o] * f; pCol[o + 1] = pBase[o + 1] * f; pCol[o + 2] = pBase[o + 2] * f;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}

/* speed streaks */
const DN = 260, dPos = new Float32Array(DN * 6), dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
const dust = new THREE.LineSegments(dGeo, new THREE.LineBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
dust.frustumCulled = false; scene.add(dust);
const dustP = []; for (let i = 0; i < DN; i++) dustP.push([rand(-90, 90), rand(-60, 60), rand(-500, 20)]);

/* ---------------- sound ---------------- */
let AC = null, master = null, noiseBuf = null, hum = null;
function audioInit() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = opt.sound ? 0.5 : 0; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; hum = AC.createGain(); hum.gain.value = 0; f.connect(hum).connect(master);
    for (const fr of [55, 55.8, 82.5]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); }
  } catch (e) { AC = null; }
}
function tone(type, f1, f2, dur, vol, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(vol, dur, f) {
  if (!AC) return; const t = AC.currentTime, s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(120, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
}
const sfx = {
  zap: () => tone('square', 1100, 300, 0.09, 0.035),
  pop: () => noise(0.35, 0.35, 1400),
  gem: () => { tone('sine', 988, 1480, 0.12, 0.1); tone('sine', 1480, 1976, 0.12, 0.06, 0.06); },
  gate: () => [660, 880, 1100, 1320].forEach((f, i) => tone('triangle', f, f * 1.01, 0.16, 0.09, i * 0.07)),
  hit: () => { tone('sawtooth', 240, 50, 0.4, 0.14); noise(0.5, 0.5, 900); },
  shield: () => { tone('sine', 440, 880, 0.35, 0.12); tone('sine', 660, 1320, 0.35, 0.06, 0.1); },
  planet: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.3, 0.08, i * 0.12))
};
function setSound(on) { opt.sound = on; if (master) master.gain.value = on ? 0.5 : 0; save(); }
/* Voice: pick the most human-sounding voice this browser has.
   Best: Microsoft "Natural" voices (Edge), downloaded Apple Premium or Enhanced voices,
   then Google's online voices (Chrome), then the better built-in Apple voices. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|zarvox|trinoids|whisper|good news|jester|organ|superstar|ralph|fred|junior|kathy|princess|hysterical|deranged|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|espeak/i;
function voiceScore(v) {
  if (!/^en/i.test(v.lang) || NOVELTY.test(v.name)) return -1;
  let s = 0;
  if (/natural/i.test(v.name)) s += 100;
  if (/premium/i.test(v.name)) s += 90;
  if (/enhanced/i.test(v.name)) s += 80;
  if (/^Google (US|UK) English/i.test(v.name)) s += 60;
  if (/\b(ava|zoe|samantha|allison|susan|evan|nathan|joelle|noelle|serena|karen|daniel|moira|tessa)\b/i.test(v.name)) s += 40;
  if (/\b(aria|jenny|guy|ana|michelle|emma|brian|andrew|ava)\b/i.test(v.name)) s += 10;
  if (!v.localService) s += 5;
  if (/en[-_]US/i.test(v.lang)) s += 4;
  return s;
}
let voices = [];
function loadVoices() {
  voices = !('speechSynthesis' in window) ? [] : speechSynthesis.getVoices().filter(v => voiceScore(v) >= 0).sort((a, b) => voiceScore(b) - voiceScore(a));
  const sel = $('voiceSel'), keep = opt.narrator ?? 'clip:heart';
  sel.innerHTML = '<option value="clip:heart">Natural voice: Nova (recommended)</option><option value="clip:michael">Natural voice: Orion</option><option value="">Browser voice: best on this computer' + (voices[0] ? ' (' + voices[0].name.replace(/^Microsoft /, '').replace(/ Online.*$/, '') + ')' : '') + '</option>';
  for (const v of voices) { const o = document.createElement('option'); o.value = v.name; o.textContent = 'Browser voice: ' + v.name + (voiceScore(v) >= 40 ? '' : ' (basic)'); sel.appendChild(o); }
  sel.value = keep.startsWith('clip:') || voices.some(v => v.name === keep) ? keep : (keep === '' ? '' : 'clip:heart');
}
function pickVoice() { return voices.find(v => v.name === opt.narrator) || voices[0] || null; }
/* Recorded narration: natural voices made ahead of time (window.KG_CLIPS, at the end of the page).
   They sound the same in every browser and need no internet. Browser voices are the fallback. */
let clipAudio = null;
function stopSpeech() { if (clipAudio) { try { clipAudio.pause(); } catch (e) {} clipAudio = null; } try { speechSynthesis.cancel(); } catch (e) {} }
function say(key, text, force) {
  if (!opt.speak && !force) return;
  stopSpeech();
  const n = opt.narrator ?? 'clip:heart', set = n.startsWith('clip:') && window.KG_CLIPS && window.KG_CLIPS[n.slice(5)];
  if (set && set[key]) { try { clipAudio = new Audio(set[key]); clipAudio.play().catch(() => speak(text, true)); return; } catch (e) {} }
  speak(text, true);
}
function speak(text, force) {
  if ((!opt.speak && !force) || !('speechSynthesis' in window)) return;
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const v = pickVoice(), good = v && voiceScore(v) >= 60;
    // say it one sentence at a time: it sounds less rushed, and Chrome's online voices stop on long text
    const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
    for (const t of parts) {
      const u = new SpeechSynthesisUtterance(t.trim());
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = good ? 0.98 : 0.92; u.pitch = 1; u.volume = 1;
      speechSynthesis.speak(u);
    }
  } catch (e) {}
}
if ('speechSynthesis' in window) { speechSynthesis.addEventListener?.('voiceschanged', loadVoices); setTimeout(loadVoices, 50); setTimeout(loadVoices, 1500); }

/* ---------------- input ---------------- */
const keys = {};
const mouse = { on: false, x: 0, y: 0, down: false, last: 0 };
const touch = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
let fireHeld = false;
const tilt = { src: null, roll: 0, pitch: 0, fire: 0, jx: 0, jy: 0, jsw: 0, btn: 0, fmt: '', r0: 0, p0: 0, has: false, count: 0, rate: 0, t0: performance.now() };
addEventListener('keydown', e => {
  keys[e.code] = true; mouse.on = false;
  if (e.code === 'Space') { fireHeld = true; e.preventDefault(); }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyC') recenter();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') fireHeld = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; fireHeld = false; });
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { mouse.down = true; mouse.on = true; }
  else if (touch.id === null) { touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.dx = touch.dy = 0; $('fireBtn').hidden = S.state !== 'play'; }
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = -(e.clientY / innerHeight * 2 - 1); if (S.state === 'play' && Math.abs(e.movementX) + Math.abs(e.movementY) > 1) mouse.on = true; mouse.last = performance.now(); }
  else if (e.pointerId === touch.id) { touch.dx = e.clientX - touch.ox; touch.dy = e.clientY - touch.oy; }
});
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') mouse.down = false; if (e.pointerId === touch.id) { touch.id = null; touch.dx = touch.dy = 0; } });
addEventListener('pointercancel', e => { if (e.pointerId === touch.id) { touch.id = null; touch.dx = touch.dy = 0; } });
const fb = $('fireBtn');
fb.addEventListener('pointerdown', e => { e.stopPropagation(); fireHeld = true; });
fb.addEventListener('pointerup', () => fireHeld = false); fb.addEventListener('pointerleave', () => fireHeld = false);
if (matchMedia('(pointer:coarse)').matches) fb.hidden = false;

function shape(v) { const dz = 4, full = opt.mode === 'cadet' ? 24 : 30; return Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - dz) / (full - dz)); }
function stick() {
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1; if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y += 1; if (keys.ArrowDown || keys.KeyS) y -= 1;
  if (tilt.src && tilt.has) { let r = tilt.roll - tilt.r0, p = tilt.pitch - tilt.p0; if (opt.swap) [r, p] = [p, r]; if (opt.flipX) r = -r; if (opt.flipY) p = -p; x += shape(r); y += shape(p); }
  if (tilt.src && tilt.has && tilt.fmt === 'seven') { const j = v => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88; x += j(tilt.jx); y += j(tilt.jy); }
  if (touch.id !== null) { x += clamp(touch.dx / 70, -1, 1); y += clamp(-touch.dy / 70, -1, 1); }
  if (mouse.on && !x && !y) { const tx = mouse.x * 46, ty = mouse.y * 30; x = clamp((tx - S.x) / 7, -1, 1); y = clamp((ty - S.y) / 7, -1, 1); }
  return [clamp(x, -1, 1), clamp(y, -1, 1)];
}

/* controller lines. Two formats are accepted:
   1. "roll,pitch" or "roll,pitch,fire": angles in degrees, fire 0 or 1
   2. "ax,ay,az,jx,jy,jsw,btn": the seven-field line from the Grok hardware spec.
      ax, ay, az are tilt axes from -1 to 1 (gravity in g), jx, jy a joystick from -1 to 1,
      jsw the joystick click and btn a push button (0 or 1, 1 = pressed).
   A JSON object per line with the same names also works. Lines starting with # are skipped. */
let lineBuf = '';
const asinDeg = v => Math.asin(clamp(v, -1, 1)) / DEG;
function useReading(o) {
  const prevBtn = tilt.btn, prevSw = tilt.jsw;
  if (o.ax !== undefined) {
    tilt.fmt = 'seven'; tilt.roll = asinDeg(o.ay); tilt.pitch = asinDeg(-o.ax);
    tilt.jx = o.jx || 0; tilt.jy = o.jy || 0; tilt.jsw = o.jsw ? 1 : 0; tilt.btn = o.btn ? 1 : 0; tilt.fire = tilt.btn;
  } else { tilt.fmt = 'degrees'; tilt.roll = o.roll; tilt.pitch = o.pitch; tilt.fire = o.fire ? 1 : 0; tilt.btn = tilt.fire; }
  tilt.count++;
  if (!tilt.has) { tilt.has = true; recenter(); return; }
  if (tilt.jsw && !prevSw) recenter();          // joystick click = recenter the tilt
  if (tilt.btn && !prevBtn) buttonPress();       // button starts, resumes and continues from the menus
}
function onText(chunk) {
  lineBuf += chunk; let i;
  while ((i = lineBuf.search(/[\r\n]/)) >= 0) {
    const line = lineBuf.slice(0, i).trim(); lineBuf = lineBuf.slice(i + 1);
    if (!line || line[0] === '#') continue;
    if (line[0] === '{') { try { const o = JSON.parse(line); if (Number.isFinite(o.ax) && Number.isFinite(o.ay)) useReading(o); else if (Number.isFinite(o.roll) && Number.isFinite(o.pitch)) useReading(o); } catch (e) {} continue; }
    const v = line.split(/[,\s;]+/).map(Number);
    if (v.length >= 5 && v.slice(0, 5).every(Number.isFinite)) useReading({ ax: v[0], ay: v[1], az: v[2], jx: v[3], jy: v[4], jsw: v[5] || 0, btn: v[6] || 0 });
    else if (v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) useReading({ roll: v[0], pitch: v[1], fire: Number.isFinite(v[2]) ? v[2] : 0 });
  }
  if (lineBuf.length > 300) lineBuf = '';
}
function buttonPress() {
  if (S.state === 'menu' && !$('launch').disabled) startGame(false);
  else if (S.state === 'paused') togglePause();
  else if (S.state === 'down') startGame(true);
  else if (S.state === 'done') startGame(false);
}
function recenter() { if (!tilt.has) return; tilt.r0 = tilt.roll; tilt.p0 = tilt.pitch; toast('Centered'); }
function setSrc(src, msg) { tilt.src = src; $('chip').textContent = src ? 'Controller: ' + src : 'Keyboard, mouse or touch'; $('chip').classList.toggle('live', !!src); $('ctrlMsg').textContent = msg; }
const SERVICE = '7a1f0001-5c3b-4e2a-9d6f-1b2c3d4e5f60', CHAR = '7a1f0002-5c3b-4e2a-9d6f-1b2c3d4e5f60';
const blocked = 'This page can\'t reach Bluetooth or USB here. Open the game file kinetic-galaxy.html in Chrome or Edge on your computer to use the controller.';
$('btBtn').onclick = async () => {
  if (!navigator.bluetooth) { $('ctrlMsg').textContent = 'This browser has no Bluetooth. Use Chrome or Edge on a computer.'; return; }
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }, { namePrefix: 'KineticTilt' }, { namePrefix: 'GalaxyFlight' }, { name: 'TiltFlight' }], optionalServices: [SERVICE] });
    const connect = async () => {
      const gatt = await dev.gatt.connect(), ch = await (await gatt.getPrimaryService(SERVICE)).getCharacteristic(CHAR), dec = new TextDecoder();
      ch.addEventListener('characteristicvaluechanged', e => onText(dec.decode(e.target.value) + '\n'));
      await ch.startNotifications(); setSrc('wireless', 'Connected to ' + (dev.name || 'controller') + '. Hold it level and press Recenter.');
    };
    dev.addEventListener('gattserverdisconnected', () => { setSrc(null, 'Wireless controller lost. Trying to reconnect…'); setTimeout(() => connect().catch(() => setSrc(null, 'Controller disconnected. Press Connect wireless to try again.')), 900); });
    await connect();
  } catch (e) { $('ctrlMsg').textContent = /policy|disallowed|SecurityError/i.test(e.message + e.name) ? blocked : 'Bluetooth: ' + e.message; }
};
$('usbBtn').onclick = async () => {
  if (!navigator.serial) { $('ctrlMsg').textContent = 'This browser has no USB serial. Use Chrome or Edge on a computer.'; return; }
  try {
    const port = await navigator.serial.requestPort(); await port.open({ baudRate: 115200 }); setSrc('USB cable', 'Connected by USB. Hold it level and press Recenter.');
    const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader();
    (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; onText(value); } } catch (e) {} setSrc(null, 'USB controller unplugged.'); })();
  } catch (e) { $('ctrlMsg').textContent = /policy|disallowed|SecurityError/i.test(e.message + e.name) ? blocked : 'USB: ' + e.message; }
};
$('recBtn').onclick = () => { recenter(); if (!tilt.has) $('ctrlMsg').textContent = 'Connect the controller first, then hold it level and press Recenter.'; };
for (const [id, k] of [['flipX', 'flipX'], ['flipY', 'flipY'], ['swapXY', 'swap']]) { $(id).checked = opt[k]; $(id).onchange = e => { opt[k] = e.target.checked; save(); }; }
setInterval(() => {
  const now = performance.now(); tilt.rate = Math.round(tilt.count * 1000 / (now - tilt.t0)); tilt.count = 0; tilt.t0 = now;
  $('readout').textContent = !tilt.has ? 'roll –  pitch –  fire –' : `roll ${tilt.roll.toFixed(1)}°  pitch ${tilt.pitch.toFixed(1)}°  ` + (tilt.fmt === 'seven' ? `stick ${tilt.jx.toFixed(2)},${tilt.jy.toFixed(2)}  click ${tilt.jsw}  button ${tilt.btn}` : `fire ${tilt.fire ? 1 : 0}`) + `  · ${tilt.rate} readings a second`;
}, 500);

/* ---------------- game state ---------------- */
const MODES = {
  cadet: { speed: 55, rocks: 0.75, belt: 2.0, rockVz: 8, hearts: 5, steer: 34, mult: 1, magnet: 9, assist: true },
  pilot: { speed: 82, rocks: 1.5, belt: 3.6, rockVz: 26, hearts: 3, steer: 46, mult: 2, magnet: 4, assist: false }
};
let CFG = MODES.cadet;
const S = { state: 'menu', z: START_Z, x: 0, y: 0, vx: 0, vy: 0, speed: 0, score: 0, crystals: 0, crystalsSpawned: 0, rocksZapped: 0, hearts: 5, inv: 0, shake: 0, fireCd: 0, next: 0, belt: false,
  tRock: 0, tPat: 0, tGate: 0, tShield: 0, tDecor: 0, t: 0, check: null, timeScale: 1, side: 1 };
const HEART = '<svg viewBox="0 0 24 24"><path fill="FILL" stroke="#fff" stroke-width="1.4" d="M12 21s-7.5-4.7-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.1 1.7-1.8 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.3 12 21 12 21z"/></svg>';
function drawHearts() { let h = ''; for (let i = 0; i < CFG.hearts; i++) h += HEART.replace('FILL', i < S.hearts ? '#ff5a7a' : 'rgba(255,255,255,.12)'); $('hearts').innerHTML = h; }
function drawRoute() {
  let h = '<i class="sun seen" title="Sun"></i>';
  PLANETS.forEach((p, i) => { h += `<i class="${i < S.next ? 'seen' : i === S.next ? 'next' : ''}" title="${p.name}"></i>`; });
  $('route').innerHTML = h;
}
let toastT = 0, factT = 0;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = 1.4; }
function fact(title, body, said, key) { $('factT').textContent = title; $('factB').textContent = body; $('fact').classList.add('on'); factT = 10; say(key, (said || 'Here comes ' + title + '!') + ' ' + body); }
function addScore(n) { S.score += n * CFG.mult; $('score').textContent = S.score.toLocaleString(); }

function show(id) {
  for (const s of ['menu', 'pause', 'down', 'done']) $(s).hidden = s !== id;
  $('ov').hidden = !id; $('ov').classList.toggle('mid', !!id && id !== 'menu');
  $('hud').hidden = !(S.state === 'play' || S.state === 'paused' || S.state === 'down');
  if (id === 'menu') $('ctrlHome').appendChild($('ctrlBox')); if (id === 'pause') $('ctrlPause').appendChild($('ctrlBox'));
}
function startGame(fromCheck) {
  audioInit(); if (AC && AC.state === 'suspended') AC.resume();
  CFG = MODES[opt.mode]; clearObjects();
  const c = fromCheck && S.check;
  Object.assign(S, { state: 'play', z: c ? c.z : START_Z, x: 0, y: 0, vx: 0, vy: 0, speed: CFG.speed, hearts: CFG.hearts, inv: 2, shake: 0, fireCd: 0,
    score: c ? c.score : 0, crystals: c ? c.crystals : 0, crystalsSpawned: c ? c.spawned : 0, rocksZapped: c ? c.rocks : 0, next: c ? c.next : 0, tRock: -2.5, tPat: 1.2, tGate: 6, tShield: 20, t: 0 });
  if (!c) S.check = null;
  for (const p of PLANETS) p.told = PLANETS.indexOf(p) < S.next; BELT.told = S.z < MARS_Z - 300;
  addScore(0); $('cry').textContent = S.crystals; drawHearts(); drawRoute(); show(null);
  if (hum) hum.gain.value = 0.06;
  if (!c) setTimeout(() => S.state === 'play' && fact('The Sun', SUN_FACT, 'Look out your window, that big glowing ball is the Sun!', 'sun'), 600);
}
function togglePause() {
  if (S.state === 'play') { S.state = 'paused'; show('pause'); if (hum) hum.gain.value = 0; }
  else if (S.state === 'paused') { S.state = 'play'; show(null); if (hum) hum.gain.value = 0.06; }
}
function toMenu() { S.state = 'menu'; clearObjects(); S.z = START_Z; S.x = S.y = 0; if (hum) hum.gain.value = 0; stopSpeech(); $('fact').classList.remove('on'); show('menu'); }
$('pauseBtn').onclick = togglePause; $('resume').onclick = togglePause;
$('toMenu').onclick = $('toMenu2').onclick = $('toMenu3').onclick = toMenu;
$('cont').onclick = () => startGame(true); $('again').onclick = () => startGame(false);
$('launch').onclick = () => startGame(false);
document.querySelectorAll('.mode').forEach(b => b.onclick = () => { opt.mode = b.dataset.mode; $('optAuto').checked = opt.auto = opt.mode === 'cadet'; syncMode(); save(); });
function syncMode() { document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.mode === opt.mode)); }
$('optAuto').onchange = e => { opt.auto = e.target.checked; save(); };
$('optSpeak').onchange = e => { opt.speak = e.target.checked; save(); if (!opt.speak) stopSpeech(); };
$('optSound').onchange = e => setSound(e.target.checked);
$('voiceSel').onchange = e => { opt.narrator = e.target.value; save(); say('hello', 'Hi, space pilot! This is how I will sound on our trip.', true); };
$('voiceTest').onclick = () => say('jupiter', 'Here comes Jupiter! Jupiter is the biggest planet. Its Great Red Spot is a giant storm wider than Earth.', true);

/* spawning */
function spawnAhead() { return S.z - 680; }
const LIM_X = 42, LIM_Y = 26;
function spawnPattern() {
  const z = spawnAhead(), kind = Math.floor(Math.random() * 3), cx = rand(-LIM_X + 8, LIM_X - 8), cy = rand(-LIM_Y + 6, LIM_Y - 6);
  if (kind === 0) for (let i = 0; i < 6; i++) addItem('crystal', cx, cy, z - i * 11);
  else if (kind === 1) { const a = rand(0, TAU); for (let i = 0; i < 7; i++) addItem('crystal', cx + Math.cos(a + i * 0.5) * 12 * (i / 6), cy + Math.sin(a + i * 0.5) * 8 * (i / 6), z - i * 12); }
  else for (let i = 0; i < 8; i++) addItem('crystal', cx * 0.6 + Math.cos(i / 8 * TAU) * 7, cy * 0.6 + Math.sin(i / 8 * TAU) * 7, z);
}
function nearPlanetPass() { return PLANETS.some(p => Math.abs(S.z - p.z) < 160); }

/* ---------------- main loop ---------------- */
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(30, 10, START_Z + 34), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();
let fpsT = 0, fpsN = 0, fpsChecked = false;
function frame() {
  requestAnimationFrame(frame);
  let dt = Math.min(clock.getDelta(), 0.05); const sdt = dt * S.timeScale;
  S.t += dt;
  if (S.state === 'play') update(sdt);
  else if (S.state === 'menu') { S.z = START_Z; ship.position.set(0, Math.sin(S.t * 1.2) * 0.4, S.z); ship.rotation.set(0, 0, Math.sin(S.t * 0.8) * 0.08); }
  // planets spin slowly
  for (const p of PLANETS) { p.mesh.rotation.y += dt * (p.r > 100 ? 0.05 : 0.025); if (p.cloud) p.cloud.rotation.y += dt * 0.033; }
  sun.rotation.y += dt * 0.01;
  // flames flicker
  for (const f of ship.userData.flames) { f.scale.set(1, 0.8 + Math.random() * 0.4 + (S.state === 'play' ? 0.3 : -0.3), 1); }
  // camera
  const k = 1 - Math.exp(-5 * dt);
  if (S.state === 'menu') { tmp.set(16 + Math.sin(S.t * 0.15) * 4, 4.5, S.z + 26); camLook.lerp(new THREE.Vector3(-14, 1, S.z - 30), k); }
  else { tmp.set(S.x * 0.55, S.y * 0.55 + 4.2, S.z + 14); camLook.lerp(new THREE.Vector3(S.x * 0.35, S.y * 0.35 + 1.2, S.z - 40), Math.min(1, k * 2)); }
  camPos.lerp(tmp, S.state === 'menu' ? k * 0.6 : Math.min(1, k * 2.2));
  camera.position.copy(camPos);
  if (S.shake > 0) { camera.position.x += rand(-1, 1) * S.shake; camera.position.y += rand(-1, 1) * S.shake; S.shake = Math.max(0, S.shake - dt * 2.5); }
  camera.lookAt(camLook);
  if (S.state === 'play') camera.rotateZ(-S.vx / CFG.steer * 0.06);
  sky.position.copy(camera.position);
  updateDust(dt); updateParticles(dt); updateLabels();
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (factT > 0 && (factT -= dt) <= 0) $('fact').classList.remove('on');
  if (useBloom) composer.render(); else renderer.render(scene, camera);
  // if the computer is struggling, switch off the glow effect
  if (S.state === 'play' && !fpsChecked) { fpsT += dt; fpsN++; if (fpsT > 4) { fpsChecked = true; if (fpsN / fpsT < 35) { useBloom = false; renderer.setPixelRatio(1); resize(); } } }
}
function updateDust(dt) {
  const z0 = (S.state === 'play' ? S.z : START_Z), len = S.state === 'play' ? 2 + S.speed * 0.08 : 0.4;
  for (let i = 0; i < DN; i++) {
    const p = dustP[i]; if (p[2] > z0 + 20) { p[0] = rand(-90, 90); p[1] = rand(-60, 60); p[2] = z0 - rand(300, 500); }
    const o = i * 6; dPos[o] = p[0]; dPos[o + 1] = p[1]; dPos[o + 2] = p[2]; dPos[o + 3] = p[0]; dPos[o + 4] = p[1]; dPos[o + 5] = p[2] + len;
  }
  dGeo.attributes.position.needsUpdate = true;
}
const proj = new THREE.Vector3();
function placeLabel(el, x, y, z, show, op = 1) {
  if (!show) { el.style.opacity = 0; return; }
  proj.set(x, y, z).project(camera);
  if (proj.z > 1 || Math.abs(proj.x) > 1.1 || Math.abs(proj.y) > 1.1) { el.style.opacity = 0; return; }
  el.style.left = (proj.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-proj.y * 0.5 + 0.5) * innerHeight + 'px'; el.style.opacity = op;
}
function updateLabels() {
  const live = S.state === 'play' || S.state === 'menu';
  for (const p of PLANETS) { const d = S.z - p.z; placeLabel(p.label, p.x, p.y + p.r * 1.18, p.z, live && d > 80 && d < 2600, Math.min(1, (2600 - d) / 600)); }
  const e = PLANETS[2], md = S.z - (e.z + 300); placeLabel(moonLabel, e.x + 150, e.y + 55 + 22, e.z + 300, live && md > 60 && md < 1400);
  placeLabel(sunLabel, SUN_POS.x, SUN_POS.y + SUN_R * 1.12, SUN_POS.z, live && S.z > SUN_POS.z + 100);
}

function update(dt) {
  // fly forward
  S.speed = lerp(S.speed, CFG.speed * (1 + 0.12 * (S.next / 8)), 1 - Math.exp(-dt));
  S.z -= S.speed * dt;
  // steering
  const [sx, sy] = stick();
  S.vx = lerp(S.vx, sx * CFG.steer, 1 - Math.exp(-7 * dt)); S.vy = lerp(S.vy, sy * CFG.steer * 0.8, 1 - Math.exp(-7 * dt));
  S.x = clamp(S.x + S.vx * dt, -LIM_X, LIM_X); S.y = clamp(S.y + S.vy * dt, -LIM_Y, LIM_Y);
  ship.position.set(S.x, S.y, S.z); ship.rotation.set(S.vy / CFG.steer * 0.35, -S.vx / CFG.steer * 0.12, -S.vx / CFG.steer * 0.7);
  S.inv = Math.max(0, S.inv - dt); ship.visible = S.inv <= 0 || Math.floor(S.inv * 10) % 2 === 0;
  if (hum) hum.gain.value = 0.05 + Math.abs(sx) * 0.02;

  // where are we
  const p = PLANETS[S.next];
  if (p && !p.told && S.z < p.z + 1150) { p.told = true; fact(p.name, p.fact, null, p.id); }
  if (p && S.z < p.z) {
    S.next++; addScore(100); sfx.planet(); toast(p.name + ' visited!'); drawRoute();
    S.check = { z: p.z - 60, score: S.score, crystals: S.crystals, spawned: S.crystalsSpawned, rocks: S.rocksZapped, next: S.next };
  }
  S.belt = S.z < MARS_Z - 300 && S.z > JUP_Z + 900;
  if (S.belt && !BELT.told) { BELT.told = true; fact(BELT.name, BELT.fact, 'Heads up, pilot!', 'belt'); }
  $('where').textContent = whereText();
  if (S.z < FINISH_Z) return finish();

  // spawn things ahead
  const ramp = 1 + 0.35 * (S.next / 8), quiet = S.z < PLANETS[7].z - 250 || S.t < 0;
  S.tRock += dt * (S.belt ? CFG.belt : CFG.rocks) * ramp;
  while (S.tRock >= 1) { S.tRock -= 1; if (!quiet && !nearPlanetPass()) addRock(rand(-LIM_X - 4, LIM_X + 4), rand(-LIM_Y - 3, LIM_Y + 3), spawnAhead() - rand(0, 60), rand(2.2, S.belt ? 7.5 : 6.2)); }
  if ((S.tPat -= dt) <= 0) { S.tPat = rand(2.2, 3.6); if (!quiet) spawnPattern(); }
  if ((S.tGate -= dt) <= 0) { S.tGate = rand(8, 12); if (!quiet) addGate(rand(-LIM_X + 8, LIM_X - 8), rand(-LIM_Y + 6, LIM_Y - 6), spawnAhead()); }
  if ((S.tShield -= dt) <= 0) { S.tShield = rand(18, 26); if (S.hearts < CFG.hearts) addItem('shield', rand(-30, 30), rand(-18, 18), spawnAhead()); }
  if (S.belt && (S.tDecor -= dt) <= 0) { S.tDecor = rand(0.15, 0.4); const side = Math.random() < 0.5 ? -1 : 1; addRock(side * rand(75, 320), rand(-140, 140), spawnAhead() - rand(0, 400), rand(8, 34), false); }

  // shooting
  S.fireCd -= dt;
  let want = fireHeld || mouse.down || tilt.fire > 0.5, target = null;
  if (opt.auto || touch.id !== null) { target = rocks.find(r => r.solid && r.m.position.z < S.z - 15 && r.m.position.z > S.z - 260 && Math.abs(r.m.position.x - S.x) < r.s + 4 && Math.abs(r.m.position.y - S.y) < r.s + 4); if (target) want = true; }
  if (want && S.fireCd <= 0) {
    S.fireCd = opt.mode === 'cadet' ? 0.22 : 0.15; S.side = -S.side;
    const m = new THREE.Mesh(boltGeo, boltMat); m.rotation.x = Math.PI / 2; m.position.set(S.x + S.side * 2.6, S.y - 0.1, S.z - 2); scene.add(m);
    bolts.push({ m, life: 1.4, target: CFG.assist ? target : null }); sfx.zap();
  }
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], bp = b.m.position; bp.z -= (S.speed + 300) * dt; b.life -= dt;
    if (b.target && rocks.includes(b.target)) { const t = b.target.m.position; bp.x = lerp(bp.x, t.x, 1 - Math.exp(-6 * dt)); bp.y = lerp(bp.y, t.y, 1 - Math.exp(-6 * dt)); }
    let hit = null;
    for (const r of rocks) { const rp = r.m.position; if (Math.abs(rp.z - bp.z) < r.s + 2 && Math.hypot(rp.x - bp.x, rp.y - bp.y) < r.s + 0.9) { hit = r; break; } }
    if (hit) { burst(bp.x, bp.y, bp.z, 8, [3, 2.6, 1.2], 14, 0.3); if (--hit.hp <= 0) breakRock(hit, true); }
    if (hit || b.life <= 0) { scene.remove(b.m); bolts.splice(i, 1); }
  }

  // rocks
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i], m = r.m; r.age += dt;
    m.scale.setScalar(r.s * Math.min(1, r.age / 0.7)); m.rotation.x += r.ax * dt * 0.6; m.rotation.y += r.ay * dt * 0.6;
    m.position.x += r.vx * dt; m.position.y += r.vy * dt; m.position.z += r.vz * dt;
    if (m.position.z > S.z + 30) { scene.remove(m); rocks.splice(i, 1); continue; }
    if (S.inv <= 0 && Math.abs(m.position.z - S.z) < r.s + 3 && Math.hypot(m.position.x - S.x, m.position.y - S.y, m.position.z - S.z) < r.s * 0.85 + (opt.mode === 'cadet' ? 1.8 : 2.2)) { crash(r); }
  }
  for (let i = decor.length - 1; i >= 0; i--) { const r = decor[i]; r.age += dt; r.m.scale.setScalar(r.s * Math.min(1, r.age)); r.m.rotation.x += r.ax * dt * 0.2; r.m.rotation.y += r.ay * dt * 0.2; if (r.m.position.z > S.z + 200) { scene.remove(r.m); decor.splice(i, 1); } }

  // items
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], m = it.m; it.t += dt; m.rotation.y += dt * 2.5; m.position.y += Math.sin(it.t * 3) * dt * 0.8;
    const dx = S.x - m.position.x, dy = S.y - m.position.y, dz = S.z - m.position.z, d = Math.hypot(dx, dy, dz);
    if (d < CFG.magnet && dz < 8) { const pull = Math.min(1, dt * 7); m.position.x += dx * pull; m.position.y += dy * pull; }
    if (d < 3.4) {
      scene.remove(m); items.splice(i, 1);
      if (it.kind === 'crystal') { S.crystals++; $('cry').textContent = S.crystals; addScore(10); sfx.gem(); burst(m.position.x, m.position.y, m.position.z, 12, [3, 2.2, 0.4], 10, 0.5); }
      else { S.hearts = Math.min(CFG.hearts, S.hearts + 1); drawHearts(); addScore(5); sfx.shield(); toast('Shield +1'); burst(m.position.x, m.position.y, m.position.z, 24, [0.5, 3, 1.2], 14, 0.7); }
      continue;
    }
    if (m.position.z > S.z + 20) { scene.remove(m); items.splice(i, 1); }
  }
  // rings
  for (let i = gates.length - 1; i >= 0; i--) {
    const g = gates[i], gp = g.m.position; g.m.rotation.z += dt;
    if (!g.done && S.z <= gp.z) { g.done = true; if (Math.hypot(S.x - gp.x, S.y - gp.y) < 5.8) { addScore(50); sfx.gate(); toast('Great flying! +50'); burst(gp.x, gp.y, gp.z, 30, [0.6, 2.4, 3], 18, 0.6); } }
    if (gp.z > S.z + 30) { scene.remove(g.m); gates.splice(i, 1); }
  }
}
function breakRock(r, byPlayer) {
  const p = r.m.position; scene.remove(r.m); rocks.splice(rocks.indexOf(r), 1);
  burst(p.x, p.y, p.z, Math.round(10 + r.s * 4), [2.6, 1.4, 0.5], 10 + r.s * 2, 0.8); burst(p.x, p.y, p.z, 10, [0.8, 0.75, 0.7], 6 + r.s, 1.2);
  if (byPlayer) { S.rocksZapped++; addScore(r.s > 5.5 ? 10 : 5); sfx.pop(); if (Math.random() < 0.35) addItem('crystal', p.x, p.y, p.z); }
}
function crash(r) {
  breakRock(r, false); S.hearts--; drawHearts(); S.inv = 2; S.shake = 1.4; sfx.hit();
  if (S.hearts <= 0) {
    S.state = 'down'; if (hum) hum.gain.value = 0;
    const where = S.check ? PLANETS[S.check.next - 1].name : 'the Sun';
    $('downMsg').textContent = `No problem. Every space pilot gets bumped. Jump back in at ${where} and keep your points from there.`;
    show('down');
  }
}
function finish() {
  S.state = 'done'; if (hum) hum.gain.value = 0; clearObjects();
  best = Math.max(best, S.score); save();
  $('dScore').textContent = S.score.toLocaleString(); $('dCry').textContent = S.crystals + ' of ' + S.crystalsSpawned; $('dRocks').textContent = S.rocksZapped;
  $('dBest').textContent = 'Best score on this computer: ' + best.toLocaleString();
  show('done'); say('done', 'You made it all the way to Neptune! Amazing flying, space pilot.');
}
function whereText() {
  // distance from the Sun in real life, matched to how far along the route the ship is
  const stops = [[SUN_POS.z, 0], ...PLANETS.map(p => [p.z, p.km])];
  let km = stops[stops.length - 1][1];
  for (let i = 1; i < stops.length; i++) if (S.z > stops[i][0]) { const a = stops[i - 1], b = stops[i]; km = a[1] + (b[1] - a[1]) * clamp((a[0] - S.z) / (a[0] - b[0]), 0, 1); break; }
  const d = km >= 1000 ? (km / 1000).toFixed(1) + ' billion km' : Math.round(km) + ' million km';
  const nx = PLANETS[S.next];
  return (S.belt ? 'Asteroid belt · ' : nx ? 'Next: ' + nx.name + ' · ' : '') + d + ' from the Sun';
}

/* ---------------- start up ---------------- */
function boot(d) {
  loadSaved(d); loadVoices(); syncMode(); $('optAuto').checked = opt.auto; $('optSpeak').checked = opt.speak; $('optSound').checked = opt.sound;
  for (const [id, k] of [['flipX', 'flipX'], ['flipY', 'flipY'], ['swapXY', 'swap']]) $(id).checked = opt[k];
  window.claude?.hot?.snapshot?.(() => ({ opt, best }));
  show('menu'); ship.position.set(0, 0, START_Z); camLook.set(-14, 1, START_Z - 30);
  requestAnimationFrame(frame);
  buildWorld().then(() => { $('launch').disabled = false; $('launch').textContent = 'Launch'; $('prog').parentElement.hidden = true; if (SELFTEST) selfTest(); })
    .catch(e => { $('launch').disabled = false; $('launch').textContent = 'Launch'; console.error(e); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});

/* ---------------- self test (open with #selftest) ---------------- */
async function selfTest() {
  const box = document.createElement('div'); box.id = 'selftest'; document.body.appendChild(box);
  const log = t => { box.textContent += t + '\n'; };
  log('Self test: autopilot, no crashes allowed for 0 shields check');
  opt.speak = false; startGame(false); S.timeScale = 6; let hits = 0, minHearts = 9; const t0 = performance.now();
  // fake controller lines to check the parser
  onText('# hello\n12.5,-3.0\n'); log('parser roll/pitch: ' + tilt.roll + ', ' + tilt.pitch + (tilt.roll === 12.5 && tilt.pitch === -3 ? ' ok' : ' FAIL'));
  onText('1,2,1\r\n'); log('parser fire: ' + tilt.fire + (tilt.fire === 1 ? ' ok' : ' FAIL'));
  onText('0.5,-0.5,0.7,0.25,-1.00,0,1\n'); log('seven-field: roll ' + tilt.roll.toFixed(1) + ' pitch ' + tilt.pitch.toFixed(1) + ' jx ' + tilt.jx + ' btn ' + tilt.btn + (Math.abs(tilt.roll + 30) < 0.01 && Math.abs(tilt.pitch + 30) < 0.01 && tilt.jx === 0.25 && tilt.btn === 1 ? ' ok' : ' FAIL'));
  onText('{"ax":0,"ay":0.5,"az":0.86,"jx":0,"jy":0,"jsw":0,"btn":0}\n'); log('json line: roll ' + tilt.roll.toFixed(1) + (Math.abs(tilt.roll - 30) < 0.01 ? ' ok' : ' FAIL'));
  tilt.has = false; tilt.fire = 0; tilt.btn = 0; tilt.fmt = '';
  const auto = setInterval(() => {
    if (S.state === 'down') { hits++; startGame(true); S.timeScale = 6; }
    minHearts = Math.min(minHearts, S.hearts);
    // simple autopilot toward the nearest crystal, away from the nearest rock
    const near = rocks.filter(r => r.m.position.z < S.z && r.m.position.z > S.z - 120).sort((a, b) => b.m.position.z - a.m.position.z)[0];
    const gem = items.filter(i => i.m.position.z < S.z && i.m.position.z > S.z - 200).sort((a, b) => b.m.position.z - a.m.position.z)[0];
    let tx = gem ? gem.m.position.x : 0, ty = gem ? gem.m.position.y : 0;
    if (near && Math.hypot(near.m.position.x - S.x, near.m.position.y - S.y) < near.s + 6) { tx = S.x + (S.x > near.m.position.x ? 15 : -15); }
    keys.ArrowLeft = tx < S.x - 2; keys.ArrowRight = tx > S.x + 2; keys.ArrowUp = ty > S.y + 2; keys.ArrowDown = ty < S.y - 2;
    box.textContent = box.textContent.split('\n').slice(0, 5).join('\n') + `\nz ${S.z.toFixed(0)} next ${PLANETS[S.next]?.name || 'done'} score ${S.score} crystals ${S.crystals}/${S.crystalsSpawned} zapped ${S.rocksZapped} hearts ${S.hearts} outs ${hits} rocks ${rocks.length} items ${items.length}`;
    if (S.state === 'done') {
      clearInterval(auto); for (const k in keys) keys[k] = false;
      log(`FINISHED in ${((performance.now() - t0) / 1000).toFixed(0)} s real time. score ${S.score}, crystals ${S.crystals}/${S.crystalsSpawned}, rocks zapped ${S.rocksZapped}, shield-outs ${hits}, lowest shields ${minHearts}`);
      window.__selftest = 'done';
    }
  }, 50);
}
window.__kg = { S, PLANETS, startGame, opt, onText, tilt, speak, say };
}
