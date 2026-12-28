// Endless Canopy: Kinetic Edu's bird-flight game. Loaded only after the player presses Play.
// The world, wildlife and flight physics run in assets/games/endless-canopy.wasm (Rust source in
// games/endless-canopy/); this file draws them and handles controls, sound and the journal.
// It stores nothing, sends nothing and loads only files from this site.
import * as THREE from '../vendor/three-r180/three.module.min.js'

const $ = id => document.getElementById('ec-' + id)
const stage = $('stage')
const wide = () => stage.clientWidth || 1, high = () => stage.clientHeight || 1
const calm = () => document.documentElement.getAttribute('data-calm') === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- the Rust engine ----------
const answer = await fetch(new URL('../games/endless-canopy.wasm', import.meta.url))
if (!answer.ok) throw Error('The game engine did not load.')
const R = (await WebAssembly.instantiate(await answer.arrayBuffer(), {})).instance.exports
const view = (id, T = Float32Array) => new T(R.memory.buffer, R.ptr(id), R.len(id)) // read in place
const copy = (id, T) => view(id, T).slice()

const phone = matchMedia('(pointer:coarse)').matches, tall = wide() < high()
let reach = phone ? 5 : 7
let seed = 20
R.init(seed, reach, .285)

// ---------- renderer ----------
let gl
try { // an opaque canvas, so soft leaf edges never show the page behind
  const canvas = document.createElement('canvas'), context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
  gl = new THREE.WebGLRenderer({ canvas, context }) }
catch { throw Error('This browser has 3D graphics turned off, and the game needs it.') }
stage.prepend(gl.domElement)
gl.domElement.setAttribute('aria-label', 'Endless Canopy game view. Steer with the arrow keys.')
gl.domElement.setAttribute('role', 'application')
gl.domElement.tabIndex = 0
gl.toneMapping = THREE.ACESFilmicToneMapping
gl.shadowMap.enabled = true
gl.shadowMap.type = THREE.PCFSoftShadowMap
let ratio = Math.min(devicePixelRatio, phone ? 1.5 : 1.75)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 9000)
const size = () => { gl.setPixelRatio(ratio); gl.setSize(wide(), high(), false); cam.aspect = wide() / high(); cam.updateProjectionMatrix() }
new ResizeObserver(size).observe(stage); size()

// ---------- light and air, shared by every shader ----------
const U = { uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
  uTime: { value: 0 }, uFar: { value: 1 }, uDark: { value: 0 }, uAmb: { value: 1 }, uNoise: { value: null } }
const AIR = `
uniform vec3 uSunD,uSunC,uZen,uHor; uniform float uTime,uFar,uDark,uAmb; uniform sampler2D uNoise;
vec3 air(vec3 d){ float s=max(dot(d,uSunD),0.), y=max(d.y,0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*3.4)); float g=1.-.75*uDark;
  return c+uSunC*g*(pow(s,5.)*.16+pow(s,40.)*.22)*(1.-.5*y); }
vec3 haze(vec3 c,vec3 rel,float eye){ float d=length(rel); vec3 v=rel/max(d,.001);
  const float H=34.; float a=max(eye,0.),b=max(eye+rel.y,0.),k=(b-a)/H;
  float low=exp(-a/H)*(abs(k)<.001?1.:(1.-exp(-k))/k);
  float f=1.-exp(-(d*(.00016+.00075*low)+pow(d/uFar,5.)*2.6));
  vec3 q=vec3(v.x,max(v.y,.015),v.z); q/=max(length(q),.5); // stays near the horizon color when looking straight down
  return mix(c,air(q),clamp(f,0.,1.)); }`

