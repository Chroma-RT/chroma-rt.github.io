// The top bar and the ring of the pages beside the main one.
import { Ring } from "./ring.js";

const $ = (s) => document.querySelector(s);

// ---- top bar ----
const menu = $("#menu"), opened = () => menu.getAttribute("aria-expanded") === "true", shut = () => menu.setAttribute("aria-expanded", "false");
menu.onclick = () => {
  menu.setAttribute("aria-expanded", !opened());
  if (opened()) $("#links a").focus({ preventScroll: true });
};
addEventListener("click", (e) => { if (!menu.contains(e.target)) shut(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && opened()) { shut(); menu.focus(); } });

// ---- the ring beside the title ----
async function ring() {
  const canvas = $("#ring"), words = [...$("#words").children], calm = matchMedia("(prefers-reduced-motion: reduce)").matches, born = performance.now();
  const ring = await new Ring(canvas).build();
  let drawn = 0;
  (function frame(now) {
    requestAnimationFrame(frame);
    const o = canvas.getBoundingClientRect(), seconds = (now - born) / 1000 + 4;
    if (!ring.ready || o.bottom < 0 || now - drawn < 32) return;
    drawn = now;
    const r = words.map((e) => e.getBoundingClientRect()), x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top));
    const t = calm ? 1 : Math.min(1, Math.max(0, (seconds - 4) / 1.6));
    ring.resize();
    ring.draw({ time: calm ? 41 : seconds % 3600, form: t * t * (3 - 2 * t), words: [x - o.left, y - o.top, Math.max(...r.map((b) => b.right)) - x, Math.max(...r.map((b) => b.bottom)) - y] });
  })(performance.now());
}

ring().catch(console.warn);
