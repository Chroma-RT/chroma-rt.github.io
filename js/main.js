import { Ring } from "./ring.js";
import { World } from "./world.js";

const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const part = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const INK = { dots: 0, pixels: 1 }; // how a scene is printed, see js/print.js
const visible = (r) => r.bottom > 0 && r.top < innerHeight;

// ---- the gallery: a strip that turns, only the picture in the middle is sharp ----
const reel = $("#reel"), items = all(".item"), said = $("#said"), count = $("#count");
let world = null, dirty = true, lit = true, goal = 0, pos = 0, shown = items[0];
const wrap = (d) => ((d % items.length) + items.length * 1.5) % items.length - items.length / 2;
const step = () => reel.offsetWidth + (innerWidth < 820 ? 14 : 28);
function go(k) {
  goal = k;
  const n = ((Math.round(goal) % items.length) + items.length) % items.length, { name, text } = items[n].dataset;
  shown = items[n];
  said.querySelector("b").textContent = name;
  said.querySelector("span").textContent = text;
  count.textContent = `${n + 1} / ${items.length}`;
  if (calm) pos = goal;
  turn();
}
function turn() {
  dirty = true;
  items.forEach((item, i) => {
    const d = wrap(i - pos), far = Math.abs(d);
    item.style.transform = `translateX(${d * step()}px)`;
    item.style.visibility = far < 1.9 ? "" : "hidden";
    item.style.zIndex = far < 0.5 ? 1 : 0;
    item.classList.toggle("middle", far < 0.5);
    item.firstElementChild.style.opacity = clamp(1.12 - far * 1.25, root.classList.contains("world") ? 0 : 0.25);
    if (far < 2.6) item.firstElementChild.loading = "eager";
  });
}
$("#prev").onclick = () => go(Math.round(goal) - 1);
$("#next-picture").onclick = () => go(Math.round(goal) + 1);
reel.onkeydown = (e) => {
  if (e.key === "Enter") { e.preventDefault(); enlarge(shown.firstElementChild, shown.dataset.name); }
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  e.preventDefault();
  go(Math.round(goal) + (e.key === "ArrowRight" ? 1 : -1));
};
let grab = null, still = false;
reel.onpointerdown = (e) => { if (e.button === 0) { grab = { x: e.clientX, from: goal, pos }; reel.setPointerCapture(e.pointerId); } };
reel.onpointermove = (e) => { if (grab) { goal = pos = grab.pos - (e.clientX - grab.x) / step(); turn(); } };
reel.onpointercancel = () => { if (grab) { const { from } = grab; grab = null; go(from); } }; // the finger scrolls the page
reel.onpointerup = (e) => {
  if (!grab) return;
  const moved = e.clientX - grab.x, r = reel.getBoundingClientRect(), from = grab.from;
  grab = null;
  still = Math.abs(moved) < 6;
  if (Math.abs(moved) > 40) go(from - Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved) / step())));
  else go(from + (e.clientX > r.right ? 1 : e.clientX < r.left ? -1 : 0)); // a click on a neighbour brings it
};

// ---- a click on a picture opens it in large, another click closes it ----
const large = $("#large"), big = large.querySelector("img");
function enlarge(img, name) {
  big.src = img.src;
  big.alt = large.querySelector("p b").textContent = name;
  large.showModal();
}
large.onclick = (e) => { if (!e.target.closest(".switch")) large.close(); };
reel.onclick = (e) => { // not in pointerup: the click of a finger comes after it, and would close the picture
  const r = reel.getBoundingClientRect();
  if (still && e.clientX >= r.left && e.clientX <= r.right) enlarge(shown.firstElementChild, shown.dataset.name);
};
for (const pic of all(".pic")) {
  const name = pic.parentElement.querySelector("h3").textContent;
  pic.tabIndex = 0;
  pic.setAttribute("role", "button");
  pic.setAttribute("aria-label", `Enlarge ${name}`);
  pic.onclick = () => enlarge(pic, name);
  pic.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enlarge(pic, name); } };
}

