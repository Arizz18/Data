/* Quicksort presentation page
   Student: Ariz Huseynov
   Plain JavaScript. Sections: helpers, slide navigation, partition engine,
   stepper widget, lab, worst-case experiment, charts, quiz. */
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n) => Number(n).toLocaleString("en-US");

  function swap(a, i, j) { const t = a[i]; a[i] = a[j]; a[j] = t; }

  // Draw a row of bars. cls: array of class names (one per value),
  // ptrs: optional {index: "i"} labels shown under bars, scan: index with outline.
  function renderRow(el, values, cls, opts) {
    opts = opts || {};
    const min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    const span = max - min || 1;
    const hMax = opts.hMax || 110, hMin = opts.hMin || 36;
    el.innerHTML = values.map(function (v, k) {
      const h = Math.round(hMin + ((v - min) / span) * (hMax - hMin));
      const c = (cls && cls[k]) || "";
      const p = (opts.ptrs && opts.ptrs[k]) || "";
      return '<div class="cell ' + c + '"><div class="bar" style="height:' + h + 'px">' + v +
        '</div><div class="idx">' + k + '</div><div class="ptr">' + p + "</div></div>";
    }).join("");
  }

  /* ---------- slide navigation ---------- */
  const slides = $$(".slide");
  const dots = $("#dots");
  let cur = 0;
  slides.forEach(function (s, k) {
    const b = document.createElement("button");
    b.textContent = k + 1;
    b.setAttribute("aria-label", "Go to slide " + (k + 1));
    b.addEventListener("click", function () { show(k); });
    dots.appendChild(b);
  });
  function show(k, fromHash) {
    k = Math.max(0, Math.min(slides.length - 1, k));
    cur = k;
    slides.forEach(function (s, i) { s.classList.toggle("active", i === k); });
    $$("#dots button").forEach(function (b, i) { b.classList.toggle("on", i === k); });
    $("#bar").style.width = ((k + 1) / slides.length * 100) + "%";
    $("#prev").disabled = k === 0;
    $("#next").disabled = k === slides.length - 1;
    $("#main").scrollTop = 0;
    if (!fromHash) { try { history.replaceState(null, "", "#s" + (k + 1)); } catch (e) { /* ignore */ } }
    document.title = "Quicksort: the power of a good pivot";
  }
  $("#prev").addEventListener("click", function () { show(cur - 1); });
  $("#next").addEventListener("click", function () { show(cur + 1); });
  document.addEventListener("keydown", function (e) {
    const t = e.target.tagName;
    if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { show(cur + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { show(cur - 1); }
  });
  function fromHash() {
    const m = /^#s(\d+)$/.exec(location.hash);
    show(m ? Number(m[1]) - 1 : 0, true);
  }
  window.addEventListener("hashchange", fromHash);

  /* ---------- partition engine (Lomuto) ---------- */
  function choosePivot(a, lo, hi, m) {
    if (m === "first") return lo;
    if (m === "last") return hi;
    if (m === "middle") return Math.floor((lo + hi) / 2);
    if (m === "random") return lo + Math.floor(Math.random() * (hi - lo + 1));
    if (m === "median3") {
      const mid = Math.floor((lo + hi) / 2);
      const t = [[a[lo], lo], [a[mid], mid], [a[hi], hi]].sort(function (x, y) { return x[0] - y[0]; });
      return t[1][1];
    }
    return hi;
  }
  // Partition a[lo..hi] around the element at index p. Returns final pivot index.
  function lomuto(a, lo, hi, p) {
    swap(a, p, hi);
    const pv = a[hi];
    let i = lo - 1;
    for (let j = lo; j < hi; j++) { if (a[j] <= pv) { i++; swap(a, i, j); } }
    swap(a, i + 1, hi);
    return i + 1;
  }

  // Record every step of ONE partition so the viewer can step through it.
  function partitionSteps(arr, pIdx) {
    const a = arr.slice(), hi = a.length - 1, steps = [];
    const pv = a[pIdx];
    function snap(o) { steps.push(Object.assign({ arr: a.slice(), i: -1, j: -1, pPos: hi, done: false, stage: "scan" }, o)); }
    snap({ stage: "choose", pPos: pIdx, msg: "Choose the pivot: " + pv + " (position " + pIdx + ")." +
      (pIdx === hi ? " It is already at the end." : "") });
    if (pIdx !== hi) {
      const other = a[hi];
      swap(a, pIdx, hi);
      snap({ stage: "move", msg: "Move the pivot " + pv + " to the end. It swaps places with " + other + "." });
    }
    let i = -1;
    for (let j = 0; j < hi; j++) {
      const v = a[j];
      let msg;
      if (v <= pv) {
        i++;
        if (i !== j) {
          const w = a[i];
          swap(a, i, j);
          msg = "Compare " + v + " with " + pv + ". It is smaller or equal. Move i to " + i + " and swap " + w + " with " + v + ".";
        } else {
          msg = "Compare " + v + " with " + pv + ". It is smaller or equal. It is already in place (i = j = " + i + "), so no swap is needed.";
        }
      } else {
        msg = "Compare " + v + " with " + pv + ". It is larger. No swap.";
      }
      snap({ i: i, j: j, msg: msg });
    }
    const first = a[i + 1];
    swap(a, i + 1, hi);
    const left = a.slice(0, i + 1), right = a.slice(i + 2);
    snap({ i: i, j: hi, pPos: i + 1, done: true, stage: "done",
      msg: "Put the pivot in its final place: swap " + pv + " with " + first + ". Left side: " + left.length +
        " value(s). Right side: " + right.length + " value(s)." });
    return { steps: steps, left: left.length, right: right.length };
  }

  function renderStep(el, st) {
    const n = st.arr.length, cls = [], ptrs = {};
    for (let k = 0; k < n; k++) {
      let c = "";
      if (st.done) { c = k === st.pPos ? "pivot" : (k < st.pPos ? "small" : "large"); }
      else if (st.stage === "choose") { c = k === st.pPos ? "pivot" : ""; }
      else if (k === n - 1) { c = "pivot"; }
      else if (k <= st.i) { c = "small"; }
      else if (k <= st.j) { c = "large"; }
      if (!st.done && st.j === k) c += " scan";
      cls.push(c);
    }
    if (!st.done && st.stage === "scan") {
      if (st.i >= 0) ptrs[st.i] = "i";
      if (st.j >= 0) ptrs[st.j] = (ptrs[st.j] ? ptrs[st.j] + " " : "") + "j";
    }
    renderRow(el, st.arr, cls, { ptrs: ptrs });
  }

  /* ---------- stepper widget ---------- */
  function Stepper(root) {
    const arrEl = $(".arr", root), msgEl = $(".msg", root), cntEl = $(".step-counter", root);
    const bPrev = $('[data-act="prev"]', root), bNext = $('[data-act="next"]', root), bPlay = $('[data-act="play"]', root);
    let steps = [], k = 0, timer = null;
    function stop() { if (timer) { clearInterval(timer); timer = null; } bPlay.textContent = "▶ Play"; }
    function draw() {
      if (!steps.length) return;
      renderStep(arrEl, steps[k]);
      msgEl.textContent = steps[k].msg;
      cntEl.textContent = "Step " + (k + 1) + " of " + steps.length;
      bPrev.disabled = k === 0;
      bNext.disabled = k === steps.length - 1;
    }
    function go(d) { k = Math.max(0, Math.min(steps.length - 1, k + d)); draw(); }
    root.addEventListener("click", function (e) {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.getAttribute("data-act");
      if (act === "next") { stop(); go(1); }
      else if (act === "prev") { stop(); go(-1); }
      else if (act === "reset") { stop(); k = 0; draw(); }
      else if (act === "play") {
        if (timer) { stop(); return; }
        if (k === steps.length - 1) k = 0;
        draw();
        bPlay.textContent = "⏸ Pause";
        timer = setInterval(function () {
          if (k >= steps.length - 1) { stop(); return; }
          go(1);
          if (k >= steps.length - 1) stop();
        }, 1100);
      }
    });
    return { set: function (s) { stop(); steps = s; k = 0; draw(); } };
  }

  /* ---------- slide 1, 2, 3, 8 static pictures ---------- */
  const sample = [8, 3, 1, 7, 0, 10, 2];
  const done = [1, 0, 2, 7, 3, 10, 8];
  renderRow($("#hero-arr"), done, ["small", "small", "pivot", "large", "large", "large", "large"], { hMax: 170 });
  renderRow($("#p2-before"), [72, 91, 64, 85, 78], ["acc", "acc", "acc", "acc", "acc"], { hMax: 90, hMin: 50 });
  renderRow($("#p2-after"), [64, 72, 78, 85, 91], ["acc", "acc", "acc", "acc", "acc"], { hMax: 90, hMin: 50 });
  $$("#p2-before, #p2-after").forEach(function (e) { e.classList.add("compact"); });
  renderRow($("#d1"), sample, ["", "", "", "", "", "", "pivot"], { hMax: 70, hMin: 24 });
  renderRow($("#d2"), done, ["small", "small", "pivot", "large", "large", "large", "large"], { hMax: 70, hMin: 24 });
  renderRow($("#d3"), [0, 1, 2, 3, 7, 8, 10], ["acc", "acc", "pivot", "acc", "acc", "acc", "acc"], { hMax: 70, hMin: 24 });
  $$("#d1, #d2, #d3, #m3").forEach(function (e) { e.classList.add("compact"); });
  renderRow($("#m3"), sample, ["scan", "", "", "pivot scan", "", "", "scan"], { hMax: 80, hMin: 24 });

  /* ---------- slide 5: fixed worked example + trace ---------- */
  const st5 = Stepper($("#stepper5"));
  st5.set(partitionSteps(sample, 6).steps);

  (function buildTrace() {
    const a = sample.slice(), rows = [];
    (function qs(lo, hi) {
      if (lo >= hi) return;
      const before = a.slice(lo, hi + 1);
      const pv = a[hi];
      const p = lomuto(a, lo, hi, hi);
      rows.push({ before: before, pv: pv, l: a.slice(lo, p), r: a.slice(p + 1, hi + 1) });
      qs(lo, p - 1);
      qs(p + 1, hi);
    })(0, a.length - 1);
    const tb = $("#trace5 tbody");
    const f = function (x) { return "[" + x.join(", ") + "]"; };
    tb.innerHTML = rows.map(function (r, k) {
      return "<tr><td>" + (k + 1) + '</td><td class="num">' + f(r.before) + '</td><td class="num">' + r.pv +
        '</td><td class="num">' + f(r.l) + " | <b>" + r.pv + "</b> | " + f(r.r) + "</td></tr>";
    }).join("");
  })();

  /* ---------- slide 6: pivot lab ---------- */
  const lab = { vals: sample.slice(), p: 6, method: "last" };
  const st6 = Stepper($("#stepper6"));
  function labParse() {
    const parts = $("#lab-input").value.split(/[\s,;]+/).filter(Boolean);
    const nums = parts.map(Number);
    const err = $("#lab-error");
    if (parts.length < 2 || parts.length > 12) { err.textContent = "Enter between 2 and 12 whole numbers, for example 5, 2, 9, 1."; return null; }
    if (nums.some(function (x) { return !Number.isInteger(x) || x < -99 || x > 999; })) { err.textContent = "Use whole numbers from -99 to 999 only."; return null; }
    err.textContent = ""; return nums;
  }
  function labRefresh() {
    const n = lab.vals.length;
    if (lab.method) lab.p = choosePivot(lab.vals, 0, n - 1, lab.method);
    $$("#lab-methods [data-m]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-m") === lab.method); });
    // clickable initial array
    const pick = $("#lab-pick");
    const min = Math.min.apply(null, lab.vals), max = Math.max.apply(null, lab.vals), span = max - min || 1;
    pick.innerHTML = lab.vals.map(function (v, k) {
      const h = Math.round(36 + ((v - min) / span) * 74);
      return '<button type="button" class="cell pickable ' + (k === lab.p ? "pivot" : "") + '" data-k="' + k +
        '" aria-label="Value ' + v + ' at position ' + k + (k === lab.p ? ", chosen as pivot" : "") +
        '"><div class="bar" style="height:' + h + 'px">' + v + '</div><div class="idx">' + k + '</div><div class="ptr">' +
        (k === lab.p ? "pivot" : "") + "</div></button>";
    }).join("");
    const plan = partitionSteps(lab.vals, lab.p);
    st6.set(plan.steps);
    const L = plan.left, R = plan.right, tot = L + R + 1;
    $("#lab-l").style.width = (L / tot * 97) + "%";
    $("#lab-r").style.width = (R / tot * 97) + "%";
    const mn = Math.min(L, R), mx = Math.max(L, R);
    let v;
    if (L + R === 0) v = "Only one value: nothing to split.";
    else if (mn === 0) v = "Worst possible split: " + L + " on the left, " + R + " on the right. One side is empty, so this partition removed only one value.";
    else if (mn / mx >= 0.5) v = "Well balanced: " + L + " on the left, " + R + " on the right.";
    else if (mn / (L + R) >= 0.25) v = "Fairly balanced: " + L + " on the left, " + R + " on the right.";
    else v = "Unbalanced: " + L + " on the left, " + R + " on the right.";
    $("#lab-verdict").textContent = v;
  }
  $("#lab-pick").addEventListener("click", function (e) {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    lab.method = null; lab.p = Number(b.getAttribute("data-k")); labRefresh();
  });
  $("#lab-methods").addEventListener("click", function (e) {
    const b = e.target.closest("[data-m]");
    if (!b) return;
    lab.method = b.getAttribute("data-m"); labRefresh();
  });
  function setVals(v) { lab.vals = v; $("#lab-input").value = v.join(", "); if (lab.method === null) lab.method = "last"; labRefresh(); }
  $("#lab-apply").addEventListener("click", function () { const v = labParse(); if (v) { lab.vals = v; if (lab.method === null) lab.method = "last"; labRefresh(); } });
  $("#lab-input").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#lab-apply").click(); });
  $("#lab-shuffle").addEventListener("click", function () {
    const v = []; for (let k = 1; k <= 9; k++) v.push(k * 3 + (k % 2)); // 9 distinct values, then shuffle
    for (let k = v.length - 1; k > 0; k--) swap(v, k, Math.floor(Math.random() * (k + 1)));
    setVals(v);
  });
  $("#lab-sorted").addEventListener("click", function () { setVals([2, 4, 6, 8, 10, 12, 14, 16, 18]); });
  labRefresh();

  /* ---------- slide 7: worst-case experiment ---------- */
  function makeArray(type, n) {
    const a = [];
    for (let k = 1; k <= n; k++) a.push(type === "equal" ? 7 : k);
    if (type === "reverse") a.reverse();
    if (type === "shuffled") for (let k = n - 1; k > 0; k--) swap(a, k, Math.floor(Math.random() * (k + 1)));
    return a;
  }
  // Count comparisons with an explicit stack (no deep recursion).
  function countComparisons(arr, method) {
    const a = arr.slice(), stack = [[0, a.length - 1]];
    let c = 0;
    while (stack.length) {
      const r = stack.pop(), lo = r[0], hi = r[1];
      if (lo >= hi) continue;
      c += hi - lo;
      const p = lomuto(a, lo, hi, choosePivot(a, lo, hi, method));
      stack.push([lo, p - 1]); stack.push([p + 1, hi]);
    }
    return c;
  }
  const METHODS = [["first", "First element"], ["last", "Last element"], ["middle", "Middle element"], ["median3", "Median of three"], ["random", "Random element"]];
  function runExperiment() {
    const type = $("#ex-type").value, n = Number($("#ex-n").value);
    const data = makeArray(type, n), worst = n * (n - 1) / 2;
    $("#ex-table tbody").innerHTML = METHODS.map(function (m) {
      const c = countComparisons(data, m[0]);
      const pct = Math.max(1.5, c / worst * 100);
      return "<tr><td>" + m[1] + '</td><td class="num">' + fmt(c) + '</td><td><div style="background:var(--line);border-radius:6px;height:16px"><div style="width:' +
        pct.toFixed(1) + "%;height:16px;border-radius:6px;background:" + (c / worst > 0.5 ? "var(--pivot)" : "var(--accent)") + '"></div></div></td></tr>';
    }).join("");
    const nlogn = Math.round(n * Math.log2(n));
    let extra = "";
    if (type === "equal") extra = " With all values equal, Lomuto sends every value to the left side, so every method is quadratic.";
    else if (type === "shuffled") extra = " Random order protects every method here. Run it again: the numbers change a little.";
    else extra = " First and last pivots are bad on ordered data. Middle, median of three and random stay near n log₂ n.";
    $("#ex-note").textContent = "n = " + n + ": the worst case n(n − 1)/2 = " + fmt(worst) + ". For comparison, n · log₂ n ≈ " + fmt(nlogn) + "." + extra;
  }
  $("#ex-run").addEventListener("click", runExperiment);
  runExperiment();

  /* ---------- SVG charts ---------- */
  function svgEl(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e); return e;
  }
  (function levelsChart() {
    const s = $("#svg-levels"), u = 20, x0 = 10;
    svgEl(s, "text", { x: x0, y: 16, "font-size": 14, "font-weight": 700 }, "Worst case: extreme pivot every time");
    for (let k = 1; k <= 14; k++) {
      svgEl(s, "rect", { x: x0, y: 24 + (k - 1) * 11, width: (15 - k) * u, height: 9, rx: 2, style: "fill:var(--pivot)" });
    }
    svgEl(s, "text", { x: x0, y: 192, "font-size": 12, style: "fill:var(--muted)" }, "14 levels: 14 + 13 + 12 + … + 1 comparisons");
    svgEl(s, "text", { x: 300, y: 104, "font-size": 20, "font-weight": 800, style: "fill:var(--pivot)" }, "Total 105");
    svgEl(s, "text", { x: x0, y: 226, "font-size": 14, "font-weight": 700 }, "Balanced: pivot near the middle");
    [14, 12, 8].forEach(function (w, k) {
      svgEl(s, "rect", { x: x0, y: 236 + k * 26, width: w * u, height: 22, rx: 4, style: "fill:var(--accent)" });
      svgEl(s, "text", { x: x0 + 8, y: 252 + k * 26, "font-size": 13, "font-weight": 700, style: "fill:#fff" }, w + " comparisons");
    });
    svgEl(s, "text", { x: x0, y: 326, "font-size": 12, style: "fill:var(--muted)" }, "only 3 levels for 15 values (about log₂ n)");
    svgEl(s, "text", { x: 300, y: 270, "font-size": 20, "font-weight": 800, style: "fill:var(--accent)" }, "Total 34");
  })();
  (function growthChart() {
    const s = $("#svg-growth"), L = 52, R = 420, T = 36, B = 268, N = 30, Y = 900;
    const X = function (n) { return L + (n / N) * (R - L); }, Yp = function (v) { return B - (v / Y) * (B - T); };
    [0, 300, 600, 900].forEach(function (v) {
      svgEl(s, "line", { x1: L, x2: R, y1: Yp(v), y2: Yp(v), style: "stroke:var(--line)" });
      svgEl(s, "text", { x: L - 8, y: Yp(v) + 4, "text-anchor": "end", "font-size": 12, style: "fill:var(--muted)" }, v);
    });
    [0, 10, 20, 30].forEach(function (n) {
      svgEl(s, "text", { x: X(n), y: B + 18, "text-anchor": "middle", "font-size": 12, style: "fill:var(--muted)" }, n);
    });
    svgEl(s, "text", { x: (L + R) / 2, y: B + 38, "text-anchor": "middle", "font-size": 13, style: "fill:var(--muted)" }, "n (number of values)");
    svgEl(s, "text", { x: 14, y: 14, "font-size": 13, style: "fill:var(--muted)" }, "operations");
    let p1 = [], p2 = [];
    for (let n = 1; n <= N; n++) { p1.push(X(n) + "," + Yp(n * n)); p2.push(X(n) + "," + Yp(n * Math.log2(n))); }
    svgEl(s, "polyline", { points: p1.join(" "), fill: "none", "stroke-width": 3, style: "stroke:var(--pivot)" });
    svgEl(s, "polyline", { points: p2.join(" "), fill: "none", "stroke-width": 3, style: "stroke:var(--accent)" });
    svgEl(s, "text", { x: X(1.5), y: Yp(560), "font-size": 15, "font-weight": 700, style: "fill:var(--pivot)" }, "n² (worst case)");
    svgEl(s, "text", { x: X(1.5), y: Yp(400), "font-size": 15, "font-weight": 700, style: "fill:var(--accent)" }, "n log₂ n (typical)");
    svgEl(s, "circle", { cx: X(30), cy: Yp(900), r: 5, style: "fill:var(--pivot)" });
    svgEl(s, "circle", { cx: X(30), cy: Yp(30 * Math.log2(30)), r: 5, style: "fill:var(--accent)" });
  })();

  /* ---------- copy code ---------- */
  $("#copy-code").addEventListener("click", function () {
    const msg = $("#copy-msg");
    try {
      navigator.clipboard.writeText($("#code").textContent).then(
        function () { msg.textContent = "Copied."; },
        function () { msg.textContent = "Copy was blocked. Select the code and press Ctrl+C."; });
    } catch (e) { msg.textContent = "Copy was blocked. Select the code and press Ctrl+C."; }
  });

  /* ---------- quiz ---------- */
  const QUIZ = [
    { q: "What is a pivot?", a: "A value used to partition the array", w: ["A method for storing data", "The final sorted array"],
      why: "The pivot divides the other values into a left group (≤ pivot) and a right group (> pivot)." },
    { q: "What causes the worst case of Quicksort?", a: "An empty group and a group of n − 1 values, again and again", w: ["Two groups of equal size", "Choosing a random pivot"],
      why: "Each partition then removes only one value, so the total work is (n − 1) + (n − 2) + … + 1 = Θ(n²)." },
    { q: "What is the expected time complexity with randomised pivots?", a: "O(n log n)", w: ["O(n²)", "O(1)"],
      why: "Random pivots give reasonably balanced splits on average, about log₂ n levels with n work each." },
    { q: "Which algorithm guarantees O(n log n) time even in the worst case?", a: "Merge Sort", w: ["Quicksort", "Bubble Sort"],
      why: "Merge Sort always splits exactly in half. The price is O(n) extra memory." },
    { q: "What does the median-of-three method choose as the pivot?", a: "The middle value of the first, middle and last elements", w: ["The smallest of all values", "The average of all values"],
      why: "It avoids the worst case for sorted and reverse-sorted arrays." }
  ];
  (function buildQuiz() {
    const box = $("#quiz");
    let score = 0, answered = 0;
    function shuffle(arr) { const a = arr.slice(); for (let k = a.length - 1; k > 0; k--) swap(a, k, Math.floor(Math.random() * (k + 1))); return a; }
    function render() {
      score = 0; answered = 0;
      box.innerHTML = QUIZ.map(function (it, qi) {
        const opts = shuffle([it.a].concat(it.w));
        return '<div class="q" data-q="' + qi + '"><b>' + (qi + 1) + ". " + it.q + "</b>" +
          opts.map(function (o) { return '<button type="button" class="opt" data-right="' + (o === it.a) + '">' + o + "</button>"; }).join("") +
          '<div class="fb" aria-live="polite"></div></div>';
      }).join("") + '<div class="score" id="score" aria-live="polite"></div><button class="btn" id="quiz-reset" type="button" style="margin-top:8px">Try again</button>';
    }
    box.addEventListener("click", function (e) {
      if (e.target.id === "quiz-reset") { render(); return; }
      const b = e.target.closest(".opt");
      if (!b || b.disabled) return;
      const q = b.closest(".q"), it = QUIZ[Number(q.getAttribute("data-q"))];
      const ok = b.getAttribute("data-right") === "true";
      $$(".opt", q).forEach(function (o) {
        o.disabled = true;
        if (o.getAttribute("data-right") === "true") o.classList.add("right");
      });
      if (!ok) b.classList.add("wrong");
      const fb = $(".fb", q);
      fb.innerHTML = (ok ? '<b class="good">Correct.</b> ' : '<b class="bad">Not quite.</b> ') + it.why;
      answered++; if (ok) score++;
      if (answered === QUIZ.length) {
        $("#score").textContent = "Your score: " + score + " / " + QUIZ.length + (score === QUIZ.length ? " Perfect!" : "");
      }
    });
    render();
  })();

  fromHash();
})();
