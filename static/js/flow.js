/* Animated version of paper Figure 1(b): latent flow at four consecutive queries, for FM, A2A and 0-Flow.
 *
 * The fields, card frames and flow lines are the figure's own (static/data/flow_data.js, exported with the
 * figure's card kit). This script only decides WHEN each line is drawn:
 *   FM      every query starts from noise and walks its 10-step path          (20 network evaluations per query)
 *   A2A     every query takes one step from the robot's history               (1 per query)
 *   0-Flow  the first query takes one step and caches the flow vector; the
 *           next three move the cached vector onto the new starting point     (1, then 0, 0, 0)
 * One timeline s in [0, 4 + HOLD] drives all three rows; render(s) is a pure function of s, so the slider can scrub.
 */
(function () {
  "use strict";
  var D = window.FLOW_DATA;
  if (!D) return;

  var NS = "http://www.w3.org/2000/svg", ST = D.style, N = 4, HOLD = 1.1, TOTAL = N + HOLD, SEG_MS = 2600;
  var COPY = {
    fm: { name: "FM", desc: "Multi-step, from noise at every query" },
    a2a: { name: "A2A", desc: "One step from the robot's history at every query" },
    zero: { name: "0-Flow", desc: "One step, then the cached flow vector is reused" }
  };

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, w) { return a + (b - a) * w; }
  function ease(x) { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function rgb(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
  var CS = rgb(ST.col_src), CA = rgb(ST.col_act);
  function mix(w) { return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(lerp(CS[i], CA[i], w)); }).join(",") + ")"; }

  // polyline helpers -----------------------------------------------------------------------------------------------
  function measure(pts) {
    var cum = [0];
    for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return cum;
  }
  // the first `frac` of the polyline, by vertex index when `byStep` (FM: equal time per step), else by length
  function partial(pts, cum, frac, byStep) {
    var n = pts.length - 1, out = [pts[0]], i, w;
    if (frac <= 0) return { pts: out, head: pts[0] };
    if (frac >= 1) return { pts: pts, head: pts[n] };
    if (byStep) { i = Math.floor(frac * n); w = frac * n - i; }
    else {
      var target = frac * cum[n];
      for (i = 0; i < n - 1 && cum[i + 1] < target; i++) { /* find the segment */ }
      w = (target - cum[i]) / (cum[i + 1] - cum[i] || 1);
    }
    for (var j = 1; j <= i; j++) out.push(pts[j]);
    var head = [lerp(pts[i][0], pts[i + 1][0], w), lerp(pts[i][1], pts[i + 1][1], w)];
    out.push(head);
    return { pts: out, head: head };
  }
  function dOf(pts) { return "M" + pts.map(function (p) { return p[0].toFixed(2) + "," + p[1].toFixed(2); }).join(" L"); }

  // build ------------------------------------------------------------------------------------------------------------
  var gid = 0;
  // opts.keys: which rows; opts.compact: only the cards, no labels, counters or controls (the cover motif)
  function make(root, opts) {
  var colEls = [], r0 = D.rows[0];
  if (!opts.compact) {
    var head = h("div", "flow-head", root);
    h("div", "ttl", head, "Control step");
    var cols = h("div", "cols", head);
    D.labels.forEach(function (lab, k) {
      var s = h("span", "", cols, lab);
      s.style.left = (100 * (r0.card_x[k] + r0.card_w / 2) / r0.w) + "%";
      colEls.push(s);
    });
  }

  var rows = D.rows.filter(function (R) { return opts.keys.indexOf(R.key) >= 0; }).map(function (R) {
    var row = h("div", "frow", root); row.setAttribute("data-key", R.key);
    var meta = h("div", "fmeta", opts.compact ? null : row);
    var copy = COPY[R.mode || R.key];
    h("span", "fname", meta, copy.name);
    h("span", "fdesc", meta, copy.desc);
    var nfeWrap = h("span", "fnfe", meta), nfe = h("b", "", nfeWrap, "0");
    nfeWrap.appendChild(document.createTextNode("network evaluations"));
    var state = h("span", "fstate", meta, "");
    var box = h("div", "fsvg", row);
    var svg = el("svg", { viewBox: "0 0 " + R.w + " " + R.h, role: "img", "aria-label": copy.name + ": " + copy.desc }, box);
    var defs = el("defs", {}, svg);
    el("g", {}, svg).innerHTML = R.bg;
    R.tracks.forEach(function (t) {
      el("path", { d: dOf(t), fill: "none", stroke: ST.track, "stroke-width": ST.track_w, "stroke-dasharray": ST.track_dash, opacity: 0.75 }, svg);
    });
    (R.caps || []).forEach(function (c) {          // captions inside the cards, sheared with them (cover motif)
      el("text", { transform: "translate(" + c.x + "," + c.y + ") skewY(-6)", "text-anchor": "middle", "font-size": 24,
                   "font-family": '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', "font-weight": 500,
                   fill: c.full ? ST.col_src : ST.col_act }, svg).textContent = c.t;
    });
    var cards = R.cards.map(function (C) {
      var g = el("g", {}, svg);
      var lines = C.lines.map(function (pts) {
        var a = pts[0], b = pts[pts.length - 1], id = "fg" + (gid++);
        var lg = el("linearGradient", { id: id, gradientUnits: "userSpaceOnUse", x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, defs);
        el("stop", { offset: 0, "stop-color": ST.col_src }, lg);
        el("stop", { offset: 1, "stop-color": ST.col_act }, lg);
        var path = el("path", { fill: "none", stroke: "url(#" + id + ")", "stroke-width": ST.line_w, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
        return { pts: pts, cum: measure(pts), path: path, grad: lg };
      });
      // beads (FM), then end dots, then the moving head, so that dots sit on top of every line
      lines.forEach(function (L) {
        L.beads = [];
        if (L.pts.length > 2) [2, 4, 6, 8].forEach(function (j) {
          if (j < L.pts.length - 1) L.beads.push({ j: j, e: el("circle", { cx: L.pts[j][0], cy: L.pts[j][1], r: ST.dot_r - ST.bead_sw / 2, fill: "#fff", stroke: mix(j / (L.pts.length - 1)), "stroke-width": ST.bead_sw }, g) });
        });
      });
      lines.forEach(function (L) {
        var a = L.pts[0], b = L.pts[L.pts.length - 1];
        L.act = el("circle", { cx: b[0], cy: b[1], r: ST.dot_r, fill: ST.col_act }, g);
        L.src = el("circle", { cx: a[0], cy: a[1], r: ST.dot_r, fill: ST.col_src }, g);
        L.head = el("circle", { r: ST.dot_r + 1.5, fill: "#fff", "stroke-width": 2.4 }, g);
      });
      return { g: g, lines: lines };
    });
    return { R: R, cards: cards, nfe: nfe, state: state };
  });

  // one card at draw fraction f (0 = only the starting points, 1 = finished); ghost = 0-Flow reuse in progress
  function drawCard(card, visible, f, byStep, ghost) {
    card.g.style.display = visible ? "" : "none";
    if (!visible) return;
    card.lines.forEach(function (L) {
      var p;
      if (ghost) {
        // the cached vector travels from where it was computed (ghost.from) to this card's starting point
        var a = [lerp(ghost.from[L.i][0][0], L.pts[0][0], ghost.w), lerp(ghost.from[L.i][0][1], L.pts[0][1], ghost.w)];
        var b = [lerp(ghost.from[L.i][1][0], L.pts[1][0], ghost.w), lerp(ghost.from[L.i][1][1], L.pts[1][1], ghost.w)];
        L.path.setAttribute("d", dOf([a, b]));
        L.path.setAttribute("stroke-dasharray", "7 7");
        L.path.setAttribute("opacity", lerp(0.55, 1, ghost.w));
        L.grad.setAttribute("x1", a[0]); L.grad.setAttribute("y1", a[1]); L.grad.setAttribute("x2", b[0]); L.grad.setAttribute("y2", b[1]);
        L.act.style.display = "none";
        L.head.style.display = "none";
        return;
      }
      p = partial(L.pts, L.cum, f, byStep);
      L.path.setAttribute("d", dOf(p.pts));
      L.path.removeAttribute("stroke-dasharray");
      L.path.setAttribute("opacity", 1);
      var a0 = L.pts[0], b0 = L.pts[L.pts.length - 1];
      L.grad.setAttribute("x1", a0[0]); L.grad.setAttribute("y1", a0[1]); L.grad.setAttribute("x2", b0[0]); L.grad.setAttribute("y2", b0[1]);
      L.act.style.display = f >= 1 ? "" : "none";
      var moving = f > 0 && f < 1;
      L.head.style.display = moving ? "" : "none";
      if (moving) {
        L.head.setAttribute("cx", p.head[0]); L.head.setAttribute("cy", p.head[1]);
        L.head.setAttribute("stroke", mix(f));
      }
      L.beads.forEach(function (bd) { bd.e.style.display = f * (L.pts.length - 1) >= bd.j ? "" : "none"; });
    });
  }
  rows.forEach(function (row) { row.cards.forEach(function (c) { c.lines.forEach(function (L, i) { L.i = i; }); }); });

  function setState(row, text, cls) {
    if (row._t !== text) { row.state.textContent = text; row._t = text; }
    var c = "fstate" + (cls ? " " + cls : "");
    if (row.state.className !== c) row.state.className = c;
  }
  function setNfe(row, v) { if (row._n !== v) { row.nfe.textContent = v; row._n = v; } }

  function render(s) {
    s = clamp(s, 0, TOTAL);
    var done = s >= N, k = done ? N - 1 : Math.floor(s), u = done ? 1 : s - k;
    colEls.forEach(function (e, i) { e.classList.toggle("on", i === k); });
    rows.forEach(function (row) {
      var key = row.R.mode || row.R.key;
      row.cards.forEach(function (card, c) {
        if (c < k) return drawCard(card, true, 1, key === "fm");
        if (c > k) return drawCard(card, false);
        if (key === "fm") {
          var f = clamp((u - 0.06) / 0.80, 0, 1), step = Math.floor(f * 10 + 1e-6);
          drawCard(card, true, f, true);
          setNfe(row, 20 * k + 2 * step);
          setState(row, "step " + Math.min(step + (f >= 1 ? 0 : 1), 10) + " / 10", "");
        } else if (key === "a2a" || k === 0) {
          var g = ease((u - 0.06) / 0.36);
          drawCard(card, true, g, false);
          setNfe(row, k + (u > 0.06 ? 1 : 0));
          setState(row, key === "a2a" ? "1 step" : "full · 1 step", key === "a2a" ? "" : "full");
        } else {
          var w = ease((u - 0.06) / 0.40), prev = row.cards[k - 1].lines.map(function (L) { return L.pts; });
          if (w < 1) drawCard(card, true, 0, false, { from: prev, w: w });
          else drawCard(card, true, 1, false);
          setNfe(row, 1);
          setState(row, "reuse · 0 steps", "reuse");
        }
      });
    });
  }

  // controls ---------------------------------------------------------------------------------------------------------
  var ctl = h("div", "flow-ctl", opts.compact ? null : root);
  var play = h("button", "play", ctl);
  play.type = "button"; play.setAttribute("aria-label", "Play or pause the animation");
  play.innerHTML = '<svg class="i-pause" viewBox="0 0 14 14"><rect x="2" y="1" width="3.6" height="12" rx="1"/><rect x="8.4" y="1" width="3.6" height="12" rx="1"/></svg>' +
                   '<svg class="i-play" viewBox="0 0 14 14"><path d="M3 1.2v11.6a.6.6 0 0 0 .92.5l9-5.8a.6.6 0 0 0 0-1l-9-5.8a.6.6 0 0 0-.92.5z"/></svg>';
  var scrub = h("input", "scrub", ctl);
  scrub.type = "range"; scrub.min = 0; scrub.max = 1000; scrub.value = 0; scrub.setAttribute("aria-label", "Animation position");
  var legend = h("div", "legend", ctl);
  legend.innerHTML = '<span><i style="background:' + ST.col_src + '"></i>source sample</span><span><i style="background:' + ST.col_act + '"></i>action</span><span><i class="ln"></i>reused flow vector</span>';

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fixed = !opts.compact && /[#&]flow=([\d.]+)/.exec(location.hash);          // #flow=2.3 opens on a still frame
  var s = fixed ? parseFloat(fixed[1]) : reduce ? TOTAL : 0, playing = false, wanted = !reduce && !fixed, visible = false, last = 0, raf = 0;
  function show() { render(s); scrub.value = Math.round(1000 * s / TOTAL); }
  function tick(now) {
    if (!playing) return;
    s += (now - last) / SEG_MS; last = now;
    if (s >= TOTAL) s = 0;
    show();
    raf = requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    if (on === playing) return;
    playing = on;
    play.classList.toggle("paused", !on);
    cancelAnimationFrame(raf);
    if (on) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  play.addEventListener("click", function () { wanted = !playing; if (wanted && s >= TOTAL) s = 0; setPlaying(wanted); });
  scrub.addEventListener("input", function () { wanted = false; setPlaying(false); s = TOTAL * scrub.value / 1000; render(s); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      setPlaying(visible && wanted);
    }, { threshold: 0.25 }).observe(root);
  } else setPlaying(wanted);
  play.classList.toggle("paused", true);
  show();
  }

  var main = document.getElementById("flow"), motif = document.getElementById("cover-flow");
  if (main) make(main, { keys: ["fm", "a2a", "zero"], compact: false });
  if (motif) make(motif, { keys: ["cover"], compact: true });
})();