// ---- F8: ray tracing on and off on the whole page ----
const switches = all(".switch"), pairs = all("img[data-pair]");
function flip() {
  lit = !lit;
  root.classList.toggle("unlit", !lit);
  for (const b of switches) {
    b.setAttribute("aria-pressed", lit);
    b.querySelector("b").textContent = lit ? "On" : "Off";
  }
  for (const i of pairs) i.src = i.src.replace(/-(on|off)\./, lit ? "-on." : "-off."); // a plain cut, like in game
  dirty = true;
}
switches.forEach((b) => (b.onclick = flip));
addEventListener("keydown", (e) => {
  if (e.key !== "F8") return;
  e.preventDefault();
  if (!e.repeat) flip();
});
// the other version of a picture is fetched once the picture is there, so the switch cuts at once
const twins = new Map();
pairs.forEach((i) => {
  const get = () => {
    const src = i.src.replace(/-(on|off)\./, (m, s) => (s === "on" ? "-off." : "-on."));
    if (!twins.has(src)) twins.set(src, Object.assign(new Image(), { src }));
  };
  if (i.complete && i.naturalWidth) get(); else i.addEventListener("load", get, { once: true });
});

// ---- top bar ----
const bar = $("#bar"), menu = $("#menu"), links = all("#links a[href^='#']"), targets = links.map((a) => $(a.hash));
const shut = () => menu.setAttribute("aria-expanded", "false");
const opened = () => menu.getAttribute("aria-expanded") === "true";
menu.onclick = () => {
  menu.setAttribute("aria-expanded", !opened());
  if (opened()) links[0].focus({ preventScroll: true });
};
addEventListener("click", (e) => { if (!menu.contains(e.target)) shut(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && opened()) { shut(); menu.focus(); } });
let here;
function place() {
  bar.classList.toggle("past", scrollY > 8);
  let link;
  targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= innerHeight * 0.4) link = links[i]; });
  if (scrollY + innerHeight > root.scrollHeight - 4) link = links.at(-1);
  if (link === here) return;
  here?.removeAttribute("aria-current");
  link?.setAttribute("aria-current", "location");
  here = link;
}
addEventListener("scroll", place, { passive: true });
addEventListener("resize", () => { turn(); place(); });
new ResizeObserver(() => (dirty = true)).observe(document.body); // the install section fills up, older versions open

// ---- a mouse wheel never leaves the page between two sections ----
// Each section has a stop, its top just below the bar (scroll-margin-top moves it). The page is free inside a section taller than the window.
const parts = all("main > section"), BAR = 68;
let from = null;
function stops() {
  const high = innerHeight - BAR, foot = root.scrollHeight - innerHeight;
  return parts.map((part, i) => {
    const r = part.getBoundingClientRect(), at = i ? r.top + scrollY - BAR - parseFloat(getComputedStyle(part).scrollMarginTop) : 0;
    return [Math.min(at, foot), Math.min(Math.max(at, r.bottom + scrollY - BAR - high), foot)].map(Math.round);
  });
}
function settle() {
  const y = Math.round(scrollY), start = from, list = stops();
  from = null;
  if (start === null || Math.abs(y - start) < 40) return;
  let to = null;
  for (const [i, [top, end]] of list.entries()) {
    if (y >= top && y <= end) { // in a tall section: only its first lines, when we come from above
      if (start < top - 4 && y - top < 200) to = top;
      break;
    }
    const next = list[i + 1];
    if (!next || y >= next[0]) continue;
    // between two sections: the nearest one, but never the one we are leaving
    to = start <= end + 4 && y > start ? next[0] : start >= next[0] - 4 && y < start ? end : y - end < next[0] - y ? end : next[0];
    break;
  }
  if (to !== null && Math.abs(to - y) > 2) scrollTo({ top: to, behavior: "smooth" });
}
if (!calm) addEventListener("wheel", (e) => {
  if (large.open || e.ctrlKey || innerWidth <= 1140 || (e.deltaMode === 0 && Math.abs(e.deltaY) < 60)) return; // a touchpad stays free
  from ??= scrollY;
}, { passive: true });
addEventListener("scroll", () => {
  if (from === null) return;
  clearTimeout(settle.timer);
  settle.timer = setTimeout(settle, 130);
}, { passive: true });