function patch(m, { wind = 0, leaf = false, ground = false, legs = 0, flap = false } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = 'varying vec3 vRel; uniform float uTime;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${wind ? `{ vec3 o=vec3(instanceMatrix[3].xz,0.); float h=position.y;
          float a=uTime*1.3+o.x*.07+o.y*.05; float w=${wind.toFixed(3)}*h;
          transformed.x+=sin(a)*w+sin(uTime*4.1+position.z*1.7+o.x)*w*.22; transformed.z+=cos(a*.83)*w*.7+cos(uTime*3.7+position.x*1.9)*w*.22; }` : ''}
        ${legs ? `{ float h=${legs.toFixed(2)}; if(position.y<h) transformed.z+=sin(uTime*2.4+float(gl_InstanceID)*2.1+(position.x*position.z>0.?0.:3.14))*(h-position.y)*.22; }` : ''}
        ${flap ? `{ float q=abs(position.x),b=uTime*9.+float(gl_InstanceID)*1.7; transformed.y+=pow(q,1.3)*(sin(b-q*1.2)*.62+.12); transformed.x*=1.-.12*q*abs(sin(b)); }` : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vRel=transpose(mat3(viewMatrix))*mvPosition.xyz;')
    if (leaf) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor=color; if(!(uv.x>.85&&uv.y<.5)) vColor*=instanceColor;') // bark keeps its color
    let f = s.fragmentShader
    if (leaf) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <alphatest_fragment>', 'if(length(vRel)<2.6) discard;\n#include <alphatest_fragment>')
    if (ground) f = f.replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 w=(vRel+cameraPosition).xz; float near=exp(-length(vRel)/170.);
          float n=texture2D(uNoise,w/64.).r+.5*texture2D(uNoise,w/16.).g+near*.8*(texture2D(uNoise,w/4.).b-.5);
          diffuseColor.rgb*=.45+.72*n; }`)
    s.fragmentShader = 'varying vec3 vRel;\n' + AIR + '\n' + f.replace('#include <tonemapping_fragment>', `
        ${leaf ? `{ vec3 v=normalize(vRel); gl_FragColor.rgb+=diffuseColor.rgb*uSunC*(1.-.8*uDark)*pow(max(dot(v,uSunD),0.),3.)*.55; }` : ''}
        gl_FragColor.rgb=haze(gl_FragColor.rgb,vRel,cameraPosition.y);
        #include <tonemapping_fragment>`)
  }
  m.customProgramCacheKey = () => [wind, leaf, ground, legs, flap].join()
  return m
}

// ---------- textures, painted here ----------
function noiseMap() { // tiles without a seam
  const n = 256, d = new Uint8Array(n * n * 4), v = []
  let r = 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647
  for (let c = 0; c < 4; c++) { v[c] = new Float32Array(n * n); let amp = .5
    for (let f = 8; f <= 128; f *= 2, amp *= .55) { const g = Float32Array.from({ length: f * f }, rnd)
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x * f / n, Y = y * f / n, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b)
        const p = (i, j) => g[(j % f) * f + i % f]; v[c][y * n + x] += amp * ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b) } } }
  for (let i = 0; i < n * n; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = Math.max(0, Math.min(255, (v[c][i] / 1.05 - .5) * 1.9 * 255 + 128))
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}
U.uNoise.value = noiseMap()
function leafMap() {
  const n = 1024, h = n / 2, c = document.createElement('canvas'); c.width = c.height = n
  const g = c.getContext('2d'); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647
  const tone = l => `rgb(${l},${l},${l * .93 | 0})`
  const leaf = (x, y, a, l, w, t) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = tone(t); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * .45, 0, -l); g.quadraticCurveTo(-w, -l * .45, 0, 0); g.fill()
    g.strokeStyle = tone(Math.min(255, t + 26)); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .9); g.stroke(); g.restore() }
  // leaf cluster (canvas top left)
  for (let i = 0; i < 210; i++) { const q = i / 210, a = rnd() * 6.283, d = (1 - q * .97) * h * .33 * Math.sqrt(rnd() * .4 + .6); leaf(h / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, a + 1.57 + (rnd() - .5) * 1.5, 46 + rnd() * 34, 15 + rnd() * 9, 120 + q * 110 + rnd() * 24 | 0) }
  // palm frond (top right), root at the bottom edge
  g.save(); g.translate(h, 0); g.beginPath(); g.rect(4, 0, h - 8, h); g.clip()
  for (let i = 0; i < 46; i++) { const t = i / 46, y = h - 6 - t * (h - 60), l = h * .44 * Math.sin(Math.PI * (.16 + .8 * t)) + 24; for (const s of [-1, 1]) leaf(h / 2, y, s * (1.18 - .55 * t), l, 9, 150 + rnd() * 80 | 0) }
  g.fillStyle = tone(190); g.fillRect(h / 2 - 4, 40, 8, h - 40); g.restore()
  // grass and fern (bottom left)
  g.save(); g.translate(0, h); g.beginPath(); g.rect(4, 0, h - 8, h); g.clip()
  for (let i = 0; i < 90; i++) { const x = 60 + rnd() * (h - 120); leaf(x, h + 4, (x / h - .5) * 1.1 + (rnd() - .5) * .45, h * (.45 + rnd() * .5), 9 + rnd() * 10, 130 + rnd() * 110 | 0) }
  g.restore()
  g.fillStyle = '#fff'; g.fillRect(h, h, h, h) // solid (bottom right) for bark and far crowns
  // paint color into the clear pixels, so distant leaves get no dark fringe
  const im = g.getImageData(0, 0, n, n), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = p[i + 1] = p[i + 2] = 165; p[i + 3] = 0 }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4
  // rows run upward in a data texture
  const w = n * 4, a = t.image.data, row = new Uint8Array(w); for (let y = 0; y < h; y++) { const q = (n - 1 - y) * w; row.set(a.subarray(y * w, y * w + w)); a.copyWithin(y * w, q, q + w); a.set(row, q) }
  t.needsUpdate = true
  return t
}

