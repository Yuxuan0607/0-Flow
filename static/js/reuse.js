/* Animation on the training / inference figure of flow vector reuse. The figure is the paper's PNG with its white margins cropped. Arrows drawn
   on an SVG laid over it retrace what the figure shows:
     training   the anchor's flow vector is computed, detached (it turns dashed on the way down), carried to the current
                query and placed on its starting point;
     inference  the flow vector of the full query is cached, then carried to the next three queries in turn.
   Every position, the dash period and the dash phase were measured on the figure, in the uncropped figure's pixels (2355 x 2048), so a
   moving arrow lands exactly on the arrow drawn there. render(T) is a pure function of the loop time; #rt=NUM opens on a
   still frame. Click the figure to pause. */
(function () {
  "use strict";
  var stage = document.getElementById("rt");
  if (!stage) return;
  var NS = "http://www.w3.org/2000/svg", W = 2355, H = 2048;
  var BLUE = "rgb(33,113,181)", PURPLE = "rgb(106,81,163)";
  var PERIOD = 27, ON = 12.8, THICK = 15, DOT = 16, HEAD = { len: 46, half: 21 };
  // an arrow: tail (centre of its dot), tip, and where its first dash starts, measured from the tail
  function A(px, py, qx, qy, phase) { return { p: [px, py], q: [qx, qy], phase: phase == null ? 31.2 : phase }; }
  var T = { solid: A(304.2, 648.0, 519, 646.5), below: A(294.5, 965.2, 515, 964.3), curBelow: A(1080.5, 968.8, 1301, 967.5), curIn: A(1073.1, 671.4, 1302, 669.2, 29.5) };
  var I = { solid: A(304.5, 1496.5, 517, 1495.3), below: A(306.7, 1813.9, 527, 1812.5),
            next: [{ below: A(777.3, 1788.5, 997.5, 1787.3), inside: A(761.5, 1487.9, 986.5, 1488.5, 26.5), dip: 60 },
                   { below: A(1247.6, 1767.2, 1468, 1766), inside: A(1222.1, 1490.1, 1450, 1486.3, 28.5), dip: 80 },
                   { below: A(1723, 1734.2, 1943, 1733), inside: A(1712.4, 1392.2, 1935, 1390.2, 25.5), dip: 100 }] };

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
  function between(a, b, u, dip) {                                        // an arrow part of the way from a to b, sagging by dip
    var sag = dip ? dip * Math.sin(Math.PI * Math.pow(u, 0.7)) : 0;
    return { p: [mix(a.p[0], b.p[0], u), mix(a.p[1], b.p[1], u) + sag], q: [mix(a.q[0], b.q[0], u), mix(a.q[1], b.q[1], u) + sag], phase: mix(a.phase, b.phase, u) };
  }

  var svg = el("svg", { viewBox: "31 71 2069 1916", preserveAspectRatio: "none", "aria-hidden": "true" }, stage);
  var defs = el("defs", {}, svg);
  function sprite(k) {
    var grad = el("linearGradient", { id: "rt-g" + k, gradientUnits: "userSpaceOnUse" }, defs);
    el("stop", { offset: "0", "stop-color": BLUE }, grad); el("stop", { offset: "1", "stop-color": PURPLE }, grad);
    var g = el("g", { opacity: 0 }, svg);
    return { g: g, grad: grad, line: el("line", { stroke: "url(#rt-g" + k + ")", "stroke-width": THICK }, g),
             head: el("polygon", { fill: PURPLE }, g), dot: el("circle", { r: DOT, fill: BLUE }, g) };
  }
  var S = [0, 1, 2, 3, 4].map(sprite);

  // draw sprite s as arrow a: on = dash length (PERIOD = solid), grown = fraction of its length drawn so far
  function place(s, a, o, on, grown) {
    s.g.setAttribute("opacity", clamp(o).toFixed(3));
    if (o <= 0) return;
    var px = a.p[0], py = a.p[1], dx = a.q[0] - px, dy = a.q[1] - py, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    var tip = grown == null ? L : Math.max(DOT + HEAD.len, L * grown), base = tip - HEAD.len + 2;
    function at(d, n) { return (px + ux * d - uy * (n || 0)).toFixed(2) + "," + (py + uy * d + ux * (n || 0)).toFixed(2); }
    var a0 = at(DOT + 1).split(","), a1 = at(base).split(",");
    s.line.setAttribute("x1", a0[0]); s.line.setAttribute("y1", a0[1]); s.line.setAttribute("x2", a1[0]); s.line.setAttribute("y2", a1[1]);
    s.grad.setAttribute("x1", px); s.grad.setAttribute("y1", py); s.grad.setAttribute("x2", px + ux * L); s.grad.setAttribute("y2", py + uy * L);
    if (on == null || on > PERIOD - 0.05) s.line.removeAttribute("stroke-dasharray");
    else {
      s.line.setAttribute("stroke-dasharray", on.toFixed(2) + " " + (PERIOD - on).toFixed(2));
      s.line.setAttribute("stroke-dashoffset", (PERIOD - (a.phase - DOT - 1)).toFixed(2));
    }
    s.head.setAttribute("points", at(base, -HEAD.half) + " " + at(tip) + " " + at(base, HEAD.half));
    s.dot.setAttribute("cx", px.toFixed(2)); s.dot.setAttribute("cy", py.toFixed(2));
  }
  // one vector is drawn where it is computed, then moves down to the row below, turning dashed on the way
  function computeAndDrop(s, t, solid, below, fade) {
    if (t < 0.2) return place(s, solid, 0);
    if (t < 1.2) return place(s, solid, 1, PERIOD, seg(t, 0.2, 1.0));
    var u = seg(t, 1.2, 2.2);
    place(s, between(solid, below, u), fade, mix(PERIOD, ON, ease((u - 0.3) / 0.5)));
  }

  var T_LEN = 5.4, I_LEN = 7.9, TOTAL = T_LEN + I_LEN;
  function render(time) {
    var t = ((time % TOTAL) + TOTAL) % TOTAL, k;
    for (k = 0; k < S.length; k++) S[k].g.setAttribute("opacity", 0);
    if (t < T_LEN) {                                                        // ---- training
      var out = 1 - seg(t, 5.0, 5.4);
      if (t < 2.3) computeAndDrop(S[0], t, T.solid, T.below, 1);
      else if (t < 3.5) place(S[0], between(T.below, T.curBelow, seg(t, 2.3, 3.4), 55), 1, ON);
      else place(S[0], between(T.curBelow, T.curIn, seg(t, 3.5, 4.3)), out, ON);
    } else {                                                                // ---- inference
      t -= T_LEN;
      var gone = 1 - seg(t, 7.2, 7.7);
      computeAndDrop(S[1], t, I.solid, I.below, gone);                      // the cached vector stays below the first query
      I.next.forEach(function (n, j) {
        var t0 = 2.4 + 1.1 * j, s = S[2 + j];
        if (t < t0) return;
        if (t < t0 + 1.0) place(s, between(I.below, n.below, seg(t, t0, t0 + 1.0), n.dip), 1, ON);
        else place(s, between(n.below, n.inside, seg(t, t0 + 1.0, t0 + 1.7)), gone, ON);
      });
    }
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fixed = /[#&]rt=([\d.]+)/.exec(location.hash);
  var now0 = fixed ? parseFloat(fixed[1]) : 0, wanted = !reduce && !fixed, visible = false, playing = false, last = 0, raf = 0;
  function tick(now) {
    if (!playing) return;
    now0 += Math.min(0.1, (now - last) / 1000); last = now;
    render(now0);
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
  if (fixed || !reduce) render(now0);
  sync();
})();
