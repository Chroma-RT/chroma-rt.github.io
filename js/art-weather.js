// Weather and the Stargate, in halftone dots: one scene for each card, its number is in data-art.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
export const WEATHER = `
// snow on the pines and on the ground, big flakes in front
vec3 snow(vec2 p, float w, float h) {
  vec3 c = vec3(0.07, 0.12, 0.26) * (0.3 + 0.9 * p.y / h), white = vec3(0.86, 0.94, 1.08);
  for (int i = 0; i < 5; i++) {
    float f = float(i), tall = 8.0 + 6.0 * h21(vec2(f, 4.0)), y = p.y - (h - 3.0 - tall), tier = fract(y / 3.6);
    if (y > 0.0 && abs(p.x - (f - 2.0) * 7.0 - 2.0 * h21(vec2(f, 2.0))) < 0.6 + tier * 2.0 + y * 0.17) c = tier < 0.42 ? white * 0.8 : vec3(0.05, 0.24, 0.2);
  }
  float top = p.y - (h - 2.0 - hills(p.x, 8.0, 3.0));
  if (top > 0.0) c = white * mix(1.0, 0.35, min(top * 0.2, 1.0));
  for (int i = 0; i < 2; i++) {
    float f = float(i), size = 6.0 - 1.5 * f;
    vec2 q = vec2(p.x + sin(uTime * 0.5 + p.y * 0.2 + f * 2.0) * 1.2, p.y - uTime * (1.6 - 0.5 * f)), id = floor(q / size);
    if (h21(id + f * 31.0) > 0.35 && length(q - (id + 0.2 + 0.6 * vec2(h21(id + 3.0), h21(id + 8.0))) * size) < 0.75 - 0.2 * f) c = white * (1.3 - 0.4 * f);
  }
  return c;
}

// a bolt from the cloud to the ground: it lights the land, then goes out slowly
vec3 lightning(vec2 p, float w, float h) {
  float turn = floor(uTime / 9.0), t = fract(uTime / 9.0), power = (0.55 + 0.45 * exp(-t * 4.0)) * smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.9, t);
  float ground = h - 2.0 - hills(p.x, 4.0, 4.0), d = 99.0;
  vec2 a = vec2(w * 0.12, 5.0), b, from = a;
  int turns_ = h < 22.0 ? 3 : 5; // a low card has room for three
  for (int i = 0; i < 5; i++) {
    if (i >= turns_) break;
    float f = float(i);
    b = vec2(a.x + (i % 2 == 0 ? -1.0 : 0.7) * min(2.4 + 1.6 * h21(vec2(f, turn)), h * 0.13), mix(from.y, h - 3.0, (f + 1.0) / float(turns_)));
    d = min(d, seg(p, a, b));
    if (i == 1 && turns_ == 5) d = min(d, seg(p, b, b + vec2(5.0, 4.0) * min(h / 26.0, 1.0)) + 0.35);
    a = b;
  }
  vec3 blue = vec3(0.42, 0.46, 1.0), c = vec3(0.03, 0.035, 0.09) + blue * exp(-d * 0.2) * 0.55 * power * uLit;
  if (p.y > ground) c = vec3(0.05, 0.055, 0.13) + blue * exp(-abs(p.x - a.x) * 0.13 - (p.y - ground) * 0.22) * 0.85 * power * uLit;
  else if (d < 0.4 + 0.35 * min(h / 26.0, 1.0)) c = vec3(1.5, 1.5, 1.75) * max(power, 0.12);
  float under = 4.0 + floor(n1(floor((p.x + uTime * 0.3) / 2.0) * 0.45, 3.0) * 5.0) - p.y;
  if (under > 0.0) c = vec3(0.24, 0.26, 0.42) * (0.55 + 0.12 * under) + blue * exp(-under * 0.5 - abs(p.x - from.x) * 0.12) * 0.7 * power * uLit;
  return c;
}

// the rainbow after the rain
vec3 rainbow(vec2 p, float w, float h) {
  vec3 c = vec3(0.05, 0.09, 0.17) * (0.4 + 0.8 * p.y / h);
  float R = min(h * 0.95, w * 1.25), d = R - length(p - vec2(w * 0.08, h + 1.0)), wide = R * 0.42;
  if (d > 0.0 && d < wide) c = (clamp(abs(fract(floor(d / wide * 7.0) / 7.0 * 0.9 + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * 0.85 + 0.16) * mix(0.35, 1.0, uLit);
  vec2 q = vec2(p.x + p.y * 0.25, p.y - uTime * 7.0), id = floor(q / vec2(3.0, 7.0));
  if (p.x < -w * 0.35 && h21(id) > 0.45 && abs(q.x - (id.x + 0.5) * 3.0) < 0.42 && fract(q.y / 7.0) < 0.3) c = vec3(0.4, 0.6, 0.9) * 0.6;
  float top = p.y - (h - 1.0 - hills(p.x, 12.0, 5.0));
  if (top > 0.0) c = mix(vec3(0.25, 0.7, 0.22), vec3(0.05, 0.2, 0.08), min(top * 0.35, 1.0)) * mix(0.6, 1.0, uLit);
  return c;
}

// a stargate: the chevrons light one after the other, it opens, then it starts again
vec3 stargate(vec2 p, float w, float h) {
  vec2 q = (p - vec2(0.0, h * 0.5)) / (min(w, h * 0.5) * 0.92);
  float t = mod(uTime, 16.0), r = length(q), a = atan(q.y, q.x) + 1.5708, open = smoothstep(7.5, 8.2, t) * smoothstep(16.0, 15.0, t);
  vec3 c = stars(p) + vec3(0.25, 0.55, 1.0) * exp(-max(r - 1.0, 0.0) * 5.0) * 0.4 * open * uLit;
  if (r < 0.74) {
    float wave = 0.5 + 0.5 * sin(r * 20.0 - uTime * 2.2 + 3.0 * noise(vec3(q * 3.0, uTime * 0.5)));
    c = mix(c * 0.4, mix(vec3(0.03, 0.16, 0.5), vec3(0.6, 1.0, 1.5), wave * wave * 0.9), open);
  } else if (r < 1.0) c = vec3(0.4, 0.46, 0.6) * (r < 0.85 ? 0.3 + 0.7 * step(0.5, fract((a + min(t, 7.0) * 0.7) * 2.8648)) : 1.0);
  float part_ = floor(a / 0.69813 + 0.5), n = mod(part_, 9.0), order = n < 0.5 ? 8.0 : n < 3.5 ? n - 1.0 : n < 5.5 ? n + 2.0 : n - 3.0;
  if (abs(a - part_ * 0.69813) * r < 0.1 && r > 0.84 && r < 1.1) c = order < floor(t / 0.8) && t < 15.4 ? vec3(1.9, 0.8, 0.15) : vec3(0.32, 0.13, 0.06);
  return c;
}

vec3 weatherArt(int k, vec2 p, float w, float h) {
  if (k == 8) return snow(p, w, h);
  if (k == 9) return lightning(p, w, h);
  if (k == 10) return rainbow(p, w, h);
  return stargate(p, w, h);
}
`;
