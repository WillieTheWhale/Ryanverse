// @ts-nocheck
// The forest: clouds of small opaque discs sampled from scanned trees (see scripts/points/).
// Trees are clouds of small opaque discs with baked overcast light; fog, tone and the door's light are applied in the shader.
import * as THREE from 'three';

export const FOG_HEX = '#D8D8D9';
const FOG_RGB = [0xD8 / 255, 0xD8 / 255, 0xD9 / 255];        // the shaders work in display space, so this is written as is

export async function fetchPts(url) {
  const res = await fetch(url);
  let u8 = new Uint8Array(await res.arrayBuffer());
  if (u8[0] === 0x1f && u8[1] === 0x8b) {
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    u8 = new Uint8Array(await new Response(s).arrayBuffer());
  }
  const n = new DataView(u8.buffer, u8.byteOffset, 8).getUint32(4, true);
  const pos = new Uint16Array(n * 3), col = new Uint8Array(n * 4);
  let o = 8;
  for (let ax = 0; ax < 3; ax++) {
    const lo = u8.subarray(o, o + n), hi = u8.subarray(o + n, o + 2 * n); o += 2 * n;
    let acc = 0;
    for (let i = 0; i < n; i++) { acc = (acc + (lo[i] | (hi[i] << 8))) & 0xffff; pos[i * 3 + ax] = acc; }
  }
  for (let c = 0; c < 4; c++) { const pl = u8.subarray(o, o + n); o += n; for (let i = 0; i < n; i++) col[i * 4 + c] = pl[i]; }
  return { n, pos, col };
}

