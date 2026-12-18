// Layered-photograph forest. Each scene = 4 depth layers cut from one foggy photograph.
// One full-screen pass per frame: the shader projects every layer plane through a pinhole
// camera (real perspective parallax), fogs it by distance, composites back to front, and
// cross-dissolves two scenes through fog during a transition. Plain WebGL, no library.

export const FOG = [0xD8 / 255, 0xD8 / 255, 0xD9 / 255];

// Journey: scene windows on t (0..1). Transitions are centred on the boundaries.
const BOUNDS = [0, 0.17, 0.42, 0.67, 1.0];
const XFADE = 0.075;                       // half width of a transition, in t
// Per-scene camera: dolly forward (world units, layers sit at depth 3..9), drift down/right.
const CAM = [
  { push: 0.9, y0: 0.10, y1: -0.30, x0: -0.05, x1: 0.10 },   // treetops: sink a little while moving in
  { push: 1.0, y0: 0.15, y1: -0.25, x0: 0.08, x1: -0.06 },
  { push: 1.0, y0: 0.05, y1: -0.20, x0: -0.06, x1: 0.08 },
  { push: 0.6, y0: 0.10, y1: -0.22, x0: 0.04, x1: -0.03 },   // floor among trunks
];
const FOVY = 46 * Math.PI / 180;

const VS = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D A0, A1, A2, A3, B0, B1, B2, B3;
uniform vec4 uDepA, uDepB;          // layer depths
uniform vec4 uCamA, uCamB;          // camX, camY, camZ, unused
uniform vec4 uFitA, uFitB;          // halfH per unit depth (image), image aspect, focus x, focus y
uniform vec2 uFogAB;                // extra fog per scene (transition)
uniform float uMix;                 // 0 = scene A only, 1 = scene B only
uniform vec2 uTan;                  // tan(fovx/2), tan(fovy/2)
uniform vec3 uFog;
uniform float uLight; uniform vec2 uLightPos; uniform float uAspect;
uniform vec2 uRes;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec2 project(float d, vec4 cam, vec4 fit, vec2 ndc){
  float D = max(d - cam.z, 0.05);
  vec2 w = cam.xy + ndc * uTan * D;                     // point on the layer plane (world)
  float hh = fit.x * d;                                  // the photo's half height on that plane
  return vec2(w.x / (hh * fit.y), w.y / hh) * 0.5 + 0.5 + vec2(fit.z - 0.5, fit.w - 0.5);
}

vec3 burn(vec3 c, float nearness, vec2 ndc){
  if (uLight <= 0.0) return c;
  vec2 q = (vUv - uLightPos) * vec2(uAspect, 1.0);
  float r = length(q);
  // light grows out of one point (inverse-square-ish falloff whose radius and gain grow with
  // uLight); nearer planes receive less of it for longer, so they burn out last
  float r0 = 0.06 + 0.55 * uLight;
  float k = 34.0 * pow(uLight, 1.5) * (1.0 - nearness * 0.75 * (1.0 - uLight));
  float e = 1.0 + k / (1.0 + (r * r) / (r0 * r0));
  c = 1.0 - pow(max(1.0 - c, 0.0), vec3(e));
  return c;
}

vec4 layer(sampler2D s, float d, float k, vec4 cam, vec4 fit, vec2 ndc){
  vec2 uv = project(d, cam, fit, ndc);
  vec4 t = texture2D(s, clamp(uv, vec2(0.001), vec2(0.999)));
  float D = d - cam.z;
  float fogK = 1.0 - exp(-max(D - 2.0, 0.0) * 0.045);   // a little more fog on the far planes
  t.rgb = mix(t.rgb, uFog, fogK);
  t.rgb = burn(t.rgb, k, ndc);
  return t;
}

vec3 scene(sampler2D s0, sampler2D s1, sampler2D s2, sampler2D s3, vec4 dep, vec4 cam, vec4 fit, float fogX, vec2 ndc){
  vec3 c = layer(s0, dep.x, 0.0, cam, fit, ndc).rgb;
  vec4 l;
  l = layer(s1, dep.y, 0.33, cam, fit, ndc); c = mix(c, l.rgb, l.a);
  l = layer(s2, dep.z, 0.66, cam, fit, ndc); c = mix(c, l.rgb, l.a);
  l = layer(s3, dep.w, 1.0,  cam, fit, ndc); c = mix(c, l.rgb, l.a * smoothstep(0.9, 1.7, dep.w - cam.z));  // the nearest plane thins as we pass it
  return mix(c, mix(uFog, vec3(1.0), uLight), fogX);
}

