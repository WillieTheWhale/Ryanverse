// Forest background from a real Gaussian-splat capture, rendered with Spark 2.4.
// Query: ?t=0..1 rail position, ?bare hides the column, ?light=0..1 light sphere,
//        ?scene=<key> pick capture, ?fog=<metres e-fold>, ?cam=x,y,z,tx,ty,tz free camera, ?nofog, ?res=<pixel ratio>
import * as THREE from 'three';
import { SparkRenderer, SplatMesh, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, dyno } from '@sparkjsdev/spark';
import { SCENES } from './scenes.js';

const q = new URLSearchParams(location.search);
if (q.has('bare')) document.body.classList.add('bare');
const cfg = SCENES[q.get('scene') || 'default'];
const FOG = new THREE.Color('#D8D8D9');

const canvas = document.getElementById('f');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const res = +(q.get('res') || cfg.res || Math.min(devicePixelRatio, 1));
renderer.setPixelRatio(res);
renderer.setSize(innerWidth, innerHeight, false);
renderer.setClearColor(FOG, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(+(q.get('fov') || cfg.fov || 42), innerWidth / innerHeight, 0.05, 400);

let dirty = true;
const spark = new SparkRenderer({ renderer, onDirty: () => { dirty = true; }, ...(cfg.spark || {}) });
scene.add(spark);

// ---- per-splat fog / grade / light, as one dyno block applied in world space ----
const uCam = dyno.dynoVec3(new THREE.Vector3(), 'uCam');
const FOGs = { r: 0xD8 / 255, g: 0xD8 / 255, b: 0xD9 / 255 };   // splat colours are sRGB-encoded values
const uFog = dyno.dynoVec4(new THREE.Vector4(FOGs.r, FOGs.g, FOGs.b, +(q.get('fog') || cfg.fogLen || 30)), 'uFog');   // rgb (linear 0..1 display values) + e-fold distance
const uGrade = dyno.dynoVec4(new THREE.Vector4(+(q.get('desat') ?? cfg.desat ?? 0.4), +(q.get('lift') ?? cfg.lift ?? 0.03), +(q.get('gain') ?? cfg.gain ?? 1.0), q.has('nofog') ? 0 : 1), 'uGrade');
const uLight = dyno.dynoVec4(new THREE.Vector4(0, 0, 0, -1), 'uLight');        // xyz centre, w radius (<0 = off)
const uSky = dyno.dynoVec3(new THREE.Vector3(+(q.get('skylum') || cfg.skyLum || 0.62), +(q.get('skyy') ?? cfg.skyY ?? 6), +(q.get('gamma') || cfg.gamma || 1.25)), 'uSky');   // sky-splat luminance cut, min height, gamma
const uHaze = dyno.dynoFloat(+(q.get('haze') ?? cfg.haze ?? 0.1), 'uHaze');   // constant veil, camcorder-flat blacks
const uClipX = dyno.dynoFloat(cfg.clipMinX ?? -1e6, 'uClipX');
const uNear = dyno.dynoVec2(new THREE.Vector2(1, 3), 'uNear');   // fade splats this close to the lens (wider when the camera is up in the canopy)
const uLightK = dyno.dynoFloat(0, 'uLightK');

function makeModifier() {
  return dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
    const d = dyno.dyno({
      inTypes: { gsplat: dyno.Gsplat, near: 'vec2', clipx: 'float', haze: 'float', sky: 'vec3', cam: 'vec3', fog: 'vec4', grade: 'vec4', light: 'vec4', lk: 'float' },
      outTypes: { gsplat: dyno.Gsplat },
      inputs: { gsplat, near: uNear, clipx: uClipX, haze: uHaze, sky: uSky, cam: uCam, fog: uFog, grade: uGrade, light: uLight, lk: uLightK },
      statements: ({ inputs, outputs }) => dyno.unindentLines(`
        ${outputs.gsplat} = ${inputs.gsplat};
        vec3 c = ${inputs.gsplat}.rgba.rgb;
        // grade: desaturate, lift blacks, gain
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        // capture cleanup: bright, grey splats up in the canopy are baked-in overcast sky; drop them
        float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        if (${inputs.gsplat}.center.y > ${inputs.sky}.y && lum > ${inputs.sky}.x && sat < 0.12) ${outputs.gsplat}.rgba.a = 0.0;
        c = pow(max(c, vec3(0.0)), vec3(${inputs.sky}.z));
        lum = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(c, vec3(lum), ${inputs.grade}.x);
        c = ${inputs.grade}.y + c * (${inputs.grade}.z - ${inputs.grade}.y);
        // distance fog toward fog colour
        float dist = distance(${inputs.gsplat}.center, ${inputs.cam});
        float fd = dist / ${inputs.fog}.w;
        float f = max(1.0 - exp(-fd * fd * fd), ${inputs.haze}) * ${inputs.grade}.w;   // cubic: near trees stay dark, ~90% gone at 40 m
        c = mix(c, ${inputs.fog}.rgb, clamp(f, 0.0, 1.0));
        // growing sphere of light: brighten + whiten inside, soft edge
        if (${inputs.light}.w > 0.0) {
          float r = ${inputs.light}.w;
          float dl = distance(${inputs.gsplat}.center, ${inputs.light}.xyz);
          float inside = 1.0 - smoothstep(r * 0.55, r, dl);
          float glow = (1.0 - smoothstep(r, r * 1.8, dl)) * 0.35;
          float k = clamp(inside + glow, 0.0, 1.0);
          c = mix(c, vec3(1.0, 0.985, 0.95) * 1.15, k);
          c = mix(c, vec3(1.0), ${inputs.lk});
        }
        ${outputs.gsplat}.rgba.rgb = c;
        // nothing behind the start of the rail (those splats only ever show up as blurry floaters at the lens)
        if (${inputs.gsplat}.center.x < ${inputs.clipx}) ${outputs.gsplat}.rgba.a = 0.0;
        // drop splats right at the lens (capture floaters)
        ${outputs.gsplat}.rgba.a *= smoothstep(${inputs.near}.x, ${inputs.near}.y, dist);
      `),
    });
    return { gsplat: d.outputs.gsplat };
  });
}

