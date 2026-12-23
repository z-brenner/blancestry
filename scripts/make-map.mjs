// Draws the outline of the lower 48 states for the "Where they lived" map and places each route stop on it.
// Writes src/art/map.js. Run it only when PLACES in src/data.js changes:
//   npm install && node scripts/make-map.mjs
// The outline comes from the us-atlas package, which is built from public US Census Bureau files.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { geoAlbers, geoPath } from "d3-geo";
import { feature, mesh, merge } from "topojson-client";
import { presimplify, simplify, quantile } from "topojson-simplify";

const require = createRequire(import.meta.url);
let us = JSON.parse(readFileSync(require.resolve("us-atlas/states-10m.json"), "utf8"));
// Keep the lower 48 and the District of Columbia. No stop on any route lies outside them.
const keep = (g) => { const id = Number(g.id); return id <= 56 && id !== 2 && id !== 15; };
us.objects.states.geometries = us.objects.states.geometries.filter(keep);
us = presimplify(us);
us = simplify(us, quantile(us, 0.15));

const projection = geoAlbers().rotate([96, 0]).center([-0.6, 38.7]).parallels([29.5, 45.5]).scale(1070).translate([480, 250]);
const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));
const path = geoPath(projection);
const land = merge(us, us.objects.states.geometries);
const lines = mesh(us, us.objects.states, (a, b) => a !== b);
const [[x0, y0], [x1, y1]] = path.bounds(land);

const ctx = {};
vm.runInNewContext(readFileSync(new URL("../src/data.js", import.meta.url), "utf8") + "\n;globalThis.__p=PLACES;", ctx);
const places = {};
for (const [name, p] of Object.entries(ctx.__p)) {
  if (!p.at) continue;
  const [x, y] = projection(p.at);
  places[name] = [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}
const out = {
  box: [Math.floor(x0), Math.floor(y0), Math.ceil(x1 - x0), Math.ceil(y1 - y0)],
  land: round(path(land)),
  lines: round(path(lines)),
  places
};
const text = "/* Made by scripts/make-map.mjs. Do not edit by hand. The outline is from US Census Bureau files, by way of the us-atlas package. */\nconst MAP = " + JSON.stringify(out) + ";\n";
writeFileSync(new URL("../src/art/map.js", import.meta.url), text);
console.log("Wrote src/art/map.js:", (text.length / 1024).toFixed(1), "KB,", Object.keys(places).length, "places, box", out.box.join(" "));
