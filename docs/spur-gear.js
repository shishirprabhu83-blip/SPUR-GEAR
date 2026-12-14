/**
 * ForgeAI — Spur Gear Design Bot UI Controller (9-Step University Notebook Style)
 * ==============================================================================
 */

(function () {
  "use strict";

  const Engine = window.ForgeAISpurGearEngine;

  const EXAMPLE_QUESTIONS = [
    "A spur gear arrangement has a pinion made of cast steel rotating at 900 rpm. The pinion drives a cast iron gear running at 150 rpm. The teeth are of 20° stub involute profile. The maximum power to be transmitted is 25 kW. The pinion has 16 teeth with allowable static stress of 103 MPa and the gear has allowable static stress of 50 MPa.",
  ];

  let exampleCursor = 0;
  let lastResult = null;
  let lastPlainText = "";

  const themeToggle = document.getElementById("themeToggle");
  const questionInput = document.getElementById("questionInput");
  const loadExampleBtn = document.getElementById("loadExampleBtn");
  const clearBtn = document.getElementById("clearBtn");
  const solveBtn = document.getElementById("solveBtn");
  const parseStatus = document.getElementById("parseStatus");

  const resultsSection = document.getElementById("resultsSection");
  const verdictCard = document.getElementById("verdictCard");
  const kpiStrip = document.getElementById("kpiStrip");
  const understoodPanel = document.getElementById("understoodPanel");
  const stepsGrid = document.getElementById("stepsGrid");
  const copySolutionBtn = document.getElementById("copySolutionBtn");
  const downloadTxtBtn = document.getElementById("downloadTxtBtn");
  const downloadPdfBtn = document.getElementById("downloadPdfBtn");

  function initTheme() {
    const saved = localStorage.getItem("forgeai-theme");
    document.documentElement.setAttribute("data-theme", saved === "light" ? "light" : "dark");
  }

  function toggleTheme() {
    const curr = document.documentElement.getAttribute("data-theme") || "dark";
    const next = curr === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("forgeai-theme", next);
  }

  function fmt(n, digits = 2) {
    return Number(n).toLocaleString("en-IN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  // =========================================================================
  // STEP BLOCK RENDERER: res.steps (built by the engine) → step cards and plain text.
  // One function per block type. Math is LaTeX rendered with KaTeX; without KaTeX
  // the same lines are shown as aligned plain text.
  // =========================================================================

  const TAG_LABELS = {
    given: "Given", derived: "Derived", assumed: "Assumed", table: "From table",
    "formula-fallback": "Formula fallback", safe: "Safe", unsafe: "Not safe",
  };
  const NOTE_ICONS = { info: "ℹ", assumption: "✎", warning: "⚠" };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ---- LaTeX → plain text (for the .TXT report and the no-KaTeX fallback) ----
  const TEX_SYM = {
    times: "×", cdot: "·", pi: "π", sigma: "σ", phi: "φ", le: "≤", ge: "≥", lt: "<", gt: ">",
    circ: "°", sin: "sin ", left: "", right: "", ",": " ", ";": " ", quad: "  ", " ": " ",
    checkmark: "✓", approx: "≈", to: "→", rightarrow: "→", Rightarrow: "⇒", prime: "'",
  };
  const SUB_DIGITS = "₀₁₂₃₄₅₆₇₈₉";

  function texGroup(s, i) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === "{") depth++;
      else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
    }
    return [s.slice(i + 1), s.length];
  }

  function texArg(s, i) {
    while (s[i] === " ") i++;
    if (s[i] === "{") return texGroup(s, i);
    if (s[i] === "\\") {
      const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i));
      return [m[0], i + m[0].length];
    }
    return [s[i] || "", i + 1];
  }

  const plainWrap = (x) => (/^[\p{L}\p{N}.'²³°√₀-₉ₜₛ]+$/u.test(x) ? x : `(${x})`);

  function texToPlain(tex) {
    let out = "";
    let i = 0;
    while (i < tex.length) {
      const ch = tex[i];
      if (ch === "\\") {
        const m = /^\\([a-zA-Z]+|.)/.exec(tex.slice(i));
        const cmd = m[1];
        i += m[0].length;
        if (cmd === "dfrac" || cmd === "frac") {
          const [a, i1] = texArg(tex, i);
          const [b, i2] = texArg(tex, i1);
          i = i2;
          const num = texToPlain(a).trim();
          const den = texToPlain(b).trim();
          const simple = !/\s/.test(num) && !/\s/.test(den);
          const frac = simple ? `${num}/${den}` : `${plainWrap(num)} / ${plainWrap(den)}`;
          out += /^\s*\\left/.test(tex.slice(i)) ? `(${frac})` : frac;
        } else if (cmd === "sqrt") {
          const [a, i1] = texArg(tex, i);
          i = i1;
          out += `√${plainWrap(texToPlain(a).trim())}`;
        } else if (cmd === "text" || cmd === "mathrm" || cmd === "boxed") {
          const [a, i1] = texArg(tex, i);
          i = i1;
          out += texToPlain(a);
        } else {
          out += TEX_SYM[cmd] != null ? TEX_SYM[cmd] : "";
        }
      } else if (ch === "_") {
        const [a, i1] = texArg(tex, i + 1);
        i = i1;
        const p = texToPlain(a);
        if (p === "t") out += "ₜ";
        else if (p === "s" && out.endsWith("C")) out += "ₛ";
        else if (/^[a-z]{3,}$/i.test(p)) out += `_${p}`;
        else out += p.replace(/[0-9]/g, (d) => SUB_DIGITS[d]);
      } else if (ch === "^") {
        const [a, i1] = texArg(tex, i + 1);
        i = i1;
        const p = texToPlain(a);
        out += p === "2" ? "²" : p === "3" ? "³" : p === "°" ? "°" : `^${plainWrap(p)}`;
      } else if (ch === "{" || ch === "}" || ch === "&") {
        i++;
      } else {
        out += ch;
        i++;
      }
    }
    return out.replace(/ {2,}/g, " ");
  }

  // Split "lhs = rhs" at the first top-level relation (written with spaces around it).
  function splitRel(tex) {
    const rels = [" = ", " \\ge ", " \\le ", " < ", " > "];
    let depth = 0;
    for (let i = 0; i < tex.length; i++) {
      const ch = tex[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (depth === 0) {
        for (const r of rels) {
          if (tex.startsWith(r, i)) return { lhs: tex.slice(0, i), rel: r.trim(), rhs: tex.slice(i + r.length) };
        }
      }
    }
    return { lhs: "", rel: "", rhs: tex };
  }

  // Lines of a calc / interp block: [formula, substitution, ...work, result]; repeated lhs is blanked.
  function mathRows(lines) {
    const rows = lines.filter(Boolean).map(splitRel);
    return rows.map((r, i) => ({ ...r, showLhs: !(i > 0 && r.lhs === rows[i - 1].lhs) }));
  }

  function mathTex(lines, unit) {
    const rows = mathRows(lines);
    const last = rows.length - 1;
    const body = rows.map((r, i) => {
      let rhs = r.rhs;
      if (i === last) rhs = `\\htmlClass{fa-boxed}{${rhs}${unit ? `\\,\\mathrm{${unit}}` : ""}}`;
      return `${r.showLhs ? r.lhs : ""} ${r.rel ? `&${r.rel}` : "&"} ${rhs}`;
    });
    // more room between rows that hold fractions or roots
    const tall = (r) => /\\dfrac|\\sqrt/.test(r.lhs + r.rhs);
    const joined = body.reduce((acc, line, i) => (i === 0 ? line : `${acc} \\\\[${tall(rows[i - 1]) || tall(rows[i]) ? 9 : 4}pt] ${line}`), "");
    return `\\begin{aligned}${joined}\\end{aligned}`;
  }

  function mathPlain(lines, unit, indent = "") {
    const len = (x) => [...x].length;
    const rows = mathRows(lines).map((row) => ({
      lhs: row.showLhs ? texToPlain(row.lhs).trim() : "",
      rel: texToPlain(row.rel).trim(),
      rhs: texToPlain(row.rhs).trim(),
    }));
    const width = Math.max(...rows.map((row) => len(row.lhs)));
    const last = rows.length - 1;
    return rows.map((row, i) => {
      const rhs = i === last ? `[ ${row.rhs}${unit ? ` ${unit}` : ""} ]` : row.rhs;
      return `${indent}${row.lhs}${" ".repeat(width - len(row.lhs))} ${row.rel} ${rhs}`.replace(/\s+$/, "");
    }).join("\n");
  }

  function mathHtml(lines, unit) {
    return `<div class="fa-math" data-tex="${esc(mathTex(lines, unit))}"><pre class="fa-plain">${esc(mathPlain(lines, unit))}</pre></div>`;
  }

  // KaTeX typesetting (falls back to the plain text already in the element)
  function typesetMath(root) {
    if (!root || !window.katex) return;
    root.querySelectorAll(".fa-math[data-tex]:not(.is-typeset)").forEach((el) => {
      try {
        el.innerHTML = window.katex.renderToString(el.getAttribute("data-tex"), {
          displayMode: true, throwOnError: true, strict: "ignore",
          trust: (ctx) => ctx.command === "\\htmlClass",
        });
        el.classList.add("is-typeset");
      } catch (err) {
        /* keep the plain-text fallback */
      }
    });
  }

  const tagHtml = (tag, tip) =>
    tag ? `<span class="fa-tag fa-tag--${esc(tag)}"${tip ? ` title="${esc(tip)}"` : ""}>${esc(TAG_LABELS[tag] || tag)}</span>` : "";
  const refHtml = (ref) => (ref ? `<span class="fa-ref">${esc(ref)}</span>` : "");
  const isNumCell = (v) => typeof v === "string" && /^[−\-+]?[\d.,]+(\s?(mm|N|MPa|m\/s|rpm|N\/mm))?$/.test(v.trim());
  const cellText = (v) => (v && typeof v === "object" ? `[${TAG_LABELS[v.tag] || v.tag}]` : String(v));

  function renderCalc(b) {
    const lines = [b.formula, b.substitution, ...(b.work || []), b.result];
    return `
      <div class="fa-calc-head">
        <span class="fa-find">${esc(b.find)}</span>${tagHtml(b.tag, b.tagNote)}
        ${refHtml(b.ref)}
      </div>
      ${mathHtml(lines, b.unit)}`;
  }

  function renderChoice(b) {
    return `
      <div class="fa-calc-head"><span class="fa-find">${esc(b.title)}</span>${refHtml(b.ref)}</div>
      <div class="fa-choice-row">
        <span class="fa-pill">${esc(b.condition)}</span>
        <span class="fa-arrow" aria-hidden="true">→</span>
        <span class="fa-decision">${esc(b.decision)}</span>
      </div>`;
  }

  function renderTable(b) {
    const numCol = b.columns.map((_, j) => j > 0 && b.rows.every((r) => isNumCell(r[j])));
    const head = b.columns.map((h, j) => `<th${numCol[j] ? ' class="is-num"' : ""}>${esc(h)}</th>`).join("");
    const body = b.rows.map((r, i) => `
          <tr${i === b.highlightRow ? ' class="is-hl"' : ""}>${r.map((v, j) => {
            if (v && typeof v === "object") return `<td>${tagHtml(v.tag)}</td>`;
            return `<td${numCol[j] ? ' class="is-num"' : ""}>${esc(v)}</td>`;
          }).join("")}</tr>`).join("");
    return `
      ${b.title ? `<div class="fa-btitle">${esc(b.title)}</div>` : ""}
      <div class="fa-scroll"><table class="fa-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function renderInterp(b) {
    const rows = b.rows.map((r) => {
      const unknown = r[1] === "?";
      return `<tr${unknown ? ' class="is-unknown"' : ""}><td class="is-num">${esc(r[0])}</td><td class="is-num">${unknown ? '<span class="fa-q">?</span>' : esc(r[1])}</td></tr>`;
    }).join("");
    return `
      <div class="fa-calc-head"><span class="fa-find">Linear interpolation</span>${tagHtml("table")}${refHtml(b.source)}</div>
      <div class="fa-interp-body">
        <div class="fa-scroll"><table class="fa-table fa-table--mini"><thead><tr><th>${esc(b.x)}</th><th>${esc(b.y)}</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${mathHtml([...b.working, b.result], b.unit)}
      </div>`;
  }

  function renderCompare(b) {
    const card = (s) => `
        <div class="fa-cmp-card">
          <span class="fa-cmp-name">${esc(s.name)}</span>
          <span class="fa-cmp-val">${esc(s.value)}${s.unit ? ` <small>${esc(s.unit)}</small>` : ""}</span>
        </div>`;
    const ok = b.verdict === "safe";
    return `
      <div class="fa-btitle">${esc(b.label)}</div>
      <div class="fa-cmp-row">${card(b.left)}<div class="fa-cmp-op">${esc(b.op)}</div>${card(b.right)}</div>
      <div class="fa-verdict"><span class="fa-verdict-pill">${ok ? "✓" : "✗"} ${esc(b.message)}</span></div>`;
  }

  function renderNote(b) {
    return `<span class="fa-note-icon" aria-hidden="true">${NOTE_ICONS[b.tone] || "ℹ"}</span><span class="fa-note-text">${esc(b.text)}</span>`;
  }

  function renderSelected(b) {
    return `
      <span class="fa-sel-icon" aria-hidden="true">${b.tone === "bad" ? "!" : "✓"}</span>
      <div class="fa-sel-body">
        <div class="fa-sel-label">${esc(b.label)}</div>
        <div class="fa-sel-value">${esc(b.value)}</div>
        ${b.sub ? `<div class="fa-sel-sub">${esc(b.sub)}</div>` : ""}
      </div>`;
  }

  const BLOCK_RENDERERS = {
    calc: renderCalc, choice: renderChoice, table: renderTable, interp: renderInterp,
    compare: renderCompare, note: renderNote, selected: renderSelected,
  };

  function blockClass(b) {
    if (b.type === "note") return `fa-note fa-note--${b.tone}`;
    if (b.type === "compare") return `fa-compare ${b.verdict === "safe" ? "is-safe" : "is-unsafe"}`;
    if (b.type === "selected") return `fa-selected${b.tone === "bad" ? " is-bad" : ""}`;
    return `fa-${b.type}`;
  }

  function renderBlock(b, i) {
    const fn = BLOCK_RENDERERS[b.type];
    if (!fn) return "";
    return `<div class="fa-block ${blockClass(b)}" style="--b:${Math.min(i, 14)}">${fn(b)}</div>`;
  }

  function renderStepCard(step) {
    const refs = (step.refs || []).map((r) => `<span class="fa-refchip">${esc(r)}</span>`).join("");
    const chip = step.status
      ? `<span class="check-chip ${step.status.ok ? "is-pass" : "is-fail"}">${esc(step.status.text)}</span>`
      : "";
    return `
      <article class="step-card fa-step">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP ${step.number}</span>
            <h4 class="step-title">${esc(step.title)}</h4>
          </div>
          <div class="fa-head-right">${refs}${chip}</div>
        </div>
        ${step.visual ? `<div class="gv-panel" data-gv="${step.visual}"></div>` : ""}
        <div class="fa-blocks">${step.blocks.map(renderBlock).join("")}</div>
      </article>`;
  }

  // ---- plain text, block by block (same order, aligned "=" lines, no HTML) ----
  function blockPlain(b) {
    const I = "    ";
    switch (b.type) {
      case "calc":
        return [
          `  ${b.find}${b.tag ? ` [${TAG_LABELS[b.tag]}]` : ""}${b.ref ? `  (${b.ref})` : ""}`,
          mathPlain([b.formula, b.substitution, ...(b.work || []), b.result], b.unit, I),
        ];
      case "choice":
        return [`  ${b.title}${b.ref ? `  (${b.ref})` : ""}`, `${I}[ ${b.condition} ]  →  ${b.decision}`];
      case "table": {
        const cells = [b.columns, ...b.rows].map((r) => r.map(cellText));
        const w = b.columns.map((_, j) => Math.max(...cells.map((r) => [...(r[j] || "")].length)));
        const line = (r, mark) => `${I}${mark} ${r.map((v, j) => v + " ".repeat(w[j] - [...v].length)).join("  │  ")}`.replace(/\s+$/, "");
        return [
          ...(b.title ? [`  ${b.title}`] : []),
          line(cells[0], " "),
          `${I}  ${w.map((n) => "─".repeat(n)).join("──┼──")}`,
          ...cells.slice(1).map((r, i) => line(r, i === b.highlightRow ? "▶" : " ")),
        ];
      }
      case "interp":
        return [
          `  Linear interpolation [From table]  (${b.source})`,
          `${I}${b.x.padEnd(10)}  ${b.y}`,
          ...b.rows.map((r) => `${I}${String(r[0]).padEnd(10)}  ${r[1]}`),
          mathPlain([...b.working, b.result], b.unit, I),
        ];
      case "compare":
        return [
          `  ${b.label}`,
          `${I}${b.left.name} = ${[b.left.value, b.left.unit].filter(Boolean).join(" ")}  ${b.op}  ${b.right.name} = ${[b.right.value, b.right.unit].filter(Boolean).join(" ")}`,
          `${I}${b.verdict === "safe" ? "✓" : "✗"} ${b.message}`,
        ];
      case "note":
        return [`  ${{ info: "Note", assumption: "Assumption", warning: "Warning" }[b.tone] || "Note"}: ${b.text}`];
      case "selected":
        return [`  ${b.tone === "bad" ? "!" : "✓"} ${b.label}: ${b.value}${b.sub ? `  (${b.sub})` : ""}`];
      default:
        return [];
    }
  }

  function buildPlainTextReport(res) {
    const rule = "======================================================================";
    const out = [rule, "FORGEAI — SPUR GEAR DESIGN (UNIVERSITY NOTEBOOK SOLUTION)", rule];
    if (res.understood && res.understood.length) {
      out.push("", "QUESTION UNDERSTOOD AS");
      res.understood.forEach((u) => out.push(`  - ${u.text} [${u.tag}]`));
    }
    res.steps.forEach((step) => {
      out.push("", `STEP ${step.number}: ${step.title}${step.status ? `  —  ${step.status.text}` : ""}`);
      if (step.refs && step.refs.length) out.push(`  Ref: ${step.refs.join(" · ")}`);
      out.push("  " + "-".repeat(66));
      step.blocks.forEach((b, i) => {
        if (i > 0) out.push("");
        out.push(...blockPlain(b));
      });
    });
    out.push(rule);
    return out.join("\n");
  }

  // "Question understood as": one chip per value read (Given / Derived / Assumed)
  function renderUnderstood(items) {
    if (!understoodPanel) return;
    const list = items || [];
    understoodPanel.innerHTML = `
      <div class="understood-head">
        <span class="summary-overline" id="understoodHeading">QUESTION UNDERSTOOD AS</span>
        <span class="understood-hint">Hover or tap a Given value to see the words it was read from</span>
      </div>
      <div class="understood-chips" role="list">
        ${list.map((u, i) => {
          const tag = String(u.tag || "").toLowerCase();
          const src = u.src ? ` data-src="${esc(u.src)}" title="From the question: ${esc(u.src)}"` : "";
          return `<button type="button" role="listitem" class="uq-chip uq-chip--${esc(tag)}${u.src ? " has-src" : ""}" data-i="${i}"${src}>
            <span class="uq-text">${esc(u.text)}</span>${tagHtml(tag)}
          </button>`;
        }).join("")}
      </div>
      <div class="uq-src" id="uqSrc" hidden></div>`;
    const box = understoodPanel.querySelector("#uqSrc");
    const show = (btn, pin) => {
      if (!btn || !btn.dataset.src) return;
      understoodPanel.querySelectorAll(".uq-chip.is-active").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      box.innerHTML = `<span class="uq-src-label">${esc(btn.querySelector(".uq-text").textContent)} — read from:</span> <q>${esc(btn.dataset.src)}</q>`;
      box.hidden = false;
      box.dataset.pinned = pin ? btn.dataset.i : "";
    };
    const hide = () => {
      if (box.dataset.pinned) return;
      box.hidden = true;
      understoodPanel.querySelectorAll(".uq-chip.is-active").forEach((b) => b.classList.remove("is-active"));
    };
    understoodPanel.querySelectorAll(".uq-chip.has-src").forEach((btn) => {
      btn.removeAttribute("title"); // the source box replaces the native tooltip
      btn.addEventListener("mouseenter", () => show(btn, false));
      btn.addEventListener("mouseleave", hide);
      btn.addEventListener("focus", () => show(btn, false));
      btn.addEventListener("blur", hide);
      btn.addEventListener("click", () => {
        if (box.dataset.pinned === btn.dataset.i && !box.hidden) {
          box.dataset.pinned = "";
          hide();
        } else {
          show(btn, true);
        }
      });
    });
  }

  function renderResults(res) {
    lastResult = res;
    lastPlainText = buildPlainTextReport(res);

    const s2 = res.step2_velocityRatio;
    const s4 = res.step4_assumptions;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;

    verdictCard.className = `verdict-card ${s9.allSafe ? "is-safe" : "is-unsafe"}`;
    verdictCard.innerHTML = `
      <div>
        <span class="verdict-status-pill">${s9.allSafe ? "✓ SAFE" : "✕ NOT SAFE"}</span>
        <h4 class="verdict-title">${s9.verdictText}</h4>
      </div>
      <div class="verdict-badges">
        <span class="check-chip ${c.staticSafe ? "is-pass" : "is-fail"}">Static: ${c.staticSafe ? "SAFE" : "NOT SAFE"}</span>
        <span class="check-chip ${c.dynamicSafe ? "is-pass" : "is-fail"}">Dynamic: ${c.dynamicSafe ? "SAFE" : "NOT SAFE"}</span>
        <span class="check-chip ${c.wearSafe ? "is-pass" : "is-fail"}">Wear: ${c.wearSafe ? "SAFE" : "NOT SAFE"}</span>
      </div>
    `;

    kpiStrip.innerHTML = `
      <div class="kpi-box">
        <div class="kpi-label">Standard Module</div>
        <div class="kpi-val">${s5.selectedModule} mm</div>
        <div class="kpi-sub">Prelim: ${fmt(s5.mPrelim, 3)} mm</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Face Width (b)</div>
        <div class="kpi-val">${fmt(c.b, 1)} mm</div>
        <div class="kpi-sub">${s4.faceWidthFactor} × m</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Pitch Diameters</div>
        <div class="kpi-val">${fmt(c.d1, 0)} / ${fmt(c.d2, 0)}</div>
        <div class="kpi-sub">mm (z₁=${s2.z1}, z₂=${s2.z2})</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Pitch Velocity (v)</div>
        <div class="kpi-val">${fmt(c.v, 2)} m/s</div>
        <div class="kpi-sub">Cv = ${c.cv.toFixed(4)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Center Distance (a)</div>
        <div class="kpi-val">${fmt(c.centerDistance, 1)} mm</div>
        <div class="kpi-sub">(d₁ + d₂) / 2</div>
      </div>
    `;

    renderUnderstood(res.understood);
    stepsGrid.innerHTML = res.steps.map(renderStepCard).join("");
    typesetMath(stepsGrid);

    resultsSection.hidden = false;
    if (window.ForgeGearVisual) window.ForgeGearVisual.mount(stepsGrid, res);
    if (window.ForgeFX) window.ForgeFX.animateResults(resultsSection);
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleSolve() {
    if (solveBtn.disabled) return; // a solve animation is already running
    const raw = questionInput.value.trim();
    if (!raw) {
      parseStatus.textContent = "Please paste a Spur Gear Design question (or click Load Example Question) first.";
      questionInput.focus();
      return;
    }

    const result = Engine.solveQuestionAutonomously(raw);
    const finish = () => {
      parseStatus.textContent = `Solved in 9-step university notebook format (m = ${result.step5_moduleCalc.selectedModule} mm).`;
      renderResults(result);
    };
    if (window.ForgeFX) {
      window.ForgeFX.solveSequence({ button: solveBtn, status: parseStatus }, finish);
    } else {
      finish();
    }
  }

  function initEvents() {
    themeToggle.addEventListener("click", toggleTheme);

    loadExampleBtn.addEventListener("click", () => {
      questionInput.value = EXAMPLE_QUESTIONS[exampleCursor];
      exampleCursor = (exampleCursor + 1) % EXAMPLE_QUESTIONS.length;
      parseStatus.textContent = 'Example question loaded. Click "Solve Design Problem" to generate the 9-step solution.';
    });

    clearBtn.addEventListener("click", () => {
      questionInput.value = "";
      resultsSection.hidden = true;
      lastResult = null;
      lastPlainText = "";
      parseStatus.textContent =
        "Autonomous Mode: Extracts available data and automatically applies standard DDH assumptions for missing values.";
      questionInput.focus();
    });

    solveBtn.addEventListener("click", handleSolve);

    questionInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSolve();
      }
    });

    copySolutionBtn.addEventListener("click", async () => {
      if (!lastPlainText) return;
      try {
        await navigator.clipboard.writeText(lastPlainText);
        const orig = copySolutionBtn.innerHTML;
        copySolutionBtn.textContent = "✓ Copied!";
        setTimeout(() => {
          copySolutionBtn.innerHTML = orig;
        }, 1800);
      } catch {
        parseStatus.textContent = "Copy failed — use Download .TXT instead.";
      }
    });

    downloadTxtBtn.addEventListener("click", () => {
      if (!lastPlainText || !lastResult) return;
      const blob = new Blob([lastPlainText], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ForgeAI_Spur_Gear_Solution_m${lastResult.step5_moduleCalc.selectedModule}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    downloadPdfBtn.addEventListener("click", () => window.print());
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initEvents();
    const katexScript = document.getElementById("katexScript");
    if (katexScript) katexScript.addEventListener("load", () => typesetMath(stepsGrid));
  });
})();
