// The pictures behind the menu. A new section: the next picture comes in blurred, then sharp. On / off: a plain cut.
// The blurred one is a small copy made once, so only the opacity moves.
const TIME = 650; // the longest transition of #shot in style.css

function soften(image) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 240;
  c.height = Math.round(240 * image.naturalHeight / image.naturalWidth);
  g.filter = "blur(5px)";
  g.drawImage(image, -12, -12, c.width + 24, c.height + 24);
  return c;
}

export class Shot {
  constructor(box) {
    this.box = box;
    this.pictures = new Map();
  }

  load(src) {
    if (!this.pictures.has(src)) {
      const i = new Image();
      i.src = src;
      i.alt = "";
      this.pictures.set(src, i.decode().then(() => ({ image: i, soft: soften(i) })));
    }
    return this.pictures.get(src);
  }

  async show(src, cut) {
    this.wanted = src;
    const { image, soft } = await this.load(src), next = image.cloneNode();
    await next.decode();
    if (this.wanted !== src || this.src === src) return;
    this.src = src;
    const before = [...this.box.children];
    if (cut || !before.length) {
      next.className = "in";
      this.box.replaceChildren(next);
      return;
    }
    const blurred = document.createElement("canvas");
    blurred.width = soft.width;
    blurred.height = soft.height;
    blurred.getContext("2d").drawImage(soft, 0, 0);
    this.box.append(blurred, next);
    next.getBoundingClientRect(); // starts invisible
    blurred.className = next.className = "in";
    setTimeout(() => { before.forEach((i) => i.remove()); blurred.remove(); }, TIME);
  }
}
