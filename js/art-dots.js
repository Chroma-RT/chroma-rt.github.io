// Light and sky, in halftone dots: one scene for each card, its number is in data-art.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
export const DOTS = `
float mountain(float x) { return floor(3.6 + 2.6 * sin(x * 0.52 + 2.4) + 1.6 * sin(x * 1.13)); } // in steps
// the panorama above the features, W is half the width of the screen, h the height, in units of 6 blocks (24 px)
// free: how high it is above the words, the sun and the moon stay there
vec3 sky(vec2 p, float h, float free) {
  // evening on the left, night on the right
  float s = p.x / W, night = smoothstep(-0.25, 0.42, s), up = 1.0 - p.y / h;
  vec3 c = mix(vec3(0.42, 0.15, 0.05), vec3(0.09, 0.04, 0.15), smoothstep(0.1, 0.75, up)) * (1.0 - night);
  c *= 0.35 + 0.65 * noise(vec3(p.x * 0.03, p.y * 0.3, uTime * 0.03));
  float st = h21(floor(p * 1.5));
  if (st > 0.984) c += night * vec3(0.75, 0.88, 1.0) * (0.55 + 0.45 * sin(uTime * (0.6 + st) + st * 900.0)) * 0.75;
  vec2 q = p - vec2(-W * 0.58, min(h * 0.58, free - 3.0));
  c += vec3(1.0, 0.45, 0.15) * exp(-length(q) * 0.1) * 0.7 * uLit;
  if (sq(q) < 2.6) c = vec3(1.8, 1.35, 0.65);
  c += night * vec3(0.05, 0.085, 0.2) * (0.35 + p.y / h);
  // the moon alone in the middle of the sky, on a narrow screen on its right
  q = p - vec2(W > 14.0 ? W * 0.17 : W - 4.0, min(5.2, free - 4.0));
  c += vec3(0.4, 0.55, 0.85) * exp(-length(q) * 0.2) * 0.3 * uLit;
  if (sq(q) < 3.0) c = vec3(0.86, 0.93, 1.05) * (h21(floor(q / 1.5 + 30.0)) > 0.72 ? 0.3 : 1.1);
  // the northern lights: a curtain of rays on the right, above the hills
  float edge = 8.6 + 1.1 * sin(p.x * 0.33 + uTime * 0.1) + 0.5 * sin(p.x * 0.9 - uTime * 0.07), d = edge - p.y;
  float ray = noise(vec3(p.x * 1.3, 1.0, uTime * 0.16)), on = smoothstep(0.38, 0.6, s) * mix(0.35, 1.0, uLit) * step(14.0, W);
  if (d > 0.0) c += mix(vec3(0.16, 1.0, 0.5), vec3(0.4, 0.2, 0.95), smoothstep(0.5, 5.5, d)) * (0.15 + 1.1 * ray * ray) * exp(-d * mix(0.55, 0.16, ray)) * on;
  vec3 lit = mix(vec3(0.95, 0.6, 0.4), vec3(0.13, 0.16, 0.27), night), shade = mix(vec3(0.24, 0.12, 0.17), vec3(0.03, 0.04, 0.08), night);
  if (sq(q) > 3.4) cloud(c, p, h * 0.24, 1.0, 0.6, lit, shade);
  if (s < 0.1) cloud(c, p, h * 0.5, 2.0, 0.5, lit, shade);
  // hills in steps of blocks, black, with the light of the sky on their edge
  float at = floor(p.x / 1.5), tall = mountain(at), left = mountain(at - 1.0), right = mountain(at + 1.0);
  float land = p.y - (h - 2.5 - tall), side = p.x - at * 1.5;
  if (land > 0.0) c = land < 0.55 || (side < 0.4 && land < tall - left) || (side > 1.1 && land < tall - right) ? mix(vec3(0.5, 0.2, 0.08), vec3(0.12, 0.26, 0.42), night) * mix(0.4, 1.0, uLit) : vec3(0.0);
  return c;
}

// light goes on in the colour of the wall: white to the red blocks, then red down to the floor
vec3 bounce(vec2 p, float w, float h) {
  float ground = h - 5.0, wall = floor(w * 0.38);
  vec2 from = vec2(-w * 0.95, -2.0), hit = vec2(wall, h * 0.36 + 1.6 * sin(uTime * 0.25)), down = vec2(-w * 0.22 + 2.4 * sin(uTime * 0.25), ground);
  vec3 c = vec3(0.0);
  if (p.x > wall) {
    vec2 q = vec2(p.x - wall, p.y - ground), b = floor(q / 4.0), m = q - b * 4.0;
    float edge = max(step(3.2, m.x), step(3.2, m.y));
    c = vec3(0.85, 0.13, 0.08) * (0.75 + 0.4 * h21(b + 11.0)) * (1.0 - 0.93 * edge) * mix(0.45, 0.1 + 1.6 * exp(-length(p - hit) * 0.13), uLit);
  } else if (p.y > ground) {
    float x = p.x - wall, m = mod(x, 4.0), top = p.y < ground + 1.0 ? 1.0 : m > 3.2 ? 0.05 : 0.55;
    float red = exp(x * 0.1) * 0.6 + exp(-abs(p.x - down.x) * 0.2) * 1.1;
    c = mix(vec3(0.2, 0.22, 0.25), vec3(0.07, 0.075, 0.09) + vec3(1.0, 0.16, 0.08) * red, uLit) * top;
  } else {
    float d = seg(p, from, hit), e = seg(p, hit, down);
    c = vec3(1.0, 0.8, 0.55) * exp(-d * 0.5) * 0.16 * uLit + vec3(1.0, 0.18, 0.09) * (exp(-e * 0.28) * 0.3 + smoothstep(1.1, 0.3, e) * 0.8) * uLit;
    c = mix(c, vec3(1.5, 1.35, 1.05) * mix(0.3, 1.0, uLit), smoothstep(1.1, 0.4, d));
  }
  return c;
}

// stained glass
vec3 glass(vec2 p, float w, float h) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float x = (float(i) - 1.9) * 7.0, slide = max(p.y - h * 0.42, 0.0) * 0.75;
    vec3 n = i == 0 ? vec3(1.0, 0.25, 0.4) : i == 1 ? vec3(1.0, 0.72, 0.2) : i == 2 ? vec3(0.2, 0.8, 0.95) : vec3(0.65, 0.35, 1.0);
    if (abs(p.x - x) < 3.0 && p.y < h * 0.42) c = abs(p.x - x) > 2.3 || p.y < 0.8 ? vec3(0.3) : n * (0.75 + 0.35 * noise(vec3(p * 0.5, uTime * 0.4)));
    if (p.y >= h * 0.42) c += n * smoothstep(3.6, 2.2, abs(p.x - x - slide)) * 0.55 * exp(-(p.y - h * 0.42) * 0.05) * uLit;
  }
  return c;
}

// the square moon, its light on hills made of blocks
float nightHill(float x, float w, float near) { // how high they are, in steps
  float i = floor(x / 4.0), s = (i + 0.5) * 4.0 / w;
  return near > 0.5 ? 3.0 + 2.0 * floor(4.6 * smoothstep(0.15, -0.9, s) + 1.7 * smoothstep(0.4, 0.9, s) + 0.7 * h21(vec2(i, 3.0))) : 5.0 + floor(5.0 * n1(floor(x / 2.0) * 0.23, 12.0));
}
vec3 night(vec2 p, float w, float h) {
  vec2 at = vec2(w * 0.3, h * 0.34), q = p - at;
  float d = length(q), up = h - p.y, moon = exp(-d * 0.09) * uLit, way = p.x < at.x ? 1.0 : -1.0; // way: the side that sees the moon
  vec3 c = (stars(p) + stars(p + 57.0)) * step(6.5, sq(q)) + vec3(0.3, 0.45, 0.95) * (0.05 + moon * 0.5);
  if (sq(q) < 4.5) c = vec3(0.86, 0.93, 1.05) * (h21(floor(q / 1.5 + 30.0)) > 0.72 ? 0.3 : 1.15);
  for (int i = 0; i < 2; i++) {
    float near = float(i), top = nightHill(p.x, w, near);
    if (up > top) continue;
    float lit = up > top - 1.0 || up > nightHill(p.x + way, w, near) ? 1.0 : 0.0;
    c = vec3(0.4, 0.55, 1.0) * (near > 0.5 ? mix(0.14 * moon * exp((up - top) * 0.3), 0.09 + 1.6 * moon, lit) : 0.03 + (0.08 + lit * 0.3) * moon);
  }
  return c;
}

// northern lights
vec3 aurora(vec2 p, float w, float h) {
  vec3 c = vec3(0.0);
  float d;
  c = stars(p);
  d = h * 0.72 + 2.2 * sin(p.x * 0.16 + uTime * 0.2) + 1.2 * sin(p.x * 0.37 - uTime * 0.13) - p.y;
  if (d > 0.0) c += mix(vec3(0.2, 1.0, 0.6), vec3(0.45, 0.25, 0.95), smoothstep(0.0, 11.0, d)) * (0.3 + 0.7 * noise(vec3(p.x * 0.6, d * 0.03, uTime * 0.35))) * exp(-d * 0.15) * mix(0.35, 0.95, uLit);
  if (p.y > h - hills(p.x, 6.0, 5.0)) c = vec3(0.012, 0.05, 0.045);
  return c;
}

// a tree of the game, the wind takes its leaves, two fireflies over the grass. The card may be tall
vec3 leaves(vec2 p, float w, float h) {
  float ground = h - 3.0, side = p.x - floor(w * 0.08) - 0.5, B = h > 22.0 ? 4.0 : 3.0, rows = B; // a block, and a taller tree in a tall card
  float crown = clamp(ground - 1.0, B * rows + 4.0, B * rows + B * 2.0);
  vec3 c = vec3(0.0);
  vec2 q = vec2(side + B * 0.5, p.y - ground + crown), b = floor(q / B), m = q - b * B;
  if (abs(side) < B * 0.5 && b.y >= rows && p.y < ground) c = vec3(0.5, 0.27, 0.11) * (side < 0.0 ? 0.7 : 0.25);
  if (b.y >= 0.0 && b.y < rows && abs(b.x) < (b.y < rows - 2.0 ? 1.5 : 2.5)) {
    float sun = clamp(0.8 - 0.13 * (b.x + 2.0) - 0.14 * b.y + 0.2 * h21(b), 0.1, 1.0) * (max(m.x, m.y) > B - 1.0 ? 0.3 : 1.0);
    c = vec3(0.45, 0.95, 0.2) * mix(0.3, sun, uLit);
  }
  float blade = 2.4 * pow(h21(vec2(floor(p.x + 0.35 * sin(uTime * 0.9 + p.x * 0.25) * (ground - p.y)), 4.0)), 2.0);
  if (p.y > ground - blade) c = vec3(0.3, 0.62, 0.14) * (p.y > ground + 1.0 ? 0.15 : p.y > ground ? 0.6 : 0.9) * mix(0.7, 1.0, uLit);
  for (int i = 0; i < 5; i++) {
    float f = float(i), way = fract(uTime * 0.05 + f * 0.23);
    vec2 at = vec2(side - 1.0 - 5.0 * h21(vec2(f, 2.0)) - way * 13.0 - sin(uTime * 0.8 + f * 2.0), p.y - ground + (crown - 4.0) * (1.0 - way) - 0.8 * sin(uTime * 1.1 + f * 3.0));
    c = mix(c, vec3(0.95, 0.5, 0.1), exp(-dot(at, at) * 1.8) * smoothstep(0.0, 0.1, way) * smoothstep(1.0, 0.85, way));
  }
  for (int i = 0; i < 2; i++) {
    float f = float(i);
    vec2 at = vec2(p.x + w * (0.72 - f * 0.22) - 1.5 * sin(uTime * 0.21 + f * 2.0), p.y - ground + 6.5 - f * 3.5 - 1.0 * sin(uTime * 0.33 + f));
    float d = length(at), on = 0.6 + 0.4 * sin(uTime * 0.7 + f * 2.5);
    c += (vec3(1.5, 1.45, 0.5) * exp(-d * d * 2.0) + vec3(0.6, 0.65, 0.12) * exp(-d * 0.75) * 0.6 * uLit) * on;
  }
  return c;
}

// a planet with its ring
vec3 planet(vec2 p, float w, float h) {
  vec3 c = stars(p);
  float R = min(w, h * 0.5) * 0.98;
  vec2 q = (p - vec2(0.0, h * 0.5)) / R;
  vec2 e = vec2(q.x * 0.94 - q.y * 0.34, q.x * 0.34 + q.y * 0.94);
  float r = length(q), ring = length(e * vec2(0.86, 3.2)), on = step(0.86, ring) * step(ring, 1.24) * (abs(ring - 1.02) < 0.03 ? 0.15 : 1.0);
  c += vec3(0.25, 0.45, 0.9) * exp(-max(r - 0.72, 0.0) * 7.0) * 0.2;
  if (on > 0.0 && e.y < 0.0) c = vec3(0.75, 0.6, 0.42) * on * 0.5;
  if (r < 0.74) {
    float light = clamp(dot(vec3(q / 0.74, sqrt(max(1.0 - r * r / 0.548, 0.0))), vec3(-0.55, -0.5, 0.67)), 0.0, 1.0);
    c = mix(vec3(0.14, 0.38, 0.85), vec3(0.6, 0.9, 0.82), smoothstep(0.5, 0.6, noise(vec3(e.x * 4.0 + uTime * 0.15, e.y * 8.0, 2.0)))) * (0.04 + light * 1.2);
  }
  if (on > 0.0 && e.y >= 0.0) c = vec3(1.0, 0.8, 0.55) * on * 0.85;
  return c;
}

vec3 dotsArt(int k, vec2 p, float w, float h) {
  if (k == 0) return bounce(p, w, h);
  if (k == 1) return glass(p, w, h);
  if (k == 5) return night(p, w, h);
  if (k == 6) return aurora(p, w, h);
  if (k == 11) return leaves(p, w, h);
  if (k == 18) return planet(p, w, h);
  return vec3(0.0);
}
`;
