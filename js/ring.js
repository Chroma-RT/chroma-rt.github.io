// The ring of the logo, drawn in letters like the banner of the mod's settings.
// Pass 1 draws the scene with one texel per letter, pass 2 turns it into letters.
// Scrolling goes through the ring: the game is inside, blurred, and gets sharp.
const PHRASE = "CHROMA·RT·";

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes, uCell, uGrid;
uniform float uTime, uForm, uGrow, uStore, uImgAspect, uBlur;
uniform sampler2D uImg;
out vec4 outColor;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 toUv(vec2 px) { return (px - 0.5 * uRes) / (0.5 * uRes.y); }
float ringR() { float a = uRes.x / uRes.y; return 0.6 * min(1.0, a * 0.8) * exp(uGrow * log(2.4 * max(1.0, length(vec2(a, 1.0))) / 0.5)); }
vec2 ringC() { float a = uRes.x / uRes.y; return mix(vec2(0.0, 0.3), vec2(a * 0.36, 0.06), smoothstep(1.0, 1.4, a)) * (1.0 - smoothstep(0.0, 0.42, uGrow)); }
vec2 cover(vec2 px) {
  vec2 p = px / uRes - 0.5;
  float a = uRes.x / uRes.y;
  p *= a > uImgAspect ? vec2(1.0, uImgAspect / a) : vec2(a / uImgAspect, 1.0);
  return p + 0.5;
}
`;

const SCENE = COMMON + `
vec2 gCam;
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float ridge(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(2.0 * noise(p) - 1.0); s += a * pow(n, 7.0); p = p * 2.07 + 5.3; a *= 0.5; } return s; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }

vec3 nebula(vec2 uv, float R) {
  vec2 q = uv + gCam * 0.4;
  float tt = uTime * 0.012;
  vec2 w = vec2(fbm(vec3(q * 0.8, tt)), fbm(vec3(q * 0.8 + 5.2, tt + 3.0))) - 0.5;
  float f = ridge(vec3(q * 1.5 + w * 2.2, tt * 1.4));
  float mask = smoothstep(0.5, 0.68, fbm(vec3(q * 0.55 + 9.0, tt * 0.6)));
  float away = 0.15 + 0.85 * smoothstep(0.9, 1.9, length(uv));
  float dens = smoothstep(0.22, 0.7, f) * mask * away;
  vec3 c = mix(vec3(0.05, 0.3, 0.42), vec3(0.3, 0.16, 0.6), smoothstep(-0.15, 0.15, w.x));
  c = mix(c, vec3(0.56, 0.89, 0.84), smoothstep(0.45, 0.8, f) * 0.5);
  return c * dens * 0.75;
}
vec3 stars(vec2 uv) {
  vec3 s = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    vec2 p = (uv + gCam * (0.6 + fl * 0.5)) * (30.0 + fl * 22.0);
    vec2 id = floor(p), f = fract(p) - 0.5;
    float h = h21(id + fl * 17.0);
    if (h > 0.972) {
      vec2 off = vec2(h21(id + 3.1), h21(id + 5.7)) - 0.5;
      vec3 tc = mix(vec3(1.0, 0.85, 0.65), vec3(0.6, 0.85, 1.0), h21(id + 9.9));
      s += tc * smoothstep(0.5, 0.0, length(f - off * 0.6)) * (0.55 + 0.45 * sin(uTime * (1.0 + h * 2.0) + h * 50.0)) * (1.2 - fl * 0.3);
    }
  }
  return s;
}
vec3 meteor(vec2 uv) {
  float a = uRes.x / uRes.y, cyc = floor(uTime / 5.5), ph = mod(uTime, 5.5) - h21(vec2(cyc, 15.0)) * 3.5;
  if (ph < 0.0 || ph > 0.9) return vec3(0.0);
  float sgn = h21(vec2(cyc, 16.0)) > 0.5 ? 1.0 : -1.0;
  vec2 from = vec2((-1.0 + h21(vec2(cyc, 1.0)) * 1.3) * a * sgn, 1.05 - h21(vec2(cyc, 2.0)) * 0.5);
  vec2 dir = normalize(vec2(sgn, -0.45 - h21(vec2(cyc, 3.0)) * 0.3)), head = from + dir * ph * 2.4, tail = head - dir * 0.7;
  vec2 pa = uv - tail, ba = head - tail;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return vec3(0.8, 0.95, 1.0) * exp(-length(pa - ba * t) * 60.0) * t * t * 3.0 * sin(ph / 0.9 * 3.14159);
}
// a floor or ceiling of dark blocks, lit by the ring
float slab(vec2 p, vec2 c, vec2 s) { vec2 d = abs(p - c) / s; return 1.0 - smoothstep(0.92, 1.0, d.x + d.y); }