// ---- load capture ----
const meshes = [];
let loaded = 0, bytes = 0;
const t0 = performance.now();
const hudEl = document.getElementById('hud');
for (const file of cfg.files) {
  const m = new SplatMesh({ url: new URL(file, import.meta.url).href });
  m.quaternion.copy(cfg.quat || new THREE.Quaternion());
  m.position.fromArray(cfg.offset || [0, 0, 0]);
  m.scale.setScalar(cfg.scale || 1);
  m.worldModifier = makeModifier();
  m.updateGenerator();
  scene.add(m); meshes.push(m);
  m.initialized.then(() => { loaded++; dirty = true; hud(); });
}

// ---- Spark SDF edits: hide man-made bits of the capture (benches, a sign) ----
for (const b of (q.has('keepall') ? [] : cfg.hide || [])) {
  const show = q.has('showhide');   // debug: paint the boxes red instead of hiding
  const edit = new SplatEdit({ rgbaBlendMode: show ? SplatEditRgbaBlendMode.SET_RGB : SplatEditRgbaBlendMode.MULTIPLY, softEdge: 0.1 });
  const sdf = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: show ? 1 : 0, color: show ? new THREE.Color(1, 0, 0) : new THREE.Color(1, 1, 1) });
  sdf.position.fromArray(b.c); sdf.scale.fromArray(b.h);
  edit.add(sdf); scene.add(edit);
}