void main(){
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 c;
  if (uMix < 0.999) c = scene(A0, A1, A2, A3, uDepA, uCamA, uFitA, uFogAB.x, ndc);
  if (uMix > 0.001) { vec3 b = scene(B0, B1, B2, B3, uDepB, uCamB, uFitB, uFogAB.y, ndc); c = uMix < 0.001 ? b : mix(c, b, uMix); }
  // the grade: low contrast toward the fog, a soft roll-off, tape noise
  c = mix(uFog, c, 0.94);
  float n = hash(floor(gl_FragCoord.xy)) + hash(floor(gl_FragCoord.xy * 0.5) + 7.1) - 1.0;
  c += n * 0.022 * (1.0 - uLight);
  if (uLight > 0.0) {                                       // bloom around the source, then white-out
    vec2 q = (vUv - uLightPos) * vec2(uAspect, 1.0);
    c += vec3(1.0, 0.995, 0.98) * uLight * exp(-dot(q, q) / (0.003 + uLight * uLight * 0.12)) * 0.35;
    c = mix(min(c, 1.0), vec3(1.0), smoothstep(0.80, 1.0, uLight));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export class LayerForest {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'default' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    this.maxDpr = opts.maxDpr || 1.5;
    this.light = 0; this.lightPos = [0.66, 0.72];
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); this.pr = pr;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['A0', 'A1', 'A2', 'A3', 'B0', 'B1', 'B2', 'B3', 'uDepA', 'uDepB', 'uCamA', 'uCamB', 'uFitA', 'uFitB', 'uFogAB', 'uMix', 'uTan', 'uFog', 'uLight', 'uLightPos', 'uAspect', 'uRes']) this.u[n] = gl.getUniformLocation(pr, n);
    ['A0', 'A1', 'A2', 'A3', 'B0', 'B1', 'B2', 'B3'].forEach((n, i) => gl.uniform1i(this.u[n], i));
    gl.uniform3fv(this.u.uFog, FOG);
    this.scenes = []; this.lastKey = ''; this.dirty = true;
    this.resize();
  }

  async load(base, set) {
    const meta = await (await fetch(base + 'scenes.json')).json();
    const list = meta[set];
    const gl = this.gl;
    const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
    this.bytes = 0;
    this.scenes = await Promise.all(list.map(async s => {
      const imgs = await Promise.all(s.layers.map(l => loadImg(base + set + '/' + l.file)));
      const tex = imgs.map(img => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      });
      return { ...s, tex, aspect: s.w / s.h, depths: s.layers.map(l => l.depth) };
    }));
    this.dirty = true;
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h);
    this.dirty = true;
  }

  // scene i's local progress (can run a little past 0..1 into the transitions)
  local(i, t) { const a = BOUNDS[i], b = BOUNDS[i + 1]; return (t - a) / (b - a); }

  sceneUniforms(slot, i, t) {
    const gl = this.gl, s = this.scenes[i], c = CAM[i];
    const u = Math.min(Math.max(this.local(i, t), -0.35), 1.35);
    const e = u;                                             // linear in scroll: the dolly stays steady
    const cam = [c.x0 + (c.x1 - c.x0) * e, c.y0 + (c.y1 - c.y0) * e, c.push * (e * 0.85 + 0.075), 0];
    const V = this.canvas.width / this.canvas.height;
    const tanY = Math.tan(FOVY / 2);
    // cover the view at the scene's start with margin for the drift, focus point centred
    const cover = Math.max(1, V / s.aspect) * 1.16;
    // keep the focus point centred, but never slide the visible window off the photo
    const halfU = 0.5 * V / (cover * s.aspect), halfV = 0.5 / cover;
    const clampF = (f, h) => Math.min(Math.max(f, h + 0.02), 1 - h - 0.02);
    const fit = [tanY * cover, s.aspect, clampF(s.focus[0], halfU), clampF(1 - s.focus[1], halfV)];
    gl.uniform4fv(this.u['uDep' + slot], s.depths);
    gl.uniform4fv(this.u['uCam' + slot], cam);
    gl.uniform4fv(this.u['uFit' + slot], fit);
    const base = slot === 'A' ? 0 : 4;
    for (let k = 0; k < 4; k++) { gl.activeTexture(gl.TEXTURE0 + base + k); gl.bindTexture(gl.TEXTURE_2D, s.tex[k]); }
  }

  render(t) {
    if (!this.scenes.length) return false;
    const key = t.toFixed(5) + '|' + this.light + '|' + this.canvas.width + 'x' + this.canvas.height;
    if (!this.dirty && key === this.lastKey) return false;
    this.lastKey = key; this.dirty = false;
    const gl = this.gl;
    // which scene(s) and how much fog
    let i = 0; while (i < 3 && t > BOUNDS[i + 1]) i++;
    let a = i, b = i, mix = 0, fogA = 0, fogB = 0;
    const lo = BOUNDS[i] , hi = BOUNDS[i + 1];
    if (i < 3 && t > hi - XFADE) { a = i; b = i + 1; mix = (t - (hi - XFADE)) / (2 * XFADE); }
    else if (i > 0 && t < lo + XFADE) { a = i - 1; b = i; mix = (t - (lo - XFADE)) / (2 * XFADE); }
    if (a !== b) {
      const m = Math.min(Math.max(mix, 0), 1);
      mix = m * m * (3 - 2 * m);
      // scene A sinks into fog before scene B comes out of it, so the two barely double-expose
      const ss = (e0, e1, x) => { const k = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return k * k * (3 - 2 * k); };
      fogA = 0.93 * ss(0.0, 0.55, m); fogB = 0.93 * ss(1.0, 0.45, m);
    }
    this.sceneUniforms('A', a, t); this.sceneUniforms('B', b, t);
    gl.uniform1f(this.u.uMix, a === b ? 0 : mix);
    gl.uniform2f(this.u.uFogAB, fogA, fogB);
    const V = this.canvas.width / this.canvas.height, tanY = Math.tan(FOVY / 2);
    gl.uniform2f(this.u.uTan, tanY * V, tanY);
    gl.uniform1f(this.u.uAspect, V);
    gl.uniform1f(this.u.uLight, this.light);
    gl.uniform2fv(this.u.uLightPos, this.lightPos);
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