// ---------- models from Rust ----------
function model(kind) { R.model(kind); const g = new THREE.BufferGeometry()
  for (const [n, id, k] of [['position', 0, 3], ['normal', 1, 3], ['color', 2, 3], ['uv', 3, 2]]) g.setAttribute(n, new THREE.BufferAttribute(copy(id), k))
  g.setIndex(new THREE.BufferAttribute(copy(4, Uint32Array), 1)); return g }
const leaves = leafMap()
const plantMat = wind => patch(new THREE.MeshLambertMaterial({ map: leaves, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true }), { wind, leaf: true })
const plants = [.0045, .005, .012, .006, .002, .09, 0].map((w, k) => ({ geo: model(k), mat: plantMat(w) }))
const soil = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { ground: true })
const soilIndex = [0, 1, 2].map(l => { R.model(30 + l); return new THREE.BufferAttribute(copy(4, Uint32Array), 1) })

const zoo = [1.7, 2.1, .8, 0, 0, 0, .7, 0].map((legs, k) => {
  const m = new THREE.InstancedMesh(model(10 + k), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { legs, flap: k === 7 }), 170)
  m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); return m })

// the eagle: body, and two wings that bend at shoulder and wrist
const plume = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .72 }))
const eagle = new THREE.Group(); eagle.rotation.order = 'YXZ'
const parts = [20, 21, 22].map(model), piece = k => { const m = new THREE.Mesh(parts[k], plume); m.castShadow = true; m.receiveShadow = true; return m }
eagle.add(piece(0))
const wings = [1, -1].map(s => { const side = new THREE.Group(), arm = piece(1), hand = piece(2); side.scale.x = s; arm.position.set(.09, .05, .06); arm.rotation.order = hand.rotation.order = 'YZX'; hand.position.set(.52, 0, .0); arm.add(hand); side.add(arm); eagle.add(side); return [arm, hand] })
scene.add(eagle)

// ---------- sky, water, drifting pollen and fireflies ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 20), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
  fragmentShader: AIR + `varying vec3 d;
  float cloud(vec2 p){ return texture2D(uNoise,p).r*.55+texture2D(uNoise,p*2.7+.3).g*.28+texture2D(uNoise,p*6.1).b*.17; }
  void main(){ vec3 v=normalize(d); vec3 c=air(normalize(vec3(v.x,max(v.y,.015),v.z))); float s=max(dot(v,uSunD),0.);
    float disc=mix(smoothstep(.99955,.9997,s),smoothstep(.99962,.99972,s),uDark); c+=uSunC*disc*mix(9.,3.,uDark);
    if(v.y>.0){ vec2 p=v.xz/(v.y+.16)*.09+uTime*.00035; float n=cloud(p),m=smoothstep(.50,.78,n)*smoothstep(.0,.16,v.y);
      float lit=clamp((n-cloud(p+uSunD.xz*.012))*5.+.55,0.,1.);
      vec3 k=mix(mix(uZen,uHor,.55)*.8,uHor*.55+uSunC*.42*(1.-.7*uDark),lit)+uSunC*pow(s,8.)*.35*(1.-uDark); c=mix(c,k,m*.82);
      vec3 q=floor(v*210.); float h=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5); vec3 f=fract(v*210.)-.5;
      c+=step(.9965,h)*smoothstep(.32,.0,length(f))*uDark*uDark*(1.-m)*smoothstep(.02,.3,v.y)*(1.2+.6*sin(uTime*2.+h*900.)); }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }))
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky)

const water = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 32, 32).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, uWake: { value: new THREE.Vector4() } }, transparent: true,
  vertexShader: 'varying vec3 r; void main(){ vec4 w=modelMatrix*vec4(position,1.); r=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: AIR + `varying vec3 r; uniform vec4 uWake;
  void main(){ float d=length(r); vec3 v=r/d; vec2 p=(r+cameraPosition).xz;
    vec2 a=texture2D(uNoise,p/64.+uTime*vec2(.006,.004)).rg-.5, b=texture2D(uNoise,p/16.-uTime*vec2(.013,.019)).gb-.5, c=texture2D(uNoise,p/4.+uTime*vec2(.05,.03)).br-.5;
    float fine=exp(-d/90.); vec2 g=a*.055+b*.05*exp(-d/420.)+c*.045*fine; g*=1.-.55*smoothstep(150.,1400.,d);
    vec2 e=p-uWake.xy; float l=length(e); g+=uWake.z*normalize(e+.001)*sin(l*5.-uTime*14.)*exp(-l*.45)*.5;
    vec3 n=normalize(vec3(g.x,1.,g.y)); vec3 h=reflect(v,n); h.y=abs(h.y);
    float fr=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
    vec3 lightv=uHor*.30*uAmb+uSunC*.10; vec3 bank=vec3(.035,.07,.025)*lightv*3.;
    vec3 sk=mix(bank,air(h),smoothstep(-.02,.26,h.y));
    vec3 deep=vec3(.030,.066,.046)*lightv*3.4;
    vec3 col=mix(deep,sk,clamp(fr*1.15+.05,0.,1.)); float s=max(dot(h,uSunD),0.);
    col+=uSunC*(pow(s,500.)*3.2+pow(s,70.)*.14)*(1.-.6*uDark);
    gl_FragColor=vec4(haze(col,r,cameraPosition.y),mix(.78,1.,clamp(fr*2.+d/900.,0.,1.)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }))
