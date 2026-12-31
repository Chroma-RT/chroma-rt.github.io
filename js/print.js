// Prints a scene in two ways: halftone dots for the light, Bayer pixels for the matter.
// Pass 1 draws the scene with one texel per block of 4 px, and says in its alpha how each block is printed.
// Pass 2 prints it. Everything sits on the same grid of blocks.
export const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes, uShift; // the screen in pixels; how far the page is scrolled: in pixels, and the blocks that are above the first texel
uniform float uUnit, uTime, uStore;
out vec4 outColor;
const float DOTS = 0.0, PIXELS = 1.0;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

const PRESS = COMMON + `
uniform sampler2D uScene;
vec4 block(ivec2 b) {
  vec4 t = texelFetch(uScene, clamp(ivec2(b.x, b.y - int(uShift.y)), ivec2(0), textureSize(uScene, 0) - 1), 0);
  return vec4(t.rgb * t.rgb / uStore, t.a); // kept as its square root, so that 8 bits are enough for dim light
}
float gray(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float tone(vec3 c) { return 1.0 - exp(-gray(c) * 2.4); }
vec3 ink(vec3 c) { return c / max(max(c.r, max(c.g, c.b)), 0.001); }
float bayer(ivec2 p) { // 8 x 8, from its bits
  int y = p.y, v = p.x ^ p.y;
  return (float(((v & 1) << 5) | ((y & 1) << 4) | ((v & 2) << 2) | ((y & 2) << 1) | ((v & 4) >> 1) | ((y & 4) >> 2)) + 0.5) / 64.0;
}

// round dots on a lattice turned by 45 degrees, their size is the light
vec4 dots(vec2 p) {
  float pitch = uUnit * 2.1213203; // the lattice starts again every 3 blocks
  mat2 turn = mat2(0.70710678, 0.70710678, -0.70710678, 0.70710678);
  vec2 q = turn * p / pitch, base = floor(q - 0.5);
  vec4 best = vec4(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 at = (base + vec2(i, j) + 0.5) * pitch * turn; // the way back is the other product
    vec4 c = block(ivec2(floor(at / uUnit + 0.25))); // a centre may be right between two blocks
    if (c.a > 0.5) continue;
    float t = tone(c.rgb), r = pitch * 0.72 * sqrt(t), on = smoothstep(0.6, -0.6, length(p - at) - r) * step(0.02, t);
    if (on > best.a) best = vec4(ink(c.rgb) * (0.55 + 0.45 * smoothstep(0.0, 0.7, t)), on);
  }
  return best;
}

// four shades and few colours, the pattern makes the ones in between
vec3 pixels(vec3 c, ivec2 b) {
  float t = tone(c) * 3.0;
  return floor(ink(c) * 6.0 + 0.5) / 6.0 * (floor(t) + step(bayer(b), fract(t))) / 3.0;
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), p = at + vec2(0.0, uShift.x);
  ivec2 b = ivec2(floor(p / uUnit));
  vec4 here = block(b), d = dots(p);
  vec3 o = mix(here.a > 0.5 ? pixels(here.rgb, b) : vec3(0.0), d.rgb, d.a);
  outColor = vec4(clamp(o, vec3(0.0275, 0.0353, 0.0431), vec3(1.0)), 1.0); // --back in style.css
}`;

const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export class Print {
  // onstate(true or false): the browser may take the graphics context away, and give it back later
  constructor(canvas, scene) {
    this.gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
    if (!this.gl) throw new Error("no WebGL 2");
    this.canvas = canvas;
    this.source = scene;
    this.onstate = () => {};
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.ready = false; this.onstate(false); });
    canvas.addEventListener("webglcontextrestored", () => this.build().then(() => this.onstate(true)).catch(console.warn));
  }

  // the shaders are compiled beside the page when the browser can do it, the page doesn't freeze
  async build() {
    const gl = this.gl, beside = gl.getExtension("KHR_parallel_shader_compile");
    this.half = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    const programs = [this.source, PRESS].map((source) => this.program(source));
    while (beside && !programs.every(({ p }) => gl.isContextLost() || gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR))) await new Promise((ok) => setTimeout(ok, 16));
    this.passes = programs.map((program) => this.places(program));
    this.sceneTex = gl.createTexture();
    this.fbo = gl.createFramebuffer();
    gl.bindVertexArray(gl.createVertexArray());
    this.w = this.h = 0;
    this.resize();
    this.ready = true;
    return this;
  }

  program(source) {
    const gl = this.gl, p = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]].map(([type, text]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    return { p, shaders };
  }

  places({ p, shaders }) {
    const gl = this.gl, at = {};
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(p));
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }

  wrap(filter) {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  resize() {
    const gl = this.gl, dpr = this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.canvas.width = this.w = w;
    this.canvas.height = this.h = h;
    const u = this.unit = Math.max(3, Math.round((this.canvas.clientWidth < 700 ? 3 : 4) * dpr));
    this.cols = Math.ceil(w / u);
    this.rows = Math.ceil(h / u) + 1; // the page may stop in the middle of a block
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.cols, this.rows, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.wrap(gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
  }

  // values: { uName: number, or [type, array] such as ["4fv", rects] }
  // scroll: the print is stuck to the page, not to the screen, so it does not flicker while the page moves
  paint(values, textures = {}, scroll = 0) {
    const gl = this.gl, u = this.unit, s = Math.round(scroll * this.dpr) % (24 * u); // the dots and the pixels both start again after 24 blocks
    const all = { uStore: this.half ? 1 : 0.25, uUnit: u, ...values, uRes: ["2fv", [this.w, this.h]], uShift: ["2fv", [s, Math.floor(s / u)]] };
    const pictures = Object.entries({ uScene: this.sceneTex, ...textures });
    this.passes.forEach(({ p, at }, pass) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass ? null : this.fbo);
      gl.viewport(0, 0, pass ? this.w : this.cols, pass ? this.h : this.rows);
      gl.useProgram(p);
      for (const [name, v] of Object.entries(all)) {
        if (at[name] === undefined) continue;
        if (Array.isArray(v)) gl["uniform" + v[0]](at[name], v[1]);
        else gl.uniform1f(at[name], v);
      }
      pictures.forEach(([name, tex], i) => {
        if (at[name] === undefined) return;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(at[name], i);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.activeTexture(gl.TEXTURE0);
  }
}
