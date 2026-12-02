/* Animation on the framework figure (paper Figure 2). The figure is the paper's PNG, untouched. On an SVG laid over it:
   1. the flow vector and the gray streamlines of the Flow Net flow from the source to the target;
   2. the flow vector then moves down past the Cache, turning dashed as it crosses it, and lands as the reused vector.
   Coordinates are in a 2529 x 1456 box that maps onto the whole image, and were measured on the figure. The streamlines
   are a mask cut from the figure itself (static/img/fw_streamlines.png). render(T) is a pure function of the loop time,
   so #fw=NUM opens on a still frame. Click the figure to pause. The two notes beside the figure light up in turn. */
(function () {
  "use strict";
  var root = document.getElementById("fw");
  if (!root) return;
  var NS = "http://www.w3.org/2000/svg", W = 2529, H = 1456;
  var BLUE = [33, 113, 181], PURPLE = [106, 81, 163];
  var VEC = { y: 565.35, x1: 1000, x2: 1563.5 };                       // the flow vector in the Flow Net, up to its arrowhead
  var HEAD = { back: 3, len: 43, half: 24 };                           // the arrowhead the line carries, a little larger than the figure's
  var DASH = { y: 1150.15, x1: 1020.6, x2: 1561, period: 30.03, on: 15.2 };   // the dashed reused vector below
  var CACHE = { top: 917, bottom: 1030 };                              // the Cache box, top and bottom edge
  var MASK = { x: 1009.68, y: 374.15, w: 540.24, h: 395.13 }, BAND = 230, THICK = 16;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp(x); return x * x * (3 - 2 * x); }
  function seg(t, a, b) { return ease((t - a) / (b - a)); }
  function mix(a, b, u) { return a + (b - a) * u; }
  function colour(u) { return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(mix(BLUE[i], PURPLE[i], clamp(u))); }).join(",") + ")"; }

  var stage = root.querySelector(".fw-stage");
  var svg = el("svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "none", "aria-hidden": "true" }, stage);
  var defs = el("defs", {}, svg);
  var gLine = el("linearGradient", { id: "fw-line", gradientUnits: "userSpaceOnUse", y1: 0, y2: 0 }, defs);
  el("stop", { offset: "0", "stop-color": colour(0) }, gLine);
  el("stop", { offset: "1", "stop-color": colour(1) }, gLine);
  var gBand = el("linearGradient", { id: "fw-band", gradientUnits: "userSpaceOnUse", y1: 0, y2: 0 }, defs);
  // the band is see-through behind its tail and ahead of its front, so only a stretch of each streamline is coloured
  var bandStops = [[0, 0], [0.55, 1], [0.97, 1], [1, 0]].map(function (o) { return el("stop", { offset: o[0], "stop-opacity": o[1] }, gBand); });
  var mask = el("mask", { id: "fw-mask", maskUnits: "userSpaceOnUse", x: MASK.x, y: MASK.y, width: MASK.w, height: MASK.h }, defs);
  var mimg = el("image", { x: MASK.x, y: MASK.y, width: MASK.w, height: MASK.h, preserveAspectRatio: "none" }, mask);
  mimg.setAttribute("href", "static/img/fw_streamlines.png");
  mimg.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "static/img/fw_streamlines.png");
  var band = el("rect", { x: MASK.x, y: MASK.y, width: MASK.w, height: MASK.h, fill: "url(#fw-band)", mask: "url(#fw-mask)", opacity: 0 }, svg);
  var arrow = el("g", { opacity: 0 }, svg);
  var line = el("line", { stroke: "url(#fw-line)", "stroke-width": THICK }, arrow);
  var head = el("polygon", { fill: colour(1) }, arrow);

  var TOTAL = 6.6;
  var notes = [root.querySelector(".fw-note.full"), root.querySelector(".fw-note.reuse")], lit = -1;
  function light(k) {                                                    // 0 = full query, 1 = reuse query, 2 = both
    if (k === lit) return;
    lit = k;
    notes.forEach(function (n, j) { if (n) n.classList.toggle("on", k === 2 || k === j); });
  }
  function setLine(x1, x2, y, o, dash) {
    arrow.setAttribute("opacity", o.toFixed(3));
    if (o <= 0) return;
    head.setAttribute("points", [[x2 - HEAD.back, y - HEAD.half], [x2 + HEAD.len, y], [x2 - HEAD.back, y + HEAD.half]].map(function (q) { return q[0].toFixed(2) + "," + q[1].toFixed(2); }).join(" "));
    line.setAttribute("x1", x1.toFixed(2)); line.setAttribute("x2", x2.toFixed(2));
    line.setAttribute("y1", y.toFixed(2)); line.setAttribute("y2", y.toFixed(2));
    gLine.setAttribute("x1", x1.toFixed(2)); gLine.setAttribute("x2", Math.max(x2, x1 + 1).toFixed(2));
    if (dash) line.setAttribute("stroke-dasharray", dash); else line.removeAttribute("stroke-dasharray");
  }
  function render(T) {
    var t = ((T % TOTAL) + TOTAL) % TOTAL;

    // 1. flow across: a band runs along the gray streamlines while the vector is drawn, 0.2 s to 1.8 s
    var p = (t - 0.2) / 1.6, front = mix(MASK.x, MASK.x + MASK.w + BAND, seg(t, 0.2, 1.8));
    band.setAttribute("opacity", (p > 0 && p < 1 ? 1 : 0));
    gBand.setAttribute("x1", (front - BAND).toFixed(1)); gBand.setAttribute("x2", front.toFixed(1));
    var c = colour((front - BAND / 2 - MASK.x) / MASK.w);
    bandStops.forEach(function (s) { s.setAttribute("stop-color", c); });

    light(t < 3.6 ? 0 : 1);                                               // the note beside the figure follows the vector
    if (t < 0.2) setLine(0, 0, 0, 0);
    else if (t < 2.1) setLine(VEC.x1, mix(VEC.x1, VEC.x2, seg(t, 0.2, 1.8)), VEC.y, 1);
    // 2. the vector keeps its length and moves down to the reuse row, 2.1 s to 4.4 s. While it crosses the Cache its
    //    gaps open, so it arrives as the dashed reused vector, with the same dash period as the one in the figure.
    else {
      var u = seg(t, 2.1, 4.4), y = mix(VEC.y, DASH.y, u);
      var on = mix(DASH.period, DASH.on, ease((y - CACHE.top) / (CACHE.bottom - CACHE.top)));
      setLine(mix(VEC.x1, DASH.x1, u), mix(VEC.x2, DASH.x2, u), y, 1 - seg(t, 5.7, 6.2),
              on > DASH.period - 0.05 ? null : on.toFixed(2) + " " + (DASH.period - on).toFixed(2));
    }
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fixed = /[#&]fw=([\d.]+)/.exec(location.hash);
  var T = fixed ? parseFloat(fixed[1]) : 0, wanted = !reduce && !fixed, visible = false, playing = false, last = 0, raf = 0;
  function tick(now) {
    if (!playing) return;
    T += Math.min(0.1, (now - last) / 1000); last = now;
    render(T);
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    var on = wanted && visible;
    if (on === playing) return;
    playing = on; cancelAnimationFrame(raf);
    if (on) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  stage.addEventListener("click", function () { wanted = !wanted; sync(); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { threshold: 0.2 }).observe(stage);
  else visible = true;
  if (fixed || !reduce) render(T); else light(2);
  sync();
})();
