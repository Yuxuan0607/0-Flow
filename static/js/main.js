/* Page behaviour: reveal on scroll, the time-per-query chart, the real-robot task tabs, video autoplay, BibTeX copy. */
(function () {
  "use strict";
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  var hasIO = "IntersectionObserver" in window;

  // ---- reveal on scroll -------------------------------------------------------------------------------------------
  if (hasIO) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".rv").forEach(function (e) { rio.observe(e); });
  } else $$(".rv").forEach(function (e) { e.classList.add("in"); });

  // ---- chart: time per query and success, Table 1 of the paper -----------------------------------------------------
  // [method, NFE per query, time per query in ms, mean success in %, class]
  var T1 = [
    ["DDPM", "100", 690.83, 97.2, ""], ["FM-UNet", "20", 130.60, 97.7, ""], ["DDIM", "10", 68.87, 97.1, ""],
    ["FM-DiT", "20", 43.22, 98.3, ""], ["OneDP", "1", 10.45, 97.6, "one"], ["A2A", "1", 4.96, 98.9, "one"],
    ["0-Full", "1", 5.03, 98.7, "one"], ["0-Adaptive", "0 / 1", 4.02, 99.3, "ours"], ["0-Fixed", "0 / 1", 2.24, 98.3, "ours"]
  ];
  var bars = $("#ch-time .bars");
  if (bars) {
    var head = h("div", "bar-h", bars);
    ["Method", "NFE", "Time per query", "Success"].forEach(function (t) { h("span", "", head, t); });
    T1.forEach(function (r) {
      var row = h("div", "bar-r " + r[4], bars);
      h("span", "nm", row, r[0]);
      h("span", "nfe", row, r[1]);
      var tr = h("div", "tr", row), fill = h("div", "fill", tr), val = h("span", "val", tr, r[2].toFixed(2) + " ms");
      var pct = 100 * Math.log(r[2]) / Math.log(1000);          // axis from 1 ms to 1000 ms
      fill.setAttribute("data-w", pct.toFixed(2));
      val.style.left = "0%";
      if (pct > 66) val.className = "val in";               // long bars carry their value inside
      h("span", "sr", row, r[3].toFixed(1) + "%");
    });
    var grow = function () {
      bars.classList.add("grown");
      $$(".fill", bars).forEach(function (f) {
        var w = f.getAttribute("data-w");
        f.style.width = w + "%";
        f.nextSibling.style.left = w + "%";
      });
    };
    if (hasIO) new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { grow(); o.disconnect(); } }, { threshold: 0.3 }).observe(bars);
    else grow();
  }

  // ---- real-robot tasks -------------------------------------------------------------------------------------------
  // successes out of 20 evaluation trials per method; null video = no successful trial to show
  var OURS = ["0-Full", "0-Fixed", "0-Adaptive"], BASE = ["A2A", "A2A-DiT", "FM-DiT", "DDIM", "DDPM"];
  var TASKS = [
    { id: "stack_cubes", name: "Stack Cubes", desc: "Sequential pick-and-place. The robot stacks three cubes into a tower with two grasps.",
      n: { "0-Full": 20, "0-Fixed": 20, "0-Adaptive": 20, "A2A": 20, "A2A-DiT": 0, "FM-DiT": 14, "DDIM": 5, "DDPM": 4 } },
    { id: "push_cube", name: "Push Cube", desc: "Pushing without gripper action. The robot pushes one cube into a target region and then a second cube into another.",
      n: { "0-Full": 20, "0-Fixed": 20, "0-Adaptive": 20, "A2A": 20, "A2A-DiT": 10, "FM-DiT": 17, "DDIM": 6, "DDPM": 9 } },
    { id: "store_mango", name: "Store Mango", desc: "Multi-stage. The robot places a mango inside a box and then closes the lid.",
      n: { "0-Full": 20, "0-Fixed": 19, "0-Adaptive": 20, "A2A": 18, "A2A-DiT": 15, "FM-DiT": 10, "DDIM": 8, "DDPM": 12 } },
    { id: "hang_key", name: "Hang Key", desc: "Precise placement. The robot grasps a key and hangs it on a hook, which needs precise alignment before release.",
      n: { "0-Full": 19, "0-Fixed": 18, "0-Adaptive": 19, "A2A": 18, "A2A-DiT": 15, "FM-DiT": 7, "DDIM": 7, "DDPM": 6 } },
    { id: "fold_socks", name: "Fold Socks", desc: "Long-horizon, with a deformable object. The robot lays a sock on the table, folds it, places it in a drawer, and closes the drawer.",
      n: { "0-Full": 18, "0-Fixed": 20, "0-Adaptive": 19, "A2A": 19, "A2A-DiT": 6, "FM-DiT": 8, "DDIM": 3, "DDPM": 4 } }
  ];
  var tabs = $("#task-tabs"), desc = $("#task-desc"), boxO = $("#clips-ours"), boxB = $("#clips-base");
  var vio = hasIO ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
    });
  }, { threshold: 0.35 }) : null;
  function watch(v) { if (vio) vio.observe(v); else v.setAttribute("controls", ""); }

  function clip(task, method, parent) {
    var n = task.n[method], file = "static/videos/" + task.id + "/" + method.toLowerCase();
    if (n === 0) {
      var none = h("div", "clip none", parent);
      none.innerHTML = "<span><b>" + method + "</b><br>0 / 20, no successful trial</span>";
      return;
    }
    var fig = h("figure", "clip", parent), v = h("video", "", fig);
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("preload", "none");
    v.poster = file + ".jpg"; v.src = file + ".mp4";
    var lab = h("span", "lab", fig);
    h("b", "", lab, method); h("em", "", lab, n + " / 20");
    watch(v);
  }
  function showTask(i) {
    var t = TASKS[i];
    $$("video", boxO).concat($$("video", boxB)).forEach(function (v) { if (vio) vio.unobserve(v); v.pause(); v.removeAttribute("src"); v.load(); });
    boxO.innerHTML = ""; boxB.innerHTML = "";
    desc.textContent = t.desc;
    OURS.forEach(function (m) { clip(t, m, boxO); });
    BASE.forEach(function (m) { clip(t, m, boxB); });
    $$(".tab", tabs).forEach(function (b, j) { b.classList.toggle("on", j === i); b.setAttribute("aria-selected", j === i ? "true" : "false"); });
  }
  if (tabs) {
    TASKS.forEach(function (t, i) {
      var b = h("button", "tab", tabs, t.name);
      b.type = "button"; b.setAttribute("role", "tab");
      b.addEventListener("click", function () { showTask(i); });
    });
    showTask(2);
  }
  $$("video[data-auto]").forEach(watch);

  // ---- BibTeX copy ------------------------------------------------------------------------------------------------
  var copy = $("#copy"), bib = $("#bib");
  if (copy && bib) copy.addEventListener("click", function () {
    var done = function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy BibTeX"; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(bib.textContent).then(done, function () {});
    else { var r = document.createRange(); r.selectNodeContents(bib); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand("copy"); done(); } catch (e) {} }
  });

  // ---- nav: mark the section in view ------------------------------------------------------------------------------
  var links = $$("nav.top .links a");
  if (hasIO && links.length) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var nio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a === byId[e.target.id]); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) nio.observe(s); });
  }
})();
