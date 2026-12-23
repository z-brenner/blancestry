// Builds docs/index.html: one self-contained page with the font, styles, data and script inlined.
// The docs folder is what GitHub Pages serves.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import vm from "node:vm";

// The public address of the site. Link previews need a full address for the share image.
// Override when the site lives elsewhere:  SITE_URL=https://example.com/ node build.mjs
const SITE_URL = (process.env.SITE_URL || "https://z-brenner.github.io/blancestry/").replace(/\/?$/, "/");
const DESCRIPTION = "The family tree of the Bohnsack and Lewis family. 67 people across 16 generations, with the records behind each one.";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const b64 = (p) => readFileSync(new URL(p, import.meta.url)).toString("base64");

const fontCss = `@font-face{font-family:"Lexend";font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64("./src/fonts/lexend-latin-wght-normal.woff2")}) format("woff2")}`;

const data = read("./src/data.js");
const app = read("./src/app.js");
const favicon = read("./src/art/favicon.svg").trim();
const ship = read("./src/art/ship.svg").trim();

// Integrity checks on the data before anything is written.
const ctx = {};
vm.runInNewContext(data + "\n;globalThis.__d={S,P,EVENTS,MAYFLOWER_PATH,LINKS,AUDIT};", ctx);
const { S, P, EVENTS, MAYFLOWER_PATH, LINKS, AUDIT } = ctx.__d;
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
for (const m of app.matchAll(/srcBtn\("([a-z0-9]+)"|\["([a-z0-9]+)", "[^"]+"\]/gi)) { const k = m[1] || m[2]; if (S[k]) used.add(k); }
const unused = Object.keys(S).filter((k) => !used.has(k));
if (unused.length) problems.push(`sources never cited: ${unused.join(", ")}`);
if (!DESCRIPTION.includes(`${Object.keys(P).length} people`)) problems.push("the page description has the wrong number of people");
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
  .replace("/*__APP__*/", () => app);

mkdirSync(new URL("./docs/", import.meta.url), { recursive: true });
writeFileSync(new URL("./docs/index.html", import.meta.url), html);
copyFileSync(new URL("./src/art/favicon.svg", import.meta.url), new URL("./docs/favicon.svg", import.meta.url));
writeFileSync(new URL("./docs/.nojekyll", import.meta.url), "");
// Lets a phone add the site to its home screen with the family icon and no browser bars.
const manifest = {
  name: "Bohnsack & Lewis Family Tree",
  short_name: "B & L Tree",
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
console.log(`Built docs/index.html: ${(html.length / 1024).toFixed(0)} KB, ${Object.keys(P).length} people, ${Object.keys(S).length} sources. Site address: ${SITE_URL}`);
