(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ids = Object.keys(P).map(Number).sort((a, b) => a - b);
  const gen = (id) => Math.floor(Math.log2(id));
  const maxGen = Math.max.apply(null, ids.map(gen));
  const esc = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const parents = (id) => [id * 2, id * 2 + 1].filter((i) => P[i]);
  const inBranch = (id, root) => { while (id > root) id = Math.floor(id / 2); return id === root; };
  const icon = (n, cls) => "<svg" + (cls ? ' class="' + cls + '"' : "") + ' aria-hidden="true"><use href="#i-' + n + '"/></svg>';
  const chev = icon("down", "chev");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const f2 = (n) => n.toFixed(2);
  const mq = (q) => window.matchMedia(q);
  const still = mq("(prefers-reduced-motion: reduce)");
  const narrow = mq("(max-width: 700px)");   // the tree becomes an outline
  const sheet = mq("(max-width: 820px)");    // the person card becomes a pull-up sheet
  const coarse = mq("(pointer: coarse)");
  const glide = () => (still.matches ? "auto" : "smooth");

  const TIER = {
    family: ["Family knows", "The family told us.", "heart"],
    record: ["Found in records", "A record backs it up.", "page"],
    lead: ["Still checking", "A clue that needs proof.", "search"]
  };
  // Source status: [quality group, short label]
  const ST = {
    N: ["good", "New find. Checked."],
    R: ["good", "Checked. It matches."],
    L: ["ok", "Link works. Page not re-read."],
    W: ["blocked", "Needs a sign-in. Not re-read."],
    U: ["blocked", "Could not be opened."],
    D: ["dead", "Broken link."]
  };
  const QUAL = { good: ["Checked", "check"], ok: ["Link works", "minus"], blocked: ["Could not be read", "lock"], dead: ["Broken", "x"] };
  const LVL = { strong: ["Strong", "check"], needs: ["Needs a document", "need"], missing: ["Missing", "q"] };
  const lvlOf = (g) => (g === "society" || g === "record" ? "strong" : g === "gap" ? "missing" : "needs");
  const onPath = new Set(MAYFLOWER_PATH.concat([25111]));
  // Sabrina's sisters and brothers stand beside her at the start of the tree. Their ids are "s0", "s1" and so on.
  const SIBS = SIBLINGS.map((x, i) => Object.assign({ id: "s" + i }, x));
  const person = (id) => (typeof id === "string" ? SIBS[+id.slice(1)] : P[id]);
  const pid = (v) => (/^s\d+$/.test(v) ? v : +v);
  const total = ids.length + SIBS.length;
  const rootNames = [P[1].n].concat(SIBS.map((x) => x.n)).map((n) => n.split(" ")[0]).join(" and ");
  const their = SIBS.length ? "their" : "her";

  function years(p, words) {
    if (p.living) return "Living";
    const c = p.approx ? "about " : "";
    if (p.b && p.e) return (words ? c : p.approx ? "c. " : "") + p.b + (words ? " to " : "\u2013") + p.e;
    if (p.b) return "born " + c + p.b;
    if (p.e) return "died " + c + p.e;
    return "No dates yet";
  }
  function rel(id) {
    const g = gen(id);
    if (g === 0) return "This tree starts with " + rootNames + ".";
    const f = id % 2 === 1;
    const side = "on " + their + (inBranch(id, 2) ? " dad's side" : " mom's side");
    if (g === 1) return rootNames + "'s " + (f ? "mom" : "dad");
    const base = f ? "grandmother" : "grandfather";
    if (g === 2) return rootNames + "'s " + base + ", " + side;
    if (g === 3) return rootNames + "'s great-" + base + ", " + side;
    return rootNames + "'s " + ord(g - 2) + " great-" + base + ", " + side;
  }
  function colName(g) {
    if (g === 0) return rootNames;
    if (g === 1) return "Parents";
    if (g === 2) return "Grandparents";
    if (g === 3) return "Great-grandparents";
    return ord(g - 2) + " great-grandparents";
  }
  function surname(n) { return n.replace(/ the elder$/, "").split(" ").pop(); }
  function countAnc(id) { return parents(id).reduce((a, c) => a + 1 + countAnc(c), 0); }
  function srcBtn(k, label) {
    return '<a class="srcbtn" href="' + esc(S[k].u) + '" target="_blank" rel="noopener noreferrer">' + icon("out") + esc(label || S[k].t) + "</a>";
  }
  // Split a description into one sentence per line. Initials such as "P." do not end a sentence.
  function sentences(text) {
    const out = [];
    let cur = [];
    text.split(" ").forEach((w) => {
      cur.push(w);
      if (/[.!?]$/.test(w) && !/^[A-Z]\.$/.test(w) && !/^(St|Mr|Mrs|Jr|Sr|Dr|c)\.$/.test(w)) { out.push(cur.join(" ")); cur = []; }
    });
    if (cur.length) out.push(cur.join(" "));
    return out;
  }

  /* ---------- state ---------- */
  let focus = 1, depth = 3, zoom = 1, selected = null, opener = null, slipOpen = false;
  // The "A A" button also enlarges the labels inside the charts, not only the page text.
  const BIG = 1.18;
  const textScale = () => (document.documentElement.classList.contains("big") ? BIG : 1);

  /* ---------- hero ---------- */
  function renderHero() {
    const first = Math.min.apply(null, ids.filter((i) => P[i].b).map((i) => P[i].b));
    $("#heroFacts").textContent = "It follows " + total + " people across " + (maxGen + 1) + " generations, back to a birth in " + first + ".";
    const by = { family: 0, record: 0, lead: 0 };
    ids.forEach((i) => by[P[i].c]++);
    SIBS.forEach((x) => by[x.c]++);
    $("#tierKey").innerHTML = Object.keys(TIER).map((k) => '<li><span class="sw t-' + k + '">' + icon(TIER[k][2]) + "</span><div><b>" + TIER[k][0] + "</b><span>" + TIER[k][1] + " " + by[k] + " people.</span></div></li>").join("") +
      '<li><span class="sw t-gold">' + icon("ship") + "</span><div><b>Gold line</b><span>The Mayflower line.</span></div></li>";
  }

  /* ---------- fan ---------- */
  const FAN = { cx: 500, cy: 522, r0: SIBLINGS.length ? 52 : 42, r1: 494, fs: 11.5 };
  FAN.step = (FAN.r1 - FAN.r0) / maxGen;
  const polar = (r, a) => { const t = (a * Math.PI) / 180; return [FAN.cx + r * Math.cos(t), FAN.cy + r * Math.sin(t)]; };

  const fanAngles = (function () {
    let A = null;
    return function () {
      if (A) return A;
      const w = {};
      const weight = (id) => (w[id] != null ? w[id] : (w[id] = parents(id).length ? parents(id).reduce((a, c) => a + weight(c), 0) : 1));
      A = {};
      (function place(id, a0, a1) {
        A[id] = [a0, a1];
        const k = parents(id);
        if (!k.length) return;
        const tot = k.reduce((a, c) => a + weight(c), 0);
        let a = a0;
        k.forEach((c) => { const span = ((a1 - a0) * weight(c)) / tot; place(c, a, a + span); a += span; });
      })(1, 180, 360);
      return A;
    };
  })();

  function wedge(id) {
    const A = fanAngles(), g = gen(id), a0 = A[id][0], a1 = A[id][1];
    const r0 = FAN.r0 + (g - 1) * FAN.step, r1 = r0 + FAN.step;
    const o0 = polar(r1, a0), o1 = polar(r1, a1), i1 = polar(r0, a1), i0 = polar(r0, a0);
    const big = a1 - a0 > 180 ? 1 : 0;
    return "M" + f2(o0[0]) + " " + f2(o0[1]) + "A" + f2(r1) + " " + f2(r1) + " 0 " + big + " 1 " + f2(o1[0]) + " " + f2(o1[1]) + "L" + f2(i1[0]) + " " + f2(i1[1]) + "A" + f2(r0) + " " + f2(r0) + " 0 " + big + " 0 " + f2(i0[0]) + " " + f2(i0[1]) + "Z";
  }

  function fanSvg() {
    const A = fanAngles(), fs = FAN.fs;
    let secs = "", labels = "", defs = "", rings = "";
    for (let g = 1; g <= maxGen; g++) {
      const r = FAN.r0 + g * FAN.step;
      rings += '<path class="ring" d="M' + f2(FAN.cx - r) + " " + FAN.cy + "A" + f2(r) + " " + f2(r) + " 0 0 1 " + f2(FAN.cx + r) + " " + FAN.cy + '"/>';
    }
    ids.forEach((id) => {
      if (id === 1) return;
      const p = P[id], g = gen(id), a0 = A[id][0], a1 = A[id][1];
      const rm = FAN.r0 + (g - 0.5) * FAN.step, big = a1 - a0 > 180 ? 1 : 0;
      secs += '<path class="sec t-' + p.c + (g % 2 ? "" : " alt") + '" data-p="' + id + '" d="' + wedge(id) + '"><title>' + esc(p.n + ", " + years(p, true)) + "</title></path>";
      const arc = (rm * (a1 - a0) * Math.PI) / 180;
      const first = p.n.replace(/^Captain /, "").split(" ")[0];
      const opts = [p.n, first + " " + surname(p.n), g <= 1 ? first : surname(p.n)];
      // People on the gold line keep their label in the left half so the line never crosses it.
      const threaded = MAYFLOWER_PATH.indexOf(id) > -1;
      const room = threaded ? arc * 0.5 - 14 : arc - 14;
      const label = opts.find((t) => t.length * fs * 0.6 <= room);
      if (label) {
        const m0 = polar(rm, a0), m1 = polar(rm, a1);
        defs += '<path id="fl' + id + '" d="M' + f2(m0[0]) + " " + f2(m0[1]) + "A" + f2(rm) + " " + f2(rm) + " 0 " + big + " 1 " + f2(m1[0]) + " " + f2(m1[1]) + '"/>';
        labels += '<text class="t-' + p.c + '" dy="' + f2(fs * 0.35) + '"><textPath href="#fl' + id + '" startOffset="' + (threaded ? 25 : 50) + '%" text-anchor="middle">' + esc(label) + "</textPath></text>";
      }
    });
    // A ruler under the fan: about when each ring of people was born.
    // It needs room to the side, so it is left off narrow screens, where it would shrink the fan.
    let ruler = "", lastYr = 0;
    const rf = fs * 0.82, every = Math.ceil((4 * 0.62 * rf + 6) / FAN.step);
    for (let g = 2; g <= maxGen && window.innerWidth > 980; g++) {
      const ys = ids.filter((i) => gen(i) === g && P[i].b).map((i) => P[i].b).sort((a, b) => a - b);
      if (!ys.length || (g - 2) % every) continue;
      const x = FAN.cx + FAN.r0 + (g - 0.5) * FAN.step, yr = Math.round(ys[Math.floor(ys.length / 2)] / 10) * 10;
      if (yr === lastYr) continue;
      lastYr = yr;
      ruler += '<line class="tick" x1="' + f2(x) + '" y1="' + (FAN.cy + 3) + '" x2="' + f2(x) + '" y2="' + (FAN.cy + 8) + '"/><text class="yr" x="' + f2(x) + '" y="' + f2(FAN.cy + 10 + rf) + '" text-anchor="middle" style="font-size:' + f2(rf) + 'px">' + yr + "</text>";
    }
    const pts = MAYFLOWER_PATH.slice().reverse().map((id) => {
      if (id === 1) return [FAN.cx, FAN.cy - FAN.r0 + 8];
      const g = gen(id), rm = FAN.r0 + (g - 0.5) * FAN.step;
      return polar(rm, (A[id][0] + A[id][1]) / 2);
    });
    const d = "M" + pts.map((q) => f2(q[0]) + " " + f2(q[1])).join("L");
    const thread = '<path class="thread-case" d="' + d + '"/><path class="thread" d="' + d + '"/>';
    const knots = pts.slice(1).map((q) => '<circle class="knot" cx="' + f2(q[0]) + '" cy="' + f2(q[1]) + '" r="4"/>').join("");
    const top = polar(FAN.r1 + 10 + fs * 0.9, (A[25110][0] + A[25110][1]) / 2);
    const ic = fs * 2.1, tw = 15 * 0.6 * fs * 1.3, x0 = top[0] - (ic + fs * 0.5 + tw) / 2;
    const endLabel = '<g class="end"><use class="endicon" href="#i-ship" x="' + f2(x0) + '" y="' + f2(top[1] - ic * 0.8) + '" width="' + f2(ic) + '" height="' + f2(ic) + '"/><text class="endlabel" x="' + f2(x0 + ic + fs * 0.5) + '" y="' + f2(top[1]) + '">Mayflower, 1620</text></g>';
    // The middle holds Sabrina and, on a second line, her sisters and brothers.
    const mid = [P[1].n.split(" ")[0]].concat(SIBS.length ? ["& " + SIBS.map((x) => x.n.split(" ")[0]).join(" & ")] : []);
    const fits = Math.max.apply(null, mid.map((t) => t.length)) * fs * 0.6 < FAN.r0 * 2 - 10;
    const centre = '<circle class="sec t-family" data-p="1" cx="' + FAN.cx + '" cy="' + FAN.cy + '" r="' + (FAN.r0 - 1) + '"><title>' + esc(rootNames) + "</title></circle>" +
      (fits ? mid.map((t, i) => '<text class="t-family" x="' + FAN.cx + '" y="' + f2(FAN.cy - (mid.length > 1 ? fs * 0.3 : 10) + i * fs * 1.2) + '" text-anchor="middle">' + esc(t) + "</text>").join("") : "");
    return '<svg viewBox="0 -40 1000 590" role="img" aria-label="Fan chart of ' + total + " people in " + (maxGen + 1) + " generations. A gold line runs from " + esc(rootNames) + ' back to William Brewster of the Mayflower."><defs>' + defs + '<linearGradient id="ringFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="ringMask" maskUnits="userSpaceOnUse" x="0" y="-40" width="1000" height="590"><rect x="0" y="-40" width="1000" height="590" fill="url(#ringFade)"/></mask></defs><g mask="url(#ringMask)">' + rings + '</g><g class="body">' + secs + labels + ruler + centre + thread + knots + "</g>" + endLabel + "</svg>";
  }

  // A small picture of one family: one column of dots per generation, oldest on the left,
  // like the timeline. All four use the same scale, so a deep family looks long and a short one looks short.
  const GLYPH = (function () {
    let most = 1;
    [4, 5, 6, 7].forEach((r) => { const n = {}; ids.forEach((i) => { if (inBranch(i, r)) { n[gen(i)] = (n[gen(i)] || 0) + 1; most = Math.max(most, n[gen(i)]); } }); });
    return { u: 14, most: most, gens: maxGen - 1 };
  })();
  function famGlyph(root) {
    const u = GLYPH.u, W = GLYPH.gens * u + 4, H = GLYPH.most * u + 4, cols = {};
    ids.forEach((i) => { if (inBranch(i, root)) (cols[gen(i)] = cols[gen(i)] || []).push(i); });
    let dots = "";
    Object.keys(cols).forEach((g) => {
      cols[g].forEach((id, k) => {
        const cx = W - 2 - (g - 2 + 0.5) * u, cy = H / 2 + (k - (cols[g].length - 1) / 2) * u;
        dots += '<circle class="t-' + P[id].c + (onPath.has(id) ? " path" : "") + '" cx="' + f2(cx) + '" cy="' + f2(cy) + '" r="5"/>';
      });
    });
    return '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' + dots + "</svg>";
  }

  function paintFan() {
    $("#fan").innerHTML = fanSvg();
    // Crop the drawing to what is actually there, so the chart fills its column.
    const svg = $("#fan svg");
    if (!svg.getBBox) return 1;
    const a = $(".body", svg).getBBox(), e = $(".end", svg).getBBox(), pad = 8;
    if (!(a.width > 0)) return 1;
    const x = Math.min(a.x, e.x) - pad, y = Math.min(a.y, e.y) - pad;
    const w = Math.max(a.x + a.width, e.x + e.width) + pad - x, h = Math.max(a.y + a.height, e.y + e.height) + pad - y;
    svg.setAttribute("viewBox", f2(x) + " " + f2(y) + " " + f2(w) + " " + f2(h));
    // The faint generation rings fade out toward the sides of the drawing.
    const fade = $("#ringFade", svg), mask = $("#ringMask", svg);
    fade.setAttribute("x1", f2(x)); fade.setAttribute("x2", f2(x + w));
    [mask, mask.firstChild].forEach((n) => { n.setAttribute("x", f2(x)); n.setAttribute("y", f2(y)); n.setAttribute("width", f2(w)); n.setAttribute("height", f2(h)); });
    svg.style.setProperty("--fs", FAN.fs + "px");
    const r = svg.getBoundingClientRect();
    return r.width ? Math.min(r.width / w, r.height / h) : 1;
  }

  function drawFan() {
    // Names inside the fan stay readable on a small screen: fewer of them fit, but each is big enough.
    const scale = paintFan();
    const want = Math.min(21, Math.max(11.5, 10.5 / scale)) * textScale();
    if (Math.abs(want - FAN.fs) > 0.4) { FAN.fs = want; paintFan(); }
    mark();
  }

  function renderFan() {
    drawFan();
    if (!still.matches) {
      $$("#fan .thread, #fan .thread-case").forEach((t) => {
        if (!t.getTotalLength) return;
        const len = t.getTotalLength();
        t.style.strokeDasharray = len;
        t.style.strokeDashoffset = len;
        t.getBoundingClientRect();
        t.style.transition = "stroke-dashoffset 2.2s ease-out .3s";
        t.style.strokeDashoffset = "0";
      });
    }
    const readout = $("#fanReadout");
    const idle = icon("tap") + "<span>" + esc(readout.textContent) + "</span>";
    readout.innerHTML = idle;
    $("#fan").addEventListener("pointerover", (e) => {
      const s = e.target.closest("[data-p]");
      if (!s) return;
      const p = P[+s.dataset.p];
      readout.textContent = p.n + ". " + cap(years(p, true)) + ".";
    });
    $("#fan").addEventListener("pointerleave", () => { readout.innerHTML = idle; });
    $("#fan").addEventListener("click", (e) => { const s = e.target.closest("[data-p]"); if (s) openSlip(+s.dataset.p); });
  }

  /* ---------- tree ---------- */
  const T = { nw: 218, nh: 68, lw: 270, gap: 86, padx: 18, top: 46, chars: 20 };

  function wrap(name) {
    const words = name.split(" "), lines = [""];
    words.forEach((w) => {
      const i = lines.length - 1;
      if ((lines[i] + " " + w).trim().length > T.chars && lines[i]) lines.push(w);
      else lines[i] = (lines[i] + " " + w).trim();
    });
    if (lines.length > 2) { lines[1] = lines.slice(1).join(" "); lines.length = 2; }
    if (lines[1] && lines[1].length > T.chars + 1) lines[1] = lines[1].slice(0, T.chars) + "\u2026";
    return lines;
  }

  // Wide screens: a chart that reads left to right, one column per generation.
  function renderChart(keepScroll) {
    const view = $("#treeView");
    view.classList.remove("outline");
    const nodes = {};
    let leaf = 0;
    (function layout(id, l) {
      const kids = l < depth ? parents(id) : [];
      const hidden = l >= depth ? countAnc(id) : 0;
      let y;
      // A person sits level with the first parent shown, so every row starts at the left and reads straight across.
      if (kids.length) { const ys = kids.map((k) => layout(k, l + 1)); y = ys[0]; }
      else y = leaf++ * T.gap + T.top + T.nh / 2 + 6;
      nodes[id] = { x: T.padx + l * T.lw, y: y, l: l, kids: kids, hidden: hidden };
      return y;
    })(focus, 0);
    const maxL = Math.max.apply(null, Object.keys(nodes).map((k) => nodes[k].l));
    const width = T.padx * 2 + maxL * T.lw + T.nw + 60;
    const sibs = focus === 1 ? SIBS : [];
    const height = Math.max(190, leaf * T.gap + T.top + 14, nodes[focus].y + sibs.length * T.gap + T.nh / 2 + 20);
    let heads = "", links = "", gold = "", cards = "";
    const card = (id, p, x, y) => {
      const lines = wrap(p.n), y0 = y - (lines.length > 1 ? 14 : 5), top = y - T.nh / 2;
      return '<g class="node t-' + p.c + (id === selected ? " on" : "") + '" data-p="' + id + '" tabindex="0" role="button" aria-label="' + esc(p.n + ", " + years(p, true) + ", " + TIER[p.c][0]) + '">' +
        '<rect class="lip" x="' + x + '" y="' + (top + 4) + '" width="' + T.nw + '" height="' + T.nh + '" rx="14"/>' +
        '<rect class="box" x="' + x + '" y="' + top + '" width="' + T.nw + '" height="' + T.nh + '" rx="14"/>' +
        lines.map((t, j) => '<text class="nm" x="' + (x + 14) + '" y="' + (y0 + j * 19) + '">' + esc(t) + "</text>").join("") +
        '<text class="yr" x="' + (x + 14) + '" y="' + (y + T.nh / 2 - 10) + '">' + esc(years(p)) + "</text>" +
        '<use class="ic" href="#i-' + TIER[p.c][2] + '" x="' + (x + T.nw - 32) + '" y="' + (y + T.nh / 2 - 30) + '" width="22" height="22"/></g>';
    };
    // Sisters and brothers sit under Sabrina and join the same line up to their parents.
    sibs.forEach((sb, i) => {
      const n = nodes[1], y = n.y + (i + 1) * T.gap, x1 = n.x + T.nw, mid = x1 + (T.lw - T.nw) / 2;
      const d = "M" + x1 + " " + y + "H" + mid + "V" + n.y;
      gold += '<path class="lnk gold-case" d="' + d + '"/><path class="lnk gold" d="' + d + '"/>';
      cards += card(sb.id, sb, n.x, y);
    });
    for (let l = 0; l <= maxL; l++) heads += '<text class="colhead" x="' + (T.padx + l * T.lw) + '" y="26">' + esc(colName(gen(focus) + l)) + "</text>";
    Object.keys(nodes).forEach((k) => {
      const id = +k, n = nodes[k], p = P[id];
      n.kids.forEach((c) => {
        const t = nodes[c], x1 = n.x + T.nw, x2 = t.x, mid = (x1 + x2) / 2;
        const d = "M" + x1 + " " + n.y + "H" + mid + "V" + t.y + "H" + x2;
        if (onPath.has(id) && onPath.has(c)) gold += '<path class="lnk gold-case" d="' + d + '"/><path class="lnk gold" d="' + d + '"/>';
        else links += '<path class="lnk' + (P[c].c === "lead" ? " dash" : "") + '" d="' + d + '"/>';
      });
      cards += card(id, p, n.x, n.y);
      if (n.hidden) {
        const label = "+" + n.hidden, w = 24 + label.length * 9;
        cards += '<g class="more" data-more="' + id + '" tabindex="0" role="button" aria-label="Open ' + n.hidden + " older ancestors of " + esc(p.n) + '">' +
          '<rect x="' + (n.x + T.nw + 8) + '" y="' + (n.y - 15) + '" width="' + w + '" height="30" rx="15"/>' +
          '<text x="' + (n.x + T.nw + 8 + w / 2) + '" y="' + (n.y + 5) + '" text-anchor="middle">' + label + "</text></g>";
      }
    });
    const z = zoom * textScale();
    view.innerHTML = '<svg width="' + width * z + '" height="' + height * z + '" viewBox="0 0 ' + width + " " + height + '" aria-label="Family tree. Younger generations are on the left.">' + heads + links + gold + cards + "</svg>";
    if (!keepScroll) {
      const target = nodes[selected];
      view.scrollTop = target ? Math.max(0, target.y * z - view.clientHeight / 2) : 0;
      view.scrollLeft = target ? Math.max(0, target.x * z - 40) : 0;
    }
  }

  // Phones: an outline. Each person's parents hang underneath, so there is nothing to drag sideways.
  function renderOutline() {
    const view = $("#treeView");
    view.classList.add("outline");
    let maxL = 0;
    const row = (id, l) => {
      maxL = Math.max(maxL, l);
      const p = P[id], kids = l < depth ? parents(id) : [], hidden = l >= depth ? countAnc(id) : 0;
      const role = l === 0 ? "" : id % 2 ? "Mother" : "Father";
      let h = '<button type="button" class="orow t-' + p.c + (id === selected ? " on" : "") + (onPath.has(id) ? " path" : "") + '" data-p="' + id + '" aria-label="' + esc((role ? role + ": " : "") + p.n + ", " + years(p, true) + ", " + TIER[p.c][0]) + '">' +
        '<span class="o-main"><b>' + esc(p.n) + "</b><small>" + (role ? "<i>" + role + "</i>" : "") + esc(years(p)) + "</small></span>" + icon(TIER[p.c][2]) + "</button>";
      if (l === 0 && id === 1) SIBS.forEach((sb) => {
        h += '<button type="button" class="orow sib t-' + sb.c + (sb.id === selected ? " on" : "") + ' path" data-p="' + sb.id + '" aria-label="' + esc(cap(sb.role) + ": " + sb.n + ", " + years(sb, true)) + '"><span class="o-main"><b>' + esc(sb.n) + "</b><small><i>" + cap(sb.role) + "</i>" + esc(years(sb)) + "</small></span>" + icon(TIER[sb.c][2]) + "</button>";
      });
      if (hidden) h += '<button type="button" class="omore" data-more="' + id + '" aria-label="Open ' + hidden + " older ancestors of " + esc(p.n) + '">+' + hidden + " older</button>";
      if (kids.length) h += "<ul>" + kids.map((k, j) => {
        const g = onPath.has(id) && onPath.has(k);
        const pass = j === 0 && kids[1] && onPath.has(id) && onPath.has(kids[1]);
        return '<li class="' + (g ? "gold" : "") + (pass ? " pass" : "") + '">' + row(k, l + 1) + "</li>";
      }).join("") + "</ul>";
      return h;
    };
    const html = row(focus, 0);
    // Deep trees get a smaller step so the last cards still have room for a name.
    const step = Math.max(7, Math.min(20, Math.floor((view.clientWidth * 0.42) / Math.max(1, maxL))));
    view.innerHTML = '<ul class="ol" style="--ind:' + step + 'px"><li>' + html + "</li></ul>";
  }

  function renderTree(keepScroll) {
    if (narrow.matches) renderOutline(); else renderChart(keepScroll);
    renderCrumbs();
    $$("#branchChips button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.root === focus)));
    $$("[data-depth]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.depth === depth)));
  }

  function renderCrumbs() {
    const chain = [];
    for (let i = focus; i >= 1; i = Math.floor(i / 2)) chain.unshift(i);
    // A long path would fill the screen, so only the start and the last few steps are shown.
    const shown = chain.length > 5 ? [chain[0], null].concat(chain.slice(-3)) : chain;
    $("#crumbs").innerHTML = chain.length < 2 ? "" : shown.map((i, k) => (i == null ? '<span class="sep" aria-hidden="true">\u2026 \u203a</span>' : k === shown.length - 1
      ? '<span class="here">' + esc(P[i].n) + "</span>"
      : '<button type="button" data-focus="' + i + '">' + esc(P[i].n) + '</button><span class="sep" aria-hidden="true">\u203a</span>')).join("");
  }

  function setFocus(id) { focus = id; selected = null; renderTree(); }

  function showInTree(id) {
    focus = typeof id === "string" ? 1 : id >> Math.min(gen(id), 3);
    if (depth < 3) depth = 3;
    selected = id;
    renderTree();
    closeSlip(true, "stay");
    const node = $('#treeView [data-p="' + id + '"]');
    // On a phone, or a short window, bring the person to the middle of the screen. Otherwise show the whole section.
    if (narrow.matches && node) node.scrollIntoView({ behavior: glide(), block: "center" });
    else if (window.innerHeight < 720) $("#treeView").scrollIntoView({ behavior: glide(), block: "center" });
    else $("#tree").scrollIntoView({ behavior: glide(), block: "start" });
    if (node) node.focus({ preventScroll: true });
  }

  function initTree() {
    const roots = [[1, "Everyone"], [4, "Bohnsack"], [5, "Goldsmith"], [6, "Lewis and Sears"], [7, "Majors"]];
    $("#branchChips").innerHTML = roots.map((r) => '<button type="button" data-root="' + r[0] + '">' + r[1] + "</button>").join("");
    $("#branchChips").addEventListener("click", (e) => { const b = e.target.closest("[data-root]"); if (b) setFocus(+b.dataset.root); });
    $$("[data-depth]").forEach((b) => b.addEventListener("click", () => { depth = +b.dataset.depth; renderTree(); }));
    $("#zoomIn").addEventListener("click", () => { zoom = Math.min(1.5, zoom + 0.15); renderTree(true); });
    $("#zoomOut").addEventListener("click", () => { zoom = Math.max(0.45, zoom - 0.15); renderTree(true); });
    $("#crumbs").addEventListener("click", (e) => { const b = e.target.closest("[data-focus]"); if (b) setFocus(+b.dataset.focus); });
    const view = $("#treeView");
    const act = (e) => {
      const m = e.target.closest("[data-more]");
      if (m) {
        setFocus(+m.dataset.more);
        const f = $('#treeView [data-p="' + focus + '"]');
        if (f) f.focus({ preventScroll: true });
        if (narrow.matches) $("#tree").scrollIntoView({ behavior: glide(), block: "start" });
        return true;
      }
      const n = e.target.closest("[data-p]");
      if (n) { openSlip(pid(n.dataset.p), n); return true; }
      return false;
    };
    view.addEventListener("click", act);
    view.addEventListener("keydown", (e) => { if (e.target.closest("svg") && (e.key === "Enter" || e.key === " ") && act(e)) e.preventDefault(); });

    const input = $("#search"), list = $("#results");
    const run = () => {
      const q = input.value.trim().toLowerCase();
      if (!q) { list.hidden = true; return; }
      const everyone = [1].concat(SIBS.map((x) => x.id), ids.slice(1));
      const hit = everyone.filter((i) => { const x = person(i); return [x.n, x.aka || "", x.living ? "" : years(x), x.p || ""].join(" ").toLowerCase().includes(q); }).slice(0, 12);
      list.innerHTML = hit.length ? hit.map((i) => '<li><button type="button" data-p="' + i + '">' + esc(person(i).n) + "<small>" + esc(cap(years(person(i), true))) + "</small></button></li>").join("") : '<li class="none">No one matches. Try a shorter name.</li>';
      list.hidden = false;
    };
    input.addEventListener("input", run);
    input.addEventListener("focus", run);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { const b = $("[data-p]", list); if (b && !list.hidden) { e.preventDefault(); b.click(); } } });
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { list.hidden = true; input.blur(); openSlip(pid(b.dataset.p), coarse.matches ? document.body : input); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".search")) list.hidden = true; });
    const flip = () => renderTree();
    if (narrow.addEventListener) narrow.addEventListener("change", flip); else if (narrow.addListener) narrow.addListener(flip);
    renderTree();
  }

  /* ---------- person card ---------- */
  const slip = $("#slip"), scrim = $("#scrim");
  const Y0 = 1540, Y1 = 2030;

  function lifebar(p) {
    if (p.living || (!p.b && !p.e)) return "";
    const x = (y) => 12 + ((y - Y0) / (Y1 - Y0)) * 376;
    const b = p.b || p.e, e = p.e || p.b;
    let ticks = "";
    for (let c = 1600; c <= 2000; c += 100) ticks += '<line class="tick" x1="' + f2(x(c)) + '" y1="9" x2="' + f2(x(c)) + '" y2="23"/><text x="' + f2(x(c)) + '" y="40" text-anchor="middle">' + c + "</text>";
    return '<svg class="lifebar" viewBox="0 0 400 46" role="img" aria-label="Where this life falls between 1540 and today"><line class="axis" x1="12" y1="16" x2="388" y2="16"/>' + ticks + '<line class="span t-' + p.c + '" x1="' + f2(x(b)) + '" y1="16" x2="' + f2(x(e)) + '" y2="16"/></svg>';
  }

  const pageUrl = () => location.href.split("#")[0];
  const cardState = () => history.state && history.state.p;

  function openSlip(id, from, fromHistory) {
    const p = person(id);
    if (!p) return;
    const sib = typeof id === "string";
    selected = id;
    if (!slipOpen) opener = from || document.activeElement;
    const child = !sib && id > 1 ? Math.floor(id / 2) : null;
    const fact = (ic, label, val) => '<li><span class="ico">' + icon(ic) + "</span><div><small>" + label + "</small><b>" + esc(val) + "</b></div></li>";
    let facts = "";
    if (p.living) facts = fact("heart", "Today", "Living. Dates are private.");
    else {
      facts += fact("star", "Born", p.bx ? cap(p.bx) : p.b ? (p.approx ? "About " : "") + p.b : "Not known yet");
      facts += fact("cal", "Died", p.ex ? cap(p.ex) : p.e ? (p.approx && !p.b ? "About " : "") + p.e : "Not known yet");
    }
    if (p.p) facts += fact("pin", "Lived in", p.p);
    const kin = [];
    (sib ? [[2, "Father"], [3, "Mother"]] : [[id * 2, "Father"], [id * 2 + 1, "Mother"]]).forEach((x) => {
      kin.push(P[x[0]] ? '<button type="button" data-go="' + x[0] + '"><small>' + x[1] + "</small><b>" + esc(P[x[0]].n) + "</b></button>" : '<div class="unknown"><small>' + x[1] + "</small><b>Not found yet</b></div>");
    });
    if (child) kin.push('<button type="button" class="child" data-go="' + child + '"><small>' + (id % 2 ? "Her" : "His") + " child in this tree</small><b>" + esc(P[child].n) + "</b></button>");
    if (id === 1) SIBS.forEach((x) => kin.push('<button type="button" class="child" data-go="' + x.id + '"><small>' + cap(x.role) + "</small><b>" + esc(x.n) + "</b></button>"));
    if (sib) [1].concat(SIBS.filter((x) => x.id !== id).map((x) => x.id)).forEach((k) => kin.push('<button type="button" class="child" data-go="' + k + '"><small>' + (k === 1 ? "Sister" : cap(person(k).role)) + "</small><b>" + esc(person(k).n) + "</b></button>"));
    const moments = EVENTS.filter((e) => e[1] === id);
    const ev = p.s.map((k) => '<li><a href="' + esc(S[k].u) + '" target="_blank" rel="noopener noreferrer">' + esc(S[k].t) + "</a>" + esc(S[k].n) + '<span class="st">' + esc(ST[S[k].st][1]) + "</span></li>").join("");
    const body = $("#slipBody");
    body.innerHTML =
      '<span class="tier t-' + p.c + '">' + icon(TIER[p.c][2]) + TIER[p.c][0] + "</span>" +
      "<h2>" + esc(p.n) + "</h2>" +
      '<p class="rel">' + esc(sib ? P[1].n.split(" ")[0] + "'s " + p.role + ". This tree is " + (p.role === "brother" ? "his" : "hers") + " too." : rel(id)) + (p.aka ? ". Called " + esc(p.aka) + "." : "") + "</p>" +
      lifebar(p) +
      '<ul class="facts">' + facts + "</ul>" +
      "<h3>What we know</h3><ul class=\"story\">" + sentences(p.d).map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul>" +
      (moments.length ? "<h3>Big moments</h3><ul class=\"moments\">" + moments.map((m) => "<li>" + icon("ring") + "<span><b>" + m[0] + ".</b> " + esc(m[2]) + ".</span></li>").join("") + "</ul>" : "") +
      "<h3>Family</h3><div class=\"kin\">" + kin.join("") + "</div>" +
      (p.s.length ? '<details class="ev"><summary>' + icon("book") + "Where this comes from (" + p.s.length + ")</summary><ul>" + ev + "</ul></details>" : "");
    const canShare = !!(navigator.share || (navigator.clipboard && navigator.clipboard.writeText));
    $("#slipActions").innerHTML =
      '<button type="button" class="btn btn-main" id="slipTree">' + icon("tree") + "In the tree</button>" +
      (sib || onPath.has(id) ? '<button type="button" class="btn btn-gold" id="slipMf">' + icon("ship") + "Mayflower</button>" : "") +
      (canShare ? '<button type="button" class="btn icon-only" id="slipShare" aria-label="Share this card">' + icon("share") + "</button>" : "");
    slip.setAttribute("aria-label", "Card for " + p.n);
    slip.hidden = false;
    scrim.hidden = false;
    slip.style.transform = "";
    document.documentElement.classList.toggle("locked", sheet.matches);
    requestAnimationFrame(() => slip.classList.add("open"));
    body.scrollTop = 0;
    body.focus({ preventScroll: true });
    $("#slipTree").addEventListener("click", () => showInTree(id));
    const mf = $("#slipMf");
    if (mf) mf.addEventListener("click", () => { closeSlip(true, "stay"); $("#mayflower").scrollIntoView({ behavior: glide() }); });
    const sh = $("#slipShare");
    if (sh) sh.addEventListener("click", () => shareCard(id, sh));
    $$("[data-go]", slip).forEach((b) => b.addEventListener("click", () => openSlip(pid(b.dataset.go))));
    // The phone's back button closes the card, and every card has its own address to share.
    if (!fromHistory) {
      try {
        if (slipOpen && cardState()) history.replaceState({ p: id, pushed: !!history.state.pushed }, "", "#p" + id);
        else history.pushState({ p: id, pushed: true }, "", "#p" + id);
      } catch (e) { /* history can be unavailable */ }
    }
    slipOpen = true;
    mark();
  }

  // how: undefined = step back in history, "stay" = keep this history entry, "popped" = the browser already went back
  function closeSlip(silent, how) {
    if (!slipOpen) return;
    slipOpen = false;
    slip.classList.remove("open");
    slip.style.transform = "";
    scrim.hidden = true;
    document.documentElement.classList.remove("locked");
    setTimeout(() => { if (!slipOpen) slip.hidden = true; }, 300);
    if (!silent && opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
    try {
      // Step back only over an entry this page added. A card opened from a shared link has nothing behind it.
      if (how === "popped" || !cardState()) { /* nothing to tidy */ }
      else if (how !== "stay" && history.state.pushed) history.back();
      else history.replaceState(null, "", pageUrl());
    } catch (e) { /* history can be unavailable */ }
  }

  function shareCard(id, btn) {
    const url = pageUrl() + "#p" + id;
    const done = (msg) => {
      btn.setAttribute("aria-label", msg);
      btn.innerHTML = icon("check");
      setTimeout(() => { if (document.contains(btn)) { btn.innerHTML = icon("share"); btn.setAttribute("aria-label", "Share this card"); } }, 1600);
    };
    if (navigator.share) navigator.share({ title: person(id).n + ", Lewis & Bohnsack Family Tree", url: url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => done("Link copied"), () => {});
  }

  function mark() {
    $$("#treeView .node, #treeView .orow").forEach((n) => n.classList.toggle("on", n.dataset.p === String(selected)));
    $$("#fan .sec").forEach((n) => n.classList.toggle("on", n.dataset.p === String(selected)));
  }

  function initSlip() {
    scrim.addEventListener("click", () => closeSlip());
    $("#slipClose").addEventListener("click", () => closeSlip());
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && slipOpen) closeSlip(); });
    window.addEventListener("popstate", (e) => {
      const st = e.state;
      if (st && st.p && person(st.p)) openSlip(st.p, null, true);
      else if (slipOpen) closeSlip(true, "popped");
    });
    // Pull the sheet down to close it.
    const inner = $("#slipBody");
    let x0 = 0, y0 = null, dy = 0, t0 = 0, armed = false, dragging = false;
    slip.addEventListener("touchstart", (e) => {
      if (!sheet.matches || e.touches.length !== 1) { y0 = null; return; }
      armed = !!e.target.closest(".slip-bar") || (inner.contains(e.target) && inner.scrollTop <= 0);
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); dragging = false;
    }, { passive: true });
    slip.addEventListener("touchmove", (e) => {
      if (y0 == null || !armed) return;
      dy = e.touches[0].clientY - y0;
      const dx = e.touches[0].clientX - x0;
      if (!dragging) {
        if (dy > 10 && Math.abs(dy) > Math.abs(dx) * 1.2) { dragging = true; slip.classList.add("drag"); }
        else { if (dy < -6 || Math.abs(dx) > 14) armed = false; return; }
      }
      if (e.cancelable) e.preventDefault();
      slip.style.transform = "translateY(" + Math.max(0, dy) + "px)";
    }, { passive: false });
    const end = () => {
      if (dragging) {
        slip.classList.remove("drag");
        const fast = dy / Math.max(1, Date.now() - t0) > 0.55;
        slip.style.transform = "";
        if (dy > 130 || (fast && dy > 45)) closeSlip();
      }
      y0 = null; dragging = false;
    };
    slip.addEventListener("touchend", end);
    slip.addEventListener("touchcancel", end);
    // A shared link such as ...#p12 opens that person's card.
    const m = /^#p(s?\d+)$/.exec(location.hash);
    if (m && person(pid(m[1]))) {
      try { history.replaceState({ p: pid(m[1]) }, "", location.hash); } catch (e) { /* history can be unavailable */ }
      openSlip(pid(m[1]), null, true);
    }
  }

  /* ---------- Mayflower ---------- */
  function renderMayflower() {
    const lv = MAYFLOWER_PATH.slice(1).map((id) => lvlOf(LINKS[id].g));
    const tally = { strong: 0, needs: 0, missing: 0 };
    lv.forEach((l) => tally[l]++);
    const words = { strong: "strong links", needs: "need a document", missing: "missing" };
    $("#mfTiles").innerHTML = Object.keys(tally).map((k) => '<li><span class="badge b-' + k + '">' + icon(LVL[k][1]) + "</span><div><b>" + tally[k] + "</b><span>" + words[k] + "</span></div></li>").join("");
    $("#mfMeter").innerHTML = lv.map((l) => '<i class="m-' + l + '"></i>').join("");
    $("#mfMeter").setAttribute("aria-label", "The 14 links from William Brewster to " + rootNames + ": " + tally.strong + " strong, " + tally.needs + " need a document, " + tally.missing + " missing.");
    const who = (id) => '<button type="button" class="who" data-p="' + id + '"><b>' + esc(person(id).n) + "</b><span>" + esc(cap(years(person(id), true))) + "</span></button>";
    $("#mfLead").textContent = "William Brewster sailed on the Mayflower in 1620. He may be " + rootNames + "'s " + ord(gen(25110) - 2) + " great-grandfather.";
    $("#mfList").innerHTML = MAYFLOWER_PATH.map((id, i) => {
      const next = MAYFLOWER_PATH[i + 1];
      const head = i === 0 ? '<div class="pair">' + who(25110) + who(25111) + "</div>" : id === 1 && SIBS.length ? '<div class="pair">' + who(1) + SIBS.map((x) => who(x.id)).join("") + "</div>" : who(id);
      let join = "", cls = i ? "p-" + lv[i - 1] : "";
      if (next) {
        const L = LINKS[next], l = lv[i];
        cls += " l-" + l;
        join = '<details class="link"><summary><span class="badge b-' + l + '">' + icon(LVL[l][1]) + "</span>" + LVL[l][0] + chev + '</summary><div class="link-body"><p>' + esc(L.t) + "</p>" + L.s.map((k) => srcBtn(k)).join("") + "</div></details>";
      }
      return '<li class="' + cls.trim() + '"><span class="rung-no" aria-label="Generation ' + (i + 1) + '">' + (i + 1) + "</span>" + head + join + "</li>";
    }).join("");
    $("#mfList").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) openSlip(pid(b.dataset.p), b); });
    $("#mfSteps").innerHTML = NEXT_STEPS.map((s, i) => '<details class="step"' + (i ? "" : " open") + '><summary><span class="n">' + (i + 1) + "</span><span>" + esc(s[0]) + "</span>" + chev + '</summary><div class="step-body"><p>' + esc(s[1]) + "</p>" + s[2].map((l) => srcBtn(l[0], l[1])).join("") + "</div></details>").join("");
    $("#mfAlso").innerHTML = ALSO_RELATED.map((r) => '<article><span class="ico">' + icon(r.icon) + "</span><div><b>" + esc(r.n) + "</b><p>" + esc(r.d) + "</p>" + r.links.map((l) => srcBtn(l[0], l[1])).join("") + "</div></article>").join("");
  }

  /* ---------- families ---------- */
  function renderFamilies() {
    const fam = FAMILIES;
    const grid = $("#famGrid"), tabs = $("#famTabs");
    grid.innerHTML = fam.map((f) => {
      const mine = ids.filter((i) => inBranch(i, f.root));
      const gens = Math.max.apply(null, mine.map(gen)) - 1;
      return '<article style="--c:' + FAM_COLOR[fam.indexOf(f)] + '"><div class="fam-head"><div><h3><i></i>' + f.h + '</h3><p class="count">' + mine.length + ' people, <span class="nb">' + gens + " generation" + (gens === 1 ? "" : "s") + '</span></p></div><div class="glyph">' + famGlyph(f.root) + '</div></div><ol class="route" aria-label="Places this family lived, oldest first">' +
        f.route.map((r) => '<li><span class="stop' + (/\?$/.test(r) ? " maybe" : "") + '">' + icon("pin") + r + "</span></li>").join("") + "</ol>" +
        '<ul class="facts-list know">' + f.know.map((k) => "<li>" + icon("check") + "<span>" + esc(k) + "</span></li>").join("") + "</ul>" +
        '<div class="seek"><b>Still looking for</b><ul class="facts-list">' + f.seek.map((k) => "<li>" + icon("search") + "<span>" + esc(k) + "</span></li>").join("") + "</ul></div>" +
        '<button type="button" class="btn" data-root="' + f.root + '">' + icon("tree") + "Open this branch</button></article>";
    }).join("");
    grid.addEventListener("click", (e) => {
      const b = e.target.closest("[data-root]");
      if (!b) return;
      depth = narrow.matches ? 5 : 99;
      setFocus(+b.dataset.root);
      $("#tree").scrollIntoView({ behavior: glide() });
    });
    // The buttons above the map pick a family. On a phone they also slide the row of cards.
    const short = (h) => h.replace(" and Sears", "").replace(" and Duis", "");
    tabs.innerHTML = '<button type="button" data-i="-1" aria-pressed="true">All four</button>' +
      fam.map((f, i) => '<button type="button" data-i="' + i + '" aria-pressed="false"><i style="background:' + FAM_COLOR[i] + '"></i>' + short(f.h) + "</button>").join("");
    const cards = $$("article", grid);
    const slides = () => grid.scrollWidth > grid.clientWidth + 4;
    const pick = (i, fromSwipe) => {
      $$("button", tabs).forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
      cards.forEach((c, k) => c.classList.toggle("on", k === i));
      selectFamily(i);
      if (i >= 0 && !fromSwipe && slides()) grid.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: glide() });
    };
    tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) pick(+b.dataset.i); });
    $("#mapSvg").addEventListener("click", (e) => { const r = e.target.closest("[data-fam]"); if (r && +r.dataset.fam !== mapSel) pick(+r.dataset.fam); });
    // Swiping the cards by hand moves the map too. Scrolling caused by a button press does not.
    let tick = false, byHand = false;
    grid.addEventListener("touchstart", () => { byHand = true; }, { passive: true });
    grid.addEventListener("scroll", () => {
      if (tick || !byHand) return;
      tick = true;
      requestAnimationFrame(() => {
        tick = false;
        const x = grid.scrollLeft + cards[0].offsetLeft + grid.clientWidth * 0.4;
        let on = 0;
        cards.forEach((c, i) => { if (c.offsetLeft <= x) on = i; });
        if (on !== mapSel) pick(on, true);
      });
    }, { passive: true });
    tabs.addEventListener("pointerdown", () => { byHand = false; });
    buildMap();
  }

  /* ---------- map of where the families lived ---------- */
  const FAM_COLOR = ["#1d3f66", "#d9573a", "#b47a06", "#3f86bf"];
  // Which side of its dot each place name sits on: north, south, east or west.
  const PIN = {
    "Chicago": ["n"], "Los Altos": ["w"], "Morgan Hill": ["s"], "Folsom": ["n"],
    "Alabama": ["s"], "Texas": ["s"], "Roswell": ["n"], "Taft": ["s"], "Galt": ["w"],
    "Plymouth": ["w"], "Cape Cod": ["e"], "Rochester": ["s"],
    "Vermont": ["w"], "Illinois": ["s"], "Iowa": ["w"], "Baltimore": ["s"]
  };
  // The whole map, with open sea to the east for arrivals by ship.
  const WORLD = [MAP.box[0] - 14, MAP.box[1] - 14, MAP.box[2] + 122, MAP.box[3] + 28];
  let mapSel = -1, mapView = WORLD.slice(), mapFrame = 0;

  // A family's stops as points on the map. A stop outside the map, or an arrival by sea, sits out in the Atlantic.
  function routePoints(f) {
    const pts = [];
    f.route.forEach((name) => { pts.push(MAP.places[name] ? { name: name, x: MAP.places[name][0], y: MAP.places[name][1] } : { name: name, soft: true }); });
    if (f.sea) pts.unshift({ name: f.sea, soft: true, ship: true });
    pts.forEach((p, k) => { if (p.soft) { const to = pts[k + 1]; p.x = to.x + 100; p.y = to.y - 56; } });
    return pts;
  }

  function buildMap() {
    let routes = "";
    FAMILIES.forEach((f, i) => {
      const pts = routePoints(f);
      let legs = "", pins = "", n = 0;
      pts.forEach((p, k) => {
        if (k) {
          const a = pts[k - 1], dx = p.x - a.x, dy = p.y - a.y, len = Math.hypot(dx, dy) || 1;
          // Each leg bows gently to the north, like a path drawn by hand.
          let cx = (a.x + p.x) / 2 + dy * 0.16, cy = (a.y + p.y) / 2 - dx * 0.16;
          if (cy > (a.y + p.y) / 2) { cx = (a.x + p.x) / 2 - dy * 0.16; cy = (a.y + p.y) / 2 + dx * 0.16; }
          const d = "M" + f2(a.x) + " " + f2(a.y) + "Q" + f2(cx) + " " + f2(cy) + " " + f2(p.x) + " " + f2(p.y);
          legs += '<path class="hit" d="' + d + '"/><path class="leg' + (a.soft ? " soft" : "") + '"' + (a.soft ? "" : ' pathLength="1"') + ' style="--k:' + (k - 1) + '" d="' + d + '"/>';
        }
        const side = p.soft ? "n" : (PIN[p.name] || ["n"])[0];
        const at = { n: [0, -17, "middle"], s: [0, 27, "middle"], e: [15, 5, "start"], w: [-15, 5, "end"] }[side];
        // The dot can step aside when stops crowd each other. A thin line then ties it back to the true spot.
        pins += '<g class="pin' + (p.soft ? " soft" : "") + '" data-x="' + f2(p.x) + '" data-y="' + f2(p.y) + '" style="--k:' + k + ";transform:translate(" + f2(p.x) + "px," + f2(p.y) + 'px) scale(var(--u))">' +
          '<line class="tie" x1="0" y1="0" x2="0" y2="0"/><circle class="spot" r="3"/><g class="in"><circle class="dot" r="10"/>' +
          (p.ship ? '<use class="mark" href="#i-ship" x="-7" y="-8" width="14" height="14"/>' : '<text class="num" y="4.5" text-anchor="middle">' + (p.soft ? "?" : ++n) + "</text>") +
          '<text class="name" x="' + at[0] + '" y="' + at[1] + '" text-anchor="' + at[2] + '">' + esc(p.name) + "</text></g></g>";
      });
      routes += '<g class="route" data-fam="' + i + '" style="--c:' + FAM_COLOR[i] + '">' + legs + pins + "</g>";
    });
    $("#mapSvg").innerHTML = '<svg viewBox="' + WORLD.join(" ") + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of the United States with the path each of the four families followed."><path class="land" d="' + MAP.land + '"/><path class="borders" d="' + MAP.lines + '"/>' + routes + "</svg>";
    selectFamily(-1, true);
  }

  // The part of the map to show: everything, or one family's stops with room around them for the names.
  function mapTarget(i) {
    const box = $("#mapSvg"), cw = box.clientWidth || 600, ch = box.clientHeight || 400, aspect = cw / ch;
    if (i < 0) {
      const w = Math.max(WORLD[2], WORLD[3] * aspect), h = w / aspect;
      return [WORLD[0] - (w - WORLD[2]) / 2, WORLD[1] - (h - WORLD[3]) / 2, w, h];
    }
    // Fit the stops and their names. A name takes the same space on screen at any zoom, so the fit is
    // worked out a few times over: each pass measures the names at the zoom the last pass arrived at.
    const pts = routePoints(FAMILIES[i]);
    let w = 250, h = 250 / aspect, cx = 0, cy = 0;
    for (let pass = 0; pass < 10; pass++) {
      const u = w / cw;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      pts.forEach((p) => {
        const side = p.soft ? "n" : (PIN[p.name] || ["n"])[0], len = p.name.length * 7.9 + 16, half = Math.max(24, len / 2);
        x0 = Math.min(x0, p.x - (side === "w" ? len + 24 : side === "e" ? 24 : half) * u);
        x1 = Math.max(x1, p.x + (side === "e" ? len + 24 : side === "w" ? 24 : half) * u);
        y0 = Math.min(y0, p.y - (side === "n" ? 46 : 26) * u);
        y1 = Math.max(y1, p.y + (side === "s" ? 50 : 26) * u);
      });
      w = Math.max(250, x1 - x0); h = Math.max(250 / aspect, y1 - y0);
      if (w / h < aspect) w = h * aspect; else h = w / aspect;
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
    }
    return [cx - w / 2, cy - h / 2, w, h];
  }

  function setMapView(v) {
    const svg = $("#mapSvg svg");
    mapView = v;
    svg.setAttribute("viewBox", v.map(f2).join(" "));
    svg.style.setProperty("--u", f2(v[2] / (svg.clientWidth || 600)));
  }

  // Where stops sit closer than a dot's width on screen, move the dots apart so every number can be read.
  function spreadPins(i, view) {
    const cw = $("#mapSvg").clientWidth || 600, u = view[2] / cw, gap = 25;
    $$("#mapSvg .pin").forEach((p) => { p.classList.remove("moved"); $(".in", p).style.transform = ""; });
    const pins = $$('#mapSvg .route[data-fam="' + i + '"] .pin');
    const at = pins.map((p) => [+p.dataset.x / u, +p.dataset.y / u]), pos = at.map((q) => q.slice());
    for (let round = 0; round < 40; round++) {
      for (let a = 0; a < pos.length; a++) for (let b = a + 1; b < pos.length; b++) {
        let dx = pos[b][0] - pos[a][0], dy = pos[b][1] - pos[a][1], d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (gap - d) / 2 + 0.01;
        pos[a][0] -= (dx / d) * push; pos[a][1] -= (dy / d) * push;
        pos[b][0] += (dx / d) * push; pos[b][1] += (dy / d) * push;
      }
    }
    pins.forEach((p, k) => {
      const ox = pos[k][0] - at[k][0], oy = pos[k][1] - at[k][1];
      if (Math.hypot(ox, oy) < 1.5) return;
      p.classList.add("moved");
      $(".in", p).style.transform = "translate(" + f2(ox) + "px," + f2(oy) + "px)";
      const tie = $(".tie", p);
      tie.setAttribute("x2", f2(ox)); tie.setAttribute("y2", f2(oy));
    });
  }

  function selectFamily(i, atOnce) {
    const from = mapView.slice(), to = mapTarget(i);
    mapSel = i;
    $("#famMap").classList.toggle("all", i < 0);
    $$("#mapSvg .route").forEach((r) => {
      r.classList.remove("on");
      if (+r.dataset.fam === i) { r.getBoundingClientRect(); r.classList.add("on"); r.parentNode.appendChild(r); }
    });
    spreadPins(i, to);
    const f = FAMILIES[i];
    const stops = f ? f.route.map((r, k) => (k ? "then " : "") + (/\?$/.test(r) ? "possibly " + r.slice(0, -1) : r)).join(", ") : "";
    $("#mapNote").textContent = i < 0 ? "Tap a family to follow its path."
      : (f.sea ? "Arrived on " + f.sea.replace(/^The /, "the ").replace(",", " in") + ". " : "") + stops.charAt(0).toUpperCase() + stops.slice(1) + ".";
    cancelAnimationFrame(mapFrame);
    if (atOnce || still.matches) { setMapView(to); return; }
    const t0 = performance.now(), ms = 520;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setMapView(from.map((a, k) => a + (to[k] - a) * e));
      if (t < 1) mapFrame = requestAnimationFrame(step);
    };
    mapFrame = requestAnimationFrame(step);
  }

  /* ---------- timeline of lives ---------- */
  let timeMode = "mf";
  function renderLives() {
    const box = $("#lives");
    const W = Math.max(280, Math.floor((box.clientWidth - 12) / textScale()));
    const pick = (i) => (timeMode === "mf" ? onPath.has(i) : inBranch(i, +timeMode));
    const rows = ids.filter((i) => !P[i].living && (P[i].b || P[i].e) && pick(i)).map((i) => {
      const p = P[i], evs = EVENTS.filter((e) => e[1] === i).map((e) => e[0]);
      const b = p.b || Math.min.apply(null, evs.concat([p.e - 28]));
      const e = p.e || Math.min(2026, Math.max.apply(null, evs.concat([p.b + 28])));
      return { i: i, b: b, e: e, noB: !p.b, noE: !p.e };
    }).sort((a, b) => a.b - b.b);
    // Rows are taller on touch screens so each life is easy to hit with a thumb.
    const padL = 10, padR = 10, top = 40, RH = coarse.matches ? 42 : 36, BH = 20;
    const x = (y) => padL + ((y - Y0) / (Y1 - Y0)) * (W - padL - padR);
    // A few dates everyone knows, to show what was going on in the country during each life.
    const HIST = [[1620, "Mayflower"], [1776, "Independence"], [1861, "Civil War"], [1941, "World War II"]];
    // Each date gets its own line of text on a narrow chart, so the names never run into each other.
    const lanes = W < 560 ? HIST.length : 2, H = top + rows.length * RH + 14 + lanes * 16;
    let g = "";
    [[1600, 1700], [1800, 1900], [2000, Y1]].forEach((c) => { g += '<rect class="cent" x="' + f2(x(c[0])) + '" y="26" width="' + f2(x(c[1]) - x(c[0])) + '" height="' + (H - lanes * 16 - 34) + '"/>'; });
    for (let c = 1600; c <= 2000; c += 100) g += '<line class="grid" x1="' + f2(x(c)) + '" y1="26" x2="' + f2(x(c)) + '" y2="' + (H - lanes * 16 - 8) + '"/><text class="gl" x="' + f2(x(c)) + '" y="18" text-anchor="middle">' + c + "</text>";
    const floor = H - lanes * 16 - 8;
    let names = "";
    HIST.forEach((m, k) => {
      const mx = x(m[0]), lane = k % lanes, end = mx + (m[1].length + 5) * 7.2 > W;
      g += '<line class="mark" x1="' + f2(mx) + '" y1="26" x2="' + f2(mx) + '" y2="' + (floor + lane * 16 + 4) + '"/>';
      names += '<text class="marklabel" x="' + f2(mx + (end ? -5 : 5)) + '" y="' + (floor + lane * 16 + 14) + '"' + (end ? ' text-anchor="end"' : "") + ">" + m[0] + " " + m[1] + "</text>";
    });
    g += names;
    let bars = "";
    rows.forEach((r, k) => {
      const p = P[r.i], y = top + k * RH + (RH - 36) / 2, x0 = x(r.b), x1 = Math.max(x(r.e), x0 + 10);
      const opts = [p.n, p.n.replace(/^Captain /, "").split(" ")[0] + " " + surname(p.n), surname(p.n)];
      const right = W - padR - x1 - 10 - (r.noE ? 14 : 0), left = x0 - padL - 10 - (r.noB ? 14 : 0);
      const side = right >= left ? "r" : "l", room = Math.max(right, left);
      const label = opts.find((t) => t.length * 7.4 <= room) || surname(p.n);
      const tx = side === "r" ? x1 + 8 + (r.noE ? 14 : 0) : x0 - 8 - (r.noB ? 14 : 0);
      bars += '<g class="bar" data-p="' + r.i + '" tabindex="0" role="button" aria-label="' + esc(p.n + ", " + years(p, true)) + '">' +
        '<rect class="hit" x="0" y="' + f2(top + k * RH - 8) + '" width="' + W + '" height="' + RH + '"/>' +
        '<rect class="life t-' + p.c + '" x="' + f2(x0) + '" y="' + y + '" width="' + f2(x1 - x0) + '" height="' + BH + '" rx="10"/>' +
        (r.noB ? '<text class="unk" x="' + f2(x0 - 5) + '" y="' + (y + 15) + '" text-anchor="end">?</text>' : "") +
        (r.noE ? '<text class="unk" x="' + f2(x1 + 5) + '" y="' + (y + 15) + '">?</text>' : "") +
        '<text x="' + f2(tx) + '" y="' + (y + 15) + '" text-anchor="' + (side === "r" ? "start" : "end") + '">' + esc(label) + "</text>" +
        EVENTS.filter((e) => e[1] === r.i).map((e) => { const ex = x(e[0]), ey = y + BH / 2; return '<path class="ev" d="M' + f2(ex) + " " + (ey - 8) + "l8 8-8 8-8-8z\"><title>" + esc(e[0] + ". " + e[2]) + "</title></path>"; }).join("") +
        "</g>";
    });
    box.innerHTML = rows.length ? '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Timeline of lives from 1540 to today">' + g + bars + "</svg>" : "<p>No dates for this group yet.</p>";
    const noDates = ids.filter((i) => !P[i].living && !P[i].b && !P[i].e && pick(i)).length;
    $("#livesNote").innerHTML = '<span class="pill-demo">?</span>means a date is not known yet.' + (noDates ? " " + noDates + (noDates === 1 ? " person has" : " people have") + " no dates at all and " + (noDates === 1 ? "is" : "are") + " not shown." : "");
    $$("#timeChips button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === timeMode)));
  }
  function initLives() {
    const modes = [["mf", "Mayflower line"], ["1", "Everyone"], ["4", "Bohnsack"], ["5", "Goldsmith"], ["6", "Lewis and Sears"], ["7", "Majors"]];
    $("#timeChips").innerHTML = modes.map((m) => '<button type="button" data-mode="' + m[0] + '">' + m[1] + "</button>").join("");
    $("#timeChips").addEventListener("click", (e) => { const b = e.target.closest("[data-mode]"); if (b) { timeMode = b.dataset.mode; renderLives(); } });
    const act = (e) => { const b = e.target.closest("[data-p]"); if (b) { openSlip(+b.dataset.p, b); return true; } return false; };
    $("#lives").addEventListener("click", act);
    $("#lives").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && act(e)) e.preventDefault(); });
    renderLives();
  }

  /* ---------- sources ---------- */
  let srcFilter = "all";
  function renderSources() {
    const keys = Object.keys(S), order = ["good", "ok", "blocked", "dead"];
    const count = { good: 0, ok: 0, blocked: 0, dead: 0 };
    keys.forEach((k) => count[ST[S[k].st][0]]++);
    $("#auditSummary").textContent = keys.length + " sources. Every one was opened again on " + AUDIT_DATE + ".";
    $("#srcBar").innerHTML = order.map((q) => '<i class="q-' + q + '" style="width:' + ((count[q] / keys.length) * 100).toFixed(2) + '%"></i>').join("");
    $("#srcBar").setAttribute("aria-label", order.map((q) => count[q] + " " + QUAL[q][0].toLowerCase()).join(", "));
    $("#srcKey").innerHTML = order.map((q) => '<li><i class="q-' + q + '"></i><b>' + count[q] + "</b>" + QUAL[q][0].toLowerCase() + "</li>").join("");
    $("#srcSummary").textContent = "Show all " + keys.length + " sources";
    $("#srcChips").innerHTML = '<button type="button" data-q="all">All</button>' + order.filter((q) => count[q]).map((q) => '<button type="button" data-q="' + q + '">' + QUAL[q][0] + " " + count[q] + "</button>").join("");
    const shown = keys.filter((k) => srcFilter === "all" || ST[S[k].st][0] === srcFilter).sort((a, b) => order.indexOf(ST[S[a].st][0]) - order.indexOf(ST[S[b].st][0]) || S[a].t.localeCompare(S[b].t));
    $("#srcList").innerHTML = shown.map((k) => { const q = ST[S[k].st][0]; return '<li><span class="dot q-' + q + '">' + icon(QUAL[q][1]) + '</span><div><a href="' + esc(S[k].u) + '" target="_blank" rel="noopener noreferrer">' + esc(S[k].t) + "</a><p>" + esc(S[k].n) + ' <span class="st">' + esc(ST[S[k].st][1]) + "</span></p></div></li>"; }).join("");
    $$("#srcChips button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.q === srcFilter)));
  }
  function initSources() {
    const dated = ids.filter((i) => P[i].bx || P[i].ex).length;
    const kindIcon = { Found: "star", Solved: "check", Fixed: "wrench", Check: "q", Private: "lock", Added: "plus" };
    const list = $("#auditList"), more = $("#auditMore");
    list.innerHTML = AUDIT.map((a) => '<li><span class="kind k-' + a.k + '">' + icon(kindIcon[a.k] || "check") + a.k + "</span><b>" + esc(a.t.replace("27 people", dated + " people")) + "</b><p>" + esc(a.d) + '</p><button type="button" data-p="' + a.p + '">' + esc(P[a.p].n) + "</button></li>").join("");
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) openSlip(+b.dataset.p, b); });
    // Only the first few changes show at first. The rest are one tap away.
    const label = (open) => { $("span", more).textContent = open ? "Show fewer" : "Show all " + AUDIT.length + " changes"; more.setAttribute("aria-expanded", String(open)); };
    label(false);
    more.addEventListener("click", () => {
      const open = !list.classList.contains("all");
      list.classList.toggle("all", open);
      label(open);
      if (!open) $(".sub-h").scrollIntoView({ behavior: glide(), block: "start" });
    });
    $("#srcChips").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) { srcFilter = b.dataset.q; renderSources(); } });
    $("#auditDate").textContent = AUDIT_DATE;
    renderSources();
  }

  /* ---------- ask an AI ---------- */
  // The question people paste into an AI. It carries only the address of the plain page, never a name.
  const RECORD_URL = SITE_URL + "family.html";
  const RULES = "Use only what it says. If it does not say something, tell me it is not known yet. Tell me when a fact is still being checked. Use short, simple sentences.\n\nStart with three interesting things about the family. Then ask me what I would like to know.";
  const ASK = "Please read this page about my family:\n" + RECORD_URL + "\n\nIt is our family tree, written out in plain words. " + RULES;

  // Copying happens inside the tap itself, so it still works when the tap also opens another app.
  function copyText(text) {
    let ok = false;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (ok) return Promise.resolve();
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error("no clipboard"));
  }

  function initAsk() {
    const help = $("#askHelp"), more = $("#askMore"), pre = $("#askText");
    pre.textContent = ASK;
    const say = (msg, good) => { help.textContent = msg; help.classList.toggle("ok", !!good); };
    const failed = () => { more.open = true; say("Could not copy. Press and hold the question below to copy it."); };
    const flash = (btn) => {
      const use = $("use", btn), was = use.getAttribute("href");
      use.setAttribute("href", "#i-check");
      setTimeout(() => use.setAttribute("href", was), 1800);
    };
    // ChatGPT and Claude accept a question in the link. Gemini does not, so there the paste does the work.
    const open = { ChatGPT: "https://chatgpt.com/?q=", Claude: "https://claude.ai/new?q=" };
    $$(".ask .ai").forEach((a) => {
      const name = a.dataset.ai;
      if (open[name]) a.href = open[name] + encodeURIComponent(ASK);
      a.addEventListener("click", () => {
        copyText(ASK).then(() => say("Copied. In " + name + ", paste the question and send it.", true), failed);
      });
    });
    $("#askCopy").addEventListener("click", (e) => {
      copyText(ASK).then(() => { flash(e.currentTarget); say("Copied. Paste it into your AI and send it.", true); }, failed);
    });
    const full = $("#askFull");
    full.addEventListener("click", () => {
      const text = "Here is my family tree, written out in plain words. " + RULES + "\n\n-----\n\n" + familyRecord(SITE_URL, true);
      copyText(text).then(() => { flash(full); say("Copied the whole record. Paste it into your AI and send it.", true); }, failed);
    });
  }

  /* ---------- tabs and text size ---------- */
  function redrawCharts() { drawFan(); renderTree(true); renderLives(); }

  function initChrome() {
    const links = $$(".tabs a");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id))); });
      }, { rootMargin: "-45% 0px -50% 0px" });
      ["tree", "mayflower", "families", "timeline", "sources"].forEach((id) => io.observe(document.getElementById(id)));
      io.observe($(".hero"));
    }
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle("scrolled", window.scrollY > 6);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const btn = $("#bigText");
    const set = (on) => { root.classList.toggle("big", on); btn.setAttribute("aria-pressed", String(on)); };
    let saved = false;
    try { saved = localStorage.getItem("bigText") === "1"; } catch (e) { /* storage can be unavailable */ }
    set(saved);
    if (saved) redrawCharts();
    btn.addEventListener("click", () => {
      const on = !root.classList.contains("big");
      set(on);
      try { localStorage.setItem("bigText", on ? "1" : "0"); } catch (e) { /* storage can be unavailable */ }
      redrawCharts();
    });
    // Turning the phone or resizing the window redraws the charts at the new width.
    let timer, lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(timer);
      timer = setTimeout(() => { drawFan(); renderLives(); selectFamily(mapSel, true); if (narrow.matches) renderTree(true); if (!sheet.matches) root.classList.remove("locked"); }, 160);
    });
  }

  renderHero();
  renderFan();
  initTree();
  renderMayflower();
  renderFamilies();
  initLives();
  initSources();
  initAsk();
  initChrome();
  initSlip();
})();
