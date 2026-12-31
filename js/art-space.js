// The panorama above What's Next, W is half the width of the screen, h the height, in units of 6 blocks (24 px).
// free: how high it is above the words. ink_ = PIXELS for the ground and what stands on it, DOTS for the sky.
// The Moon is a real field of blocks seen in perspective, the rest is drawn on the pixels of the print (4 px). Everything is placed from the rocket.
export const SPACE = `
const float SP_FAR = 14.0; // how far the eye is from the rocket, in blocks
const vec3 SP_SUN = vec3(-0.80, 0.34, -0.36), SP_RED = vec3(1.0, 0.2, 0.14);

vec3 spGrey() { return uLit < 0.5 ? vec3(1.0) : vec3(0.84, 0.88, 1.0); }

// how high the ground is, k is a block counted from the rocket: to the right, then away from us
float spHigh(vec2 k) {
  if (max(abs(k.x), abs(k.y)) < 2.5) return 0.25; // the pad
  float run = floor((k.y + 1.0) / 9.0), side = k.x - 10.0 - run * 5.0; // a cliff on the right, flat where the shadow of the rocket falls
  if (k.y > 7.0 || k.y < 0.0) side += floor(2.0 * hash3(vec3(floor(k.y / 3.0), 4.0, 1.0)));
  if (run >= 0.0 && side >= 0.0) return max(5.0 - run, 2.0) + floor((run > 0.0 ? 1.5 : 3.0) * hash3(vec3(floor(k.y / 2.0), side > 6.0 ? 5.0 : 2.0, 5.0))) + (side > 6.0 ? 2.0 : 0.0);
  if (run >= 0.0 && side >= -2.0 && k.y > 8.0 && hash3(vec3(k, 6.0)) > 0.5) return 1.0; // what fell from it
  for (int i = 0; i < 4; i++) { // the craters: middle and size
    vec3 a = i == 0 ? vec3(-5.0, 4.0, 3.0) : i == 1 ? vec3(5.0, 16.0, 4.0) : i == 2 ? vec3(-8.0, 21.0, 5.0) : vec3(-20.0, 12.0, 5.0);
    vec2 d = abs(k - a.xy);
    if (max(d.x, d.y) <= a.z && d.x + d.y < a.z * 2.0) return -1.0;
  }
  return k.y > 0.0 && k.y < 14.0 && hash3(vec3(k, 2.0)) > 0.985 ? 1.0 : 0.0; // a few rocks
}

// half the width of the rocket at each height, in pixels of its drawing: 100 high
float spBody(float y) {
  if (y < 5.0 || y > 100.0) return 0.0;
  if (y < 42.0) return 9.0;
  if (y < 76.0) return 8.0;
  if (y < 94.0) return 8.0 * sqrt(max(1.0 - (y - 76.0) / 18.5, 0.0)) + 0.5;
  return 1.0;
}

// 1 in the light of the sun
float spSun(vec3 at) {
  for (int i = 1; i < 11; i++) {
    vec3 q = at + SP_SUN * (float(i) * 0.62 - 0.3);
    if (q.y < spHigh(floor(q.xz + 0.5))) return 0.0;
  }
  float t = -dot(at.xz, SP_SUN.xz) / dot(SP_SUN.xz, SP_SUN.xz), y = (at.y + SP_SUN.y * t) * 12.0, d = length(at.xz + SP_SUN.xz * t) * 12.0;
  if (t > 0.0 && d < (y < 26.0 ? 9.0 + (26.0 - y) * 0.35 : spBody(y))) return 0.0;
  return 1.0;
}

// what the eye sees of the ground: x its shade, or less than 0 for the amber paint, y how far it is, 999 for nothing. s1: one pixel, one block away
vec2 spGround(vec2 s, vec2 eye, float s1) {
  vec3 from = vec3(eye, -SP_FAR), way = vec3(s, 1.0);
  float t = 11.0, face = 0.0, y = 0.0; // face: 0 a top, 1 a side, 2 a front
  vec2 k = floor(from.xz + way.xz * t + 0.5);
  bool hit = false;
  if (way.y > 0.0 && from.x + way.x * 70.0 < 9.0) return vec2(0.0, 999.0); // only the cliff is higher than the eye
  for (int i = 0; i < 80; i++) { // from block to block
    y = spHigh(k);
    float tx = (k.x + (way.x > 0.0 ? 0.5 : -0.5) - from.x) / way.x, tz = k.y + 0.5 - from.z, next = min(tx, tz);
    hit = from.y + way.y * t < y;
    if (hit) break;
    if (from.y + way.y * next < y) { t = (y - from.y) / way.y; face = 0.0; hit = true; break; }
    t = next;
    if (t > 70.0 || from.y + way.y * t > 10.0) break;
    if (tx < tz) { k.x += way.x > 0.0 ? 1.0 : -1.0; face = 1.0; } else { k.y += 1.0; face = 2.0; }
  }
  if (!hit) return vec2(0.0, 999.0);
  vec3 at = from + way * t;
  float sun = uLit > 0.5 ? spSun(at + (face < 0.5 ? vec3(0.0, 0.01, 0.0) : face < 1.5 ? vec3(-0.01, 0.0, 0.0) : vec3(0.0, 0.0, -0.01))) : 1.0;
  float shade = face < 0.5 ? 2.0 : face < 1.5 ? (way.x > 0.0 ? 2.75 : 0.25) : 1.0, one = t * s1; // one pixel, in blocks
  vec2 m = face < 0.5 ? at.xz + 0.5 : face < 1.5 ? at.zy + vec2(0.5, 0.0) : at.xy + vec2(0.5, 0.0);
  if (face < 0.5 && max(abs(k.x), abs(k.y)) < 2.5) { // the pad, slabs with an amber edge
    if (max(abs(at.x), abs(at.z)) > 2.1 && sun > 0.5) return vec2(-1.0 - mod(floor((at.x + at.z) * 1.5), 2.0) * (uLit < 0.5 ? 0.2 : 2.0), t);
    shade = min(fract(m.x), fract(m.y) * 0.5) < one ? 2.0 : 1.0;
  } else if (t < 26.0) {
    if (face > 0.5 && hash3(vec3(floor(m), face + k.x + k.y)) > 0.8) shade -= 0.25;
    if (face > 0.5 && (fract(m.y) < one || fract(m.x) < one)) shade -= 0.5;
    if (hash3(vec3(floor(m * 3.0), face)) > 0.9) shade -= 0.5;
    if (face < 0.5 && y == 0.0 && min(min(spHigh(k + vec2(1.0, 0.0)), spHigh(k - vec2(1.0, 0.0))), min(spHigh(k + vec2(0.0, 1.0)), spHigh(k - vec2(0.0, 1.0)))) < 0.0) shade = 3.0; // the rim of a crater
  }
  if (uLit < 0.5) return vec2(face < 0.5 ? 1.2 : 0.8, t);
  return vec2(sun > 0.5 ? max(shade, 0.0) * mix(1.0, 0.6, smoothstep(20.0, 60.0, t)) : 0.0, t);
}

// the land of the Earth, one bit for each of its 24 columns
int spLand(int y) {
  return y == 3 ? 0x006000 : y == 4 ? 0x0EE000 : y == 5 ? 0x3FF400 : y == 6 ? 0x1FF800 : y == 7 ? 0x3FBC00 : y == 8 ? 0x3FA400 : y == 9 ? 0x3E1E00 :
    y == 10 ? 0x1EFF80 : y == 11 ? 0x1DFFC0 : y == 12 ? 0x1BFFC0 : y == 13 ? 0x03FFC6 : y == 14 ? 0x07FF8F : y == 15 ? 0x07F81F : y == 16 ? 0x03F01E :
    y == 17 ? 0x03F00E : y == 18 ? 0x09F00E : y == 19 ? 0x0DF00C : y == 20 ? 0x04E004 : y == 21 ? 0x006000 : 0;
}
vec3 spEarth(vec2 x, float s) {
  vec2 k = floor(x / s), q = (k + 0.5) / 12.0;
  float r = dot(q, q), light = dot(vec3(q.x, -q.y, sqrt(max(1.0 - r, 0.0))), normalize(vec3(-0.72, 0.42, 0.50)));
  bool land = ((spLand(int(k.y) + 12) >> (int(k.x) + 12)) & 1) == 1;
  float veil = noise(vec3(floor((x.x - uTime * 0.4) / s) * 0.2, k.y * 0.6, 3.0));
  bool ice = abs(k.y + 0.5) > 10.0 || (k.y < -7.0 && k.x < -3.0 && k.x > -8.0);
  vec3 hue = land ? (k.y > -4.0 && k.y < 1.0 ? vec3(1.0, 0.85, 0.45) : vec3(0.3, 0.9, 0.35)) : vec3(0.15, 0.45, 1.0);
  float shade = land ? 2.0 : 1.5;
  if (ice || veil > 0.77) { hue = vec3(0.9, 0.97, 1.0); shade = 2.6; }
  if (uLit < 0.5) return pxInk(hue, shade * 0.6);
  shade *= smoothstep(-0.12, 0.5, light) * 1.15;
  if (shade < 0.25) return land && hash3(vec3(k, 5.0)) > 0.72 && mod(x.x, s) < 1.0 && mod(x.y, s) < 1.0 ? pxInk(vec3(1.0, 0.75, 0.3), 2.0) : pxInk(vec3(0.15, 0.35, 1.0), 0.3);
  return pxInk(hue, shade);
}

float spBeat() { return uLit < 0.5 ? 0.2 : 0.5 + 0.5 * sin(uTime * 1.1); }

// the rocket and its tower: q from its foot, up, in pixels of the drawing. False where there is nothing
bool spRocket(vec2 q, out vec3 c) {
  float a = abs(q.x), y = q.y, body = spBody(y), way = q.x / max(body, 1.0);
  c = vec3(0.0);
  float side = way < -0.8 ? 2.0 : way < 0.05 ? 3.0 : way < 0.4 ? 2.0 : way < 0.85 ? 1.0 : 0.5;
  if (uLit < 0.5) side = 1.5;
  if (a < 1.6 && y > 1.0 && y < 25.0) { c = pxInk(SP_RED, uLit < 0.5 ? 1.3 : q.x < 0.0 ? 2.0 : 1.0); return true; }
  if (y > 0.0 && y < 26.0 && a > 8.0 && a < 9.0 + min((26.0 - y) * 0.6, 9.0) && (y > 7.0 || a > 13.0)) { c = pxInk(SP_RED, uLit < 0.5 ? 1.3 : q.x < 0.0 ? 3.0 : 1.0); return true; }
  if (a < body) {
    if (y > 78.0) c = pxInk(SP_RED, side);
    else if (y > 74.0 || (y > 41.0 && y < 45.0)) c = pxInk(spGrey(), max(side - 1.0, 0.25));
    else if (y > 32.0 && y < 36.0) c = pxInk(SP_RED, side);
    else c = pxInk(side > 1.6 ? vec3(1.0) : spGrey(), max(side - (y < 9.0 || (y > 21.0 && y < 22.0) || (y > 53.0 && y < 54.0) ? 1.0 : 0.0), 0.5));
    float d = sq(q - vec2(0.0, 61.0));
    if (d < 5.0) c = d > 3.0 ? pxInk(spGrey(), 1.0) : q.x + 61.0 - y < -3.0 && uLit > 0.5 ? vec3(2.0) : pxInk(vec3(0.35, 0.9, 1.0), uLit > 0.5 ? 3.0 : 1.5);
    return true;
  }
  if (y > 1.0 && y <= 5.0 && a < 4.0 + (5.0 - y) * 0.6) { c = pxInk(spGrey(), 0.7); return true; }
  // the tower, a red lamp on its top
  if (q.x > 25.0 && q.x < 31.0 && y > 80.0 && y < 85.0) { c = pxInk(SP_RED, 1.0 + 2.0 * spBeat()); return true; }
  vec2 t = vec2(q.x - 22.0, y);
  if (t.x >= 0.0 && t.x < 12.0 && y > -3.0 && y < 80.0) {
    float m = mod(y, 12.0), n = mod(floor(y / 12.0), 2.0) < 1.0 ? m : 12.0 - m;
    c = vec3(0.0);
    if (t.x < 2.0 || t.x >= 10.0 || m < 2.0 || abs(t.x - n) < 1.0) c = pxInk(spGrey(), uLit < 0.5 ? 1.0 : t.x < 2.0 ? 2.0 : 1.0);
    return true;
  }
  if (q.x > 7.0 && q.x < 22.0 && y > 67.0 && y < 70.0) { c = pxInk(spGrey(), y > 68.5 ? 2.0 : 1.0); return true; } // the way in
  if (q.x > 7.0 && q.x < 13.0 && y > 66.0 && y < 75.0) { c = pxInk(spGrey(), y > 73.5 ? 2.0 : 1.0); return true; }
  return false;
}

float spRidge(float k, float seed) { return pow(pxLine(k * 0.05, seed) * 0.65 + pxLine(k * 0.17, seed + 1.0) * 0.35, 1.6); }

vec3 space(vec2 p, float h, float free) {
  vec2 x = pxAt(p, 6.0), n = floor(vec2(W, h) * 6.0);
  bool wide = W > 18.0; // else the words take all the width, the picture stays above them
  float foot = floor((wide ? h - 2.8 : min(free - 4.0, h - 4.3)) * 6.0), B = clamp(floor(foot * 0.1), 5.0, 18.0), high = wide ? mix(2.5, 4.5, clamp((h - 17.0) / 7.0, 0.0, 1.0)) : 3.0, // a low picture is seen from lower, so that the Earth stays whole
    sky = floor(foot - (high - 0.25) * B);
  float at = floor(n.x * (wide ? 0.5 : 0.42));
  vec3 c = vec3(0.0);
  // the sky
  float s = clamp(floor(foot / 41.0), 2.0, 5.0);
  vec2 e = x - vec2(floor(n.x * (wide ? 0.03 : -0.47)), 12.0 * s + (wide ? 7.0 : 8.0)), k = floor(e / s) + 0.5;
  if (length(k) < 12.0) { c = spEarth(e, s); ink_ = PIXELS; }
  else {
    c = vec3(0.2, 0.45, 1.0) * exp(-(length(e) / s - 12.0) * 0.3) * 0.5 * uLit * smoothstep(12.0, -12.0, e.x / s);
    vec2 g = floor(x / 9.0), o = x - g * 9.0 - 2.0 - floor(5.0 * vec2(hash3(vec3(g, 1.0)), hash3(vec3(g, 2.0))));
    float r = hash3(vec3(g, 3.0));
    float near = abs(o.x) + abs(o.y), big = r > 0.988 ? 2.0 : r > 0.965 ? 1.0 : 0.0;
    if (r > 0.84 && length(e) / s > 17.0 && near <= big && min(abs(o.x), abs(o.y)) < 0.5) {
      c = pxInk(vec3(0.8, 0.9, 1.0), big < 0.5 ? 1.0 + floor(2.0 * hash3(vec3(g, 4.0))) : near < 0.5 ? 3.0 : near < 1.5 ? 2.0 : 1.5 + 0.5 * sin(uTime * 0.6 + r * 900.0));
      ink_ = PIXELS;
    }
  }
  float lamp = length(vec2(x.x - at, foot - x.y) * 12.0 / B - vec2(28.0, 82.0));
  if (ink_ == DOTS) c += vec3(1.0, 0.2, 0.12) * exp(-lamp * 0.2) * 0.6 * spBeat() * uLit;
  if (wide) { // far away, a planet with its ring
    vec2 v = x + 0.5 - vec2(floor(n.x * -0.6), 3.0 * s + 29.0), u = vec2(v.x * 0.94 - v.y * 0.34, v.x * 0.34 + v.y * 0.94) / s;
    float ring = length(u * vec2(1.0, 3.4)), ball = length(v) / s;
    bool on = ring > 4.2 && ring < 5.8;
    if (ball < 3.0 || on) {
      ink_ = PIXELS;
      c = on && (u.y > 0.0 || ball >= 3.0) ? pxInk(vec3(1.0, 0.8, 0.55), u.x > 1.0 && u.x < 4.0 && u.y < 0.0 ? 0.5 : 2.0) : pxInk(vec3(1.0, 0.6, 0.3), uLit < 0.5 ? 1.0 : v.x + v.y * -0.5 < s ? 2.0 : 1.0);
    }
  }
  // far hills, then the ground
  for (int i = 0; i < 2; i++) {
    float b = 3.0 + float(i), k = floor((x.x - at) / b), seed = 31.0 + 6.0 * float(i), tall = i == 0 ? 8.0 : 5.0;
    float me = floor(spRidge(k, seed) * tall), to = spRidge(k + 1.5, seed) - spRidge(k - 1.5, seed);
    if (x.y < sky - me * b) continue;
    float shade = uLit < 0.5 ? 0.8 : (to > 0.0 ? 1.8 : 0.3) * (i == 0 ? 0.7 : 1.0);
    c = pxInk(spGrey(), shade);
    ink_ = PIXELS;
  }
  vec2 seen = spGround(vec2(x.x + 0.5, sky - x.y - 0.5) / (B * SP_FAR), vec2(-at / B, high), 1.0 / (B * SP_FAR));
  if (seen.y < 900.0) { c = seen.x < 0.0 ? pxInk(vec3(1.0, 0.72, 0.2), -seen.x) : pxInk(spGrey(), seen.x); ink_ = PIXELS; }
  else if (x.y >= sky) { c = pxInk(spGrey(), 1.2); ink_ = PIXELS; }
  vec3 r = vec3(0.0);
  if (seen.y > SP_FAR - 1.0 && spRocket((vec2(x.x - at, foot - x.y - 1.0) + 0.5) * 12.0 / B, r)) { c = r; ink_ = PIXELS; }
  // now and then a little steam runs out on both sides, in small blocks, thin at its edges
  float t = mod(uTime, 25.0), grow = 1.0 - exp(-t * 0.6);
  vec2 g = floor(vec2(x.x - at, foot - x.y) / 2.0), m = (g * 2.0 + 1.0) * 12.0 / B, u = vec2((abs(m.x) - 4.0) / (6.0 + 30.0 * grow), (m.y + 3.0 - 7.0 * smoothstep(1.0, 8.0, t)) / (5.0 + 7.0 * grow));
  if (t < 8.0 && u.x > 0.0 && u.x < 1.0 && m.y > -3.0 && abs(u.y) < 1.0) {
    float n = noise(vec3(abs(m.x) * 0.16 - t * 1.3, m.y * 0.2 - t * 0.3, m.x > 0.0 ? 3.0 : 9.0)) + 0.3 - dot(u, u) * 0.75 - smoothstep(2.5, 8.0, t) * 0.7;
    if (n > 0.42 || (n > 0.2 && mod(g.x + g.y, 2.0) < 1.0)) { c = pxInk(spGrey(), uLit < 0.5 ? 1.0 : n > 0.42 ? 3.0 : 2.0); ink_ = PIXELS; }
  }
  return c;
}
`;