const COMMON = /* glsl */`
uniform float uFogLen; uniform vec3 uFog; uniform float uMist; uniform float uCamY; uniform float uGain; uniform float uGamma;
uniform float uLight; uniform vec3 uLightPos; uniform float uLightRad;
float fogAmount(float dist, float y){
  float d = dist * (1.0 + uMist * max(uCamY - y, 0.0));                    // mist thickens below the eye
  float f = 1.0 - exp(-d / uFogLen);
  f = mix(f, 1.0, smoothstep(uFogLen * 2.4, uFogLen * 4.0, dist));          // everything is gone by about four fog lengths
  return mix(f, 1.0, uLight * uLight * 0.9);
}
vec3 fogColor(){ return mix(uFog, vec3(1.0), smoothstep(0.0, 0.85, uLight)); }
vec3 tone(vec3 c){ return pow(c, vec3(uGamma)) * uGain; }
float burnAt(vec3 wp){ return (1.0 - smoothstep(uLightRad * 0.35, uLightRad, length(wp - uLightPos))) * min(uLight * 4.0, 1.0); }
`;
const VERT = /* glsl */`
uniform vec3 uMin; uniform float uGrid; uniform float uSize; uniform float uPxPerM; uniform vec3 uTint;
uniform vec2 uThin; uniform float uGlow;
${COMMON}
in vec4 color;
out vec3 vColor; out float vAlpha; out float vSoft;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
#ifdef DISC
// the colour of light of a given wavelength (nm), roughly
vec3 spectrum(float w){
  float x = clamp((w - 380.0) / 370.0, 0.0, 1.0);
  vec3 c = clamp(vec3(1.5) - abs(4.0 * vec3(x) - vec3(3.0, 2.0, 1.0)), 0.0, 1.0);
  return c * smoothstep(380.0, 425.0, w) * (1.0 - smoothstep(680.0, 750.0, w));
}
#endif
void main(){
  float id = float(gl_VertexID);
  vec3 p = position * uGrid + uMin + (vec3(hash(id), hash(id + 17.0), hash(id + 31.0)) - 0.5) * uGrid;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  float sc = length(modelMatrix[1].xyz);
  float wood = mod(floor(color.a * 255.0 + 0.5), 2.0);
  vec3 c = mix(tone(color.rgb * uTint), color.rgb, uGlow);
  float fat = wood;
#ifdef DISC
  // A compact disc lying in its own XY plane. One set of points is the side that is read, the other the side that is written on;
  // only the set facing the eye is drawn. The read side is a grating: the colour depends on where the light and the eye stand.
  vec3 nW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 V = normalize(cameraPosition - wp.xyz);
  float facing = dot(nW, V) * (wood > 0.5 ? -1.0 : 1.0);
  fat = 0.35;
  if (facing < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vColor = vec3(0.0); vAlpha = 0.0; vSoft = 0.0; return; }
  if (wood < 0.5) {
    vec3 rW = normalize(mat3(modelMatrix) * vec3(p.xy, 0.0));
    float rr = length(p.xy), band = smoothstep(0.0225, 0.0245, rr) * (1.0 - smoothstep(0.0575, 0.0585, rr));
    vec3 ir = vec3(0.0);
    for (int k = 0; k < 2; k++) {                                // two patches of sky to be lit by
      vec3 L = k == 0 ? normalize(vec3(0.25, 0.9, 0.35)) : normalize(vec3(-0.5, 0.55, -0.3));
      float g = abs(dot(rW, V) + dot(rW, L));
      ir += (spectrum(1600.0 * g) + 0.7 * spectrum(800.0 * g) + 0.45 * spectrum(533.0 * g)) * (k == 0 ? 0.75 : 0.45);
    }
    c = mix(c, c * 0.62 + ir * 0.8, band);
  }
#endif
  float burn = 0.0;
  if (uLight > 0.0) {                       // the door's light: points lift away from it and burn white, one by one
    burn = burnAt(wp.xyz);
    vec3 d = wp.xyz - uLightPos;
    float k = burn * burn * uLight;
    wp.xyz += normalize(d + 0.001) * k * (0.4 + 3.0 * hash(id + 7.0));
    wp.y += k * hash(id + 3.0) * 1.6;
  }
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  float dist = max(length(mv.xyz), 0.05);
  float px = uSize * sc * (1.0 + 0.7 * fat) * uPxPerM / max(-mv.z, 0.05);
  gl_PointSize = clamp(px, 1.0, mix(10.0, 22.0, wood));
  vAlpha = clamp(px, 0.0, 1.0); vAlpha *= vAlpha * smoothstep(uThin.x, uThin.y, dist);                // things right at the lens thin out instead of turning into blobs
  vAlpha *= 1.0 - burn * hash(id + 11.0) * 0.85 * uLight;                   // some points simply go out
  vSoft = smoothstep(3.0, 7.0, px) * (1.0 - 0.35 * wood);                                    // big discs get a ragged edge, so trunks do not turn into strings of beads
  c = mix(c, vec3(1.0), burn);
  vColor = mix(c, fogColor(), fogAmount(dist, wp.y) * (1.0 - 0.45 * uGlow));
}`;
const FRAG = /* glsl */`
precision highp float;
in vec3 vColor; in float vAlpha; in float vSoft;
out vec4 outColor;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec2 c = gl_PointCoord - 0.5; float r2 = dot(c, c) * 4.0;
  if (r2 > 1.0) discard;
  float a = mix(1.0, 1.0 - r2 * r2, vSoft) * vAlpha;
  if (a < ign(gl_FragCoord.xy)) discard;
  outColor = vec4(vColor, 1.0);
}`;
const GVERT = /* glsl */`
out vec3 vW; out float vDist;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mv = viewMatrix * wp; vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
const GFRAG = /* glsl */`
precision highp float;
${COMMON}
uniform sampler2D uMap; uniform sampler2D uShade; uniform vec4 uRegion;
in vec3 vW; in float vDist; out vec4 outColor;
void main(){
  vec2 uv = vW.xz / 5.5;
  vec3 a = texture(uMap, uv).rgb, b = texture(uMap, mat2(0.74, -0.67, 0.67, 0.74) * uv * 0.31 + 0.37).rgb;
  vec3 c = mix(a, b, 0.45);
  // close to the eye one copy of the photograph is too coarse, so a finer copy of it sets the grain
  float fine = dot(texture(uMap, mat2(0.6, -0.8, 0.8, 0.6) * uv * 4.7 + 0.13).rgb, vec3(0.3, 0.59, 0.11));
  c *= mix(1.0, 0.62 + fine * 0.72, smoothstep(13.0, 2.5, vDist));
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(l), 0.76) * vec3(0.95, 0.99, 0.99);
  float sh = texture(uShade, (vW.xz - uRegion.xy) / uRegion.zw).r;
  c = tone(c * (0.4 + 0.5 * sh));
  c = mix(c, vec3(1.0), burnAt(vW));
  outColor = vec4(mix(c, fogColor(), fogAmount(vDist, vW.y)), 1.0);
}`;

// A plain tube inside each near trunk. Close up, the points of a trunk no longer touch; the tube makes the gaps bark-coloured instead of fog-coloured.
const CVERT = /* glsl */`
in vec3 bark;
out vec3 vW; out float vDist; out vec3 vBark;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mv = viewMatrix * wp; vDist = length(mv.xyz); vBark = bark; gl_Position = projectionMatrix * mv; }`;
const CFRAG = /* glsl */`
precision highp float;
${COMMON}
uniform vec3 uTint;
in vec3 vW; in float vDist; in vec3 vBark; out vec4 outColor;
void main(){
  vec3 c = tone(vBark * uTint);
  c = mix(c, vec3(1.0), burnAt(vW));
  outColor = vec4(mix(c, fogColor(), fogAmount(vDist, vW.y)), 1.0);
}`;

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function groundY(x, z) { return 1.1 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.038) + 0.45 * Math.sin(x * 0.11 + z * 0.09) + 0.12 * Math.sin(x * 0.41) * Math.sin(z * 0.37); }
// Portrait windows get a taller field of view, so the picture is never narrower than about 38 degrees across.
export function fovFor(aspect, base = 34) { return Math.max(base, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) / aspect))); }

export class Forest {
  constructor(canvas, opts = {}) {
    this.opts = Object.assign({ lodPx: 1.15, maxLines: 760, res: 0.8, fov: 34, fogLen: 17, base: '/forest/data/', maxTier: 2, seed: 5, finds: [] }, opts);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(new THREE.Color(FOG_HEX), 1);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.opts.fov, 1, 0.25, 220);
    this.shared = { uPxPerM: { value: 1 }, uFogLen: { value: this.opts.fogLen }, uFog: { value: new THREE.Vector3(...FOG_RGB) },
      uMist: { value: 0.15 }, uCamY: { value: 0 }, uGain: { value: 0.82 }, uGamma: { value: 1.3 },
      uLight: { value: 0 }, uLightPos: { value: new THREE.Vector3() }, uLightRad: { value: 1 } };
    this.clouds = {}; this.trees = []; this.things = {}; this.tagged = {}; this.skipped = 0; this.dirty = true; this.shift = [0, 0]; this.viewAspect = 0;
    this._v = new THREE.Vector3(); this._fr = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere(); this._clear = new THREE.Color();
    this.resize();
  }
  // Where the picture sits in the window. cx, cy: the middle of the part of the window the page leaves free (0..1).
  // aspect: that free part's width over the window's height; a narrow free part gets a wider lens so the same trees fit in it.
  setView(cx = 0.5, cy = 0.5, aspect = 0) { const v = [cx - 0.5, cy - 0.5, aspect]; if (v.every((n, i) => n === [this.shift[0], this.shift[1], this.viewAspect][i])) return; this.shift = [v[0], v[1]]; this.viewAspect = aspect; this.applyView(); }
  resize() {
    const el = this.renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    const bh = Math.round(Math.min(Math.max(h * this.opts.res, 420), this.opts.maxLines));
    this.renderer.setPixelRatio(bh / h); this.renderer.setSize(w, h, false);
    this.applyView();
  }
  // the lens and where the picture sits; cheap enough to call while scrolling
  applyView() {
    const el = this.renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    this.camera.aspect = w / h; this.camera.fov = Math.min(fovFor(this.viewAspect || w / h, this.opts.fov), 76);
    const W = el.width, H = el.height;
    if (this.shift[0] || this.shift[1]) this.camera.setViewOffset(W, H, -this.shift[0] * W, -this.shift[1] * H, W, H); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.shared.uPxPerM.value = H / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.dirty = true;
  }
  async load(onTier) {
    const m = this.manifest = await (await fetch(this.opts.base + 'forest.json')).json();
    // every page has the trees; a thing left among them is fetched only by the page that stands next to it
    const mine = this.opts.finds.filter(k => m.finds && m.finds[k]).map(k => ['find_' + k, m.finds[k]]);
    for (const [name, c] of [...Object.entries(m.clouds), ...mine]) {
      const total = c.n[0] + c.n[1] + c.n[2], find = name.startsWith('find_');
      const pos = new THREE.BufferAttribute(new Uint16Array(total * 3), 3);
      const col = new THREE.BufferAttribute(new Uint8Array(total * 4), 4, true);
      const center = new THREE.Vector3(c.min[0] + c.size[0] / 2, c.min[1] + c.size[1] / 2, c.min[2] + c.size[2] / 2);
      const sphere = new THREE.Sphere(center, Math.hypot(...c.size) / 2);
      const lods = [0, 1, 2].map(t => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('color', col);
        const count = c.n.slice(0, t + 1).reduce((a, b) => a + b, 0); g.setDrawRange(0, count); g.boundingSphere = sphere;
        const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: c.disc ? { DISC: 1 } : {},
          uniforms: { uMin: { value: new THREE.Vector3(...c.min) }, uGrid: { value: c.grid }, uSize: { value: c.pointSize / Math.sqrt(count / total) }, uTint: { value: new THREE.Color(1, 1, 1) },
            uThin: { value: new THREE.Vector2(...(c.near || [0.9, 3.2])) }, uGlow: { value: c.glow || 0 } } });
        for (const k of Object.keys(this.shared)) mat.uniforms[k] = this.shared[k];
        return { g, mat, count };
      });
      let core = null;
      if (c.trunk) {
        const SEG = 7, T = c.trunk, p = [], k = [], ix = [];
        for (const [y, cx, cz, r, R, G, B] of T) for (let s = 0; s < SEG; s++) { const a = (s / SEG) * 6.2832; p.push(cx + Math.cos(a) * r * 0.8, y, cz + Math.sin(a) * r * 0.8); k.push(R * 0.85, G * 0.85, B * 0.85); }
        for (let i = 0; i < T.length - 1; i++) for (let s = 0; s < SEG; s++) { const a = i * SEG + s, b = i * SEG + ((s + 1) % SEG); ix.push(a, a + SEG, b, b, a + SEG, b + SEG); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('bark', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix);
        const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CVERT, fragmentShader: CFRAG, side: THREE.DoubleSide, uniforms: { uTint: { value: new THREE.Color(1, 1, 1) } } });
        for (const key of Object.keys(this.shared)) mat.uniforms[key] = this.shared[key];
        core = { g, mat };
      }
      this.clouds[name] = { meta: c, pos, col, lods, loaded: -1, total, sphere, core, find };
    }
    const names = Object.keys(this.clouds);
    let first; this.firstTier = new Promise(r => (first = r));
    this.ready = (async () => {
      for (let t = 0; t <= 2; t++) {                              // small things are fetched whole, even where the trees are not
        const want = names.filter(n => t <= this.opts.maxTier || this.clouds[n].find);
        await Promise.all(want.map(async name => {
          const cl = this.clouds[name]; const { pos, col } = await fetchPts(`${this.opts.base}${name}.t${t}.pts`);
          const off = cl.meta.n.slice(0, t).reduce((a, b) => a + b, 0);
          cl.pos.array.set(pos, off * 3); cl.col.array.set(col, off * 4); cl.pos.needsUpdate = true; cl.col.needsUpdate = true; cl.loaded = t;
        }));
        this.dirty = true; onTier && onTier(t); if (t === 0) first();
      }
    })();
    const tex = await new THREE.TextureLoader().loadAsync(this.opts.base + 'ground.jpg');
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    this.groundTex = tex;
  }
  add(name, x, z, s, rotY, tint = 1, sink = 0.12, slim = 1) {
    const cl = this.clouds[name]; if (!cl) return null;
    const o = new THREE.Points(cl.lods[0].g, cl.lods[0].mat);
    const nth = this.trees.length + this.skipped, flip = (nth % 2) ? -1 : 1;
    o.position.set(x, groundY(x, z) - sink * s, z); o.rotation.y = rotY; o.scale.set(s * flip * slim, s, s * slim);
    o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true);
    o.userData = { cloud: cl, r: cl.sphere.radius * s, c: cl.sphere.center.clone().applyMatrix4(o.matrixWorld), tint: new THREE.Color(tint, tint, tint * (0.97 + 0.06 * ((nth * 0.618) % 1))), s };
    o.onBeforeRender = (r, sc, cam, g, mat) => { mat.uniforms.uTint.value = o.userData.tint; mat.uniformsNeedUpdate = true; };
    o.frustumCulled = false;                       // culled by hand in render()
    if (cl.core) {
      const m = new THREE.Mesh(cl.core.g, cl.core.mat);
      m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.matrixWorld.copy(o.matrixWorld); m.frustumCulled = false; m.visible = false;
      m.onBeforeRender = (r, sc, cam, g, mat) => { mat.uniforms.uTint.value = o.userData.tint; mat.uniformsNeedUpdate = true; };
      this.scene.add(m); o.userData.core = m;
    }
    this.scene.add(o); this.trees.push(o); return o;
  }
  // A thing placed freely in the air, such as a find hanging from a branch.
  addAt(name, x, y, z, s, rotY = 0, tint = 1) {
    const o = this.add(name, x, z, s, rotY, tint, 0, 1); if (!o) return null;
    o.position.y = y; o.scale.set(s, s, s); o.updateMatrix(); o.updateMatrixWorld(true);
    if (o.userData.core) { o.userData.core.matrix.copy(o.matrix); o.userData.core.matrixWorld.copy(o.matrixWorld); }
    o.userData.c = o.userData.cloud.sphere.center.clone().applyMatrix4(o.matrixWorld); return o;
  }
  // after moving or turning something by hand
  moved(o) { o.updateMatrix(); o.updateMatrixWorld(true); o.userData.c.copy(o.userData.cloud.sphere.center).applyMatrix4(o.matrixWorld); this.dirty = true; }
  // a thin line through the given points: a thread, a wire
  addLine(points, rgb = [0.1, 0.1, 0.1]) {
    if (!this.lineMat) {
      this.lineMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CVERT, fragmentShader: CFRAG, uniforms: { uTint: { value: new THREE.Color(1, 1, 1) } } });
      for (const key of Object.keys(this.shared)) this.lineMat.uniforms[key] = this.shared[key];
    }
    const g = new THREE.BufferGeometry().setFromPoints(points);
    g.setAttribute('bark', new THREE.Float32BufferAttribute(points.flatMap(() => rgb), 3));
    const l = new THREE.Line(g, this.lineMat); l.frustumCulled = false; this.scene.add(l); this.dirty = true; return l;
  }
  // a flat outline, given as four outer corners and the four inside them. It stands among the trees: branches in front
  // of it cover it and the fog takes its colour, as they do with everything else here.
  addOutline(outer, inner, rgb) {
    const g = new THREE.BufferGeometry().setFromPoints([...outer, ...inner]);
    g.setAttribute('bark', new THREE.Float32BufferAttribute([...outer, ...inner].flatMap(() => rgb), 3));
    g.setIndex([0, 1, 2, 3].flatMap((i) => { const j = (i + 1) % 4; return [i, j, i + 4, j, j + 4, i + 4]; }));
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CVERT, fragmentShader: CFRAG, side: THREE.DoubleSide, uniforms: { uTint: { value: new THREE.Color(1, 1, 1) } } });
    for (const key of Object.keys(this.shared)) mat.uniforms[key] = this.shared[key];
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.scene.add(m); this.dirty = true; return m;
  }
  drop(m) { if (!m) return; this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); this.dirty = true; }
  // the points of one planted thing, in the world (from the coarsest file, which is enough to find a branch)
  pointsOf(o, each) {
    const cl = o.userData.cloud, n = cl.meta.n[0], a = cl.pos.array, g = cl.meta.grid, mn = cl.meta.min, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.set(a[i * 3] * g + mn[0], a[i * 3 + 1] * g + mn[1], a[i * 3 + 2] * g + mn[2]).applyMatrix4(o.matrixWorld); each(v); }
  }
  dispose() { this.renderer.dispose(); for (const c of Object.values(this.clouds)) { for (const l of c.lods) { l.g.dispose(); l.mat.dispose(); } if (c.core) { c.core.g.dispose(); c.core.mat.dispose(); } } }
  // Rough crown radius of a tree at a height above its foot: what the camera has to stay clear of.
  crownR(name, s, slim, y) {
    const h = this.clouds[name].meta.size[1] * s, young = name.startsWith('yf');
    if (y > h + 1.5) return -1;                                           // well above the tip: nothing there
    const base = young ? 0.05 : 0.36, u = (y / h - base) / (1 - base);
    if (u < -0.1) return 0.45;                                            // below the crown there is only trunk
    return (young ? 0.3 : 0.27) * slim * h * (1 - base) * Math.pow(Math.max(1 - Math.max(u, 0), 0), 0.85) + 0.7;
  }
  // rails: camera paths to keep clear. heroes: [{name,x,z,s,rot,slim}] placed by hand. openings: [(x,z)=>bool] where nothing tall is scattered.
  // keep(x, z): false for things too far from this page's own rail to ever be seen. They still take their place in the
  // sequence, so the forest is the same forest on every page.
  plant(rails, heroes = [], openings = [], keep = () => true, late = {}) {
    const rnd = mulberry(this.opts.seed), B = this.region = { x0: -90, x1: 90, z0: -215, z1: 40 }, samples = rails.flatMap(r => r.samples);
    // late.veto(name, x, z): true where a thing left in the forest needs the ground to itself. What is refused there still takes
    // its turn in the sequence, so nothing else moves.
    const veto = late.veto || (() => false);
    const put = (name, x, z, s, rot, tint, sink, slim) => { if (!keep(x, z)) return; if (veto(name, x, z)) { this.skipped++; return; } this.add(name, x, z, s, rot, tint, sink, slim); };
    const clear3 = (name, x, z, s, slim, margin) => { const gy = groundY(x, z); for (const p of samples) { const r = this.crownR(name, s, slim, p.y - gy); if (r >= 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < (r + margin) ** 2) return false; } return true; };
    const railClear = (x, z, d) => samples.every(p => (p.x - x) ** 2 + (p.z - z) ** 2 >= d * d);
    const nearRail = (x, z, d) => samples.some(p => p.y < 7 && (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);
    const far = (list, x, z, d) => list.every(q => (q.x - x) ** 2 + (q.z - z) ** 2 >= (d + (q.d || 0)) ** 2);
    const open = (x, z) => openings.some(f => f(x, z));
    const big = [];
    for (const h of heroes) {
      if (!clear3(h.name, h.x, h.z, h.s, h.slim || 1, 1.8)) console.warn('hero tree too close to a rail', h.name, h.x, h.z);
      put(h.name, h.x, h.z, h.s, h.rot || 0, h.tint || 1, h.sink ?? 0.12, h.slim || 1); big.push({ x: h.x, z: h.z, d: h.d ?? 1.0 });
    }
    const R = () => [B.x0 + rnd() * (B.x1 - B.x0), B.z0 + rnd() * (B.z1 - B.z0)];
    for (let i = 0, n = 0; i < 16000 && n < 520; i++) {                       // tall firs
      const [x, z] = R(), r = rnd(), name = r < 0.42 ? 'fir_a' : r < 0.78 ? 'fir_b' : 'fir_c', s = 0.85 + rnd() * 0.6, slim = 0.85 + rnd() * 0.25, rot = rnd() * 6.283, tint = 0.9 + rnd() * 0.2;
      if (open(x, z) || !far(big, x, z, 4.2) || !clear3(name, x, z, s, slim, 3.7)) continue;
      put(name, x, z, s, rot, tint, 0.12, slim); big.push({ x, z }); n++;
    }
    const mid = [];
    for (let i = 0, n = 0; i < 16000 && n < 330; i++) {                       // young firs, in loose groups
      const [x, z] = R(), r = rnd(), name = r < 0.4 ? 'yf_a' : r < 0.7 ? 'yf_b' : 'yf_c', s = 0.7 + rnd() * 0.7, slim = 0.8 + rnd() * 0.2, rot = rnd() * 6.283, tint = 0.9 + rnd() * 0.2;
      if (Math.sin(x * 0.09 + 2.0) * Math.cos(z * 0.07) < -0.1 && rnd() < 0.8) continue;
      if (open(x, z) || !far(big, x, z, 2.0) || !far(mid, x, z, 2.4) || !clear3(name, x, z, s, slim, 3.0)) continue;
      put(name, x, z, s, rot, tint, 0.05, slim); mid.push({ x, z }); n++;
    }
    const low = [];
    const scatter = (names, count, minD, sLo, sHi, reach, clearD, sink) => {
      for (let i = 0, n = 0; i < 60000 && n < count; i++) {
        const [x, z] = R(); if (!nearRail(x, z, reach) || !railClear(x, z, clearD) || !far(low, x, z, minD)) continue;
        put(names[(rnd() * names.length) | 0], x, z, sLo + rnd() * (sHi - sLo), rnd() * 6.283, 0.88 + rnd() * 0.2, sink, 1); low.push({ x, z, d: 0 }); n++;
      }
    };
    scatter(['rock_a', 'rock_b', 'rock_c'], 70, 4, 0.5, 1.1, 30, 3.0, 0.35);
    scatter(['stump_a', 'stump_b'], 60, 3, 0.8, 1.3, 26, 2.6, 0.05);
    scatter(['log_a'], 48, 3, 1.0, 2.2, 26, 2.6, 0.2);
    scatter(['sap_a', 'sap_b', 'sap_c'], 1100, 0.9, 0.8, 1.7, 26, 2.6, 0.02);
    scatter(['fern_a', 'fern_b'], 2400, 0.45, 1.1, 2.2, 15, 1.8, 0.02);
    scatter(['root_a', 'twig_a'], 320, 1.0, 0.8, 1.6, 12, 2.2, 0.0);
    scatter(['grass_a', 'grass_b'], 1300, 0.3, 1.0, 2.4, 10, 1.6, 0.0);
    for (const h of late.heroes || []) { if (!keep(h.x, h.z)) continue; const o = this.add(h.name, h.x, h.z, h.s, h.rot || 0, h.tint || 1, h.sink ?? 0.12, h.slim || 1); if (o && h.tag) this.tagged[h.tag] = o; }
    for (const t of late.things || []) { const o = this.addAt('find_' + t.name, t.x, groundY(t.x, t.z) - (t.sink || 0), t.z, t.s || 1, t.rot || 0, t.tint || 1); if (o) this.things[t.name] = o; }
    // ground, darker under the crowns
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    const sx = 512 / (B.x1 - B.x0), sz = 512 / (B.z1 - B.z0);
    for (const o of this.trees) { const cl = o.userData.cloud, r = Math.max(cl.meta.size[0], cl.meta.size[2]) * 0.55 * o.userData.s; if (r < 0.5 || cl.meta.glow) continue;
      const cx = (o.position.x - B.x0) * sx, cz = (o.position.z - B.z0) * sz, rr = r * sx;
      const gr = g.createRadialGradient(cx, cz, 0, cx, cz, rr); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(cx - rr, cz - rr, rr * 2, rr * 2); }
    const shade = new THREE.CanvasTexture(cv); shade.colorSpace = THREE.NoColorSpace; shade.flipY = false;
    const geo = new THREE.PlaneGeometry(B.x1 - B.x0 + 80, B.z1 - B.z0 + 80, 150, 170); geo.rotateX(-Math.PI / 2); geo.translate((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
    const gm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GVERT, fragmentShader: GFRAG,
      uniforms: { uMap: { value: this.groundTex }, uShade: { value: shade }, uRegion: { value: new THREE.Vector4(B.x0, B.z0, B.x1 - B.x0, B.z1 - B.z0) } } });
    for (const k of Object.keys(this.shared)) gm.uniforms[k] = this.shared[k];
    this.ground = new THREE.Mesh(geo, gm); this.ground.frustumCulled = false; this.scene.add(this.ground);
    this.dirty = true;
  }
  setCamera(pos, look) { this.camera.position.copy(pos); this.camera.lookAt(look); this.shared.uCamY.value = pos.y; this.dirty = true; }
  // The door's light: p runs 0..1, at is its place in the world.
  setLight(p, at) {
    const u = this.shared; if (u.uLight.value === p) return;
    u.uLight.value = p; if (at) u.uLightPos.value.copy(at); u.uLightRad.value = 1.5 + 90 * Math.pow(p, 1.6);
    const f = Math.min(p / 0.85, 1), k = f * f * (3 - 2 * f);
    this.renderer.setClearColor(this._clear.setRGB(FOG_RGB[0] + (1 - FOG_RGB[0]) * k, FOG_RGB[1] + (1 - FOG_RGB[1]) * k, FOG_RGB[2] + (1 - FOG_RGB[2]) * k, THREE.SRGBColorSpace), 1);
    this.dirty = true;
  }
  render(force) {
    if (!this.dirty && !force) return false;
    this.dirty = false;
    const cam = this.camera, pxm = this.shared.uPxPerM.value, v = this._v;
    cam.updateMatrixWorld(); this._fr.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const cull = this.shared.uFogLen.value * 4.4; let drawn = 0, pts = 0;
    for (const o of this.trees) {
      const u = o.userData; this._s.center.copy(u.c); this._s.radius = u.r;
      const d = Math.max(v.copy(u.c).sub(cam.position).length() - u.r * 0.6, 0.4);
      if (d > cull || !this._fr.intersectsSphere(this._s)) { o.visible = false; if (u.core) u.core.visible = false; continue; }
      o.visible = true; if (u.core) u.core.visible = d < 42;
      const cl = u.cloud; let k = 0;
      for (let t = 2; t >= 1; t--) { if (cl.lods[t].mat.uniforms.uSize.value * u.s * pxm / d >= this.opts.lodPx) { k = t; break; } }   // far trees need few points
      k = Math.min(k, Math.max(cl.loaded, 0));
      o.geometry = cl.lods[k].g; o.material = cl.lods[k].mat; drawn++; pts += cl.lods[k].count;
    }
    this.renderer.render(this.scene, cam);
    this.stats = { drawn, pts };
    return true;
  }
  // screen position (CSS px) of a world point, for anchoring HTML such as the door
  project(world) { const v = this._v.copy(world).project(this.camera), el = this.renderer.domElement; return { x: (v.x * 0.5 + 0.5) * el.clientWidth, y: (-v.y * 0.5 + 0.5) * el.clientHeight, behind: v.z > 1 }; }
  // the world point seen at a screen position (CSS px), a given distance from the camera
  rayPoint(x, y, dist, out = new THREE.Vector3()) { const el = this.renderer.domElement; this.camera.updateMatrixWorld(); out.set(x / el.clientWidth * 2 - 1, -(y / el.clientHeight * 2 - 1), 0.5).unproject(this.camera).sub(this.camera.position).normalize().multiplyScalar(dist).add(this.camera.position); return out; }
}

export function makePath(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  return { curve, length: curve.getLength(), samples: curve.getSpacedPoints(Math.max(8, Math.round(curve.getLength() / 0.7))), at(t, out) { return curve.getPointAt(Math.min(Math.max(t, 0), 1), out); }, tangent(t, out) { return curve.getTangentAt(Math.min(Math.max(t, 0), 1), out); } };
}
