// Oil, for What's Next: one block of it as in the game, black and shiny, its thin threads running down, on a grey floor where it spreads, with a light behind it.
// p starts at the top middle and goes down, w is half the width, h the height, in units of 3 blocks (12 px).
export const LIQUIDS = `
// thin threads that run along a face: across is their line, along the way they go
float oilThread(float across, float along, float speed, float seed) {
  float r = hash3(vec3(across, seed, 1.0)), s = hash3(vec3(across, seed, 5.0)), run = fract(along / (18.0 + 14.0 * r) - uTime * speed * (0.6 + 0.8 * s) + s * 9.0);
  return r > 0.56 && run < 0.4 ? (run > 0.12 && run < 0.24 ? 2.0 : 1.0) : 0.0;
}

vec3 liquids(vec2 p, float w, float h) {
  vec2 x = pxAt(p, 3.0);
  float S = clamp(floor(h * 0.54) * 2.0, 12.0, 24.0), foot = floor(h * 3.0) - 11.0; // half the width of the block, and where its lower corner stands
  float side = x.x < 0.0 ? -x.x - 1.0 : x.x, step_ = floor(side * 0.5), low = foot - step_, top = low - S, roof = foot - S * 2.0 + step_; // the front edges of the block, below and above, and the back edges of its top
  float shade = -1.0;
  vec3 hue = vec3(0.7, 0.68, 0.95);
  // the floor, and the oil that spreads on it in steps
  float mid = foot - S * 0.5, away = side * 0.5 + abs(x.y + 0.5 - mid);
  if (away < S * 0.5 + 9.0) {
    vec2 tile = floor(vec2(x.y - mid + side * 0.5, x.y - mid - side * 0.5) / 4.0 + 20.0);
    float reach = S * 0.5 + 3.0 + floor(3.0 * noise(vec3(floor(x.x / 5.0) * 0.8, x.y > mid ? 1.0 : 4.0, uTime * 0.06)));
    hue = vec3(0.6, 0.72, 0.9);
    shade = away < reach ? (away > reach - 1.0 && x.y > mid ? 2.0 : 0.0) : hash3(vec3(tile, 2.0)) > 0.7 ? 1.5 : 1.0;
    if (away < reach) hue = vec3(0.7, 0.68, 0.95);
  }
  if (side < S && x.y >= roof && x.y < low) {
    hue = vec3(0.7, 0.68, 0.95);
    if (x.y == top || x.y == roof) shade = 3.0; // the edge of the top
    else if (x.y > top) { // its two sides
      shade = x.x < 0.0 ? oilThread(x.x, x.y - top, 0.09, 3.0) : min(oilThread(x.x, x.y - top, 0.09, 3.0), 1.0);
      if (x.x > -S + 2.0 && x.x < -S + 6.0) shade = x.x > -S + 4.0 ? 1.0 : 2.0; // the light on its left
      if (side < 1.0) shade = 1.0;
    } else { // its top, with the light of the sky lying on it
      float deep = x.y + 0.5 - (foot - S * 2.0), i = deep + (x.x + 0.5) * 0.5, j = deep - (x.x + 0.5) * 0.5; // along its two edges, 0 to S
      shade = min(oilThread(floor(j), i, 0.02, 8.0), 1.0);
      if (i > S * 0.16 && i < S * 0.84) shade = j > S * 0.2 && j < S * 0.36 ? 3.0 : j > S * 0.44 && j < S * 0.52 ? 2.0 : shade;
    }
  }
  if (shade < 0.0) { // a soft light behind it, so that its black stands out
    ink_ = DOTS;
    return vec3(0.42, 0.34, 1.0) * exp(-max(length(vec2(x.x + 0.5, (x.y - foot + S) * 1.15)) - S * 0.7, 0.0) * 0.075) * 0.42 * uLit;
  }
  return pxInk(hue, uLit > 0.5 ? shade : min(shade, 1.0) * 0.7);
}
`;
