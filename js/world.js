// What is printed behind the page: two panoramas, a small scene for each card, and the neighbours in the gallery.
// One canvas stays behind the page, the page leaves windows on it.
import { Print, COMMON } from "./print.js";
import { DOTS } from "./art-dots.js";
import { PIXELS } from "./art-pixels.js";
import { WEATHER } from "./art-weather.js";
import { GAME } from "./art-game.js";
import { LABPBR } from "./art-labpbr.js";
import { SPACE } from "./art-space.js";
import { LIQUIDS } from "./art-liquids.js";

const HEAD = `
uniform vec2 uBand[3];    // the panoramas, sky, space, underground: top and height of each, in pixels from the top of the screen
uniform vec4 uCard[20];   // cards with a scene: left, top, width, height
uniform float uKind[20];  // which scene
uniform float uInk[20];   // how it is printed
uniform vec4 uPic[4];     // the neighbours in the gallery: left, top, width, height
uniform float uTile[4];   // which picture
uniform vec4 uQuiet[3];   // the words of each panorama: left, top, width, height, it is dark around them
uniform float uLit;       // 1 with ray tracing, 0 without
uniform sampler2D uAtlas; // the pictures, 4 x 4 small ones: the gallery with ray tracing, then without
`;

const SCENE = COMMON + HEAD + `
float W; // half the width of the screen, in blocks
float ink_; // how this block is printed, a scene may mix both: ink_ = PIXELS;
float n1(float x, float s) { return noise(vec3(x, s, 0.5)); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
float sq(vec2 p) { p = abs(p); return max(p.x, p.y); }

// flat below, in steps above, like the ones of the game
void cloud(inout vec3 c, vec2 p, float y, float seed, float thick, vec3 lit, vec3 shade) {
  float x = p.x + uTime * (0.25 + 0.1 * fract(seed * 0.37)) + seed * 31.0;
  float up = floor((n1(floor(x / 3.0) * 0.21, seed * 7.0) - 1.0 + thick) * 15.0);
  float d = y - p.y;
  if (up < 1.0 || d < 0.0 || d > min(up, 6.0)) return;
  float top = smoothstep(0.0, 1.0, d / min(up, 6.0));
  c = mix(shade, lit, mix(0.75, top, uLit)) * (0.88 + 0.12 * h21(floor(vec2(x, p.y))));
}

// blocks on the horizon, cut out of the light behind them
float hills(float x, float seed, float tall) { return floor(n1(floor(x / 2.0) * 0.13, seed) * tall + n1(floor(x) * 0.4, seed + 5.0) * 2.0); }

vec3 stars(vec2 p) { float s = h21(floor(p) + 40.0); return s > 0.975 ? vec3(0.7, 0.8, 1.0) * (0.5 + 0.4 * sin(uTime * (0.5 + s) + s * 900.0)) * 0.7 : vec3(0.0); }
` + DOTS + WEATHER + PIXELS + GAME + LABPBR + LIQUIDS + SPACE + `
vec3 flat_(vec3 c) { return uLit < 0.5 ? mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.5) * 0.7 : c; }

// first find what is here, then draw it once
vec4 world(vec2 at) {
  vec2 size, q;
  int card = -1, picture = -1;
  for (int i = 0; i < 20; i++) {
    if (uCard[i].z < 1.0) break;
    q = at - uCard[i].xy;
    if (q.x >= 0.0 && q.y >= 0.0 && q.x <= uCard[i].z && q.y <= uCard[i].w) { card = i; break; }
  }
  for (int i = 0; i < 4; i++) {
    if (uPic[i].z < 1.0) break;
    q = (at - uPic[i].xy) / uPic[i].zw;
    if (q.x >= 0.0 && q.y >= 0.0 && q.x <= 1.0 && q.y <= 1.0) { picture = i; break; }
  }
  vec3 c = vec3(0.0);
  float ink = PIXELS;
  if (picture >= 0) {
    float tile = uTile[picture];
    vec3 t = textureLod(uAtlas, (vec2(mod(tile, 4.0), floor(tile / 4.0)) + clamp((at - uPic[picture].xy) / uPic[picture].zw, 0.01, 0.99)) / 4.0, 0.0).rgb;
    c = t * t * 0.9;
    ink = DOTS;
  } else if (card >= 0) {
    size = uCard[card].zw / (uUnit * 3.0);
    vec2 p = (at - uCard[card].xy) / (uUnit * 3.0) - vec2(size.x * 0.5, 0.0);
    int k = int(uKind[card]);
    ink = ink_ = uInk[card];
    float w = size.x * 0.5, h = size.y;
    c = flat_(k == 28 ? liquids(p, w, h) : k > 21 ? labpbrArt(k, p, w, h) : (k > 7 && k < 11) || k == 21 ? weatherArt(k, p, w, h) : k > 13 && k < 18 ? gameArt(k, p, w, h) : ink == DOTS ? dotsArt(k, p, w, h) : pixelsArt(k, p, w, h));
    ink = ink_;
    c *= smoothstep(0.3, 2.4, size.x * 0.5 - abs(p.x)) * smoothstep(0.3, 2.4, min(p.y, size.y - p.y)); // it goes out before the edges of the card
  } else {
    int band = -1;
    for (int i = 0; i < 3; i++) if (at.y >= uBand[i].x && at.y <= uBand[i].x + uBand[i].y) { band = i; break; }
    if (band < 0) return vec4(0.0, 0.0, 0.0, PIXELS);
    vec4 words = uQuiet[band];
    float unit = uUnit * 6.0, h = uBand[band].y / unit;
    W = 0.5 * uRes.x / unit;
    vec2 p = vec2(at.x / unit - W, (at.y - uBand[band].x) / unit);
    float free = min(h, (words.y - uBand[band].x) / unit + 1.0); // what the words leave
    ink_ = band == 2 ? PIXELS : DOTS;
    c = flat_(band == 0 ? sky(p, h, free) : band == 1 ? space(p, h, free) : under(p, h)) * smoothstep(0.0, min(4.0, h * 0.12), p.y) * smoothstep(0.0, min(4.0, h * 0.12), h - p.y);
    c *= smoothstep(3.0, 34.0, length(max(max(words.xy - at, at - words.xy - words.zw), 0.0)) / uUnit);
    ink = ink_;
  }
  return vec4(c, ink);
}
void main() {
  vec4 c = world((floor(gl_FragCoord.xy) + vec2(0.5, uShift.y + 0.5)) * uUnit - vec2(0.0, uShift.x));
  outColor = vec4(sqrt(max(c.rgb, 0.0) * uStore), c.a);
}`;

