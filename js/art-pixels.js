// Blocks, water and mods, in Bayer pixels: one scene for each card, its number is in data-art.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
// Most of it is drawn on x, the pixels of the print (4 px). A shade goes from 0, black, to 3, the full colour: a whole number has no pattern.
export const PIXELS = `
vec2 pxAt(vec2 p, float n) { return floor(p * n + 0.002); } // the little more keeps a card that falls between two pixels stable
vec3 pxInk(vec3 hue, float shade) {
  hue /= max(hue.r, max(hue.g, hue.b));
  return hue * -log(clamp(1.0 - shade / 3.0, 0.002, 1.0)) / (2.4 * dot(hue, vec3(0.299, 0.587, 0.114)));
}
// straight lines between random heights
float pxLine(float x, float seed) { float i = floor(x); return mix(hash3(vec3(i, seed, 1.7)), hash3(vec3(i + 1.0, seed, 1.7)), x - i); }

// a wall of blocks of s pixels, some stand out more. "to" is the side of the light, -1 or 1 on each axis. 1 is a plain face
float pxOut(vec2 k) { return floor(noise(vec3(k * 0.47, 3.5)) * 5.0); }
float pxRock(vec2 x, float s, vec2 to) {
  vec2 k = floor(x / s), m = x - k * s, e = vec2(to.x > 0.0 ? s - 1.0 - m.x : m.x, to.y > 0.0 ? s - 1.0 - m.y : m.y);
  float me = pxOut(k), a = pxOut(k + vec2(to.x, 0.0)) - me, b = pxOut(k + vec2(0.0, to.y)) - me;
  float v = (0.55 + 0.18 * me) * (hash3(vec3(floor(x / vec2(3.0, 2.0)), 6.0)) > 0.88 ? 0.6 : 1.0);
  if (m.x < 1.0 || m.y < 1.0) v *= 0.4;
  if ((a < 0.0 && e.x < 1.0) || (b < 0.0 && e.y < 1.0)) v = 2.0;
  if ((a > 0.0 && e.x < a * 2.0) || (b > 0.0 && e.y < b * 2.0)) v = 0.2;
  return v;
}

// lava that falls, x from its middle, wide is half its width
vec3 pxFall(vec2 x, float wide, float seed) {
  float c = floor(x.x / 2.0), e = abs(x.x + 0.5) / wide, r = hash3(vec3(c, seed, 2.0));
  float f = pxLine((x.y - uTime * (7.0 + 3.0 * r)) * 0.1 + r * 20.0, c + seed) + 0.2 - 0.6 * e * e; // each streak falls on its own
  return f > 0.78 ? pxInk(vec3(1.0, 0.86, 0.4), 3.0) : f > 0.3 ? pxInk(vec3(1.0, 0.58, 0.14), 2.0 + (f - 0.3) * 1.6) : pxInk(vec3(1.0, 0.3, 0.04), 2.0);
}

// a lake of lava seen from its shore, y pixels below its line: plates of dark crust that drift, wide open where the lava falls in
vec3 pxLake(vec2 x, float foot, float open) {
  float hot = exp(-max(length(vec2(x.x - foot + 0.5, x.y * 2.2)) - open, 0.0) / 10.0);
  vec2 u = vec2(x.x / 15.0 + 40.0, 64.0 / (x.y + 14.0) + uTime * 0.035), k = floor(u), f = u - k;
  float one = 9.0, two = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { // the two nearest plates
    vec2 c = vec2(i, j), at = c + 0.15 + 0.7 * vec2(hash3(vec3(k + c, 1.0)), hash3(vec3(k + c, 2.0))) - f;
    float d = length(at);
    if (d < one) { two = one; one = d; } else two = min(two, d);
  }
  float gap = two - one - 0.1 - 1.1 * hot;
  if (gap > 0.0) return pxInk(vec3(1.0, 0.3, 0.12), x.y < 1.0 ? 1.0 : gap < 0.12 ? 1.0 : 0.25);
  return hot > 0.9 ? pxInk(vec3(1.0, 0.86, 0.4), 3.0) : hot > 0.2 ? pxInk(vec3(1.0, 0.58, 0.14), 1.8 + hot) : pxInk(vec3(1.0, 0.38, 0.06), 2.0);
}

// the rock of the cave: x in pixels from the middle and from the top, s the size of its blocks, n half the width and the height in blocks,
// lake the line of the lava, deep how much more rock there is above and below. Stairs go down to it from the left, pillars hold the roof, stalactites end in half a block
bool pxCave(vec2 x, float s, vec2 n, float lake, float seed, float deep) {
  vec2 k = floor(x / s);
  float at = (k.x + 0.5) / n.x, r = hash3(vec3(k.x, 5.0, seed)), middle = abs(x.x - k.x * s - s * 0.5 + 0.5);
  float top = 1.0 + floor(2.2 * pxLine(k.x * 0.31, 3.0 + seed)) + (at < -0.8 ? 2.0 : 0.0) + deep, hang = r > 0.62 ? floor((r - 0.5) * 7.0) : 0.0;
  if (k.y < top || (k.y < top + hang && (k.y < top + hang - 1.0 || middle < s * 0.26))) return true;
  float ground = lake - 2.0 + clamp(floor((k.x - floor(-n.x * 0.24)) * 0.5), 0.0, 9.0) - deep;
  if (at > 0.94) ground = lake - 2.0;
  if (k.y >= ground || (r < 0.16 && at < 0.0 && k.y >= ground - 1.0 && middle < s * 0.26)) return true;
  float ends = k.y < top + 1.0 || k.y > lake - 2.0 ? 1.5 : 0.5;
  return min(abs(k.x - floor(n.x * 0.08)), abs(k.x - floor(n.x * 0.62))) < ends && k.y < lake + 1.0;
}

// the panorama above the graphics cards, a cave with two falls of lava and a lake. W is half the width of the screen, h the height, in units of 6 blocks (24 px)
vec3 under(vec2 p, float h) {
  vec2 x = pxAt(p, 6.0), n = vec2(W, h) * 0.5, k = floor(x / 12.0), m = x - k * 12.0;
  float lake = floor(n.y * 0.7), line = lake * 12.0;
  float a = floor(n.x * 0.33) * 12.0 + 12.0, b = floor(n.x * 0.82) * 12.0 + 6.0, from = 48.0;
  float da = max(abs(x.x - a) - 12.0, 0.0), db = max(abs(x.x - b) - 6.0, 0.0) + max(from - x.y, 0.0);
  float shine = (exp(-da / 40.0) + 0.7 * exp(-db / 28.0) + 0.6 * exp(-max(line - x.y, 0.0) / 24.0) * smoothstep(-n.x * 2.0, n.x * 3.0, x.x)) * uLit;
  float to = x.x < a || (x.x > (a + b) * 0.5 && x.x < b) ? 1.0 : -1.0;
  // the first pillar parts the cave: blue and quiet on the left, lit by the lava on the right
  float cold = x.x < floor(n.x * 0.08) * 12.0 + 6.0 ? smoothstep(-n.x * 14.0, -n.x * 3.0, x.x) : 0.0;
  vec3 blue = vec3(0.5, 0.62, 1.0), warm = vec3(1.0, 0.42, 0.14);
  if (pxCave(x, 12.0, n, lake, 1.3, 0.0)) { // in front: black, its edges catch the light
    float shade = pxRock(x, 12.0, vec2(to, 1.0)) * 0.8 * smoothstep(0.25, 1.1, shine);
    if (!pxCave(x + vec2(to * 2.0, 0.0), 12.0, n, lake, 1.3, 0.0)) shade = cold > 0.0 ? 0.0 : 2.2 * shine;
    if (!pxCave(x + vec2(0.0, 1.0), 12.0, n, lake, 1.3, 0.0) || !pxCave(x - vec2(0.0, 1.0), 12.0, n, lake, 1.3, 0.0)) shade = cold > 0.0 ? 0.0 : 1.7 * shine;
    vec3 c = uLit > 0.5 ? pxInk(warm, shade) : pxInk(blue, 0.35);
    for (int i = 0; i < 4; i++) { // veins of ore
      vec2 at = floor(vec2(i == 0 ? -0.86 : i == 1 ? -0.06 : i == 2 ? 0.62 : 0.97, i == 0 ? 0.24 : i == 1 ? 0.66 : i == 2 ? 0.24 : 0.6) * n);
      if (length(k - at) > 1.8 || hash3(vec3(k, 9.0)) < 0.4) continue;
      vec2 o = m - (m.y < 4.0 ? (m.x < 6.0 ? vec2(1.0, 2.0) : vec2(7.0, 1.0)) : m.y < 7.0 ? vec2(4.0, 5.0) : m.x < 6.0 ? vec2(2.0, 9.0) : vec2(8.0, 7.0));
      if (o.x < 0.0 || o.y < 0.0 || o.x > 2.0 || o.y > 1.0 || hash3(vec3(floor(m / 5.0) + k * 3.0, 4.0)) < 0.25) continue;
      vec3 ore = i == 0 ? vec3(0.25, 1.0, 0.55) : i == 1 ? vec3(0.35, 0.6, 1.0) : i == 2 ? vec3(0.3, 0.95, 0.9) : vec3(1.0, 0.85, 0.3);
      c = pxInk(ore, (o == vec2(0.0) ? 2.0 : 1.0) + min(shine, 1.0));
    }
    return c;
  }
  if (x.y >= line) return pxLake(vec2(x.x, x.y - line), a, 10.0);
  if (x.x >= a - 12.0 && x.x < a + 12.0) return pxFall(vec2(x.x - a, x.y), 12.0, 1.0);
  if (x.x >= b - 6.0 && x.x < b + 6.0 && x.y >= from) return pxFall(vec2(x.x - b, x.y), 6.0, 5.0);
  // behind: more of the cave in the haze, then its last wall
  bool more = pxCave(x + vec2(37.0, 2.0), 8.0, n * 1.5, lake * 1.5, 7.7, 2.0);
  float shade = cold > 0.0 ? (more ? 0.35 : 1.1) * cold : (more ? 0.7 : 1.6) * shine;
  if (more && !pxCave(x + vec2(37.0 + to, 2.0), 8.0, n * 1.5, lake * 1.5, 7.7, 2.0)) shade += cold > 0.0 ? 0.3 * cold : 0.6 * shine;
  return pxInk(cold > 0.0 || uLit < 0.5 ? blue : warm, uLit > 0.5 ? shade : more ? 0.6 : 1.1);
}

// a slanted neon made of slices: its light on the blocks behind, and in the floor
vec3 tiles(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0), s = floor(vec2(w, h) * 3.0);
  float ground = min(floor(s.y * 0.76), s.y > 54.0 ? 40.0 : 38.0), low = ground - 8.0, rise = low < 26.0 ? 1.0 : 2.0; // less steep in a small card
  float n = max(min(floor(s.x * 0.2), floor((low - 10.0) / rise) + 1.0), 3.0), left = -floor(n * 3.0);
  vec3 hue = mix(vec3(0.52, 0.3, 1.0), vec3(1.0, 0.35, 0.9), 0.35 + 0.35 * sin(uTime * 0.13));
  float v = x.y - ground, i = floor((x.x - left) / 6.0), m = x.x - left - i * 6.0, mid = low - rise * i;
  bool on = i >= 0.0 && i < n;
  if (v >= 0.0) { // the floor
    float high = max(ground - low + max(x.x - left, 0.0) * rise / 6.0, 0.0), row = v < 4.0 ? 0.0 : v < 9.0 ? 1.0 : 2.0, d = abs(v * 2.0 - 1.0 - (ground - mid));
    float shade = 0.3 + 1.9 * uLit * exp(-high / 16.0) * exp(-max(left - x.x, 0.0) / 14.0) * exp(-v / 14.0) + 0.6 * (1.0 - uLit);
    if (v < 1.0 || v == 4.0 || v == 9.0 || abs(mod(x.x / (1.0 + v * 0.07) + row * 6.0, 12.0)) < 1.0) shade *= 0.3;
    if (on && d < 7.0 && m >= 1.0) shade = max(shade, 2.4 * uLit * (1.0 - d / 14.0));
    return pxInk(hue, shade);
  }
  if (on && abs(x.y - mid) < 7.0) {
    float e = abs(x.y - mid);
    return m < 1.0 ? pxInk(hue, 2.0) : e > 4.0 ? pxInk(mix(hue, vec3(1.0), 0.15), 2.7) : pxInk(mix(hue, vec3(1.0), 0.8), 3.0);
  }
  if ((i == -1.0 || i == n) && abs(x.y - mid) < 8.0 && (i == n ? m < 4.0 : m > 1.0)) return pxInk(vec3(0.7, 0.7, 0.9), x.y < mid - 6.0 ? 2.0 : 1.0);
  vec2 a = vec2(left, low), b = vec2(left + n * 6.0, low - n * rise);
  float d = seg(x, a, b), above = x.y < mid ? 1.0 : -1.0;
  return pxInk(mix(vec3(0.4, 0.42, 0.9), hue, exp(-d / 20.0) * uLit), pxRock(x + vec2(6.0, 2.0), 12.0, vec2(above)) * (0.25 + 2.6 * exp(-d / 15.0) * uLit + 0.6 * (1.0 - uLit)));
}

// a torch in the left hand, a pickaxe in the other: the torch lights the bricks, one step for each brick
vec3 torch(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0), s = floor(vec2(w, h) * 3.0), at = vec2(-floor(s.x * 0.3), floor(s.y * 0.27));
  float fist = clamp(s.y - at.y - 17.0, 16.0, 24.0);
  float life = 0.94 + 0.06 * sin(uTime * 1.7);
  vec2 q = x - at;
  // the wall
  float row = floor(x.y / 7.0), shift = mod(row, 2.0) * 8.0, col = floor((x.x + shift) / 16.0);
  vec2 m = vec2(x.x + shift - col * 16.0, x.y - row * 7.0), mid = vec2(col * 16.0 + 8.0 - shift, row * 7.0 + 3.5);
  float near = exp(-length((mid - at) * vec2(0.8, 1.0)) / 24.0) * life * uLit, r = hash3(vec3(col, row, 3.0));
  float shade = floor((0.3 + 2.4 * near + 0.7 * (1.0 - uLit)) * (0.8 + 0.4 * r) * 4.0 + 0.5) / 4.0;
  if (m.y < 1.0 || m.x < 1.0) shade *= 0.3;
  else if (m.y < 2.0 && uLit > 0.5) shade *= 1.25;
  vec3 c = pxInk(mix(vec3(0.75, 0.42, 0.42), vec3(1.0, 0.6, 0.28), min(near * 1.8, 1.0)), shade);
  // the pickaxe, on a grid of 16 like in game, the other way round for the right hand
  vec2 g = floor((x - vec2(floor(s.x * 0.12), floor(s.y * 0.2))) / 3.0);
  g = vec2(15.0 - g.x, 15.0 - g.y);
  float u = g.x + g.y, v = g.x - g.y, e = u - 23.5 + v * v * 0.09, lit = 0.5 * floor(2.0 * (0.6 + 2.0 * exp(-length(x - at) / 45.0) * uLit + 0.4 * (1.0 - uLit)) + 0.5);
  if (abs(v) <= 1.0 && u < 26.0 && u > -9.0) c = pxInk(vec3(0.8, 0.5, 0.25), v == 1.0 ? lit * 1.5 : v == 0.0 ? lit : 0.0);
  if (abs(v) < 9.5 && abs(e) < 2.7) c = pxInk(vec3(0.35, 0.95, 0.9), abs(e) > 1.7 || abs(v) > 8.5 ? 0.25 * lit : e > 0.4 ? lit * 2.0 : lit);
  // the torch and the hand
  if (abs(q.x + 0.5) < 4.0 && q.y >= 3.0 && q.y < fist + 2.0) c = vec3(0.0);
  if (q.x >= -3.0 && q.x < 3.0 && q.y >= 3.0 && q.y < fist + 9.0) c = pxInk(vec3(0.85, 0.55, 0.28), (q.x < 0.0 ? 2.1 : 1.3) * (mod(floor(q.y / 3.0), 3.0) < 1.0 ? 0.75 : 1.0) * (1.0 - 0.35 * smoothstep(8.0, 30.0, q.y)));
  float up = q.y - 5.0 + floor(1.5 * sin(uTime * 1.3)), wide = up > 0.0 ? 4.0 : up > -5.0 ? 5.0 : up > -8.0 ? 4.0 : up > -11.0 ? 2.0 : up > -13.0 ? 1.0 : 0.0;
  float lean = up < -7.0 ? floor(1.2 * sin(uTime * 0.9) + 0.5) : 0.0, fx = abs(q.x + 0.5 - lean);
  if (fx < wide && q.y < 7.0) c = fx < wide - 2.0 && up > -8.0 ? pxInk(vec3(1.0, 0.95, 0.65), 3.0) : fx < wide - 1.0 ? pxInk(vec3(1.0, 0.75, 0.25), 2.9) : pxInk(vec3(1.0, 0.45, 0.1), 2.4);
  vec2 f = q - vec2(-7.0, fist);
  if (f.x >= 0.0 && f.x < 14.0 && f.y >= 0.0 && f.y < 12.0) c = pxInk(vec3(1.0, 0.68, 0.48), (mod(f.y, 3.0) > 1.0 && f.x > 2.0 ? 1.1 : 2.0) * (f.y < 1.0 ? 1.3 : 1.0) * (f.x > 11.0 ? 0.6 : 1.0));
  if (f.y >= 12.0 && f.x >= -f.y * 0.4 + 5.0 && f.x < 14.0 - (f.y - 12.0) * 0.3) c = pxInk(vec3(0.2, 0.75, 0.8), f.y < 14.0 ? 1.8 : 1.1);
  return c;
}

// bricks with their relief, a small light passes in front of them. Some are metal, one glows
vec3 relief(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0), s = floor(vec2(w, h) * 3.0);
  vec2 l = vec2(sin(uTime * 0.35) * s.x * 0.72, s.y * (0.44 + 0.12 * sin(uTime * 0.5))), dir = l - x, to = dir / max(length(dir), 1.0);
  float away = length(dir * vec2(1.0, 1.2)), near = exp(-away / 30.0) * uLit;
  float row = floor((x.y + 3.0) / 16.0), shift = mod(row, 2.0) * 17.0, col = floor((x.x + shift) / 34.0);
  vec2 m = vec2(x.x + shift - col * 34.0, x.y + 3.0 - row * 16.0) - 2.0; // the first two pixels are the joint
  float r = hash3(vec3(col, row, 8.0));
  bool metal = (row == 1.0 && col == 1.0) || (row == 2.0 && col == -1.0), glows = row == 1.0 && col == -1.0;
  vec3 hue = mix(metal ? vec3(1.0, 0.7, 0.28) : vec3(0.35, 0.8, 0.85), vec3(0.92, 1.0, 1.0), near * (metal ? 0.0 : 0.9));
  float shade = 0.7 * near;
  if (m.x >= 0.0 && m.y >= 0.0) {
    vec2 e = vec2(min(m.x, 31.0 - m.x), min(m.y, 13.0 - m.y));
    vec2 face = min(e.x, e.y) > 1.0 ? vec2(0.0) : e.x < e.y ? vec2(m.x < 15.0 ? -1.0 : 1.0, 0.0) : vec2(0.0, m.y < 7.0 ? -1.0 : 1.0);
    float slope = dot(face, to);
    shade = 0.75 + 0.3 * r + 1.35 * near;
    if (face != vec2(0.0)) shade = slope > 0.0 ? 1.0 + (1.0 + 2.2 * near) * sqrt(slope) : 0.2;
    else if (metal) shade = 0.8 + 2.4 * exp(-abs(dir.x + dir.y * 0.5) / 5.0) * exp(-away / 70.0) * uLit;
    else { // chips: dark on the side of the light, lit on the other
      vec2 turn = floor(to * 1.4 + 0.5);
      bool here = hash3(vec3(floor(x / vec2(4.0, 3.0)), 5.0)) > 0.86, next = hash3(vec3(floor((x + turn) / vec2(4.0, 3.0)), 5.0)) > 0.86;
      shade = here ? (next ? shade * 0.8 : 0.2) : next ? shade + 0.4 + 0.6 * near : shade;
    }
    if (uLit < 0.5) shade = metal ? 1.2 : 0.9 + 0.3 * r;
    if (glows && m.y >= 5.0 && m.y < 9.0 && m.x >= 4.0 && m.x < 29.0 && mod(m.x - 4.0, 7.0) < 4.0) { hue = vec3(0.4, 1.0, 0.85); shade = 2.8; }
    else if (glows && m.y >= 3.0 && m.y < 11.0 && m.x > 1.0 && m.x < 30.0) shade = mix(shade, 1.9, uLit * 0.6);
  }
  vec3 c = pxInk(hue, shade);
  if (uLit > 0.5 && sq(x - floor(l)) < 4.5) c = sq(x - floor(l)) < 3.5 ? pxInk(vec3(1.0, 0.95, 0.7), 3.0) : pxInk(vec3(1.0, 0.7, 0.3), 2.0);
  return c;
}

// lava falls on a step of black rock, then into a lake under a dark crust
vec3 lavaRoom(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0), s = floor(vec2(w, h) * 3.0);
  float line = s.y - 20.0, a = floor(s.x * 0.1), shelf = floor(line * 0.42), b = a + 18.0;
  // the shore in front, two steps
  float one = -floor(s.x * 0.7), two = -floor(s.x * 0.5), shore = x.x < one ? line - 12.0 : x.x < two ? line - 2.0 : 999.0;
  if (x.y >= shore) {
    float side = x.x < one && x.y < line - 2.0 ? one - x.x : two - x.x;
    float shade = side < 3.0 ? 1.8 : x.y < shore + 1.0 ? 1.4 : pxRock(x, 10.0, vec2(1.0, -1.0)) * 1.3 * exp(-side / 16.0);
    return uLit > 0.5 ? pxInk(vec3(1.0, 0.38, 0.12), shade) : pxInk(vec3(0.6, 0.6, 0.8), 0.45);
  }
  if (x.y >= line) return pxLake(x - vec2(0.0, line), b, 5.0);
  // the upper fall, what runs over the step, the lower fall
  if (abs(x.x - a + 0.5) < 6.0 && x.y < shelf + 5.0) return pxFall(x - vec2(a, 0.0), 6.0, 1.0);
  if (x.x >= a && x.x < b + 6.0 && x.y >= shelf + clamp(floor((x.x - a - 4.0) / 4.0), 0.0, 2.0) && x.y < shelf + 5.0) return pxInk(vec3(1.0, 0.62, 0.16), x.y < shelf + 3.0 ? 3.0 : 2.4);
  if (abs(x.x - b + 0.5) < 6.0 && x.y >= shelf + 2.0) return pxFall(x - vec2(b, 0.0), 6.0, 4.0);
  float da = length(max(vec2(abs(x.x - a) - 6.0, x.y - shelf - 5.0), 0.0)), db = length(max(vec2(abs(x.x - b) - 6.0, shelf - x.y), 0.0));
  float shine = (exp(-min(da, db) / 14.0) + 0.5 * exp(-(line - x.y) / 8.0)) * uLit;
  float shade = pxRock(x + vec2(-a - 6.0, 5.0 - shelf), 10.0, vec2(x.x < (x.y < shelf ? a : b) ? 1.0 : -1.0, 1.0)) * (0.12 + 1.3 * shine + 0.8 * (1.0 - uLit));
  return pxInk(uLit > 0.5 ? vec3(1.0, 0.36, 0.12) : vec3(0.6, 0.6, 0.8), shade);
}

// how high a ridge is in x, f says which one: 0 the last, 4 the first
float pxRidge(float x, float f, vec2 s, float sun) {
  float b = f < 1.5 ? 2.0 : f < 3.5 ? 3.0 : 4.0, k = floor(x / b), v = pxLine(k * b * 0.045, 20.0 + f * 7.0) * 0.7 + pxLine(k * b * 0.13, 21.0 + f * 7.0) * 0.3;
  float q = (k * b - sun) / 16.0, low = f > 2.5 ? 1.0 : 1.0 - 0.75 * exp(-q * q); // the sun has a gap in the far ones
  return floor((s.y * (0.52 + 0.112 * f) - v * low * s.y * (0.36 - 0.055 * f)) / b) * b;
}
// a tree of blocks, g from its foot, in blocks
bool pxTree(vec2 g) { float x = abs(g.x); return g.y > 0.0 && ((x < 0.5 && g.y < 5.0) || (x < 2.5 && g.y >= 3.0 && g.y < 5.0) || (x < 1.5 && g.y >= 5.0 && g.y < 7.0)); }

// far land: ridges one behind the other, paler and paler in the haze, one low sun for all of them
vec3 land(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0), s = floor(vec2(w, h) * 3.0), sun = floor(vec2(s.x * 0.3, s.y * 0.37)), q = x - sun;
  float glow = exp(-length(q * vec2(0.75, 1.1)) / 20.0) * uLit, low = clamp(x.y / (s.y * 0.5), 0.0, 1.0), to = q.x < 0.0 ? 1.0 : -1.0;
  vec3 c = pxInk(mix(mix(vec3(0.4, 0.35, 0.95), vec3(1.0, 0.5, 0.55), smoothstep(0.1, 0.95, low)), vec3(1.0, 0.68, 0.32), min(glow * 1.6, 1.0)), mix(0.9, 0.3 + 0.9 * low + 2.4 * glow, uLit));
  float drift = floor(x.x + uTime * 0.7);
  if ((x.y >= 9.0 && x.y < 12.0 && pxLine(floor(drift / 6.0) * 0.4, 3.0) > 0.55) || (x.y >= 15.0 && x.y < 17.0 && pxLine(floor(drift / 5.0 + 60.0) * 0.35, 4.0) > 0.62)) c = pxInk(vec3(1.0, 0.62, 0.55), 1.6 + 1.0 * glow);
  if (sq(q) < 6.5) c = pxInk(vec3(1.0, 0.92, 0.6), 3.0);
  for (int i = 0; i < 5; i++) {
    float f = float(i), z = f / 4.0, X = x.x + floor(sin(uTime * 0.1) * (0.5 + f * f * 0.5)), top = pxRidge(X, f, s, sun.x), d = x.y - top;
    float sunny = exp(-abs(q.x) / 42.0) * uLit;
    vec3 hue = i == 0 ? vec3(1.0, 0.62, 0.6) : i == 1 ? vec3(0.9, 0.55, 0.75) : i == 2 ? vec3(0.55, 0.5, 0.85) : i == 3 ? vec3(0.35, 0.5, 0.8) : vec3(0.3, 0.4, 0.7);
    if (d >= 0.0) {
      bool edge = d < 1.0 || x.y < pxRidge(X + to, f, s, sun.x);
      float shade = i == 4 ? 0.0 : 1.55 - 0.75 * z + (1.0 - z) * (0.7 * min(d / 12.0, 1.0) + 0.6 * glow);
      c = edge && uLit > 0.5 ? pxInk(vec3(1.0, 0.7, 0.42), shade * 0.7 + 0.3 + 1.4 * sunny) : pxInk(hue, mix(1.25 - 0.8 * z, shade, uLit));
    }
    if (i == 4) for (int j = 0; j < 3; j++) {
      float tx = floor(s.x * (j == 0 ? -0.72 : j == 1 ? -0.3 : 0.76));
      vec2 g = vec2(X - tx, pxRidge(tx, f, s, sun.x) + 1.0 - x.y) / 4.0;
      if (pxTree(g)) c = !pxTree(g + vec2(to / 4.0, 0.0)) && uLit > 0.5 ? pxInk(vec3(1.0, 0.7, 0.35), 0.6 + 1.5 * sunny) : pxInk(vec3(0.2, 0.6, 0.4), g.y < 3.0 ? 0.0 : hash3(vec3(X, x.y, 3.0)) > 0.72 ? 1.0 : 0.0);
    }
  }
  return c;
}

// the grid of blocks of the two big ones: xy the block, zw the place in it, s its size in pixels
vec4 pxGrid(vec2 x, float s) { vec2 y = x + floor(s * 0.5), b = floor(y / s); return vec4(b, y - b * s); }

// a machine made of blocks, its middle runs
vec3 machine(vec2 p, float w, float h) {
  float s = max(floor(min(w * 3.0, h * 1.5) * 0.13 + 0.5), 2.0);
  vec2 x = pxAt(p, 3.0) - vec2(0.0, floor(h * 1.5) - 2.0);
  vec4 g = pxGrid(x, s);
  vec2 b = g.xy, m = g.zw;
  vec3 c = abs(b.x) < 6.0 && b.y < 0.0 ? vec3(0.0) : stars(p); // no star between the chimneys
  float heart = length(x - vec2(0.0, 2.0 * s)) / s, warm = exp(-max(heart - 2.0, 0.0) * 0.45) * uLit;
  float run = 0.5 + 0.5 * sin(uTime * 1.4 - heart * 1.6), edge = m.x > s - 2.0 || m.y > s - 2.0 ? -1.0 : 0.0;
  c += pxInk(vec3(1.0, 0.5, 0.2), 0.55 * exp(-heart * 0.17) * uLit);
  bool body = abs(b.x) <= 6.0 && b.y >= -2.0 && b.y <= 6.0, stack = abs(abs(b.x) - 4.0) < 1.0 && b.y >= -4.0 && b.y < -2.0;
  if (body || stack) c = pxInk(vec3(0.66, 0.82, 1.0), max(abs(b.x) == 6.0 || stack ? 2.0 + edge : 1.0 + 0.7 * edge + 0.9 * warm, 0.0));
  if (body && (b.y == -2.0 || b.y == 6.0)) c = pxInk(vec3(1.0, 0.62, 0.3), 2.0 + edge);
  float in_ = sq(b - vec2(0.0, 2.0));
  if (in_ < 1.5) c = pxInk(mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.85, 0.45), run), mix(1.6, 2.2 + 0.8 * run, uLit));
  else if (in_ < 2.5) c = pxInk(vec3(1.0, 0.45, 0.15), mix(1.0, 1.2 + 0.4 * run, uLit) + edge);
  if (abs(b.x) == 4.0 && b.y == 1.0) c = pxInk(vec3(0.3, 1.0, 0.6), edge < 0.0 ? 1.2 : 2.2 + 0.6 * sin(uTime * 1.1 + b.x));
  float rise = -4.0 * s - floor(s * 0.5) - x.y; // smoke, in small blocks
  if (rise > 0.0) {
    vec2 y = floor(vec2(abs(x.x), x.y) / 2.0) * 2.0;
    float n = noise(vec3(y.x * 0.2, y.y * 0.16 + uTime * 0.7, 1.0));
    if (abs(y.x + 1.0 - 4.0 * s) < s * 0.5 + rise * 0.3 && n > 0.36) c = pxInk(vec3(0.75, 0.78, 0.9), 0.7 + 2.6 * (n - 0.36));
  }
  return c;
}

vec3 pixelsArt(int k, vec2 p, float w, float h) {
  if (k == 2) return tiles(p, w, h);
  if (k == 3) return torch(p, w, h);
  if (k == 4) return relief(p, w, h);
  if (k == 12) return lavaRoom(p, w, h);
  if (k == 13) return land(p, w, h);
  if (k == 19) return machine(p, w, h);
  return vec3(0.0);
}
`;
