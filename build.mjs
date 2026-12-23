// Builds docs/index.html: one self-contained page with the font, styles, data and script inlined.
// The docs folder is what GitHub Pages serves.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import vm from "node:vm";

// The public address of the site. Link previews need a full address for the share image.
// Override when the site lives elsewhere:  SITE_URL=https://example.com/ node build.mjs
const SITE_URL = (process.env.SITE_URL || "https://z-brenner.github.io/blancestry/").replace(/\/?$/, "/");
const DESCRIPTION = "The family tree of the Lewis and Bohnsack family. 68 people across 16 generations, with the records behind each one.";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const b64 = (p) => readFileSync(new URL(p, import.meta.url)).toString("base64");

const fontCss = `@font-face{font-family:"Lexend";font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64("./src/fonts/lexend-latin-wght-normal.woff2")}) format("woff2")}`;

const data = read("./src/data.js");
const plain = read("./src/plain.js");
const map = read("./src/art/map.js");
const app = read("./src/app.js");
const favicon = read("./src/art/favicon.svg").trim();
const ship = read("./src/art/ship.svg").trim();

// Integrity checks on the data before anything is written.
const ctx = {};
vm.runInNewContext(data + "\n" + map + "\n" + plain + "\n;globalThis.__d={PLACES,MAP,S,P,SIBLINGS,EVENTS,MAYFLOWER_PATH,LINKS,AUDIT,FAMILIES,NEXT_STEPS,ALSO_RELATED,record:familyRecord(" + JSON.stringify(SITE_URL) + ")};", ctx);
const { PLACES, MAP, S, P, SIBLINGS, EVENTS, MAYFLOWER_PATH, LINKS, AUDIT, FAMILIES, NEXT_STEPS, ALSO_RELATED, record } = ctx.__d;
const people = Object.keys(P).length + SIBLINGS.length;
const problems = [];
const used = new Set();
for (const [id, p] of Object.entries(P)) {
  const n = Number(id);
  if (n > 1 && !P[Math.floor(n / 2)]) problems.push(`person ${id} (${p.n}) has no child in the tree`);
  if (!["family", "record", "lead"].includes(p.c)) problems.push(`person ${id} has an unknown tier`);
  if (p.b && p.e && p.e < p.b) problems.push(`person ${id} dies before birth`);
  if (p.living && (p.b || p.e || p.bx || p.ex)) problems.push(`living person ${id} carries a date`);
  for (const k of p.s) { used.add(k); if (!S[k]) problems.push(`person ${id} cites missing source ${k}`); }
  for (const par of [n * 2, n * 2 + 1]) {
    const q = P[par];
    if (q && q.b && p.b && p.b - q.b < 13) problems.push(`parent ${par} is under 13 at the birth of ${id}`);
    if (q && q.e && p.b && par % 2 === 1 && q.e < p.b) problems.push(`mother ${par} dies before the birth of ${id}`);
  }
}
for (const [id, l] of Object.entries(LINKS)) { for (const k of l.s) { used.add(k); if (!S[k]) problems.push(`link ${id} cites missing source ${k}`); } }
MAYFLOWER_PATH.forEach((id, i) => {
  if (!P[id]) problems.push(`Mayflower path has unknown person ${id}`);
  const next = MAYFLOWER_PATH[i + 1];
  if (next && Math.floor(id / 2) !== next) problems.push(`Mayflower path breaks between ${id} and ${next}`);
  if (next && !LINKS[next]) problems.push(`no link evidence for ${next}`);
});
for (const e of EVENTS) if (!P[e[1]]) problems.push(`event refers to unknown person ${e[1]}`);
for (const a of AUDIT) if (!P[a.p]) problems.push(`audit item refers to unknown person ${a.p}`);
for (const l of [...NEXT_STEPS.flatMap((x) => x[2]), ...ALSO_RELATED.flatMap((x) => x.links)]) { used.add(l[0]); if (!S[l[0]]) problems.push(`a link button cites missing source ${l[0]}`); }
for (const f of FAMILIES) {
  if (!P[f.root]) problems.push(`family ${f.h} starts with unknown person ${f.root}`);
  for (const stop of f.route) {
    if (!PLACES[stop]) problems.push(`family ${f.h} has a stop with no place on the map: ${stop}`);
    else if (PLACES[stop].at && !MAP.places[stop]) problems.push(`the map was not redrawn after ${stop} was added. Run: node scripts/make-map.mjs`);
  }
}
// The plain record must name everyone, and must not carry a year next to a living person.
for (const [id, p] of Object.entries(P)) {
  if (!record.includes(`**${id}. ${p.n}**`)) problems.push(`the plain record leaves out person ${id} (${p.n})`);
  if (p.living && !record.includes(`**${id}. ${p.n}**\n\n- Who: `)) problems.push(`the plain record entry for ${p.n} is malformed`);
}
for (const x of SIBLINGS) {
  if (x.living && (x.b || x.e || x.bx || x.ex)) problems.push(`living person ${x.n} carries a date`);
  for (const k of x.s) { used.add(k); if (!S[k]) problems.push(`${x.n} cites missing source ${k}`); }
  if (!record.includes(`**${x.n}**`)) problems.push(`the plain record leaves out ${x.n}`);
}
const unused = Object.keys(S).filter((k) => !used.has(k));
if (unused.length) problems.push(`sources never cited: ${unused.join(", ")}`);
if (!DESCRIPTION.includes(`${people} people`)) problems.push("the page description has the wrong number of people");
if (problems.length) { console.error("Data problems:\n- " + problems.join("\n- ")); process.exit(1); }

