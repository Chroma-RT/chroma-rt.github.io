import { Ring } from "./ring.js";
import { Shot } from "./shot.js";

const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const part = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// how far a tall section with a sticky stage was scrolled, 0..1
const through = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(r.height - innerHeight, 1)); };
const visible = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

// ---- on / off ----
const slider = $("#slider"), range = slider.querySelector("input");
let moving = 0;
const place = (v) => { range.value = v; slider.style.setProperty("--at", v + "%"); };
range.oninput = () => { moving++; place(+range.value); };
function slide(to) {
  const from = +range.value, start = performance.now(), mine = ++moving;
  const step = (now) => {
    if (mine !== moving) return;
    const t = calm ? 1 : clamp((now - start) / 450);
    place(from + (to - from) * ease(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
addEventListener("keydown", (e) => {
  if (e.key !== "F8" || e.repeat) return;
  e.preventDefault();
  const r = menu.getBoundingClientRect();
  if (r.top < innerHeight / 2 && r.bottom > innerHeight / 2) return flip();
  if (!visible(slider)) slider.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  slide(+range.value > 50 ? 0 : 100);
});
const places = all("#places button"), [imgOn, imgOff] = [slider.querySelector(".on"), slider.querySelector(".off")];
places.forEach((b) => b.onclick = async () => {
  places.forEach((o) => o.setAttribute("aria-pressed", o === b));
  const [on, off] = await Promise.all(["on", "off"].map((s) => picture(`assets/img/${b.dataset.place}-${s}.webp`)));
  if (b.getAttribute("aria-pressed") !== "true") return; // another one was clicked meanwhile
  imgOn.src = on.src;
  imgOff.src = off.src;
  place(100);
  slide(50);
});

// ---- the menu: scrolling opens one section after the other ----
const menu = $("#menu"), rows = all("#rows .row button");
const shots = ["storage", "hub", "night", "lake", "reactor"], toggle = $("#switch");
let current = -1, shot = null, lit = true;
const showShot = (cut) => shot?.show(`assets/img/${shots[current]}-${lit ? "on" : "off"}.webp`, cut);
function flip() {
  lit = !lit;
  toggle.setAttribute("aria-pressed", lit);
  toggle.querySelector("i").textContent = lit ? "On" : "Off";
  showShot(true); // a plain cut, like in game
}
toggle.onclick = flip;
function open(i) {
  if (i === current) return;
  current = i;
  rows.forEach((b, j) => b.setAttribute("aria-expanded", j === i));
  showShot();
  for (const n of [shots[i], shots[i + 1]]) if (n) for (const s of ["on", "off"]) shot?.load(`assets/img/${n}-${s}.webp`);
}
rows.forEach((b, i) => b.onclick = () => {
  const top = menu.getBoundingClientRect().top + scrollY, room = menu.offsetHeight - innerHeight;
  scrollTo({ top: top + room * (i + 0.5) / rows.length, behavior: calm ? "auto" : "smooth" });
});

// ---- the ring ----
const hero = $("#hero"), title = $("#title"), hint = $("#hint"), caption = $("#caption"), bar = $(".bar");
const beta = $("#beta");
let ring = null, mini = null, last = null, at = 0;
const born = performance.now();
let lastMini = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const time = (now - born) / 1000;
  bar.classList.toggle("past", scrollY > innerHeight * 0.6);

  if (visible(hero)) {
    const goal = through(hero);
    at += (goal - at) * (calm ? 1 : 0.14);
    if (Math.abs(goal - at) < 0.0004) at = goal;
    const leave = part(at, 0.03, 0.2);
    title.style.opacity = 1 - leave;
    title.style.transform = `translateY(${-40 * leave}px)`;
    title.style.visibility = leave === 1 ? "hidden" : "";
    hint.style.opacity = 1 - leave;
    caption.style.opacity = part(at, 0.9, 0.97);
    if (ring) {
      ring.resize();
      ring.draw({ time: calm ? 20 : time + 4, form: calm ? 1 : ease(clamp(time / 2.2)), grow: ease(part(at, 0.02, 0.62)), blur: 1 - ease(part(at, 0.3, 0.85)) });
    }
  }
  const r = menu.getBoundingClientRect();
  bar.classList.toggle("inmenu", r.top < 60 && r.bottom > 60 && innerWidth > 760);
  if (last && visible(beta)) {
    const b = beta.getBoundingClientRect();
    last.resize();
    last.draw({ time: calm ? 20 : time + 60, form: calm ? 1 : ease(part(innerHeight - b.top, innerHeight * 0.15, innerHeight * 0.95)), grow: 0 });
  }
  if (visible(menu)) {
    open(Math.min(rows.length - 1, Math.floor(through(menu) * rows.length)));
    if (mini && now - lastMini > 33 && mini.canvas.clientWidth) {
      lastMini = now;
      mini.resize();
      mini.draw({ time: calm ? 20 : time + 30, form: 1, grow: 0 });
    }
  }
}

async function start() {
  const hall = await picture("assets/img/reactor-on.webp");
  await document.fonts.load('16px "Departure Mono"').catch(() => {});
  try {
    ring = new Ring($("#ring"), hall);
    mini = new Ring($("#mini"), hall);
    last = new Ring($("#last"), hall);
  } catch (e) {
    console.warn(e);
    if (!ring) document.documentElement.classList.add("nogl");
  }
  shot = new Shot($("#shot"));
  if (current >= 0) showShot();
}
start().catch(console.error);
requestAnimationFrame(frame);