water.frustumCulled = false; scene.add(water)

const motes = (() => { const n = 420, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).map(() => Math.random() * 64); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime,uDark; varying float a; void main(){ vec3 q=position+vec3(sin(uTime*.3+position.y),sin(uTime*.4+position.x)*.5,cos(uTime*.25+position.z))*2.+vec3(uTime*.7,0.,uTime*.4);
      vec3 w=mod(q-cameraPosition,64.)-32.; float d=length(w); a=smoothstep(32.,14.,d)*smoothstep(1.,4.,d); a*=mix(.35,max(0.,sin(uTime*2.2+position.x*9.))*1.4,uDark);
      vec4 v=viewMatrix*vec4(w+cameraPosition,1.); gl_Position=projectionMatrix*v; gl_PointSize=mix(26.,64.,uDark)/-v.z; }`,
    fragmentShader: 'uniform vec3 uSunC; uniform float uDark; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(uSunC*.5,vec3(.75,1.,.25)*1.6,uDark),a*smoothstep(.5,.05,r)); }' }))
  m.frustumCulled = false; scene.add(m); return m })()

// water thrown up when the eagle skims a river
const spray = (() => { const n = 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).fill(-99), v = new Float32Array(n * 3), life = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('life', new THREE.BufferAttribute(life, 1))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute float life; varying float a; void main(){ a=life; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=(90.+90.*(1.-life))/-v.z; }',
    fragmentShader: 'uniform vec3 uHor,uSunC; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(uHor*.8+uSunC*.18,a*.55*smoothstep(.5,.1,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
  m.frustumCulled = false; scene.add(m); let k = 0
  return (S, dt) => { let many = S[26] > .05 ? Math.ceil(S[26] * 420 * dt) : 0
    while (many--) { const i = k = (k + 1) % n, s = Math.random() < .5 ? -1 : 1, yaw = S[3], q = Math.random(); p[i * 3] = S[0] + Math.cos(yaw) * s * q; p[i * 3 + 1] = .1; p[i * 3 + 2] = S[2] - Math.sin(yaw) * s * q
      v[i * 3] = Math.sin(yaw) * S[6] * .45 + Math.cos(yaw) * s * 2.6 * Math.random(); v[i * 3 + 1] = 1.5 + Math.random() * 3.6; v[i * 3 + 2] = Math.cos(yaw) * S[6] * .45 - Math.sin(yaw) * s * 2.6 * Math.random(); life[i] = 1 }
    for (let i = 0; i < n; i++) if (life[i] > 0) { life[i] = Math.max(0, life[i] - dt * 1.5); v[i * 3 + 1] -= 9.8 * dt; for (let c = 0; c < 3; c++) p[i * 3 + c] += v[i * 3 + c] * dt; if (p[i * 3 + 1] < -.2) life[i] = 0 }
    g.attributes.position.needsUpdate = g.attributes.life.needsUpdate = true } })()

const sunL = new THREE.DirectionalLight(0xffffff, 3), amb = new THREE.HemisphereLight(0xffffff, 0x223311, 1)
sunL.castShadow = true; sunL.shadow.mapSize.setScalar(phone ? 1024 : 2048); sunL.shadow.normalBias = .5; sunL.shadow.bias = -.0006
scene.add(sunL, sunL.target, amb)

// ---------- chunks ----------
const land = new Map(); let ox = 0, oz = 0
const drop = k => { const c = land.get(k); if (!c) return; scene.remove(c.root); c.ground.geometry.dispose(); c.trees.forEach(t => t.dispose()); land.delete(k) }
const seat = c => c.root.position.set((c.x - ox) * 256, 0, (c.z - oz) * 256)
function grow() { // one step of world building; false when there is nothing left to do
  const code = R.pump(); if (!code) return false
  const [x, z, lod] = view(11, Int32Array), key = x + ',' + z
  drop(key); if (code === 2) return true
  const top = R.chunk_top(), geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(copy(5), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(copy(6), 3)); geo.setAttribute('color', new THREE.BufferAttribute(copy(7), 3)); geo.setIndex(soilIndex[lod])
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(128, top / 2, 128), 190 + Math.max(top, 20) / 2)
  const ground = new THREE.Mesh(geo, soil), root = new THREE.Group(), trees = []; ground.receiveShadow = true; root.add(ground)
  const mats = view(8), tints = view(9), counts = view(10, Uint32Array); let at = 0
  counts.forEach((n, k) => { if (!n) return
    const m = new THREE.InstancedMesh(plants[k].geo, plants[k].mat, 0); m.instanceMatrix = new THREE.InstancedBufferAttribute(mats.slice(at * 16, (at + n) * 16), 16); m.instanceColor = new THREE.InstancedBufferAttribute(tints.slice(at * 3, (at + n) * 3), 3); m.count = n; at += n
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(128, top / 2 + 15, 128), 215 + Math.max(top, 20) / 2); m.receiveShadow = lod === 0; m.castShadow = lod === 0 && k !== 5; m.userData.k = k; trees.push(m); root.add(m) })
  const c = { x, z, lod, root, ground, trees }; seat(c); scene.add(root); land.set(key, c); return true
}

// ---------- controls ----------
const keys = new Set(), hold = { flap: false, dive: false }
let zoom = tall ? .40 : .28, drag = null, playing = false, auto = true, orbit = 0, invert = false, day = 1 / 540, dayWant = null
$('z').value = zoom
const setZoom = v => { zoom = Math.max(0, Math.min(1, v)); $('z').value = zoom }
$('z').oninput = e => zoom = +e.target.value
gl.domElement.addEventListener('wheel', e => { if (!playing || (document.activeElement !== gl.domElement && !stage.classList.contains('is-full'))) return; e.preventDefault(); setZoom(zoom + Math.max(-90, Math.min(90, e.deltaY)) * .0009) }, { passive: false })
const codes = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'flap', ShiftLeft: 'dive', ShiftRight: 'dive', Equal: 'in', Minus: 'out', KeyE: 'in', KeyQ: 'out' }
const steer = () => { if (playing && auto) setAuto(false) }
addEventListener('keydown', e => { if (!playing || e.ctrlKey || e.metaKey || e.altKey || !stage.contains(document.activeElement)) return
  const c = codes[e.code]; if (e.target.closest?.('#ec-book,#ec-shot') || (e.code === 'Space' && e.target.tagName === 'BUTTON') || (e.target.id === 'ec-z' && e.code.startsWith('Arrow'))) return
  if (c) { keys.add(c); if (c !== 'in' && c !== 'out') steer(); e.preventDefault() }
  else if (!e.repeat) ({ KeyP: () => $('photo').click(), KeyT: () => $('sun').click(), KeyM: () => $('snd').click(), KeyF: () => $('auto').click(), KeyJ: () => $('jour').click(), KeyH: () => $('hud').classList.toggle('on'), Escape: () => full(false) })[e.code]?.() })
addEventListener('keyup', e => keys.delete(codes[e.code])); addEventListener('blur', () => { keys.clear(); hold.flap = hold.dive = false; drag = null; $('stick').hidden = true })
const fingers = new Map(), cv = gl.domElement; let pinch = 0
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
cv.addEventListener('pointerdown', e => { cv.focus({ preventScroll: true }); if (!playing) return; cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (e.button === 2) { drag = { id: e.pointerId, look: true, x: e.clientX, from: orbit }; return }
  if (fingers.size === 2) { drag = null; $('stick').hidden = true; pinch = spread() } else if (fingers.size === 1) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; $('stick').hidden = false; const box = stage.getBoundingClientRect(); $('stick').style.left = e.clientX - box.left + 'px'; $('stick').style.top = e.clientY - box.top + 'px'; $('stick').firstChild.style.transform = '' } })
cv.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY
  if (fingers.size === 2) { const s = spread(); setZoom(zoom - (s - pinch) * .0022); pinch = s }
  else if (drag?.id === e.pointerId) { if (drag.look) { orbit = drag.from + (e.clientX - drag.x) * .006; return }
    let x = (e.clientX - drag.x) / 70, y = (e.clientY - drag.y) / 70; const l = Math.max(1, Math.hypot(x, y)); drag.dx = x / l; drag.dy = y / l; if (Math.hypot(x, y) > .12) steer(); $('stick').firstChild.style.transform = `translate(${drag.dx * 56}px,${drag.dy * 56}px)` } })
const lift = e => { fingers.delete(e.pointerId); if (drag?.id === e.pointerId || fingers.size < 2) { drag = null; $('stick').hidden = true } }
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault())
for (const k of ['flap', 'dive']) { $(k).onpointerdown = e => { hold[k] = true; steer(); $(k).setPointerCapture(e.pointerId) }; $(k).onpointerup = $(k).onpointercancel = () => hold[k] = false }
const setAuto = v => { auto = v; $('auto').setAttribute('aria-pressed', v); $('auto').textContent = v ? 'Autopilot on' : 'Autopilot' }

// ---------- journal ----------
// name, where to look, and what the journal teaches once it is found
const LIFE = [
  ['African elephant', 'Savanna, and clearings in the forest', 'Its trunk has no bones at all, only muscle.'],
  ['Giraffe', 'Golden savanna', 'Its long neck has seven bones, the same number as yours.'],
  ['Plains zebra', 'Golden savanna, in big herds', 'Every zebra has its own stripe pattern, like a fingerprint.'],
  ['Hippo', 'Resting in rivers', 'Hippos do not really swim. They walk along the river bottom.'],
  ['Nile crocodile', 'On sandbanks', 'Babies call from inside the egg when they are ready to hatch.'],
  ['Flamingo', 'Shallow water, in flocks', 'Flamingos turn pink because of the food they eat.'],
  ['Gorilla', 'Forest clearings', 'Gorillas build a new nest to sleep in almost every night.'],
  ['Egret', 'Flying along the rivers', 'Egrets stand very still, then strike fast to catch a fish.'],
]
const PLACE = ['River', 'Rainforest', 'Savanna', 'Highlands', 'Snow line']
let seen = 0, been = new Set([0, 1]), lastPlace = 1, stay = 0, S = view(12), toastT = 0
const toast = (a, b, c = '') => { $('t1').textContent = a; $('t2').textContent = b; $('t3').textContent = c; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 5200) }
const count = () => LIFE.filter((_, i) => seen >> i & 1).length
function journal() { $('tally').textContent = `${count()}/8`
  $('list').innerHTML = LIFE.map(([n, w, f], i) => { const y = seen >> i & 1; return `<li class="${y ? 'yes' : ''}"><span>${n}</span><span>${y ? 'Spotted' : 'Not yet'}</span><small>${y ? f : 'Look here: ' + w}</small></li>` }).join('') }
$('jour').onclick = () => { const o = $('book').hidden; journal(); $('book').hidden = !o; $('jour').setAttribute('aria-expanded', o) }
$('auto').onclick = () => setAuto(!auto)
const TIMES = [['Sunrise', .272], ['Morning', .36], ['Midday', .5], ['Golden hour', .715], ['Sunset', .748], ['Night', .93]]
$('sun').onclick = () => { const n = TIMES.find(t => t[1] > S[27] + .012) ?? TIMES[0]; dayWant = n[1]; toast('Time of day', n[0]) }
$('inv').onclick = () => { invert = !invert; $('inv').setAttribute('aria-pressed', invert); $('inv').textContent = invert ? 'Climb inverted' : 'Invert climb' }
$('new').onclick = () => { [...land.keys()].forEach(drop); seed = Math.random() * 4e9 >>> 0; const t = S[27], d = S[20]; R.init(seed, reach, t); R.restore(seen, d); $('jour').click(); for (let i = 0; i < 14; i++) grow(); toast('New world', 'Somewhere else entirely') }

// ---------- photo ----------
let shoot = false
$('photo').onclick = () => shoot = true
$('shut').onclick = () => { $('shot').hidden = true; cv.focus() }
function photo() { shoot = false; cv.toBlob(b => { if (!b) return; const i = $('shot').querySelector('img'), a = $('save'); URL.revokeObjectURL(a.href); i.src = a.href = URL.createObjectURL(b); $('shot').hidden = false; $('shut').focus() }, 'image/png') }

// ---------- sound, made from scratch ----------
let snd = null, loud = true
function sound() { try {
  const A = new (window.AudioContext || webkitAudioContext)(), out = A.createGain(), t0 = A.currentTime; out.gain.value = .8; out.connect(A.destination)
  const nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  const hiss = (type, f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g } }
  const wind = hiss('bandpass', 420, .7), river = hiss('lowpass', 900, .3), bugs = hiss('bandpass', 5200, 9)
  const echo = A.createDelay(1), fb = A.createGain(), wet = A.createGain(); echo.delayTime.value = .42; fb.gain.value = .38; wet.gain.value = .5; echo.connect(fb).connect(echo); echo.connect(wet).connect(out)
  const tone = (f0, f1, len, v, type = 'sine', at = 0, pan = 0) => { const o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner(), t = A.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = pan; o.connect(g).connect(p); p.connect(out); p.connect(echo); o.start(t); o.stop(t + len + .05) }
  const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3]; let nextNote = t0 + 1.5, step = 4, nextBird = t0 + 1, up = 0
  return { A, out, tone,
    cry() { for (let i = 0; i < 5; i++) tone(1500 - i * 70, 980 - i * 50, .22, .11 - i * .012, 'triangle', i * .24) },
    tick(S) { const t = A.currentTime, set = (g, v) => g.setTargetAtTime(v, t, .25), jungle = S[21] === 1 || S[21] === 0 ? 1 : .35, low = Math.max(0, 1 - S[19] / 180), night = S[46]
      set(wind.g.gain, .02 + Math.min(.4, (S[6] / 60) ** 2 * .42)); set(wind.b.frequency, 260 + S[6] * 17); set(river.g.gain, S[29] < 0 ? .10 * low : .012 * low); set(bugs.g.gain, (.012 + .05 * night) * low * jungle)
      const b = Math.sin(S[28]); if (S[25] > .3 && b < -.3 && up >= -.3) tone(150, 60, .16, .16 * S[25], 'sine'); up = b
      if (t > nextBird) { nextBird = t + .5 + Math.random() * 3 / (.3 + low); const v = .05 * low * jungle * (1 - .75 * night), p = Math.random() * 1.6 - .8, f = 1300 + Math.random() * 2600, n = 1 + Math.random() * 5 | 0; if (v > .004) for (let i = 0; i < n; i++) tone(f * (1 + Math.random() * .1), f * (.7 + Math.random() * .7), .09 + Math.random() * .08, v, 'sine', i * .13, p) }
      if (t > nextNote) { nextNote = t + [.36, .36, .72, .72, 1.44, 2.88][Math.random() * 6 | 0]; step = Math.max(0, Math.min(8, step + (Math.random() * 5 | 0) - 2)); const f = scale[step]; tone(f, f * .998, 1.5, .075, 'sine'); tone(f * 5.4, f * 5.3, .09, .018, 'sine'); if (Math.random() < .25) tone(f / 2, f / 2.004, 2.2, .06, 'sine') } } }
} catch { return null } }
$('snd').onclick = () => { loud = !loud; $('snd').textContent = loud ? 'Sound on' : 'Sound off'; $('snd').setAttribute('aria-pressed', loud); if (snd) snd.out.gain.setTargetAtTime(loud ? .8 : 0, snd.A.currentTime, .05) }
document.addEventListener('visibilitychange', () => { if (snd) document.hidden || !shown ? snd.A.suspend() : snd.A.resume() })

// ---------- every frame ----------
const lerp = (a, b, t) => a + (b - a) * t, axis = { x: 0, y: 0 }, spin = new THREE.Vector3()
function frame(dt, budget) {
  const goal = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0), k = 1 - Math.exp(-7 * dt)
  if (keys.has('in')) setZoom(zoom - dt * .4); if (keys.has('out')) setZoom(zoom + dt * .4)
  const stick = drag && !drag.look ? drag : null
  axis.x = stick ? stick.dx : lerp(axis.x, goal('r', 'l'), k); axis.y = stick ? -stick.dy : lerp(axis.y, goal('u', 'd'), k)
  if (!drag?.look) orbit *= Math.exp(-1.6 * dt)
  let rate = day; if (dayWant !== null) { const d = (dayWant - S[27] + 1) % 1; if (d < .006 || d > .98) dayWant = null; else rate = Math.min(.16, d * 1.6 + .01) }
  const flags = (keys.has('flap') || hold.flap ? 1 : 0) | (keys.has('dive') || hold.dive ? 2 : 0) | (auto ? 4 : 0)
  R.tick(dt, -axis.x, axis.y * (invert ? -1 : 1), flags, zoom, orbit, rate)
  const t0 = performance.now(); let more = true; for (let i = 0; more && (i < 1 || performance.now() - t0 < budget); i++) more = grow()
  S = view(12)
  if (ox !== S[48] || oz !== S[49]) { ox = S[48]; oz = S[49]; land.forEach(seat) }
  U.uTime.value += dt; U.uZen.value.fromArray(S, 32); U.uHor.value.fromArray(S, 35); U.uSunC.value.fromArray(S, 38).multiplyScalar(S[41] / 3); U.uSunD.value.fromArray(S, 43); U.uDark.value = S[46]; U.uAmb.value = S[42]; U.uFar.value = (reach - .35) * 256

  const B = eagle.position.fromArray(S, 0); cam.position.fromArray(S, 10); const far = cam.position.distanceTo(B)
  cam.fov = S[16]; cam.near = S[18] ? .5 : Math.min(2, .25 + far * .02); cam.up.set(0, 1, 0); cam.lookAt(S[13], S[14], S[15]); cam.rotateZ(calm() ? 0 : -S[17]); cam.updateProjectionMatrix()
  eagle.visible = !S[18]; eagle.rotation.set(-S[4], S[3], -S[5]); eagle.scale.setScalar(1.25 * Math.max(1, far / 26) ** .78)
  eagle.position.y += Math.sin(S[28]) * -.05 * S[25]
  for (const [arm, hand] of wings) { arm.rotation.set(0, -.10 + S[9] * .75, S[7] + S[9] * .12); hand.rotation.set(0, .06 + S[9] * 1.15, S[8]) }

  sky.position.copy(cam.position); water.position.set(Math.round(cam.position.x / 64) * 64, 0, Math.round(cam.position.z / 64) * 64); water.material.uniforms.uWake.value.set(S[0], S[2], S[26], 0); spray(S, dt)
  sunL.color.fromArray(S, 38); sunL.intensity = S[41] * 1.15; amb.color.copy(U.uZen.value).lerp(U.uHor.value, .45); const top = Math.max(amb.color.r, amb.color.g, amb.color.b, .001); amb.color.multiplyScalar(1 / top); amb.groundColor.setRGB(.20, .23, .10); amb.intensity = S[42] * 1.25
  const span = Math.min(330, 70 + far * .85), texel = span * 2 / sunL.shadow.mapSize.x * 4, sc = sunL.shadow.camera
  spin.set(Math.round((B.x + Math.sin(S[3]) * span * .55) / texel) * texel, 0, Math.round((B.z + Math.cos(S[3]) * span * .55) / texel) * texel); spin.y = Math.round(Math.max(S[29], 0) / 8) * 8
  sunL.target.position.copy(spin); sunL.position.copy(spin).addScaledVector(U.uSunD.value, 700); if (sc.right !== span) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = 50; sc.far = 1500; sc.updateProjectionMatrix() }
  for (const c of land.values()) if (c.lod === 0) for (const m of c.trees) if (m.userData.k === 5) m.visible = Math.hypot(c.root.position.x + 128 - cam.position.x, c.root.position.z + 128 - cam.position.z) < 380 && cam.position.y - S[29] < 170

  const an = view(13), num = view(14, Uint32Array); let at = 0
  zoo.forEach((m, k) => { const n = Math.min(num[k], 170); m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.array.set(an.subarray(at * 16, (at + n) * 16)); m.instanceMatrix.needsUpdate = true } at += num[k] })

  if (playing) { const f = S[23]; if (f >= 0) { seen = S[22]; journal(); toast(count() === 8 ? 'Journal complete' : 'Spotted', LIFE[f][0], LIFE[f][2]); snd?.cry() }
    if (S[21] === lastPlace) { if ((stay += dt) > 2.5 && !been.has(lastPlace)) { been.add(lastPlace); if (!$('toast').classList.contains('on')) toast('You have reached the', PLACE[lastPlace]) } } else { lastPlace = S[21]; stay = 0 }
    $('r1').textContent = Math.round(S[6] * 3.6); $('r2').textContent = Math.round(S[19]); $('r3').textContent = (S[20] / 1000).toFixed(1); snd?.tick(S) }
  gl.render(scene, cam); if (shoot) photo()
}

// ---------- full screen ----------
let shown = true
function full(on) {
  if (on === stage.classList.contains('is-full')) return
  stage.classList.toggle('is-full', on); document.documentElement.classList.toggle('ec-lock', on)
  $('full').textContent = on ? 'Exit full screen' : 'Full screen'; $('full').setAttribute('aria-pressed', on)
  if (on) stage.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen()
  cv.focus({ preventScroll: true })
}
$('full').onclick = () => full(!stage.classList.contains('is-full'))
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) full(false) })
// rest while the player reads the page below
new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (snd) shown && !document.hidden ? snd.A.resume() : snd.A.suspend() }, { threshold: .1 }).observe(stage)

function begin() {
  playing = true; R.restore(0, 0); stage.classList.add('is-playing'); $('cover').hidden = true; $('hud').classList.add('on')
  stage.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }) // clear of the sticky header
  setAuto(false); journal(); cv.focus({ preventScroll: true }); snd = sound(); snd?.cry()
}

// ---------- grow the first stretch of jungle, then hand over the controls ----------
const total = Math.PI * (reach + .5) ** 2
export function start(progress) {
  return new Promise(done => {
    let last = performance.now(), slow = 0, ready = false
    gl.setAnimationLoop(now => {
      const dt = Math.min(.1, (now - last) / 1000); last = now
      if (!ready) {
        const t = performance.now(); let more = true; while (more && performance.now() - t < 28) more = grow()
        const p = land.size / total; progress(Math.min(1, p / .55))
        if (!more || p > .55) { ready = true; begin(); done() }
      }
      if (!shown) return
      frame(dt, 5)
      if (document.hidden) return
      // give up a little quality when the frame rate is low
      slow = dt > .026 ? slow + dt : Math.max(0, slow - dt * .5)
      if (slow > 2.2) { slow = 0
        if (ratio > 1) { ratio = Math.max(1, ratio - .35); size() } else if (reach > 5) R.set_reach(reach = 5); else if (sunL.castShadow) sunL.castShadow = false; else if (ratio > .7) { ratio = .7; size() } }
    })
  })
}