const faviconData = "data:image/svg+xml," + encodeURIComponent(favicon).replace(/'/g, "%27");
const html = read("./src/index.template.html")
  .replaceAll("__SITE_URL__", SITE_URL)
  .replaceAll("__DESCRIPTION__", DESCRIPTION)
  .replace("__FAVICON_DATA__", () => faviconData)
  .replaceAll("__FAVICON_INLINE__", () => favicon.replace("<svg ", '<svg aria-hidden="true" '))
  .replace("__SHIP__", () => ship.replace(' role="img" aria-label="A sailing ship"', ""))
  .replace("/*__FONTS__*/", () => fontCss)
  .replace("/*__CSS__*/", () => read("./src/styles.css"))
  .replace("/*__DATA__*/", () => data)
  .replace("/*__MAP__*/", () => map)
  .replace("/*__PLAIN__*/", () => plain)
  .replace("/*__APP__*/", () => app);

mkdirSync(new URL("./docs/", import.meta.url), { recursive: true });
writeFileSync(new URL("./docs/index.html", import.meta.url), html);
copyFileSync(new URL("./src/art/favicon.svg", import.meta.url), new URL("./docs/favicon.svg", import.meta.url));
writeFileSync(new URL("./docs/.nojekyll", import.meta.url), "");

// docs/family.html: the whole tree in plain words, with no script, for screen readers, printing and AI assistants.
const escHtml = (x) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = (t) => escHtml(t)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/\[([^\]]+)\]\(&lt;(.+?)&gt;\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
function toHtml(md) {
  const out = [];
  let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of md.split("\n")) {
    const h = /^(#{1,3}) (.*)$/.exec(line), li = /^- (.*)$/.exec(line), ol = /^\d+\. (.*)$/.exec(line);
    if (h) { close(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); }
    else if (li || ol) { const tag = li ? "ul" : "ol"; if (list !== tag) { close(); out.push(`<${tag}>`); list = tag; } out.push(`<li>${inline((li || ol)[1])}</li>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  }
  close();
  return out.join("\n");
}
const familyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lewis &amp; Bohnsack Family Tree: the plain record</title>
<meta name="description" content="The whole Lewis and Bohnsack family tree in plain words: every person, the Mayflower line and every source.">
<meta name="robots" content="noindex,noarchive">
<meta name="color-scheme" content="light">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="canonical" href="${SITE_URL}family.html">
<style>
body{margin:0 auto;max-width:44em;padding:24px 18px 60px;background:#fbf6ea;color:#13283e;font:18px/1.7 Verdana,"Trebuchet MS",Arial,sans-serif;letter-spacing:.01em;word-spacing:.06em;overflow-wrap:break-word}
h1,h2,h3{line-height:1.25;color:#1d3f66}
h1{font-size:1.7rem}h2{font-size:1.4rem;margin-top:2.2em;border-top:2px solid #e2d8c0;padding-top:1em}h3{font-size:1.15rem;margin-top:1.8em}
ul,ol{padding-left:1.3em}li{margin:.35em 0}
a{color:#13283e;text-decoration-thickness:2px;text-underline-offset:3px;text-decoration-color:#3f86bf}
.back{display:inline-block;font-weight:bold;padding:10px 16px;border:2px solid #1d3f66;border-radius:999px;text-decoration:none}
</style>
</head>
<body>
<p><a class="back" href="./">See the family tree charts</a></p>
<main>
${toHtml(record)}
</main>
</body>
</html>
`;
writeFileSync(new URL("./docs/family.html", import.meta.url), familyHtml);
// Lets a phone add the site to its home screen with the family icon and no browser bars.
const manifest = {
  name: "Lewis & Bohnsack Family Tree",
  short_name: "L & B Tree",
  description: DESCRIPTION,
  start_url: "./",
  scope: "./",
  display: "standalone",
  background_color: "#fbf6ea",
  theme_color: "#fbf6ea",
  icons: [
    { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
  ]
};
writeFileSync(new URL("./docs/manifest.webmanifest", import.meta.url), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Built docs/index.html: ${(html.length / 1024).toFixed(0)} KB, ${people} people, ${Object.keys(S).length} sources. Plain record: ${(familyHtml.length / 1024).toFixed(0)} KB. Site address: ${SITE_URL}`);
