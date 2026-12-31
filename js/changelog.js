// The changelog. The betas are written in the page, each release of the GitHub repo adds itself on top of them,
// so a new version needs no change here. In the text of a release, each line that starts with "-" is one line here,
// and "New:", "Better:", "Fixed:" or "Heads up:" at its start becomes its label.
import "./top.js";

const $ = (s) => document.querySelector(s), list = $("#versions"), KINDS = { new: "new", better: "better", fixed: "fixed", "heads up": "care" };

function make(tag, text = "", set = {}) {
  const e = Object.assign(document.createElement(tag), set);
  e.textContent = text;
  return e;
}

function entry(release) {
  const box = make("article", "", { className: "version", id: release.tag_name }), head = document.createElement("header"), lines = document.createElement("ul");
  head.append(make("h2", release.name || release.tag_name), make("p", new Date(release.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })));
  for (const line of (release.body || "").split(/\r?\n/)) {
    const [, text] = line.match(/^\s*[-*]\s+(.+)/) ?? [];
    if (!text) continue;
    const [, kind, rest] = text.replace(/[*_`]/g, "").match(/^(new|better|fixed|heads up)\s*:\s*(.+)/i) ?? [null, null, text.replace(/[*_`]/g, "")], row = document.createElement("li");
    row.append(make("b", kind ?? "", { className: KINDS[kind?.toLowerCase()] ?? "" }), make("span", rest));
    lines.append(row);
  }
  if (!lines.children.length) lines.append(make("li")), lines.firstChild.append(make("b"), make("a", "See it on GitHub", { href: release.html_url }));
  box.append(head, lines);
  return box;
}

async function releases() {
  const answer = await fetch(list.dataset.releases);
  if (!answer.ok) return;
  const known = new Set([...list.querySelectorAll("[data-tag]")].flatMap((e) => e.dataset.tag.split(" ")));
  list.prepend(...(await answer.json()).filter((r) => !r.draft && !known.has(r.tag_name)).map(entry));
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

releases().catch(console.warn);