export class World extends Print {
  constructor(canvas) { super(canvas, SCENE); }

  async build() {
    await super.build();
    this.atlas = this.gl.createTexture();
    this.fill();
    return this;
  }

  // the pictures of the gallery in one small file, in its order
  async load(url) {
    this.image = await createImageBitmap(await (await fetch(url)).blob());
    if (this.ready) this.fill();
  }

  fill() {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    if (this.image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.wrap(gl.LINEAR);
  }

  // everything in CSS pixels from the top left of the screen
  draw({ time, lit, scroll, bands, cards, kinds, inks, pictures, tiles, quiet }) {
    const slip = scroll * this.dpr - Math.round(scroll * this.dpr); // the print moves by whole pixels, so what is on it does too
    const px = (list, n, tops = 4) => { const a = new Float32Array(n); list.slice(0, n).forEach((v, i) => (a[i] = v * this.dpr + (i % tops === (tops === 4 ? 1 : 0) ? slip : 0))); return a; };
    const plain = (list, n) => { const a = new Float32Array(n); a.set(list.slice(0, n)); return a; };
    this.paint({ uTime: time, uLit: lit, uBand: ["2fv", px(bands, 6, 2)], uCard: ["4fv", px(cards, 80)], uKind: ["1fv", plain(kinds, 20)], uInk: ["1fv", plain(inks, 20)],
      uPic: ["4fv", px(pictures, 16)], uTile: ["1fv", plain(tiles, 4)], uQuiet: ["4fv", px(quiet, 12)] }, { uAtlas: this.atlas }, scroll);
  }
}
