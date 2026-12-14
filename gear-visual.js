/**
 * ForgeAI — gear-visual.js
 * "Pinion & Gear — Before / After Design" panels for Step 1 and Step 9.
 *
 * Pure vanilla JS, no libraries. Nothing is recalculated here: every number
 * (z1, z2, N1, N2, materials, m, d1, d2, a, b, verdict) is read from the object
 * returned by Engine.solveQuestionAutonomously().
 *
 * Usage (from spur-gear.js, after the step cards are rendered):
 *   window.ForgeGearVisual.mount(stepsGrid, result);
 * It fills every element with data-gv="before" or data-gv="after".
 *
 * Geometry: pitch radius r = m·z/2, addendum r + m (0.8m for 20° stub),
 * dedendum r − 1.25m, both gears drawn to the same scale (px per mm).
 * Mesh: θ2 = π + π/z2 − (z1/z2)·θ1, so the pinion tooth on the line of
 * centres sits in a gear tooth gap, and ω2 = −ω1·z1/z2 (opposite direction).
 */
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var TAU = Math.PI * 2;
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var mqPrint = window.matchMedia ? window.matchMedia("print") : null;

  // Before design there is no common module: the two gears are drawn with
  // deliberately unequal tooth sizes (fractions of the final module).
  var BEFORE_M1 = 0.78;
  var BEFORE_M2 = 1.18;

  // Step 9 sequence timing (ms), about 2.5 s in total
  var T_SETTLE = 700;      // wobble and free spin die out, centres line up
  var T_MORPH_A = 300;     // teeth change to the common module m
  var T_MORPH_B = 1200;
  var T_ALIGN_A = 1000;    // gear turns so its gaps face the pinion teeth
  var T_ALIGN_B = 1500;
  var T_CLOSE_A = 1350;    // gap closes until the centre distance equals a
  var T_LOCK = 2000;       // lock: flash, green line, badge stamp, labels
  var SPIN_UP_S = 0.6;     // seconds to reach full speed after locking

  var OMEGA_SAFE = 0.9;    // rad/s of the pinion on screen (slowed down)
  var OMEGA_UNSAFE = 0.4;

  var instances = [];
  var rafId = 0;
  var lastTs = 0;
  var printing = false;
  var uid = 0;

  /* ------------------------------------------------------------------ helpers */
  function reduced() { return !!(mqReduce && mqReduce.matches); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function deg(rad) { return (rad * 180) / Math.PI; }
  function wrapPitch(d, p) {
    d = ((d % p) + p) % p;
    return d > p / 2 ? d - p : d;
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(v);
  }
  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  function sv(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function circlePath(cx, cy, r) {
    return "M" + (cx + r).toFixed(2) + " " + cy.toFixed(2) +
      " A" + r.toFixed(2) + " " + r.toFixed(2) + " 0 1 0 " + (cx - r).toFixed(2) + " " + cy.toFixed(2) +
      " A" + r.toFixed(2) + " " + r.toFixed(2) + " 0 1 0 " + (cx + r).toFixed(2) + " " + cy.toFixed(2) + " Z ";
  }

  /* --------------------------------------------------------- gear geometry */
  // Outline of a spur gear centred on (0,0), tooth 0 centred on angle 0,
  // in px (s = px per mm). Holes are sub-paths cut out with fill-rule evenodd.
  function gearPath(z, m, s, stub, isWheel) {
    var r = (m * z) / 2;
    var ra = r + (stub ? 0.8 : 1) * m;
    var rf = Math.max(r - 1.25 * m, r * 0.55);
    var pitch = TAU / z;
    var tanA = Math.tan((20 * Math.PI) / 180);
    var backlash = 0.04 * m;

    // half tooth thickness (as an angle) at radius rho, straight-flank approximation
    function half(rho) {
      var t = (Math.PI * m) / 4 - backlash - (rho - r) * tanA;
      return Math.max(t, 0.08 * m) / rho;
    }
    var hRoot = Math.min(half(rf), pitch * 0.46);
    var hPitch = half(r);
    var hTip = half(ra);

    var d = "";
    function P(rho, a) {
      return (rho * s * Math.cos(a)).toFixed(2) + " " + (rho * s * Math.sin(a)).toFixed(2);
    }
    var rfs = (rf * s).toFixed(2);
    for (var k = 0; k < z; k++) {
      var c = k * pitch;
      d += (k === 0 ? "M" : "A" + rfs + " " + rfs + " 0 0 1 ") + P(rf, c - hRoot) + " ";
      d += "L" + P(r, c - hPitch) + " L" + P(ra, c - hTip) + " L" + P(ra, c + hTip) +
        " L" + P(r, c + hPitch) + " L" + P(rf, c + hRoot) + " ";
    }
    d += "A" + rfs + " " + rfs + " 0 0 1 " + P(rf, -hRoot) + " Z ";

    // bore (and lightening holes on the big gear)
    var rb = isWheel ? Math.max(rf * 0.07, Math.min(rf * 0.3, 2.2 * m)) : rf * 0.3;
    d += circlePath(0, 0, rb * s);
    if (isWheel) {
      // small lightening holes on a ring between the hub and the rim
      var rc = (rb * 2 + rf * 0.78) / 2;
      var hr = Math.min(rf * 0.085, (rf * 0.78 - rb * 2) * 0.32, rc * Math.sin(Math.PI / 6) * 0.6);
      if (hr * s > 3) {
        for (var h = 0; h < 6; h++) {
          var ang = (h * TAU) / 6 + Math.PI / 6;
          d += circlePath(rc * s * Math.cos(ang), rc * s * Math.sin(ang), hr * s);
        }
      }
    }
    return d;
  }

  // Faint rim and hub rings on the big gear (drawn lines, not cut-outs)
  function wheelRings(z, m, s) {
    var r = (m * z) / 2;
    var rf = Math.max(r - 1.25 * m, r * 0.55);
    var rb = Math.max(rf * 0.07, Math.min(rf * 0.3, 2.2 * m));
    return circlePath(0, 0, rf * 0.84 * s) + circlePath(0, 0, rb * 2 * s);
  }

  /* ---------------------------------------------------------- data mapping */
  function dataFrom(res) {
    var s2 = res.step2_velocityRatio || {};
    var s3 = res.step3_weakest || {};
    var c = res.checks || {};
    var s9 = res.step9_conclusion || {};
    return {
      z1: Number(s2.z1),
      z2: Number(s2.z2),
      n1: s2.n1,
      n2: s2.n2,
      mat1: (s3.pinionMat && s3.pinionMat.name) || "",
      mat2: (s3.gearMat && s3.gearMat.name) || "",
      m: Number(c.moduleMm),
      d1: c.d1,
      d2: c.d2,
      a: Number(c.centerDistance),
      b: c.b,
      safe: !!s9.allSafe,
      stub: /stub/i.test(s3.toothProfileLabel || ""),
    };
  }

  function valid(d) {
    return d.z1 >= 4 && d.z2 >= 4 && d.z1 <= 400 && d.z2 <= 2000 && d.m > 0 && isFinite(d.a) && d.a > 0;
  }

  /* ------------------------------------------------------------- the panel */
  function Visual(host, kind, data) {
    var self = this;
    var id = ++uid;
    this.kind = kind;
    this.d = data;
    this.host = host;
    this.L = null;
    this.pathKey = "";
    this.badgeW = 0;
    this.visible = false;
    this.timers = [];
    this.st = { th1: 0, th2: Math.PI + Math.PI / data.z2, T: -1, locked: false, spin: 0, align: null, alignFrom: 0, meshOff: 0 };

    host.className = "gv-panel gv-" + kind;
    host.innerHTML = "";
    host.setAttribute("role", "img");

    var head = el("div", "gv-head", host);
    el("span", "gv-title", head).textContent =
      "Pinion & Gear — " + (kind === "after" ? "After Design" : "Before Design");

    if (kind === "after") {
      var dims = el("div", "gv-dims", head);
      [["d₁", data.d1], ["d₂", data.d2], ["a", data.a], ["b", data.b]].forEach(function (p, k) {
        var chip = el("span", "gv-dim", dims);
        chip.style.setProperty("--k", k);
        chip.textContent = p[0] + " = " + num(p[1]) + " mm";
      });
    }

    var stage = (this.stage = el("div", "gv-stage", host));
    var svg = (this.svg = sv("svg", { class: "gv-svg", "aria-hidden": "true", focusable: "false", preserveAspectRatio: "xMidYMid meet" }, stage));

    var defs = sv("defs", {}, svg);
    var grad = sv("radialGradient", { id: "gvGlow" + id }, defs);
    sv("stop", { offset: "0", "stop-color": "#ffd3a8", "stop-opacity": "1" }, grad);
    sv("stop", { offset: "0.35", "stop-color": "#ff8a3d", "stop-opacity": "0.85" }, grad);
    sv("stop", { offset: "1", "stop-color": "#ff8a3d", "stop-opacity": "0" }, grad);

    function makeGear(cls) {
      var outer = sv("g", { class: "gv-gear " + cls }, svg);
      var pitchC = sv("circle", { class: "gv-pitch", cx: 0, cy: 0, r: 1 }, outer);
      var rot = sv("g", {}, outer);
      var body = sv("path", { class: "gv-body", d: "" }, rot);
      var ring = sv("path", { class: "gv-ring", d: "" }, rot);
      sv("circle", { class: "gv-hub", cx: 0, cy: 0, r: 2.4 }, outer);
      return { outer: outer, pitch: pitchC, rot: rot, body: body, ring: ring };
    }
    this.gWheel = makeGear("gv-gear--wheel");
    this.gPin = makeGear("gv-gear--pinion");

    this.line = sv("line", { class: "gv-line", x1: 0, y1: 0, x2: 0, y2: 0 }, svg);
    this.flash = sv("circle", { class: "gv-flash", cx: 0, cy: 0, r: 16, fill: "url(#gvGlow" + id + ")" }, svg);
    this.pl1 = sv("text", { class: "gv-pitch-label", "text-anchor": "middle" }, svg);
    this.pl2 = sv("text", { class: "gv-pitch-label", "text-anchor": "start" }, svg);

    this.badge = el("span", "gv-badge", stage);

    var lp = el("div", "gv-label gv-label--pinion", stage);
    var lpT = el("b", "", lp);
    lpT.textContent = "Pinion · z₁ = " + data.z1 + (data.mat1 ? " · " + data.mat1 : "");
    lpT.title = lpT.textContent;
    el("span", "", lp).textContent = "N₁ = " + num(data.n1) + " rpm";

    var lg = el("div", "gv-label gv-label--gear", stage);
    var lgT = el("b", "", lg);
    lgT.textContent = "Gear · z₂ = " + data.z2 + (data.mat2 ? " · " + data.mat2 : "");
    lgT.title = lgT.textContent;
    el("span", "", lg).textContent = "N₂ = " + num(data.n2) + " rpm";

    this.setUnmatchedText();

    // Re-fit on resize
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(function () { self.relayout(); });
      this.ro.observe(stage);
    } else {
      this.onResize = function () { self.relayout(); };
      window.addEventListener("resize", this.onResize);
    }

    // Run only while on screen; start the Step 9 sequence when it scrolls into view
    if (window.IntersectionObserver) {
      this.io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          self.visible = en.isIntersecting;
          if (en.isIntersecting && en.intersectionRatio >= 0.45) self.trigger();
          if (self.visible) kick();
        });
      }, { threshold: [0, 0.45] });
      this.io.observe(host);
    } else {
      this.visible = true;
      this.trigger();
    }

    if (reduced() || printing) this.showStatic();
    this.relayout();
  }

  Visual.prototype.setUnmatchedText = function () {
    var d = this.d;
    this.host.classList.remove("is-locked", "is-unsafe");
    this.badge.textContent = "Module unknown · Not meshed";
    this.pl1.textContent = "d = ?";
    this.pl2.textContent = "d = ?";
    this.host.setAttribute("aria-label",
      "Pinion with " + d.z1 + " teeth and gear with " + d.z2 + " teeth before design: module unknown, gears not meshed.");
    this.badgeW = this.badge.offsetWidth;
  };

  Visual.prototype.setLockedText = function () {
    var d = this.d;
    this.host.classList.add("is-locked");
    this.host.classList.toggle("is-unsafe", !d.safe);
    this.badge.textContent = d.safe
      ? "✓ Matched · m = " + num(d.m) + " mm"
      : "Meshed · m = " + num(d.m) + " mm · Not safe — increase module";
    this.pl1.textContent = "d₁ = " + num(d.d1) + " mm";
    this.pl2.textContent = "d₂ = " + num(d.d2) + " mm";
    this.host.setAttribute("aria-label",
      "Pinion and gear meshed with module " + num(d.m) + " mm: d1 = " + num(d.d1) + " mm, d2 = " + num(d.d2) +
      " mm, centre distance a = " + num(d.a) + " mm, face width b = " + num(d.b) + " mm" +
      (d.safe ? "." : ". Design not safe, increase module."));
    this.badgeW = this.badge.offsetWidth;
  };

  // Fit both gears to the stage at one common scale (px per mm).
  Visual.prototype.layout = function () {
    var W = this.stage.clientWidth;
    var H = this.stage.clientHeight;
    if (W < 60 || H < 60) return false;
    var d = this.d;
    var small = H < 230;
    var top = small ? 34 : 40;      // badge band
    var bottom = small ? 44 : 50;   // label band
    var band = H - top - bottom;
    var add = d.stub ? 0.8 : 1;
    var Ra1 = d.m * (d.z1 / 2 + add);                       // pinion outer radius (largest state)
    var Ra2 = d.m * BEFORE_M2 * (d.z2 / 2 + add);           // gear outer radius (largest state)
    var gapMM = 0.55 * Ra1 + 2.5 * d.m;                     // visible gap before design
    var distB = d.m * BEFORE_M1 * d.z1 / 2 + d.m * BEFORE_M2 * d.z2 / 2 + gapMM;
    var spanMM = Ra1 + distB + Ra2;
    var pad = 14;
    var maxPin = band / 2 - 14;                             // leaves room for the "d = ?" label
    var sFull = Math.min((W - 2 * pad) / spanMM, (band - 6) / (2 * Ra2), maxPin / Ra1);
    var minPin = band * 0.28;
    var s, pcx;
    if (sFull * Ra1 >= minPin) {
      // both gears fit completely
      s = sFull;
      pcx = (W - spanMM * s) / 2 + Ra1 * s;
    } else {
      // large ratio: keep the pinion readable, the gear enters from the right edge
      s = maxPin / Ra1;
      pcx = Math.max(pad + Ra1 * s + 6, W * 0.14);
    }
    this.L = { W: W, H: H, s: s, pcx: pcx, cy: top + band / 2, top: top, add: add, gapMM: gapMM, dy: Math.min(band * 0.07, 10) };
    this.svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    this.pathKey = "";
    this.badgeW = this.badge.offsetWidth;
    return true;
  };

  Visual.prototype.relayout = function () {
    if (printing) return;          // keep the screen geometry while printing
    if (this.layout()) this.draw(performance.now() / 1000, !animating());
  };

  Visual.prototype.meshRaw = function (th1) {
    var d = this.d;
    return Math.PI + Math.PI / d.z2 - (d.z1 / d.z2) * th1;
  };

  Visual.prototype.trigger = function () {
    var self = this;
    if (this.kind !== "after" || this.st.locked || this.st.T >= 0 || this.pending) return;
    if (reduced() || printing) { this.showStatic(); return; }
    this.pending = true;
    this.timers.push(setTimeout(function () {
      self.pending = false;
      if (!self.st.locked) { self.st.T = 0; kick(); }
    }, 250));
  };

  Visual.prototype.lock = function (quiet) {
    var st = this.st;
    if (st.locked) return;
    st.locked = true;
    st.meshOff = st.th2 - this.meshRaw(st.th1);   // a whole number of gear tooth pitches
    st.spin = 0;
    this.setLockedText();
    if (!quiet) {
      var flash = this.flash;
      var badge = this.badge;
      flash.classList.remove("is-on");
      badge.classList.remove("is-stamp");
      void badge.offsetWidth;
      flash.classList.add("is-on");
      badge.classList.add("is-stamp");
    }
  };

  // Final picture without motion (reduced motion, print)
  Visual.prototype.showStatic = function () {
    if (this.kind === "after") {
      var st = this.st;
      if (!st.locked) {
        st.th1 = 0;
        st.th2 = this.meshRaw(0);
        st.T = T_LOCK;
        this.lock(true);
      }
      st.spin = 1;
    }
    this.draw(0, true);
  };

  Visual.prototype.tick = function (dt, t) {
    var st = this.st;
    var d = this.d;
    if (this.kind === "after" && st.T >= 0 && !st.locked) {
      st.T += dt * 1000;
    }
    var T = st.T;

    if (st.locked) {
      st.spin = Math.min(1, st.spin + dt / SPIN_UP_S);
      st.th1 += (d.safe ? OMEGA_SAFE : OMEGA_UNSAFE) * ease(st.spin) * dt;
      st.th2 = this.meshRaw(st.th1) + st.meshOff;   // ω2 = −ω1 · z1 / z2
    } else {
      // unmatched: uneven, out-of-sync turning
      var f = T < 0 ? 1 : 1 - ease(T / T_SETTLE);
      st.th1 += dt * f * 0.62 * (1 + 0.6 * Math.sin(t * 2.1));
      st.th2 -= dt * f * 0.4 * (1 + 0.7 * Math.sin(t * 1.37 + 2));
      if (T >= T_ALIGN_A) {
        if (st.align === null) {
          st.alignFrom = st.th2;
          st.align = wrapPitch(this.meshRaw(st.th1) - st.th2, TAU / d.z2);
        }
        st.th2 = st.alignFrom + st.align * ease((T - T_ALIGN_A) / (T_ALIGN_B - T_ALIGN_A));
      }
      if (T >= T_LOCK) {
        st.th2 = st.alignFrom + st.align;
        this.lock(false);
      }
    }
    this.draw(t, false);
  };

  Visual.prototype.draw = function (t, still) {
    var L = this.L;
    if (!L) return;
    var d = this.d;
    var st = this.st;
    var T = st.T;

    // progress values for the current state
    var w, dyF, u, g;
    if (st.locked) { w = 0; dyF = 0; u = 1; g = 0; }
    else if (T < 0) { w = still ? 0 : 1; dyF = 1; u = 0; g = 1; }
    else {
      w = 1 - ease(T / 600);
      dyF = 1 - ease(T / T_SETTLE);
      u = ease((T - T_MORPH_A) / (T_MORPH_B - T_MORPH_A));
      g = 1 - ease((T - T_CLOSE_A) / (T_LOCK - T_CLOSE_A));
    }

    var s = L.s;
    var m1 = d.m * lerp(BEFORE_M1, 1, u);
    var m2 = d.m * lerp(BEFORE_M2, 1, u);
    var r1 = (m1 * d.z1) / 2;
    var r2 = (m2 * d.z2) / 2;
    var dist = st.locked ? d.a : r1 + r2 + g * L.gapMM;   // to scale; locked → a from the result

    // teeth (regenerated only when the module or scale changes)
    var key = m1.toFixed(4) + "|" + m2.toFixed(4) + "|" + s.toFixed(5);
    if (key !== this.pathKey) {
      this.pathKey = key;
      this.gPin.body.setAttribute("d", gearPath(d.z1, m1, s, d.stub, false));
      this.gWheel.body.setAttribute("d", gearPath(d.z2, m2, s, d.stub, true));
      this.gWheel.ring.setAttribute("d", wheelRings(d.z2, m2, s));
      this.gPin.pitch.setAttribute("r", (r1 * s).toFixed(2));
      this.gWheel.pitch.setAttribute("r", (r2 * s).toFixed(2));
    }

    // positions, wobble and jitter
    var pcx = L.pcx + w * 1.3 * Math.sin(t * 19);
    var pcy = L.cy + w * 1.1 * Math.sin(t * 23 + 1);
    var gcx = L.pcx + dist * s + w * 1.6 * Math.sin(t * 15 + 2);
    var gcy = L.cy + dyF * L.dy + w * 1.4 * Math.cos(t * 17);
    var a1 = st.th1 + w * 0.05 * Math.sin(t * 9);
    var a2 = st.th2 + w * 0.035 * Math.sin(t * 7 + 1);

    this.gPin.outer.setAttribute("transform", "translate(" + pcx.toFixed(2) + " " + pcy.toFixed(2) + ")");
    this.gPin.rot.setAttribute("transform", "rotate(" + deg(a1).toFixed(3) + ")");
    this.gWheel.outer.setAttribute("transform", "translate(" + gcx.toFixed(2) + " " + gcy.toFixed(2) + ")");
    this.gWheel.rot.setAttribute("transform", "rotate(" + deg(a2).toFixed(3) + ")");

    this.line.setAttribute("x1", pcx.toFixed(2));
    this.line.setAttribute("y1", pcy.toFixed(2));
    this.line.setAttribute("x2", gcx.toFixed(2));
    this.line.setAttribute("y2", gcy.toFixed(2));

    // contact (pitch) point for the lock flash
    var contactX = L.pcx + r1 * s;
    this.flash.setAttribute("cx", contactX.toFixed(2));
    this.flash.setAttribute("cy", L.cy.toFixed(2));
    this.flash.setAttribute("r", Math.max(14, 2.2 * d.m * s).toFixed(2));

    // pitch-circle labels: above the pinion; on the gear's pitch circle where it is visible
    var add1 = (d.stub ? 0.8 : 1) * m1;
    this.pl1.setAttribute("x", pcx.toFixed(2));
    this.pl1.setAttribute("y", Math.max(12, pcy - (r1 + add1) * s - 6).toFixed(2));
    var R2 = r2 * s;
    var yT = L.top + 10;
    var lx, ly, anchor;
    if (gcy - R2 >= yT && gcx < L.W - 40) {
      lx = gcx; ly = gcy - R2 - 4; anchor = "middle";
    } else {
      var dyc = Math.min(R2, Math.abs(gcy - yT));
      lx = gcx - Math.sqrt(Math.max(0, R2 * R2 - dyc * dyc)) + 6;
      ly = yT;
      anchor = "start";
    }
    lx = clamp(lx, 8, L.W - 96);
    this.pl2.setAttribute("x", lx.toFixed(2));
    this.pl2.setAttribute("y", ly.toFixed(2));
    this.pl2.setAttribute("text-anchor", anchor);

    // badge sits above the middle of the gap (the contact point once meshed)
    var add2 = (d.stub ? 0.8 : 1) * m2;
    var bx = (pcx + (r1 + add1) * s + gcx - (r2 + add2) * s) / 2;
    if (st.locked) bx = contactX;
    var half = this.badgeW / 2 + 8;
    bx = half * 2 < L.W ? clamp(bx, half, L.W - half) : L.W / 2;
    var left = bx.toFixed(1) + "px";
    if (this.badge.style.left !== left) this.badge.style.left = left;
  };

  Visual.prototype.destroy = function () {
    if (this.io) this.io.disconnect();
    if (this.ro) this.ro.disconnect();
    if (this.onResize) window.removeEventListener("resize", this.onResize);
    this.timers.forEach(clearTimeout);
    this.visible = false;
  };

  /* ------------------------------------------------------ shared rAF loop */
  function animating() { return !reduced() && !printing; }

  function frame(ts) {
    rafId = 0;
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    var t = ts / 1000;
    var any = false;
    for (var i = 0; i < instances.length; i++) {
      var v = instances[i];
      if (v.visible && v.L) {
        v.tick(dt, t);
        any = true;
      }
    }
    if (any && animating() && !document.hidden) rafId = requestAnimationFrame(frame);
    else lastTs = 0;
  }

  function kick() {
    if (!rafId && animating() && !document.hidden) rafId = requestAnimationFrame(frame);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
    } else {
      kick();
    }
  });

  // Print / Download PDF: final static matched picture, no animation
  function enterPrint() {
    if (printing) return;
    printing = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    lastTs = 0;
    instances.forEach(function (v) { v.showStatic(); });
  }
  function leavePrint() {
    if (!printing) return;
    printing = false;
    instances.forEach(function (v) { v.relayout(); });
    kick();
  }
  window.addEventListener("beforeprint", enterPrint);
  window.addEventListener("afterprint", leavePrint);
  if (mqPrint) {
    var onPrintChange = function (e) { if (e.matches) enterPrint(); else leavePrint(); };
    if (mqPrint.addEventListener) mqPrint.addEventListener("change", onPrintChange);
    else if (mqPrint.addListener) mqPrint.addListener(onPrintChange);
  }
  if (mqReduce) {
    var onReduceChange = function () {
      if (reduced()) instances.forEach(function (v) { v.showStatic(); });
      else kick();
    };
    if (mqReduce.addEventListener) mqReduce.addEventListener("change", onReduceChange);
    else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);
  }

  /* ------------------------------------------------------------ public API */
  function mount(root, result) {
    instances.forEach(function (v) { v.destroy(); });
    instances = [];
    if (!root || !result) return;
    var data = dataFrom(result);
    var hosts = root.querySelectorAll("[data-gv]");
    for (var i = 0; i < hosts.length; i++) {
      var host = hosts[i];
      if (!valid(data)) { host.hidden = true; continue; }
      var kind = host.getAttribute("data-gv") === "after" ? "after" : "before";
      instances.push(new Visual(host, kind, data));
    }
    kick();
  }

  window.ForgeGearVisual = { mount: mount };
})();
