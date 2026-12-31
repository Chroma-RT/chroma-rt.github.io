// The ring of the logo and its light in dots, the blocks and the sky around it in pixels.
import { Print, COMMON } from "./print.js";

const SCENE = COMMON + `
uniform float uForm, uBar; // uBar: the height of the top bar
uniform vec4 uQuiet; // the words: left, top, width, height, it is dark around them
vec2 toUv(vec2 at) { return vec2(at.x - 0.5 * uRes.x, 0.5 * uRes.y - at.y) / (0.5 * uRes.y); }
// where the ring is, and its size: right of the words, on a narrow screen above them
vec3 place() {
  float a = uRes.x / uRes.y, half_ = 0.5 * uRes.y, room = max(uQuiet.y - uBar, 0.0);
  float R = 0.6 * min(1.0, a * 0.8), end = (uQuiet.x + uQuiet.z - 0.5 * uRes.x) / half_;
  vec3 wide = vec3(max(a * 0.36, end + R * 1.05), 0.06, R), tall = vec3(0.0, (half_ - uBar - room * 0.5) / half_, min(R, room * 0.44 / half_));
  return mix(tall, wide, step(1.2, a));
}
vec2 gCam;
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float ridge(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(2.0 * noise(p) - 1.0); s += a * pow(n, 7.0); p = p * 2.07 + 5.3; a *= 0.5; } return s; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }

vec3 nebula(vec2 uv) {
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
// one block each, a few with four rays
vec3 stars(vec2 uv) {
  vec3 s = vec3(0.0);
  for (int l = 0; l < 2; l++) {
    float fl = float(l), size = 20.0 + fl * 16.0; // blocks between two stars
    vec2 p = floor((uv + gCam * (0.6 + fl * 0.8)) * 0.5 * uRes.y / uUnit), id = floor(p / size), at = floor(2.0 + (size - 4.0) * vec2(h21(id + 3.1), h21(id + 5.7)));
    float h = h21(id + fl * 17.0);
    vec2 d = abs(p - id * size - at);
    if (h < 0.55) continue;
    float on = d.x + d.y < 0.5 ? 1.0 : h > 0.93 && d.x + d.y < 1.5 ? 0.4 : 0.0;
    s += mix(vec3(1.0, 0.85, 0.65), vec3(0.6, 0.85, 1.0), h21(id + 9.9)) * on * (0.6 + 0.4 * sin(uTime * (0.6 + h) + h * 50.0));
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
  return vec3(0.8, 0.95, 1.0) * exp(-length(pa - ba * t) * 110.0) * t * t * 3.0 * sin(ph / 0.9 * 3.14159);
}
// a floor of 4 x 4 blocks seen from the side, or a ceiling (up = -1): how much light its faces take, 0 beside it
float slab(vec2 p, vec2 c, float up) {
  vec2 d = (p - c) / vec2(0.74, 0.31);
  d.y *= up;
  vec2 q = vec2(d.x + d.y, d.y - d.x);
  float thick = 0.62;
  if (max(abs(q.x), abs(q.y)) < 1.0) { // the face that looks at the ring
    vec2 t = (q + 1.0) * 2.0, f = abs(fract(t) - 0.5);
    return (0.55 + 0.45 * h21(floor(t) + c * 7.0)) * (max(f.x, f.y) > 0.44 ? 0.3 : 1.0);
  }
  float edge = abs(d.x) - 1.0; // the two sides below it
  if (abs(d.x) < 1.0 && d.y < edge * -1.0 && d.y > edge - thick && d.y < 0.0) {
    float t = (d.x + 1.0) * 2.0;
    return (d.x < 0.0 ? 0.3 : 0.17) * (0.6 + 0.4 * h21(vec2(floor(t), 3.0) + c)) * (abs(fract(t) - 0.5) > 0.44 ? 0.3 : 1.0);
  }
  return 0.0;
}

vec4 scene(vec2 px) {
  vec2 uv = toUv(px);
  vec3 at = place();
  vec2 p = (uv - at.xy) / at.z;
  float r = length(p), ang = atan(p.y, p.x);
  vec3 col = nebula(uv) * smoothstep(1.3, 2.3, r) + stars(uv) * step(1.25, r);

  // blocks above and below, as on the logo
  float s = max(max(slab(p, vec2(-0.76, 1.56), -1.0), slab(p, vec2(0.76, 1.56), -1.0)), max(slab(p, vec2(-0.76, -1.5), 1.0), slab(p, vec2(0.76, -1.5), 1.0)));
  if (s > 0.0) col = vec3(0.62, 0.44, 0.24) * s * 1.5 * exp(-(r - 1.0) * 0.85);

  // the light: two beams that reach the ring from both sides, and what the ring gives around it
  float ax = abs(p.x);
  vec2 m = vec2(ax, p.y);
  float run = 0.75 + 0.25 * sin(ax * 5.0 + uTime * 3.0);
  float outer = step(1.0, r);
  float b1 = seg(m, vec2(1.0, 0.1), vec2(9.0, 0.95)), b2 = seg(m, vec2(1.0, -0.07), vec2(1.75, -0.17));
  vec3 blue = vec3(0.4, 0.8, 1.0), warm = vec3(1.0, 0.97, 0.88);
  vec3 light = (blue * exp(-b1 * 26.0) * 0.8 + vec3(1.0) * exp(-b1 * 60.0) * 2.4) * run * outer
             + (blue * exp(-b2 * 30.0) * 0.6 + vec3(1.0) * exp(-b2 * 70.0) * 1.6) * outer * (1.0 - smoothstep(1.05, 1.75, ax))
             + meteor(uv) * outer
             + vec3(1.0, 0.82, 0.5) * exp(-(r - 1.0) * 3.4) * 0.5 * outer * (s > 0.0 ? 0.0 : 1.0);
  float hush = 1.0 - smoothstep(60.0, 2.0, length(max(max(uQuiet.xy - px, px - uQuiet.xy - uQuiet.zw), 0.0)) / uUnit);
  hush *= smoothstep(8.0, 40.0, px.y / uUnit) * smoothstep(0.0, 26.0, (uRes.y - px.y) / uUnit); // and at the top, under the links, and at the foot
  light *= hush;
  col *= hush;
  float by = max(light.r, light.g) > max(max(col.r, col.g), col.b) * 0.8 + 0.02 ? DOTS : PIXELS;
  col += light;

  // the hole: dark, with the thin line of light
  float hole = 1.0 - smoothstep(0.71, 0.74, r);
  vec3 inside = blue * 0.35 * exp(-abs(p.y - 0.1 - 0.02 * cos(p.x * 3.0)) * 45.0) + vec3(1.0, 0.95, 0.8) * exp(-abs(p.y - 0.1) * 90.0) * 1.2;
  col = mix(col, inside, hole);

  // the ring: bright in its middle, two lights go slowly around it
  float body = 1.0 - abs(r - 0.88) / 0.125;
  if (body > 0.0) col = warm * (0.28 + 2.4 * body * (0.62 + 0.38 * sin(ang * 2.0 - uTime * 0.45)));
  col = mix(col, warm * 0.8, smoothstep(0.04, 0.015, abs(r - 0.675)));
  return vec4(col, r < 1.005 ? DOTS : by);
}
void main() {
  gCam = vec2(sin(uTime * 0.05) + 0.6 * sin(uTime * 0.017 + 2.0), cos(uTime * 0.037)) * 0.045;
  vec4 c = scene((floor(gl_FragCoord.xy) + 0.5) * uUnit);
  c.rgb *= uForm * uForm; // it comes like a print: the dots grow
  outColor = vec4(sqrt(max(c.rgb, 0.0) * uStore), c.a);
}`;

export class Ring extends Print {
  constructor(canvas) { super(canvas, SCENE); }

  // form 0..1: it lights up, words: where they are on the canvas
  draw({ time, form, words }) { this.paint({ uTime: time, uForm: form, uBar: 68 * this.dpr, uQuiet: ["4fv", words.map((v) => v * this.dpr)] }); }
}