// ---- camera rail ----
const P = new THREE.CatmullRomCurve3(cfg.rail.map(k => new THREE.Vector3(...k[0])), false, 'centripetal');
const T = new THREE.CatmullRomCurve3(cfg.rail.map(k => new THREE.Vector3(...k[1])), false, 'centripetal');
const pos = new THREE.Vector3(), tgt = new THREE.Vector3();
function railT() {
  if (q.has('t')) return THREE.MathUtils.clamp(+q.get('t'), 0, 1);
  const max = document.documentElement.scrollHeight - innerHeight;
  return max > 0 ? THREE.MathUtils.clamp(scrollY / max, 0, 1) : 0;
}
const ease = t => t * t * (3 - 2 * t) * 0.35 + t * 0.65;   // gentle ease at both ends
let lastT = -1;
function place(tOverride) {
  if (q.has('cam')) {
    const v = q.get('cam').split(',').map(Number);
    pos.set(v[0], v[1], v[2]); tgt.set(v[3], v[4], v[5]);
  } else {
    const t = ease(tOverride ?? railT());
    P.getPoint(t, pos); T.getPoint(t, tgt);
  }
  camera.position.copy(pos); camera.lookAt(tgt);
  uCam.value.copy(pos);
  const up = THREE.MathUtils.smoothstep(pos.y, 2, 10);
  uNear.value.set(1 + 2 * up, 3 + 4 * up);
  // light sphere
  const L = q.has('light') ? +q.get('light') : 0;
  if (L > 0) {
    const lp = new THREE.Vector3().fromArray(cfg.lightAt || [0, 0, -15]);
    const c = lp.clone(); camera.localToWorld(c);
    uLight.value.set(c.x, c.y, c.z, 1 + 60 * L * L * L);
    uLightK.value = THREE.MathUtils.smoothstep(L, 0.8, 1.0);
    const bg = FOG.clone().lerp(new THREE.Color(1, 1, 1), THREE.MathUtils.smoothstep(L, 0.6, 1.0));
    renderer.setClearColor(bg, 1);
    const bs = bg.clone().convertLinearToSRGB(); uFog.value.set(bs.r, bs.g, bs.b, uFog.value.w);
  } else uLight.value.w = -1;
  for (const m of meshes) m.updateVersion();
}

function hud() {
  if (q.has('bare')) return;
  hudEl.textContent = `${cfg.name}  files ${loaded}/${cfg.files.length}  ${canvas.width}x${canvas.height}  ${window.__ms || ''}`;
}

function frame() {
  const t = q.has('cam') ? 0 : railT();
  if (t !== lastT) { lastT = t; place(); dirty = true; window.__moved = performance.now(); }
  if (dirty) {
    dirty = false;
    const t1 = performance.now();
    renderer.render(scene, camera);
    renderer.getContext().finish();
    window.__ms = (performance.now() - t1).toFixed(1) + ' ms';
    window.__frames = (window.__frames || 0) + 1;
    hud();
  }
  requestAnimationFrame(frame);   // cheap idle check; draws only when dirty
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dirty = true; });
addEventListener('scroll', () => { dirty = true; }, { passive: true });
Promise.all(meshes.map(m => m.initialized)).then(() => {
  bytes = performance.getEntriesByType('resource').filter(e => cfg.files.some(f => e.name.endsWith(f.replace('./', '')))).reduce((a, e) => a + (e.transferSize || e.encodedBodySize || 0), 0);
  window.__loadMs = performance.now() - t0; window.__bytes = bytes; window.__ready = true; dirty = true; hud();
});
place();
requestAnimationFrame(frame);
// Frame-time probe: walk the rail like a scroll would, render each step, gl.finish, time it.
const px = new Uint8Array(4);
window.__bench = async (n = 120) => {
  const times = [], fin = [];
  for (let i = 0; i < n; i++) {
    place(i / (n - 1));
    const t1 = performance.now();
    renderer.render(scene, camera); renderer.getContext().finish();
    const tf = performance.now() - t1;
    const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // finish() may return early in ANGLE; a readback cannot
    times.push(performance.now() - t1); fin.push(tf);
    await new Promise(r => requestAnimationFrame(r));
  }
  times.sort((a, b) => a - b); fin.sort((a, b) => a - b);
  lastT = -1;
  return { readback_median: times[n >> 1], readback_p95: times[Math.floor(n * 0.95)], readback_max: times[n - 1], finish_median: fin[n >> 1], px: canvas.width + 'x' + canvas.height };
};
window.__spark = { renderer, scene, camera, meshes, spark, place, cfg };
