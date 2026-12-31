// The maps of a texture pack, in Bayer pixels: the same block each time, with one thing that changes.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
// Here everything is counted in texels (4 px): the block has 17 on each side, seen from a corner, light from the upper left.
export const LABPBR = `
const int TOP = 1, LEFT_SIDE = 2, RIGHT_SIDE = 3, FLOOR = 4;
struct Spot {
  int on;    // what is touched, 0 for nothing
  vec2 t;    // the texel: x from the middle, y from the top of the block
  vec2 uv;   // on a face: to the right and down, 0 to 16. On the floor and the top: the two ways of the ground
  vec3 at;   // in space: the two ways of the ground, then up. The block goes from 0 to 17
  vec3 n;
};

Spot spot(vec2 p, float h) {
  vec2 t = floor(p * 3.0 + 0.06) - vec2(0.0, floor(h * 1.5 - 19.0));
  float a = t.x < 0.0 ? -1.0 - t.x : t.x, up = floor((a + 1.0) * 0.5), row = t.y - 17.0 + up;
  Spot s = Spot(0, t, vec2(0.0), vec3(0.0), vec3(0.0, 0.0, 1.0));
  vec2 g = floor(vec2(t.y + t.x * 0.5 + 0.75, t.y - t.x * 0.5 + 0.25));
  if (a < 17.0 && t.y >= up && row < 0.0) { s.on = TOP; s.uv = g; s.at = vec3(g + 0.5, 17.0); }
  else if (a < 17.0 && row >= 0.0 && row < 17.0) {
    s.on = t.x < 0.0 ? LEFT_SIDE : RIGHT_SIDE;
    s.uv = vec2(t.x < 0.0 ? t.x + 17.0 : t.x, row);
    s.at = t.x < 0.0 ? vec3(t.x + 17.5, 17.0, 16.5 - row) : vec3(17.0, 16.5 - t.x, 16.5 - row);
    s.n = t.x < 0.0 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  } else {
    g -= 17.0;
    if (a < 25.0 && min(g.x, g.y) >= -5.0 && max(g.x, g.y) <= 21.0) { s.on = FLOOR; s.uv = g; s.at = vec3(g + 0.5, 0.0); }
  }
  return s;
}

// a way on the face, in space
vec3 along(Spot s, vec2 e) {
  return s.on == LEFT_SIDE ? vec3(e.x, 0.0, -e.y) : s.on == RIGHT_SIDE ? vec3(0.0, -e.x, -e.y) : vec3(e, 0.0);
}

// 1 when the block is between a point and the light
float hidden(vec3 at, vec3 way) {
  vec3 a = -at / (way + 0.0001), b = (17.0 - at) / (way + 0.0001), lo = min(a, b), hi = max(a, b);
  return step(max(max(lo.x, lo.y), max(lo.z, 0.0)), min(min(hi.x, hi.y), min(hi.z, 1.0)));
}

// the print has four shades, 0 to 3, and its pattern makes what is between two of them. Quarters give a clean pattern
vec3 shade4(vec3 ink, float level) { return ink * -log(1.0 - clamp(level, 0.0, 2.97) / 3.0) / 2.4 / dot(ink, vec3(0.299, 0.587, 0.114)); }

const vec3 WARM = vec3(1.0, 0.72, 0.4), COOL = vec3(0.6, 0.72, 0.95), PALE = vec3(1.0, 1.0, 0.8), SUN = vec3(-20.0, 14.0, 26.0);

// the floor, the same under the five blocks. more: the light it gets
vec3 ground(Spot s, vec3 ink, float more) {
  return s.on == FLOOR ? shade4(ink, 0.75 + more) : vec3(0.0);
}

// a small lamp in the air and its glow
void lampAt(inout vec3 c, vec2 t, vec2 at) {
  float d = sq(t - floor(at));
  if (d < 1.5) c = shade4(PALE, 2.97);
  else if (d < 2.5) c = shade4(WARM, 2.0);
  else c += shade4(WARM, max(1.05 - 0.14 * d, 0.0) * uLit);
}

// relief: bricks that stand out, a lamp turns around them
vec3 mapRelief(Spot s) {
  float f = uTime * 0.28 + 1.4, turn = f - 0.55 * sin(f - 0.785); // it goes faster behind the block
  vec3 lamp = vec3(8.5 + 19.0 * cos(turn), 8.5 + 19.0 * sin(turn), 14.0), way = lamp - s.at, c;
  float near = 1.0 / (1.0 + dot(way, way) / 500.0);
  if (s.on > 0 && s.on < FLOOR) {
    vec2 m = vec2(mod(s.uv.x + (mod(floor(s.uv.y / 6.0), 2.0) < 1.0 ? 0.0 : 4.0), 9.0), mod(s.uv.y, 6.0));
    vec2 e = vec2(m.x < 1.0 ? -1.0 : m.x == 7.0 ? 1.0 : 0.0, m.y < 1.0 ? -1.0 : m.y == 4.0 ? 1.0 : 0.0);
    bool gap = m.x == 8.0 || m.y == 5.0;
    float light = max(dot(normalize(s.n + along(s, e) * 1.2), normalize(way)), 0.0) * near * uLit;
    float still = s.on == TOP ? 1.25 : s.on == LEFT_SIDE ? 1.0 : 0.75;
    if (e.x + e.y < 0.0) still += 0.75; // a little light from the sky, on the upper left edges
    if (e.x + e.y > 0.0) still -= 0.5;
    c = shade4(mix(COOL, WARM, clamp(light * 3.0, 0.0, 1.0)), gap ? 0.0 : still + light * 3.6);
  } else c = ground(s, COOL, (1.0 - hidden(s.at, way)) * near * uLit);
  if (s.on == 0 || s.on == FLOOR || lamp.x + lamp.y > 17.0) lampAt(c, s.t, vec2(lamp.x - lamp.y, (lamp.x + lamp.y) * 0.5 - lamp.z + 17.0));
  return c;
}

// smoothness: one half is matt, the other polished, a lamp is in it like in a mirror
vec3 mapSmooth(Spot s) {
  vec3 ink = vec3(0.4, 0.7, 1.0), c;
  float limit = floor(1.0 + 6.0 * sin(uTime * 0.3));
  if (s.on > 0 && s.on < FLOOR) {
    float d = sq(s.uv - (s.on == TOP ? vec2(5.0, 10.0) : vec2(7.0, 6.0)));
    if (s.t.x < limit) {
      float band = s.uv.x + s.uv.y - (s.on == TOP ? 21.0 : 19.0); // what is polished shines in two bands
      c = shade4(ink, (band >= 0.0 && band < 5.0) || (band >= 7.0 && band < 9.0) ? mix(1.0, 2.0, uLit) : s.on == RIGHT_SIDE ? 0.75 : 1.0);
      if (s.on != RIGHT_SIDE && uLit > 0.5) { if (d < 2.5) c = shade4(WARM, 2.0); if (d < 1.5) c = shade4(PALE, 2.97); }
    } else c = shade4(vec3(0.65, 0.8, 1.0), (s.on == TOP ? 2.0 : s.on == LEFT_SIDE ? 1.5 : 1.25) - 0.5 * step(0.6, h21(floor(s.uv / vec2(2.0, 1.0)) + float(s.on) * 20.0)) + (s.on == RIGHT_SIDE ? 0.0 : exp(-d * 0.2) * 0.8 * uLit));
    if (s.t.x == limit && mod(s.t.y, 2.0) < 1.0) c = shade4(vec3(0.8, 0.95, 1.0), 2.97);
  } else c = ground(s, COOL, (1.0 - hidden(s.at, SUN)) * 0.5 * uLit);
  lampAt(c, s.t, vec2(-24.0, 5.0));
  return c;
}

// metal: gold mirrors the horizon and the lamp in its own colour
vec3 mapMetal(Spot s) {
  vec3 gold = vec3(1.0, 0.72, 0.22), pale = vec3(1.0, 0.92, 0.6), c;
  float x = floor(8.5 + 5.0 * sin(uTime * 0.3));
  if (s.on > 0 && s.on < FLOOR && uLit < 0.5) c = shade4(gold, s.on == TOP ? 2.0 : s.on == LEFT_SIDE ? 1.5 : 1.0);
  else if (s.on == TOP) {
    c = shade4(gold, 2.0 + 0.03 * (s.uv.x + s.uv.y));
    if (sq(s.uv - vec2(x - 3.0, 10.0)) < 1.5) c = shade4(pale, 2.97);
  } else if (s.on == LEFT_SIDE || s.on == RIGHT_SIDE) {
    float far = 10.0 - floor(n1(floor((s.uv.x + float(s.on) * 17.0) / 2.0) * 0.4, 3.0) * 4.0), dark = s.on == RIGHT_SIDE ? 0.75 : 0.0;
    c = shade4(gold, s.uv.y < far ? 1.5 + s.uv.y * 0.15 - dark : s.uv.y < 11.0 ? 0.25 : 1.25 - (s.uv.y - 11.0) * 0.08 - dark * 0.7);
    if (abs(s.uv.x - 8.0) > 7.5 || s.uv.y > 15.5) c = shade4(gold, 2.0 - dark);
    if (s.on == LEFT_SIDE && sq(s.uv - vec2(x, 4.0)) < 1.5) c = shade4(pale, 2.97);
  } else c = ground(s, COOL, (1.0 - hidden(s.at, SUN)) * 0.5 * uLit);
  if (s.on == TOP && max(s.uv.x, s.uv.y) > 15.5) c = shade4(pale, 2.75); // the edges towards us
  lampAt(c, s.t, vec2(-24.0 + (x - 8.0) * 0.5, 5.0));
  return c;
}

// porosity: rain falls, the stone drinks it and gets dark from the top, then it dries
vec3 mapPorous(Spot s) {
  float f = fract(uTime / 24.0 + 0.64), rain = smoothstep(0.0, 0.04, f) * smoothstep(0.64, 0.58, f);
  vec3 c;
  if (s.on > 0 && s.on < FLOOR) {
    float deep = s.on == TOP ? 2.0 * h21(floor(s.uv / 2.0)) : 4.0 + s.uv.y + 9.0 * n1(floor(s.t.x / 2.0) * 0.8, 9.0), full = s.on == TOP ? 2.5 : s.on == LEFT_SIDE ? 2.0 : 1.5;
    float dry = 0.6 + 0.4 * noise(vec3(s.uv * 0.3, float(s.on) * 5.0)); // the last wet spots get smaller
    float wet = clamp((f * 48.0 - deep) * 0.5, 0.0, 1.0) * smoothstep(dry + 0.05, dry, f) * uLit;
    float pit = h21(floor(s.uv / vec2(3.0, 2.0)) + 7.0) > 0.75 ? 0.5 : 0.0;
    c = shade4(mix(vec3(1.0, 0.66, 0.5), vec3(0.8, 0.36, 0.36), wet), mix(full - pit, full * 0.5 - pit * 0.5, wet));
    if (s.on == TOP) { // where a drop falls
      vec2 cell = floor(s.t / vec2(7.0, 5.0)), at = s.t - cell * vec2(7.0, 5.0);
      float life = uTime * 0.9 + h21(cell) * 7.0, hit = fract(life);
      vec2 drop = floor(vec2(2.0, 1.0) + h21(cell + floor(life)) * vec2(3.0, 3.0));
      if (hit < 0.3 && at.y == drop.y - (hit < 0.12 ? 0.0 : 1.0) && abs(at.x - drop.x) == (hit < 0.12 ? 0.0 : 1.0)) c = mix(c, shade4(vec3(0.55, 0.8, 1.0), 2.25), rain);
    }
  } else c = ground(s, COOL, (1.0 - hidden(s.at, SUN)) * 0.5 * uLit);
  float seed = h21(vec2(floor(s.t.x / 3.0), 3.0)), y = mod(s.t.y - uTime * 34.0 - seed * 90.0, 30.0);
  if (mod(s.t.x, 3.0) == 1.0 && y < 4.0 && s.on != LEFT_SIDE && s.on != RIGHT_SIDE) c = mix(c, shade4(vec3(0.55, 0.8, 1.0), 2.0), rain);
  return c;
}

// glow: lines on its faces shine, and light the floor around
vec3 mapGlow(Spot s) {
  vec3 ink = vec3(0.3, 1.0, 0.6);
  if (s.on > 0 && s.on < FLOOR) {
    vec2 q = abs(s.uv - 8.0);
    float r = max(q.x, q.y), line = min(min(abs(r - 5.0), max(r - 1.0, 0.0)), r > 5.0 ? min(q.x, q.y) : 9.0);
    if (line < 0.5) return shade4(mix(ink, vec3(0.7, 1.0, 0.85), uLit * smoothstep(0.6, 1.0, sin(r * 0.5 - uTime * 1.2))), 2.97);
    return shade4(mix(COOL, ink, uLit * 0.8), (s.on == TOP ? 1.0 : s.on == LEFT_SIDE ? 0.75 : 0.5) + (line < 1.5 ? 0.5 * uLit : 0.0));
  }
  return ground(s, mix(COOL, ink, uLit), 2.0 * exp(-length(max(max(-s.at.xy, s.at.xy - 17.0), 0.0)) * 0.3) * uLit);
}

vec3 labpbrArt(int k, vec2 p, float w, float h) {
  Spot s = spot(p, h);
  if (k == 22) return mapRelief(s);
  if (k == 23) return mapSmooth(s);
  if (k == 24) return mapMetal(s);
  if (k == 25) return mapPorous(s);
  return mapGlow(s);
}
`;