// ---- the ring, and the world printed behind the page ----
// the box around some words, from the corner of a canvas
function box(nodes, canvas) {
  const o = canvas.getBoundingClientRect(), r = nodes.map((n) => n.getBoundingClientRect());
  const x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top));
  return [x - o.left, y - o.top, Math.max(...r.map((b) => b.right)) - x, Math.max(...r.map((b) => b.bottom)) - y];
}
const hero = $("#hero"), title = $("#title"), end = $("#discord");
const canvas = $("#world"), bands = ["sky", "space", "lava"].map((n) => $(`[data-band=${n}]`)), arts = all("[data-art]");
const ringCanvas = $("#ring"), lastCanvas = $("#last"), titleWords = [...title.children], endWords = [...end.querySelector(".wrap").children];
let ring = null, last = null, seen = -1, drawn = 0, inked = 0;
const PACE = 32; // ms between two pictures of what only lives slowly
const born = performance.now();

function drawWorld(time, now) {
  if (scrollY === seen && !dirty && (calm || now - drawn < PACE)) return;
  const boxes = bands.map((b) => b.getBoundingClientRect()), cards = [], kinds = [], inks = [], pictures = [], tiles = [], quiet = [];
  const r = reel.getBoundingClientRect();
  if (visible(r)) {
    items.forEach((item, i) => {
      const d = wrap(i - pos);
      if (Math.abs(d) < 0.1 || Math.abs(d) > 1.9) return;
      pictures.push(r.left + d * step(), r.top, r.width, r.height);
      tiles.push(i + (lit ? 0 : 8));
    });
  }
  for (const card of arts) {
    const r = card.getBoundingClientRect();
    if (!visible(r)) continue;
    cards.push(r.left, r.top, r.width, card.lastElementChild.getBoundingClientRect().top - r.top - 4);
    kinds.push(+card.dataset.art);
    inks.push(INK[card.dataset.ink]);
  }
  const show = cards.length || pictures.length || boxes.some(visible);
  canvas.style.visibility = show ? "visible" : "hidden";
  drawn = now;
  seen = scrollY;
  if (!show) return;
  dirty = false;
  bands.forEach((band, i) => { // dark behind the words of a panorama, from the left edge to its foot
    const [, y, w] = box([...band.firstElementChild.children], band);
    quiet.push(-400, boxes[i].top + y, 400 + boxes[i].width / 2 - band.firstElementChild.offsetWidth / 2 + w, boxes[i].height - y);
  });
  world.resize();
  world.draw({ time, lit: +lit, scroll: scrollY, cards, kinds, inks, pictures, tiles, quiet, bands: boxes.flatMap((b) => (visible(b) ? [b.top, b.height] : [-9e4, 1])) });
}

function frame(now) {
  requestAnimationFrame(frame);
  const seconds = (now - born) / 1000 + 4, time = calm ? 41 : seconds % 3600; // it starts again each hour, large numbers are not exact enough
  if (!grab && Math.abs(goal - pos) > 0.0005) { pos = Math.abs(goal - pos) < 0.002 ? goal : pos + (goal - pos) * 0.16; turn(); }
  if (world?.ready) drawWorld(time, now);
  if (now - inked < PACE) return; // the rings move with the page, they don't need more
  inked = now;
  if (ring?.ready && visible(hero.getBoundingClientRect())) {
    ring.resize();
    ring.draw({ time, form: calm ? 1 : ease(clamp((seconds - 4) / 2.2)), words: box(titleWords, ringCanvas) });
  }
  const b = end.getBoundingClientRect();
  if (last?.ready && visible(b)) {
    last.resize();
    last.draw({ time: time + 60, form: calm ? 1 : ease(part(innerHeight - b.top, innerHeight * 0.15, innerHeight * 0.95)), words: box(endWords, lastCanvas) });
  }
}

async function start() {
  turn();
  place();
  try {
    ring = await new Ring(ringCanvas).build();
    ring.onstate = (ok) => root.classList.toggle("nogl", !ok);
    await new Promise(requestAnimationFrame); // the first screen is there before the rest is made
    const w = await new World(canvas).build();
    const state = (ok) => { root.classList.toggle("world", ok); canvas.style.visibility = ok ? "" : "hidden"; seen = -1; turn(); };
    w.onstate = state;
    world = w;
    state(true);
    w.load("assets/img/small.webp").then(() => (dirty = true)).catch(console.warn);
    last = await new Ring(lastCanvas).build();
  } catch (e) {
    console.warn(e);
    if (!ring?.ready) root.classList.add("nogl");
    if (!world) canvas.style.visibility = "hidden";
  }
}
start().catch(console.error);
requestAnimationFrame(frame);
