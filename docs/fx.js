/**
 * ForgeAI — FX layer (animation only, vanilla JS, no dependencies)
 * =================================================================
 * Load in <head> on BOTH pages, right after the stylesheets:
 *   <script src="fx.js"></script>
 *
 * It runs once immediately (to set the <html> gate classes and cover the page
 * before first paint), then initialises the page on DOMContentLoaded.
 * It never touches calculation logic. spur-gear.js calls two hooks:
 *   ForgeFX.solveSequence({ button, status }, done)  → plays ~1.9 s, then done()
 *   ForgeFX.animateResults(resultsSection)            → animates rendered results
 */
(function () {
  "use strict";

  var html = document.documentElement;
  var RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var NAV_KEY = "forgeai-fx-nav";
  var LABEL_BOT = "Loading Spur Gear Design Bot";
  var LABEL_HOME = "Returning to ForgeAI";
  // Match the file name only: the repo/folder name (e.g. /SPUR-GEAR/ on GitHub Pages) must not count.
  var PAGE = /spur-gear[^\/]*\.html$/i.test(location.pathname) ? "solver" : "home";
  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------------
     0. Gates + theme before first paint
     ------------------------------------------------------------------ */
  html.classList.add("fx-on");
  if (!RM) html.classList.add("fx-ready");

  // Apply the saved theme early so light mode doesn't flash dark first
  // (script.js / spur-gear.js still set it again on DOMContentLoaded).
  try {
    if (localStorage.getItem("forgeai-theme") === "light") html.setAttribute("data-theme", "light");
  } catch (e) { /* storage blocked */ }

  /* ------------------------------------------------------------------
     1. Page transition (arrival)
     ------------------------------------------------------------------ */
  var pendingLabel = null;
  try {
    pendingLabel = sessionStorage.getItem(NAV_KEY);
    sessionStorage.removeItem(NAV_KEY);
  } catch (e) { /* storage blocked */ }

  var covered = PAGE === "solver" || !!pendingLabel;
  if (covered) {
    html.setAttribute("data-fx-label", pendingLabel || LABEL_BOT);
    html.classList.add("fx-cover", "fx-cover-instant");
  }

  function uncover() {
    html.classList.remove("fx-cover-instant");
    requestAnimationFrame(function () {
      html.classList.remove("fx-cover");
    });
  }

  // Failsafe: the cover can never stay up longer than this.
  var coverFailsafe = covered ? setTimeout(uncover, 4000) : 0;

  /* ------------------------------------------------------------------
     2. Page transition (departure) — any element with [data-fx-nav]
        <a href="spur-gear.html" data-fx-nav>  or
        <button data-fx-nav="spur-gear.html">
     ------------------------------------------------------------------ */
  var navigating = false;
  var navTimers = [];

  function clearNavTimers() {
    navTimers.forEach(clearTimeout);
    navTimers = [];
  }

  function resetCover() {
    clearNavTimers();
    navigating = false;
    html.classList.remove("fx-cover", "fx-cover-instant");
  }

  function navigate(url, label) {
    if (navigating) return;
    navigating = true;
    label = label || (/index\.html|^\.?\/?$/.test(url) ? LABEL_HOME : LABEL_BOT);
    html.setAttribute("data-fx-label", label);
    try { sessionStorage.setItem(NAV_KEY, label); } catch (e) { /* ignore */ }
    html.classList.remove("fx-cover-instant");
    html.classList.add("fx-cover");
    navTimers.push(setTimeout(function () { window.location.href = url; }, RM ? 40 : 560));
    // If navigation is blocked/cancelled, never leave the screen stuck.
    navTimers.push(setTimeout(resetCover, 6000));
  }

  document.addEventListener("click", function (e) {
    var trigger = e.target && e.target.closest ? e.target.closest("[data-fx-nav]") : null;
    if (!trigger) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (trigger.getAttribute("target") === "_blank") return;
    var url = trigger.getAttribute("data-fx-nav") || trigger.getAttribute("href");
    if (!url || url.charAt(0) === "#") return;
    e.preventDefault();
    navigate(url, trigger.getAttribute("data-fx-label"));
  });

  // Back/forward cache: a restored page must never show the dark screen.
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) {
      resetCover();
      try { sessionStorage.removeItem(NAV_KEY); } catch (err) { /* ignore */ }
    }
  });

  /* ------------------------------------------------------------------
     3. Small helpers
     ------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, cls, attrs) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function isLight() { return html.getAttribute("data-theme") === "light"; }

  var hasIO = "IntersectionObserver" in window;

  // Calls cb(isVisible) whenever visibility changes.
  function watch(target, cb, options) {
    if (!hasIO) { cb(true); return null; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { cb(en.isIntersecting, en); });
    }, options || {});
    io.observe(target);
    return io;
  }

  // Calls cb(target) the first time it becomes visible.
  function once(target, cb, options) {
    if (!hasIO) { cb(target); return null; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          io.unobserve(en.target);
          cb(en.target);
        }
      });
    }, options || { threshold: 0.2 });
    io.observe(target);
    return io;
  }

  /* ------------------------------------------------------------------
     4. One shared requestAnimationFrame ticker.
        Tasks switch on/off; the loop stops entirely when none are on.
        (rAF itself pauses while the tab is hidden.)
     ------------------------------------------------------------------ */
  var tasks = [];
  var rafId = 0;
  var lastT = 0;

  function frame(t) {
    rafId = 0;
    var dt = lastT ? Math.min((t - lastT) / 1000, 0.05) : 1 / 60;
    lastT = t;
    var any = false;
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].on) {
        any = true;
        tasks[i].fn(dt, t / 1000);
      }
    }
    if (any) rafId = requestAnimationFrame(frame);
    else lastT = 0;
  }

  function addTask(fn) {
    var task = { fn: fn, on: false };
    tasks.push(task);
    return {
      set: function (on) {
        task.on = !!on && !RM;
        if (task.on && !rafId) {
          lastT = 0;
          rafId = requestAnimationFrame(frame);
        }
      },
      isOn: function () { return task.on; },
    };
  }

  document.addEventListener("visibilitychange", function () {
    // Resume cleanly: don't integrate a huge dt after a hidden tab.
    if (!document.hidden) lastT = 0;
  });

  /* ------------------------------------------------------------------
     5. Spur gear geometry + meshing gear trains
     ------------------------------------------------------------------ */
  var SVGNS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVGNS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function f2(n) { return n.toFixed(2); }

  // Tooth outline: pitch radius m·z/2, addendum m, dedendum 1.25m.
  // Tooth 0 points along +x. Tooth is ~0.44 of the circular pitch at the
  // pitch circle, so the mating tooth always has backlash in the gap.
  function gearPath(z, m) {
    var rp = (m * z) / 2;
    var ra = rp + m;
    var rr = rp - 1.25 * m;
    var p = TAU / z;
    var d = "";
    function pt(r, a) { return f2(r * Math.cos(a)) + " " + f2(r * Math.sin(a)); }
    for (var i = 0; i < z; i++) {
      var c = i * p;
      if (i === 0) d += "M" + pt(rr, c - p / 2);
      d += " A" + f2(rr) + " " + f2(rr) + " 0 0 1 " + pt(rr, c - 0.28 * p);
      d += " L" + pt(ra, c - 0.14 * p);
      d += " A" + f2(ra) + " " + f2(ra) + " 0 0 1 " + pt(ra, c + 0.14 * p);
      d += " L" + pt(rr, c + 0.28 * p);
      d += " A" + f2(rr) + " " + f2(rr) + " 0 0 1 " + pt(rr, c + p / 2);
    }
    return d + " Z";
  }

  function makeGearSVG(z, m, cls) {
    var rp = (m * z) / 2;
    var ra = rp + m;
    var rr = rp - 1.25 * m;
    var svg = svgEl("svg", {
      viewBox: [-ra, -ra, 2 * ra, 2 * ra].map(f2).join(" "),
      class: "fx-gear" + (cls ? " " + cls : ""),
      "aria-hidden": "true",
      focusable: "false",
    });
    var ns = { "vector-effect": "non-scaling-stroke" };
    function shape(tag, attrs) {
      Object.keys(ns).forEach(function (k) { attrs[k] = ns[k]; });
      svg.appendChild(svgEl(tag, attrs));
    }

    shape("path", { d: gearPath(z, m), class: "fx-gear-teeth" });

    var hubR = rr * (z >= 16 ? 0.3 : 0.42);
    var boreR = rr * (z >= 16 ? 0.14 : 0.2);
    shape("circle", { cx: 0, cy: 0, r: f2(hubR) });
    shape("circle", { cx: 0, cy: 0, r: f2(boreR) });

    // Keyway notch on the bore
    var kw = boreR * 0.35;
    shape("path", {
      d: "M" + f2(-kw) + " " + f2(-boreR * 0.94) + " L" + f2(-kw) + " " + f2(-boreR - kw * 1.3) +
        " L" + f2(kw) + " " + f2(-boreR - kw * 1.3) + " L" + f2(kw) + " " + f2(-boreR * 0.94),
    });

    if (z >= 16) {
      // Rim + lightening holes for larger gears
      var rimR = rr * 0.8;
      shape("circle", { cx: 0, cy: 0, r: f2(rimR) });
      var holes = z >= 26 ? 6 : 5;
      var holeOrbit = (hubR + rimR) / 2;
      var holeR = ((rimR - hubR) / 2) * 0.62;
      for (var h = 0; h < holes; h++) {
        var a = (h / holes) * TAU + Math.PI / holes;
        shape("circle", { cx: f2(holeOrbit * Math.cos(a)), cy: f2(holeOrbit * Math.sin(a)), r: f2(holeR) });
      }
    }
    return svg;
  }

  /**
   * GearTrain: specs[0] is the driver; other gears mesh with spec.parent at
   * angle spec.dir (radians, screen coordinates). Each gear is its own <svg>,
   * rotated with a CSS transform (compositor-only, no repaint).
   *
   * Meshing condition (teeth interleave, pitch-line speeds equal):
   *   θj = φ + π + π/zj − (zi/zj)·(θi − φ)
   * ⇒ ωj = −ωi · zi/zj   (opposite direction, speed follows tooth ratio)
   */
  function GearTrain(host, specs, opts) {
    opts = opts || {};
    var m = 10;
    var gears = [];
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    specs.forEach(function (s) {
      var g = { z: s.z, rp: (m * s.z) / 2, parent: s.parent, phi: s.dir || 0, cls: s.cls, cx: 0, cy: 0, theta: 0 };
      g.ra = g.rp + m;
      if (s.parent != null) {
        var P = gears[s.parent];
        var dist = P.rp + g.rp + 0.06 * m; // tiny backlash
        g.cx = P.cx + dist * Math.cos(g.phi);
        g.cy = P.cy + dist * Math.sin(g.phi);
      }
      minX = Math.min(minX, g.cx - g.ra);
      minY = Math.min(minY, g.cy - g.ra);
      maxX = Math.max(maxX, g.cx + g.ra);
      maxY = Math.max(maxY, g.cy + g.ra);
      gears.push(g);
    });

    var W = maxX - minX;
    var H = maxY - minY;
    host.classList.add("fx-gears");
    host.setAttribute("aria-hidden", "true");
    host.style.aspectRatio = f2(W) + " / " + f2(H);

    gears.forEach(function (g) {
      g.el = makeGearSVG(g.z, m, g.cls);
      g.el.style.left = ((g.cx - g.ra - minX) / W) * 100 + "%";
      g.el.style.top = ((g.cy - g.ra - minY) / H) * 100 + "%";
      g.el.style.width = ((2 * g.ra) / W) * 100 + "%";
      g.el.style.height = ((2 * g.ra) / H) * 100 + "%";
      host.appendChild(g.el);
    });

    this.gears = gears;
    this.speed = opts.speed || 0.2; // rad/s of the driver
    this.target = this.speed;
    this.angle = opts.start || 0;
    this.apply();
  }

  GearTrain.prototype.apply = function () {
    var gears = this.gears;
    gears[0].theta = this.angle;
    for (var k = 0; k < gears.length; k++) {
      var g = gears[k];
      if (k > 0) {
        var P = gears[g.parent];
        g.theta = g.phi + Math.PI + Math.PI / g.z - (P.z / g.z) * (P.theta - g.phi);
      }
      g.el.style.transform = "rotate(" + ((g.theta * 180) / Math.PI).toFixed(3) + "deg)";
    }
  };

  GearTrain.prototype.tick = function (dt) {
    this.speed += (this.target - this.speed) * Math.min(1, dt * 2.6);
    this.angle = (this.angle + this.speed * dt) % (TAU * 1e4);
    this.apply();
  };

  /* ------------------------------------------------------------------
     6. Ember / spark particles (canvas)
     ------------------------------------------------------------------ */
  function Sparks(canvas, count) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.parts = [];
    this.sprite = this.makeSprite();
    this.resize();
    for (var i = 0; i < count; i++) this.parts.push(this.spawn({}, true));
  }

  Sparks.prototype.makeSprite = function () {
    var s = document.createElement("canvas");
    s.width = s.height = 64;
    var c = s.getContext("2d");
    var g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,236,210,1)");
    g.addColorStop(0.12, "rgba(255,186,120,0.95)");
    g.addColorStop(0.3, "rgba(255,138,61,0.45)");
    g.addColorStop(1, "rgba(255,90,20,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return s;
  };

  Sparks.prototype.resize = function () {
    var w = this.canvas.clientWidth || 1;
    var h = this.canvas.clientHeight || 1;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  Sparks.prototype.spawn = function (p, initial) {
    p.x = Math.random() * this.w;
    p.y = initial ? this.h * (0.25 + Math.random() * 0.75) : this.h + Math.random() * 30;
    p.vx = (Math.random() - 0.5) * 12;
    p.vy = -(16 + Math.random() * 46);
    p.size = 0.8 + Math.random() * 2.2;
    p.life = initial ? Math.random() * 3 : 0;
    p.max = 4 + Math.random() * 6;
    p.seed = Math.random() * TAU;
    return p;
  };

  Sparks.prototype.step = function (dt, t) {
    var ctx = this.ctx;
    var light = isLight();
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = light ? "source-over" : "lighter";
    for (var i = 0; i < this.parts.length; i++) {
      var p = this.parts[i];
      p.life += dt;
      p.x += (p.vx + Math.sin(t * 1.3 + p.seed) * 9) * dt;
      p.y += p.vy * dt;
      if (p.y < -24 || p.life > p.max) {
        this.spawn(p, false);
        continue;
      }
      var fade = Math.min(1, p.life * 1.6) * (1 - p.life / p.max);
      var flicker = 0.62 + 0.38 * Math.sin(t * 13 + p.seed * 3) * Math.sin(t * 4.7 + p.seed);
      ctx.globalAlpha = clamp(fade * flicker * (light ? 0.5 : 0.9), 0, 1);
      var s = p.size * 7;
      ctx.drawImage(this.sprite, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  /* ------------------------------------------------------------------
     7. Number count-up (keeps the original text exactly at the end)
     ------------------------------------------------------------------ */
  var NUM_RE = /\d[\d,]*(?:\.\d+)?/g;

  function countText(node, duration, delay) {
    var original = node.textContent;
    var parts = [];
    original.replace(NUM_RE, function (match) {
      var dot = match.indexOf(".");
      parts.push({
        value: parseFloat(match.replace(/,/g, "")),
        decimals: dot === -1 ? 0 : match.length - dot - 1,
        commas: match.indexOf(",") !== -1,
      });
      return match;
    });
    if (!parts.length || RM) return;

    function render(k) {
      var idx = 0;
      node.textContent = original.replace(NUM_RE, function () {
        var p = parts[idx++];
        var v = p.value * k;
        return p.commas
          ? v.toLocaleString("en-IN", { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals })
          : v.toFixed(p.decimals);
      });
    }

    render(0);
    var start = 0;
    setTimeout(function () {
      function step(t) {
        if (!start) start = t;
        var k = clamp((t - start) / duration, 0, 1);
        if (k < 1) {
          render(easeOutCubic(k));
          requestAnimationFrame(step);
        } else {
          node.textContent = original;
        }
      }
      requestAnimationFrame(step);
    }, delay || 0);
  }

  /* ==================================================================
     LANDING PAGE
     ================================================================== */
  function initScrollProgress() {
    var bar = el("div", "fx-progress", { "aria-hidden": "true" });
    document.body.appendChild(bar);
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    }
    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  function splitTitle(h1) {
    if (!h1 || h1.getAttribute("data-fx-split")) return;
    h1.setAttribute("data-fx-split", "1");
    h1.setAttribute("aria-label", h1.textContent.replace(/\s+/g, " ").trim());

    var ai = h1.querySelector(".title-gradient");
    if (ai) {
      ai.setAttribute("data-fx-text", ai.textContent);
      ai.classList.add("fx-shimmer-text");
    }

    var i = 0;
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split("").forEach(function (ch) {
            if (!ch.trim()) {
              frag.appendChild(document.createTextNode(ch));
              return;
            }
            var s = el("span", "fx-char", { "aria-hidden": "true" });
            s.textContent = ch;
            s.style.setProperty("--i", i++);
            frag.appendChild(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) {
          split(n);
        }
      });
    })(h1);
  }

  // Ripple + cursor-follow glow (all launch buttons)
  function enhanceButton(btn) {
    btn.classList.add("fx-launch");
    var follow = el("span", "fx-btn-follow", { "aria-hidden": "true" });
    btn.insertBefore(follow, btn.firstChild);

    btn.addEventListener("pointermove", function (e) {
      var r = btn.getBoundingClientRect();
      btn.style.setProperty("--fx-x", (e.clientX - r.left).toFixed(1) + "px");
      btn.style.setProperty("--fx-y", (e.clientY - r.top).toFixed(1) + "px");
    });

    btn.addEventListener("pointerdown", function (e) {
      if (RM) return;
      var r = btn.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 2.2;
      var ripple = el("span", "fx-ripple", { "aria-hidden": "true" });
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = e.clientX - r.left - size / 2 + "px";
      ripple.style.top = e.clientY - r.top - size / 2 + "px";
      btn.appendChild(ripple);
      ripple.addEventListener("animationend", function () { ripple.remove(); });
      setTimeout(function () { if (ripple.parentNode) ripple.remove(); }, 1200);
    });
  }

  function initHero() {
    var hero = $("#hero");
    if (!hero) return;
    var media = $(".hero-media", hero) || hero;

    // Meshing gear pair (z1 = 24 drives z2 = 15)
    var gearHost = el("div", "fx-hero-gears");
    media.appendChild(gearHost);
    var train = new GearTrain(gearHost, [{ z: 24 }, { z: 15, parent: 0, dir: -2.05 }], { speed: 0.16 });

    // Sparks
    var sparks = null;
    if (!RM) {
      var canvas = el("canvas", "fx-sparks", { "aria-hidden": "true" });
      media.appendChild(canvas);
      if (canvas.getContext) {
        sparks = new Sparks(canvas, window.innerWidth < 720 ? 25 : 50);
        var resizeTimer = 0;
        window.addEventListener("resize", function () {
          clearTimeout(resizeTimer);
          resizeTimer = setTimeout(function () { sparks.resize(); }, 150);
        });
      }
    }

    // Cursor spotlight
    var spot = el("div", "fx-spotlight", { "aria-hidden": "true" });
    media.appendChild(spot);

    // Title letters + shimmer
    if (!RM) splitTitle($(".hero-title", hero));

    // Launch button: magnet + gear spin
    var btn = $("#heroLaunchBtn");
    var icon = btn ? $(".btn-icon svg", btn) : null;
    var iconAngle = 0;
    var iconSpeed = 0.45;
    var iconTarget = 0.45;
    var mag = { x: 0, y: 0 };

    if (btn) {
      enhanceButton(btn);
      btn.addEventListener("pointerenter", function () { iconTarget = 5.5; });
      btn.addEventListener("pointerleave", function () { iconTarget = 0.45; });
    }

    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var hr = hero.getBoundingClientRect();
      spot.style.transform = "translate3d(" + (e.clientX - hr.left).toFixed(1) + "px," + (e.clientY - hr.top).toFixed(1) + "px,0)";
      hero.classList.add("fx-spot-on");

      if (btn && !RM) {
        var r = btn.getBoundingClientRect();
        var cx = r.left + r.width / 2 - mag.x;
        var cy = r.top + r.height / 2 - mag.y;
        var dx = e.clientX - cx;
        var dy = e.clientY - cy;
        var reach = Math.max(r.width, r.height) * 0.75 + 60;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < reach) {
          var k = 1 - dist / reach;
          mag.x = clamp(dx * 0.28 * k, -12, 12);
          mag.y = clamp(dy * 0.38 * k, -9, 9);
        } else {
          mag.x = mag.y = 0;
        }
        btn.style.translate = mag.x.toFixed(1) + "px " + mag.y.toFixed(1) + "px";
      }
    });

    hero.addEventListener("pointerleave", function () {
      hero.classList.remove("fx-spot-on");
      mag.x = mag.y = 0;
      if (btn) btn.style.translate = "";
    });

    var task = addTask(function (dt, t) {
      train.tick(dt);
      if (sparks) sparks.step(dt, t);
      if (icon) {
        iconSpeed += (iconTarget - iconSpeed) * Math.min(1, dt * 4);
        iconAngle = (iconAngle + iconSpeed * dt) % TAU;
        icon.style.transform = "rotate(" + ((iconAngle * 180) / Math.PI).toFixed(2) + "deg)";
      }
    });

    if (RM) return;
    watch(hero, function (visible) {
      hero.classList.toggle("fx-paused", !visible);
      task.set(visible);
    }, { threshold: 0 });
    if (!hasIO) task.set(true);
  }

  function initMetrics() {
    if (RM) return;
    $$("[data-fx-count]").forEach(function (node, i) {
      var finalText = node.textContent; // HTML holds the real value (no-JS safe)
      node.textContent = "0";
      once(node, function () {
        node.textContent = finalText;
        countText(node, 1300, 650 + i * 120); // renders 0 → counts up to finalText
      }, { threshold: 0.5 });
    });
  }

  function initFeature() {
    var card = $(".fx-feature");
    if (!card) return;

    var host = $(".fx-feature-gears", card);
    var train = null;
    if (host) {
      train = new GearTrain(host, [
        { z: 20 },
        { z: 12, parent: 0, dir: -0.5 },
        { z: 15, parent: 0, dir: 2.45, cls: "is-ember" },
      ], { speed: 0.32, start: 0.1 });
    }

    $$(".fx-feature-tags .bot-tag", card).forEach(function (tag, i) { tag.style.setProperty("--i", i); });
    $$(".fx-feature-btn", card).forEach(enhanceButton);

    if (RM) {
      card.classList.add("fx-in");
      return;
    }

    var glow = el("div", "fx-feature-glow", { "aria-hidden": "true" });
    card.insertBefore(glow, card.firstChild);

    var task = addTask(function (dt) { if (train) train.tick(dt); });
    watch(card, function (visible) { task.set(visible); }, { rootMargin: "80px 0px" });
    if (!hasIO) task.set(true);

    once(card, function () { card.classList.add("fx-in"); }, { threshold: 0.25 });

    card.addEventListener("pointerenter", function () { if (train) train.target = 1.5; });
    card.addEventListener("pointerleave", function () {
      if (train) train.target = 0.32;
      card.style.setProperty("--fx-rx", "0deg");
      card.style.setProperty("--fx-ry", "0deg");
    });
    card.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      card.style.setProperty("--fx-rx", ((0.5 - py) * 4).toFixed(2) + "deg");
      card.style.setProperty("--fx-ry", ((px - 0.5) * 6).toFixed(2) + "deg");
      glow.style.transform = "translate3d(" + (e.clientX - r.left).toFixed(1) + "px," + (e.clientY - r.top).toFixed(1) + "px,0)";
    });
  }

  function initMethod() {
    var wrap = $(".fx-method");
    if (!wrap) return;
    var steps = $$(".fx-step", wrap);
    var rail = $(".fx-rail", wrap);
    var fill = $(".fx-rail-fill", wrap);

    if (RM) {
      steps.forEach(function (s) { s.classList.add("is-lit"); });
      return;
    }

    var ticking = false;
    function update() {
      ticking = false;
      var vh = window.innerHeight;
      var rowMode = rail && window.getComputedStyle(rail).display !== "none";
      if (rowMode) {
        var top = wrap.getBoundingClientRect().top;
        var p = clamp((vh * 0.85 - top) / (vh * 0.5), 0, 1);
        if (fill) fill.style.transform = "scaleX(" + p.toFixed(4) + ")";
        var last = Math.max(1, steps.length - 1);
        steps.forEach(function (s, i) {
          s.classList.toggle("is-lit", p > 0.01 && p >= i / last - 0.001);
        });
      } else {
        steps.forEach(function (s) {
          s.classList.toggle("is-lit", s.getBoundingClientRect().top < vh * 0.82);
        });
      }
    }
    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    var listening = false;
    watch(wrap, function (visible) {
      if (visible && !listening) {
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        listening = true;
        update();
      } else if (!visible && listening) {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        listening = false;
        update();
      }
    }, { rootMargin: "120px 0px" });
    if (!hasIO) {
      window.addEventListener("scroll", onScroll, { passive: true });
      update();
    }
  }

  function initTeam() {
    var list = $(".team-list");
    if (!list) return;
    $$(".team-member", list).forEach(function (m, i) { m.style.setProperty("--i", i); });
    if (RM) return;
    once(list, function () { list.classList.add("fx-in"); }, { threshold: 0.2 });
  }

  function initHome() {
    initScrollProgress();
    initHero();
    initMetrics();
    initFeature();
    initMethod();
    initTeam();
  }

  /* ==================================================================
     SOLVER PAGE
     ================================================================== */
  var solver = {
    card: null,
    ring: null,
    ringAngle: 0,
    ringSpeed: 0.9,
    ringTarget: 0.9,
    ringTask: null,
    focused: false,
    solving: false,
    mini: null,
    stepIO: null,
  };

  var SOLVE_MS = 1900;
  var SOLVE_MESSAGES = [
    "Reading given data from the question…",
    "Computing velocity ratio and z₂…",
    "Comparing σd·y to find the weaker member…",
    "Applying Lewis equation for module…",
    "Running Buckingham dynamic load check…",
    "Checking wear load capacity…",
    "Writing the 9-step notebook solution…",
  ];

  function initSolver() {
    // Large faint gears, bottom-right background
    var ambient = $(".page-ambient");
    var bgTrain = null;
    if (ambient) {
      var bgHost = el("div", "fx-bg-gears");
      ambient.appendChild(bgHost);
      bgTrain = new GearTrain(bgHost, [{ z: 32 }, { z: 18, parent: 0, dir: -2.35 }], { speed: 0.07 });
    }

    // Tiny meshing pair next to "Spur Gear Design Bot"
    var title = $(".bot-header-title");
    if (title) {
      var miniHost = el("span", "fx-mini-gears");
      var h1 = $("h1", title);
      title.insertBefore(miniHost, h1 || title.firstChild);
      solver.mini = new GearTrain(miniHost, [{ z: 11 }, { z: 8, parent: 0, dir: -0.65 }], { speed: 0.9 });
    }

    // Input card: rotating gradient ring + scan beam
    var card = $(".input-card");
    solver.card = card;
    if (card) {
      var ring = el("span", "fx-ring", { "aria-hidden": "true" });
      var spin = el("span", "fx-ring-spin");
      ring.appendChild(spin);
      var fill = el("span", "fx-ring-fill", { "aria-hidden": "true" });
      var scanClip = el("span", "fx-scan-clip", { "aria-hidden": "true" });
      scanClip.appendChild(el("span", "fx-scan"));
      card.insertBefore(fill, card.firstChild);
      card.insertBefore(ring, card.firstChild);
      card.appendChild(scanClip);
      solver.ring = spin;

      var sizeRing = function () {
        var diag = Math.ceil(Math.sqrt(card.offsetWidth * card.offsetWidth + card.offsetHeight * card.offsetHeight)) + 8;
        card.style.setProperty("--fx-diag", diag + "px");
      };
      sizeRing();

      solver.ringTask = addTask(function (dt) {
        solver.ringSpeed += (solver.ringTarget - solver.ringSpeed) * Math.min(1, dt * 3);
        solver.ringAngle = (solver.ringAngle + solver.ringSpeed * dt) % TAU;
        spin.style.transform = "rotate(" + ((solver.ringAngle * 180) / Math.PI).toFixed(2) + "deg)";
      });

      var syncRing = function () {
        solver.focused = card.contains(document.activeElement);
        if (solver.focused || solver.solving) sizeRing();
        solver.ringTask.set(solver.focused || solver.solving);
      };
      card.addEventListener("focusin", syncRing);
      card.addEventListener("focusout", function () { setTimeout(syncRing, 0); });
    }

    // Background + mini gears (fixed on screen; rAF pauses with the tab)
    var gearTask = addTask(function (dt) {
      if (bgTrain) bgTrain.tick(dt);
      if (solver.mini) solver.mini.tick(dt);
    });
    gearTask.set(true);

    // Make sure Download PDF prints every card, even ones not scrolled to yet
    window.addEventListener("beforeprint", function () {
      $$(".steps-grid .step-card").forEach(function (c) { c.classList.add("fx-in"); });
    });
  }

  function solveSequence(ctx, done) {
    var btn = ctx && ctx.button;
    var status = ctx && ctx.status;
    if (RM || !btn) {
      done();
      return;
    }
    if (solver.solving) return;
    solver.solving = true;

    var card = solver.card || btn.closest(".input-card");
    var savedHTML = btn.innerHTML;
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.classList.add("fx-busy");
    btn.innerHTML = '<span class="fx-solve-spinner" aria-hidden="true"></span><span>Solving…</span>';

    if (card) {
      card.style.setProperty("--fx-card-h", card.offsetHeight + "px");
      card.classList.add("fx-solving");
    }
    solver.ringTarget = 7;
    if (solver.ringTask) solver.ringTask.set(true);
    if (solver.mini) solver.mini.target = 6;

    var i = 0;
    if (status) {
      status.classList.add("fx-status-live");
      status.textContent = SOLVE_MESSAGES[0];
    }
    var interval = setInterval(function () {
      i++;
      if (status && i < SOLVE_MESSAGES.length) status.textContent = SOLVE_MESSAGES[i];
    }, SOLVE_MS / SOLVE_MESSAGES.length);

    setTimeout(function () {
      clearInterval(interval);
      btn.innerHTML = savedHTML;
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
      btn.classList.remove("fx-busy");
      if (status) status.classList.remove("fx-status-live");
      if (card) card.classList.remove("fx-solving");
      solver.solving = false;
      solver.ringTarget = 0.9;
      if (solver.mini) solver.mini.target = 0.9;
      if (solver.ringTask && !solver.focused) solver.ringTask.set(false);
      done();
    }, SOLVE_MS);
  }

  function restartClass(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth; // reflow so CSS animations replay
    node.classList.add(cls);
  }

  function animateResults(section) {
    if (!section || RM) return;
    restartClass(section, "fx-results");

    // KPI tiles pop in + numbers count up
    var boxes = $$(".kpi-box", section);
    boxes.forEach(function (box, i) {
      box.style.setProperty("--i", i);
      var val = $(".kpi-val", box);
      if (val) countText(val, 900, 200 + i * 110);
    });

    // Timeline + step cards
    var grid = $(".steps-grid", section);
    if (!grid) return;
    restartClass(grid, "fx-armed");
    var cards = $$(".step-card", grid);
    cards.forEach(function (c) {
      $$(".formula-box, .step-kv, .assumptions-list li, .step-highlight, .dimensions-title", c).forEach(function (x, j) {
        x.style.setProperty("--j", j);
      });
    });

    if (solver.stepIO) solver.stepIO.disconnect();
    if (!hasIO) {
      cards.forEach(function (c) { c.classList.add("fx-in"); });
      return;
    }
    solver.stepIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("fx-in");
          solver.stepIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    cards.forEach(function (c) { solver.stepIO.observe(c); });
  }

  /* ------------------------------------------------------------------
     Public API + boot
     ------------------------------------------------------------------ */
  window.ForgeFX = {
    navigate: navigate,
    solveSequence: solveSequence,
    animateResults: animateResults,
    reducedMotion: RM,
  };

  function boot() {
    try {
      if (PAGE === "solver") initSolver();
      else initHome();
    } catch (err) {
      // Never leave content hidden if something goes wrong.
      html.classList.remove("fx-ready");
      if (window.console) console.warn("[ForgeFX] disabled:", err);
    }
    if (covered) {
      clearTimeout(coverFailsafe);
      setTimeout(uncover, RM ? 0 : PAGE === "solver" ? 380 : 220);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
