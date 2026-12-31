// Settings and comfort, in Bayer pixels: one scene for each card, its number is in data-art.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
export const GAME = `
// a digit of 3 x 5 blocks, q in blocks from its top left corner
float digit(vec2 q, float n) {
  if (q.x < 0.0 || q.y < 0.0 || q.x >= 3.0 || q.y >= 5.0) return 0.0;
  int bits = n < 0.5 ? 31599 : n < 1.5 ? 11415 : n < 2.5 ? 29671 : n < 3.5 ? 29647 : n < 4.5 ? 23497 : n < 5.5 ? 31183 : n < 6.5 ? 31215 : n < 7.5 ? 29257 : n < 8.5 ? 31727 : 31695;
  return float((bits >> (14 - int(q.x) - 3 * int(q.y))) & 1);
}

// three sliders move one after the other, and the picture beside them follows at once
vec3 settings(vec2 p, float w, float h) {
  vec2 b = floor(vec2(p.x, p.y - h * 0.5) * 3.0 + 0.01); // in blocks, from the middle
  vec3 c = vec3(0.0), v = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float f = float(i), t = uTime / 3.0 - f, turn = floor(t / 3.0);
    float now = mix(h21(vec2(f, turn)), h21(vec2(f, turn + 1.0)), smoothstep(0.1, 0.9, t - turn * 3.0)) * 0.84 + 0.12;
    if (i == 0) v.x = now; else if (i == 1) v.y = now; else v.z = now;
    vec2 q = b - vec2(-4.0, (f - 1.0) * 13.0); // the track: 26 blocks
    vec3 hue = i == 0 ? vec3(1.0, 0.75, 0.3) : i == 1 ? vec3(0.35, 0.75, 1.0) : vec3(0.35, 0.95, 0.8);
    float at = floor(now * 26.0), n = floor(now * 100.0);
    if (q.x >= 0.0 && q.x < 26.0 && abs(q.y) < 2.0) c = q.x < at ? hue : vec3(0.1, 0.13, 0.15);
    if (abs(q.x - at) < 2.0 && abs(q.y) < 5.0) c = vec3(2.0);
    c += digit(q - vec2(30.0, -2.0), floor(n / 10.0)) + digit(q - vec2(34.0, -2.0), mod(n, 10.0));
  }
  vec2 q = b - vec2(-35.0, -17.0); // the picture: 25 x 35 blocks, its sun, its sky and its water
  if (q.x >= 0.0 && q.x < 25.0 && q.y >= 0.0 && q.y < 35.0) {
    if (q.x < 1.0 || q.y < 1.0 || q.x > 23.0 || q.y > 33.0) return vec3(0.55, 0.62, 0.62);
    float land = 22.0 - floor(n1(floor(q.x / 3.0) * 0.6, 21.0) * 9.0), sun = sq(q - vec2(12.0, 9.0));
    c = vec3(0.12, 0.3, 0.6) * v.y * 1.2 + vec3(1.0, 0.6, 0.25) * exp(-max(sun - 3.5, 0.0) * 0.22) * v.x * 0.8 * uLit;
    if (sun < 3.6) c = vec3(1.6, 1.25, 0.6) * (0.25 + v.x);
    if (q.y > land) c = vec3(0.1, 0.32, 0.12) * (0.4 + v.x);
    if (q.y > 24.0) c = vec3(0.1, 0.5, 0.55) * (0.15 + 0.4 * v.z) + vec3(1.2, 0.85, 0.4) * v.z * v.x * step(abs(q.x - 12.0), 3.5) * step(0.4, h21(vec2(floor(q.x / 2.0), q.y + floor(uTime * 1.5)))) * uLit;
  }
  return c;
}

// the ring of ChromaRT, n: how many units one pixel of the picture takes
vec3 view(vec2 p, float h, float n) {
  p = (floor(p / n) + 0.5) * n - vec2(0.0, h * 0.5);
  float R = h * 0.36, r = length(p), beam = abs(p.y + 0.3 - abs(p.x) * 0.12);
  vec3 c = vec3(1.0, 0.62, 0.22) * exp(-abs(r - R) * 0.42) * 0.55 * uLit;
  if (r > R && beam < 0.75) c = vec3(0.45, 0.85, 1.2);
  if (abs(r - R) < 1.15) c = vec3(2.0, 1.85, 1.4);
  if (abs(r - R * 0.66) < 0.3) c = vec3(1.3, 0.85, 0.4);
  return c;
}

// FSR: left of the line the small image, right of it the whole one
vec3 upscale(vec2 p, float w, float h) {
  float cut = floor(w * 0.45 * sin(uTime * 0.4) * 3.0) / 3.0;
  return abs(p.x - cut) < 0.34 ? vec3(2.0) : view(p, h, p.x < cut ? 1.6667 : 0.3334);
}

// the five levels of quality, as stairs of blocks: they light up to the one that is chosen
vec3 quality(vec2 p, float w, float h) {
  vec2 b = floor(vec2(p.x, h * 0.5 - p.y) * 3.0 + 0.01) + vec2(34.0, 21.0); // in blocks, from the lower left corner of 68 x 42
  float on = floor(abs(mod(uTime / 2.4, 8.0) - 4.0) + 0.5), n = floor(b.x / 14.0), tall = 7.0 * n + 7.0, x = b.x - n * 14.0;
  if (n < 0.0 || n > 4.0 || b.y < 0.0) return vec3(0.0);
  vec3 mint = vec3(0.35, 0.95, 0.82);
  vec3 c = mint * exp(-abs(b.x - on * 14.0 - 6.0) * 0.1 - max(b.y - 7.0 * on - 7.0, 0.0) * 0.14) * 0.3 * uLit;
  if (x < 12.0 && b.y < tall) {
    vec2 f = mod(vec2(x, b.y), vec2(6.0, 7.0));
    c = (n == on ? vec3(1.5, 1.6, 1.5) : n < on ? mint * 0.6 : vec3(0.16, 0.2, 0.21)) * (0.85 + 0.3 * h21(floor(vec2(x / 6.0, b.y / 7.0)) + n * 9.0));
    if (f.x < 1.0 || f.y < 1.0) c *= 0.35;
  }
  return c;
}

// the camera: a sharp block in the middle of the viewfinder, soft lights behind it
vec3 camera(vec2 p, float w, float h) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float f = float(i), size = 2.0 + 1.6 * h21(vec2(f, 5.0)) + 0.3 * sin(uTime * 0.4 + f * 2.0);
    float d = length(p - vec2((f + 0.5) / 4.0 - 1.0, 0.0) * w * 0.95 - vec2(0.0, h * (0.14 + 0.62 * h21(vec2(f, 2.0)))));
    c += mix(vec3(1.0, 0.4, 0.6), vec3(0.4, 0.6, 1.0), h21(vec2(f, 3.0))) * smoothstep(size + 0.25, size - 0.25, d) * (0.16 + 0.3 * smoothstep(size - 1.4, size, d));
  }
  vec2 q = p - vec2(0.0, h * 0.5), d = vec2(q.x / 4.6, q.y / 2.3); // a block seen from its corner
  vec2 t = vec2(d.x + d.y + 1.0, d.y - d.x + 1.0) - vec2(0.0, 0.0);
  vec3 wood = vec3(0.85, 0.5, 0.24);
  t += vec2(1.05);
  if (max(abs(t.x - 1.0), abs(t.y - 1.0)) < 1.0) c = wood * 1.35 * (0.8 + 0.3 * h21(floor(t * 3.0)));
  else if (abs(q.x) < 4.6 && q.y > -2.41 + (4.6 - abs(q.x)) * 0.5 - 2.3 && q.y < 5.1 - abs(q.x) * 0.5 - 0.3) {
    float side = q.y + abs(q.x) * 0.5;
    if (side > -0.2) c = wood * (q.x < 0.0 ? 0.75 : 0.36) * (0.75 + 0.35 * h21(floor(vec2(q.x / 1.55 + 30.0, side / 1.6)))) * (abs(side - 1.4) < 0.2 || abs(side - 3.2) < 0.2 ? 0.5 : 1.0);
  }
  vec2 e = abs(q) - vec2(w - 3.5, h * 0.5 - 2.6);
  if (max(e.x, e.y) < 0.0 && max(e.x, e.y) > -0.67 && min(e.x, e.y) > -3.4) c = vec3(1.6);
  return c;
}

vec3 gameArt(int k, vec2 p, float w, float h) {
  if (k == 14) return settings(p, w, h);
  if (k == 15) return upscale(p, w, h);
  if (k == 16) return quality(p, w, h);
  return camera(p, w, h);
}
`;
