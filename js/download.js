// Fills the install section with the releases of the GitHub repo, so a new version needs no change here.
// Without an answer the button to GitHub stays.
const files = document.querySelector("#files"), version = document.querySelector("#version"), older = document.querySelector("#older");
const date = (r) => new Date(r.published_at).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
const name = (r) => r.name || r.tag_name;

function make(tag, text, set = {}) {
  const e = Object.assign(document.createElement(tag), set);
  e.textContent = text;
  return e;
}

async function start() {
  const answer = await fetch(files.dataset.releases);
  if (!answer.ok) return;
  const all = (await answer.json()).filter((r) => !r.draft && !r.prerelease), [last, ...before] = all;
  const jars = last?.assets.filter((a) => /\.(jar|zip)$/.test(a.name)) ?? [];
  if (!jars.length) return;
  version.replaceChildren(`${name(last)}, ${date(last)}. For GT: New Horizons 2.9+ `, make("a", "What's new", { href: "changelog.html" }));
  files.replaceChildren(...jars.map((a) => {
    const row = make("li", a.name + " ");
    row.append(make("span", `${(a.size / 1e6).toFixed(1)} MB`), make("a", "Download", { className: "button", href: a.browser_download_url }));
    return row;
  }));
  older.hidden = !before.length;
  older.querySelector("ul").replaceChildren(...before.map((r) => {
    const row = document.createElement("li");
    row.append(make("a", name(r), { href: r.html_url }), make("span", date(r)));
    return row;
  }));
}
start().catch(console.warn);