vec3 scene(vec2 px) {
  vec2 uv = toUv(px);
  float R = ringR();
  vec2 p = (uv - ringC()) / R;
  float r = length(p), ang = atan(p.y, p.x);
  float far = 1.0 / (1.0 + uGrow * 1.6);
  vec3 col = (nebula(uv * far, R) + stars(uv * far) + meteor(uv)) * (1.0 - smoothstep(0.3, 0.9, uGrow));

  // blocks above and below, as on the logo
  float away = exp(-abs(length(p) - 1.0) * 0.9);
  vec3 rock = vec3(0.42, 0.32, 0.2) * (0.35 + 0.9 * noise(vec3(floor(p * 9.0), 2.0)));
  float s = slab(p, vec2(-0.62, 1.52), vec2(0.72, 0.3)) + slab(p, vec2(0.62, 1.52), vec2(0.72, 0.3))
          + slab(p, vec2(-0.78, -1.42), vec2(0.8, 0.3)) + slab(p, vec2(0.78, -1.42), vec2(0.8, 0.3));
  col = mix(col, rock * away * 1.1, min(s, 1.0) * 0.9);

  // the light beams, they reach the ring from both sides
  float ax = abs(p.x);
  vec2 m = vec2(ax, p.y);
  float run = 0.75 + 0.25 * sin(ax * 5.0 + uTime * 3.0);
  float b1 = seg(m, vec2(1.0, 0.1), vec2(9.0, 0.95)), b2 = seg(m, vec2(1.0, -0.07), vec2(1.75, -0.17));
  vec3 blue = vec3(0.45, 0.85, 1.0);
  float outer = step(1.0, r);
  col += (blue * exp(-b1 * 26.0) * 0.8 + vec3(1.0) * exp(-b1 * 60.0) * 2.4) * run * outer;
  col += (blue * exp(-b2 * 30.0) * 0.6 + vec3(1.0) * exp(-b2 * 70.0) * 1.6) * outer;

  // the hole: dark, with the thin line of light, then the game
  float hole = 1.0 - smoothstep(0.71, 0.74, r);
  float open = smoothstep(0.02, 0.4, uGrow);
  vec3 inside = blue * 0.35 * exp(-abs(p.y - 0.1 - 0.02 * cos(p.x * 3.0)) * 45.0) + vec3(1.0, 0.95, 0.8) * exp(-abs(p.y - 0.1) * 90.0) * 1.2;
  col = mix(col, mix(inside, vec3(0.0), open), hole);

  // the ring
  float shimmer = 0.92 + 0.08 * sin(ang * 6.0 - uTime * 1.4) + 0.05 * sin(ang * 17.0 + uTime * 2.3);
  vec3 warm = vec3(1.0, 0.93, 0.74);
  float body = smoothstep(0.125, 0.105, abs(r - 0.88));
  float thin = smoothstep(0.035, 0.022, abs(r - 0.67));
  float glow = exp(-max(abs(r - 0.88) - 0.11, 0.0) * 8.0) * (r < 0.88 ? 0.25 : 1.0);
  float keep = 1.0 - smoothstep(0.75, 1.0, uGrow);
  col += warm * glow * 0.42 * mix(1.0, 0.25, hole * open) * keep;
  col = mix(col, warm * 3.2 * shimmer, body * keep);
  col = mix(col, warm * 2.0, thin * keep);

  return col;
}
void main() {
  gCam = vec2(sin(uTime * 0.05) + 0.6 * sin(uTime * 0.017 + 2.0), cos(uTime * 0.037)) * 0.045;
  vec2 idx = floor(gl_FragCoord.xy);
  float h = h21(idx * 0.731 + 3.1);
  vec2 dir = vec2(h21(idx + 1.3), h21(idx + 7.7)) - 0.5;
  float appear = smoothstep(h - 0.2, h, uForm * 1.2);
  vec2 scat = dir * pow(1.0 - uForm, 2.0) * 1.2 * uRes.y;
  vec3 col = vec3(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++)
    col += scene((idx + vec2(0.25 + 0.5 * float(i), 0.25 + 0.5 * float(j))) * uCell + scat);
  col = col * 0.25 * appear;
  col += vec3(0.7, 0.95, 0.9) * (1.0 - appear) * step(0.965, h21(idx + floor(uTime * 12.0) * 0.37)) * 0.6;
  outColor = vec4(col * uStore, 1.0);
}`;

const LETTERS = COMMON + `
uniform sampler2D uScene, uGlyphs;
// uBlur: radius in pixels
vec3 game(vec2 fc) {
  if (uBlur < 0.5) return texture(uImg, cover(fc)).rgb;
  float lod = max(log2(uBlur * float(textureSize(uImg, 0).y) / uRes.y * 0.5), 0.0);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 28; i++) {
    float a = float(i) * 2.39996323, r = sqrt((float(i) + 0.5) / 28.0) * uBlur;
    c += textureLod(uImg, cover(clamp(fc + vec2(cos(a), sin(a)) * r, vec2(0.0), uRes)), lod).rgb;
  }
  return c / 28.0;
}
void main() {
  vec2 fc = gl_FragCoord.xy, idx = floor(fc / uCell), tc = fc / uCell / uGrid;
  vec3 col = texelFetch(uScene, ivec2(idx), 0).rgb / uStore;
  vec3 bl = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982 + 0.39;
    vec2 d = vec2(cos(a), sin(a)) / uGrid;
    bl += texture(uScene, tc + d * 1.5).rgb * 0.5 + texture(uScene, tc + d * 4.0).rgb * 0.3 + texture(uScene, tc + d * 9.0).rgb * 0.2;
  }
  bl /= 8.0 * uStore;
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  float k = mod(idx.x + (ceil(uGrid.y) - 1.0 - idx.y) * 7.0, ${PHRASE.length}.0);
  ivec2 lp = ivec2(fc - idx * uCell);
  float ga = texelFetch(uGlyphs, ivec2(int(k) * int(uCell.x) + lp.x, lp.y), 0).a;
  float on = smoothstep(0.02, 0.075, gray);
  vec3 tint = col / max(max(col.r, max(col.g, col.b)), 0.001);
  vec3 o = ga * on * tint * clamp(0.16 + pow(gray, 0.7) * 1.9, 0.0, 2.2);
  o += col * 0.06 + bl * 0.25;
  o = 1.0 - exp(-o * 1.35);
  vec2 vn = fc / uRes - 0.5;
  o *= 1.0 - 0.6 * dot(vn, vn) * (1.0 - uGrow);
  o = pow(max(o, 0.0), vec3(0.92));
  float inside = (1.0 - smoothstep(0.725, 0.735, length(toUv(fc) - ringC()) / ringR())) * smoothstep(0.02, 0.4, uGrow);
  if (inside > 0.0) o = mix(o, game(fc), inside);
  outColor = vec4(o, 1.0);
}`;

const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export class Ring {
  constructor(canvas, image) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) throw new Error("no WebGL 2");
    this.canvas = canvas;
    this.half = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    this.scene = this.program(SCENE);
    this.letters = this.program(LETTERS);
    this.sceneTex = gl.createTexture();
    this.glyphTex = gl.createTexture();
    this.fbo = gl.createFramebuffer();
    this.aspect = image.naturalWidth / image.naturalHeight;
    this.imgTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.wrap(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    gl.bindVertexArray(gl.createVertexArray());
    this.resize();
  }

  program(source) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }

  wrap(min, mag) {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  resize() {
    const gl = this.gl, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.canvas.width = this.w = w;
    this.canvas.height = this.h = h;
    this.cw = Math.max(6, Math.round((this.canvas.clientWidth < 700 ? 6 : 8) * dpr));
    this.ch = Math.round(this.cw * 1.5);
    this.cols = Math.ceil(w / this.cw);
    this.rows = Math.ceil(h / this.ch);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.cols, this.rows, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.wrap(gl.LINEAR, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);

    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = this.cw * PHRASE.length;
    c.height = this.ch;
    g.font = `${Math.round(this.ch * 0.9)}px "Departure Mono", monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    [...PHRASE].forEach((l, i) => g.fillText(l, this.cw * (i + 0.5), this.ch * 0.54));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.glyphTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    this.wrap(gl.NEAREST, gl.NEAREST);
  }

  // form 0..1 the letters gather, grow 0..1 through the ring, blur: of the game inside, 1 at the start, 0 sharp
  draw({ time, form, grow, blur = 1 }) {
    const gl = this.gl;
    for (const [pass, target, w, h] of [[this.scene, this.fbo, this.cols, this.rows], [this.letters, null, this.w, this.h]]) {
      const { p, at } = pass;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, w, h);
      gl.useProgram(p);
      gl.uniform2f(at.uRes, this.w, this.h);
      gl.uniform2f(at.uCell, this.cw, this.ch);
      gl.uniform2f(at.uGrid, this.w / this.cw, this.h / this.ch);
      gl.uniform1f(at.uTime, time);
      gl.uniform1f(at.uForm, form);
      gl.uniform1f(at.uGrow, grow);
      gl.uniform1f(at.uStore, this.half ? 1 : 0.25);
      gl.uniform1f(at.uImgAspect, this.aspect);
      [[this.imgTex, "uImg"], [this.sceneTex, "uScene"], [this.glyphTex, "uGlyphs"]].forEach(([tex, name], i) => {
        if (at[name] === undefined) return;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(at[name], i);
      });
      gl.uniform1f(at.uBlur, blur * this.h * 0.05);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
}
