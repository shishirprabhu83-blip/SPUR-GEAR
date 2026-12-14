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

  // Plain number for notebook working: rounded, trailing zeros dropped (0.0277, 228.9, 11440).
  function num(n, digits = 4) {
    return String(Number(Number(n).toFixed(digits)));
  }

  // Step 7 working in notebook order, built only from the result object:
  // e from Table 12.13 (Class II) → C from Table 12.12 by interpolation → Buckingham Fd → Fs.
  function step7Working(res) {
    const c = res.checks;
    const s3 = res.step3_weakest;
    const el = c.errorLookup;
    const cl = c.cLookup;
    const k3 = num(c.kv / c.v, 2);
    const eTxt = num(el.e, 4);

    let eLine;
    if (el.note) {
      eLine = `${el.note} → e = ${eTxt} mm`;
    } else if (el.interpolated) {
      eLine = `m = ${el.module} mm lies between ${el.m1} mm (e = ${num(el.e1Row)}) and ${el.m2} mm (e = ${num(el.e2Row)}) → e = ${num(el.e1Row)} + (${num(el.e2Row)} − ${num(el.e1Row)}) × (${el.module} − ${el.m1}) / (${el.m2} − ${el.m1}) = ${eTxt} mm`;
    } else {
      eLine = `for m = ${el.module} mm → e = ${eTxt} mm`;
    }

    let cHead;
    let cRows = null;
    let interp = [];
    if (cl.method === "formula") {
      cHead = `Dynamic factor C: ${cl.row} is not in Table ${cl.table} (p. ${cl.page}), so C = k·e / (1/E₁ + 1/E₂)`;
      interp = [`C = ${cl.k} × ${eTxt} / (1/${cl.E1} + 1/${cl.E2})`];
    } else {
      cHead = `Dynamic factor C from Table ${cl.table} (p. ${cl.page}), ${cl.row}`;
      if (cl.interpolated) {
        const slope = (cl.C2 - cl.C1) / (cl.e2 - cl.e1);
        const de = cl.e - cl.e1;
        cRows = [[num(cl.e1), num(cl.C1, 2)], [eTxt, "?"], [num(cl.e2), num(cl.C2, 2)]];
        interp = [
          `(${num(cl.C2, 2)} − ${num(cl.C1, 2)}) / (${num(cl.e2)} − ${num(cl.e1)}) = (C − ${num(cl.C1, 2)}) / (${eTxt} − ${num(cl.e1)})`,
          `${num(slope, 2)} = (C − ${num(cl.C1, 2)}) / ${num(de, 5)}`,
          `C = ${num(cl.C1, 2)} + ${(slope * de).toFixed(2)}`,
        ];
      } else {
        cRows = [[num(cl.e1), num(cl.C1, 2)]];
      }
    }

    const vS = c.v.toFixed(2);
    const ftS = c.ft.toFixed(2);
    const cS = c.C.toFixed(2);
    const cbFt = c.cb + c.ft;
    return {
      title: "Now check for dynamic loading (Eq. 12.12a, p. 207)",
      formula: "Fd = Ft + Fi = Ft + K₃·v(Cb + Ft) / (K₃·v + √(Cb + Ft))",
      known: [
        ["K₃", k3],
        ["v", `${vS} m/s`],
        ["Ft", `${ftS} N`],
        ["b", `${c.b} mm`],
        ["Cb", "?"],
      ],
      eHead: `Error e from Table ${el.table} (p. ${el.page}), ${el.gearClass} carefully cut gears:`,
      eLine,
      cHead,
      cRows,
      interpNote: cl.interpolated ? "Using interpolation method:" : (cl.method === "formula" ? "" : `e = ${eTxt} is a column of the table → C taken directly.`),
      interp,
      cBox: `C = ${cS} N/mm`,
      fdLines: [
        `Fd = ${ftS} + (${k3} × ${vS})(${cS} × ${c.b} + ${ftS}) / [(${k3} × ${vS}) + √(${cS} × ${c.b} + ${ftS})]`,
        `   = ${ftS} + (${c.kv.toFixed(2)} × ${cbFt.toFixed(2)}) / (${c.kv.toFixed(2)} + ${Math.sqrt(cbFt).toFixed(2)})`,
        `   = ${ftS} + ${(c.fd - c.ft).toFixed(2)} = ${c.fd.toFixed(2)} N`,
      ],
      fsLine: `(Eq. 12.16, p. 208): Fs = σd·b·π·y·m = ${s3.governingMat.sigmaD} × ${c.b} × π × ${s3.governingLewis.y.toFixed(4)} × ${c.moduleMm} = ${c.fs.toFixed(2)} N`,
      verdict: c.dynamicSafe ? "Fs ≥ Fd → Satisfied; the gears are safe in dynamic loading." : "Fs < Fd → Not satisfied; the gears are NOT safe in dynamic loading.",
    };
  }

  // Step 7 notebook working as HTML (existing formula-box / step-kv / step-highlight styles).
  function renderStep7Working(res) {
    const w = step7Working(res);
    const cell = 'style="padding:2px 18px 2px 0;text-align:left"';
    const cTable = w.cRows
      ? `<table style="border-collapse:collapse;margin:6px 0 4px;font:inherit;color:inherit">
          <tr><th ${cell}>e</th><th ${cell}>C</th></tr>
          ${w.cRows.map(([e, cv]) => `<tr><td ${cell}>${e}</td><td ${cell}>${cv}</td></tr>`).join("")}
        </table>`
      : "";
    return `
        <div class="formula-box">${w.title}<br>${w.formula}</div>
        <div class="step-kv-grid" style="margin-bottom:14px">
          ${w.known.map(([k, v]) => `
          <div class="step-kv">
            <div class="step-kv-label">${k}</div>
            <div class="step-kv-value">${v}</div>
          </div>`).join("")}
        </div>
        <div class="formula-box">${w.eHead}<br>${w.eLine}</div>
        <div class="formula-box">${w.cHead}${cTable}${w.interpNote ? `<br>${w.interpNote}` : ""}${w.interp.map((l) => `<br>${l}`).join("")}</div>
        <div class="step-highlight"><strong>[ ${w.cBox} ]</strong></div>
        <div class="formula-box">${w.fdLines.join("<br>")}</div>
        <div class="formula-box">Beam strength ${w.fsLine}<br>${w.verdict}</div>`;
  }

  // Working lines that depend on how the question was posed (shared by the page and the .TXT report).
  // Centre distance given → the full notebook method, Steps 2–9.
  function caseWorking(res) {
    const s2 = res.step2_velocityRatio;
    const s3 = res.step3_weakest;
    const s4 = res.step4_assumptions;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const out = { notebook: s2.mode === "centre" };

    out.wear =
      c.kSource === "table"
        ? `K for BHN₁ = ${s3.pinionMat.bhn}, BHN₂ = ${s3.gearMat.bhn} (Table 12.16) = ${c.K} MPa`
        : `σes = 2.75 × BHN − 70 = 2.75 × ${c.bhnEff} − 70 = ${num(c.sigmaEs, 2)} MPa (BHN of the softer member, ${c.softerMember}) → K = (σes² · sin ${c.phiDeg}° / 1.4)(1/E₁ + 1/E₂) = ${c.K.toFixed(4)} MPa (K from formula, Table 12.16 not loaded)`;

    if (!out.notebook) {
      out.step2 = [`i = N₁ / N₂ = z₂ / z₁ = ${s2.n1} / ${s2.n2} = ${s2.i.toFixed(3)}   ⇒   z₂ = i × z₁ = ${s2.i.toFixed(3)} × ${s2.z1} = ${s2.z2} teeth`];
      if (s2.consistencyNote) out.step2.push(s2.consistencyNote);
      return out;
    }

    const i = s2.i;
    const d1 = s2.d1Known;
    const d2 = s2.d2Known;
    const A = s5.lewisA;
    const B = s5.lewisB;
    const k = s4.faceWidthFactor;
    const m = s5.selectedModule;
    const m1 = s3.assumeM1;
    const subOf = (who) => (who === "Pinion" ? "₁" : "₂");
    const wM1 = subOf(s5.weakerAtM1);
    const wFin = subOf(s3.weakerMember);
    const sigmaFin = s3.governingMat.sigmaD;
    const yFin = s3.governingLewis.y;
    const cvS = s5.cvSelPrelim;

    out.titles = {
      2: "Velocity Ratio, Diameters and Teeth",
      3: "Identify the Weakest Member (σd·y)",
      4: "Assumptions",
      5: "Module Calculation (Lewis Equation)",
      6: "Check for Static Loading",
      7: "Check for Dynamic Loading (Eq. 12.12a, p. 207)",
      8: `Check for Wear Loading (based on pinion values)`,
      9: "Final Conclusion",
    };

    out.step2 = [
      `i = n₁/n₂ = d₂/d₁ = z₂/z₁ = ${num(i)}`,
      s2.n2Given ? `n₂ = ${num(s2.n2, 2)} rpm (given)` : `n₂ = n₁ / i = ${s2.n1} / ${num(i)} = ${num(s2.n2, 2)} rpm`,
      `d₂ = ${num(i)}·d₁,  z₂ = ${num(i)}·z₁`,
      `(d₁ + d₂) / 2 = Cd → d₁ + d₂ = 2 × ${num(s2.a)} = ${num(2 * s2.a)} mm`,
      `d₁ = 2·Cd / (1 + i) = ${num(2 * s2.a)} / ${num(1 + i)} = ${num(d1)} mm,  d₂ = i·d₁ = ${num(i)} × ${num(d1)} = ${num(d2)} mm`,
    ];

    out.step3 = [
      `y = ${A} − ${B}/z (${s3.toothProfileLabel}, Design Data Handbook)`,
      `z₁ = d₁/m,  z₂ = d₂/m`,
      `Assume module m = 1 → z₁ = ${num(m1.z1)},  z₂ = ${num(m1.z2)}`,
      `y₁ = ${A} − ${B}/${num(m1.z1)} = ${num(m1.y1, 5)}`,
      `y₂ = ${A} − ${B}/${num(m1.z2)} = ${num(m1.y2, 5)}`,
      `σd₁·y₁ = ${s3.pinionMat.sigmaD} × ${num(m1.y1, 5)} = ${m1.s1y.toFixed(3)}`,
      `σd₂·y₂ = ${s3.gearMat.sigmaD} × ${num(m1.y2, 5)} = ${m1.s2y.toFixed(3)}`,
    ];
    out.step3Conclusion =
      m1.weakerMember === "Pinion"
        ? "Since σd₁·y₁ is less than σd₂·y₂, the design is based on the pinion (the pinion is weaker)."
        : "Since σd₂·y₂ is less than σd₁·y₁, the design is based on the gear (the gear is weaker).";

    out.step4 = [
      `Service factor ${s4.csText}.`,
      `Face width b = ${k}m (handbook range 9.5m ≤ b ≤ 12.5m, Eq. 12.5(f), p. 205).`,
      "m = 1 assumed ONLY to find y for the weakest member and for the first Lewis trial.",
      `Velocity factor Cv from Eq. 12.6(a)–(e), p. 205: ${cvS.text}.`,
      "Tooth error e from Table 12.13 (p. 237), Class II (carefully cut gears).",
      ...s4.extraAssumptions.filter((a) => !/^Face width b not specified/.test(a)),
    ];

    const trialLines = s5.trials.map((t) => {
      if (!t.whole) return `m = ${t.m} mm (Table 12.2, p. 229) → z₁ = d₁/m = ${num(d1)}/${t.m} = ${num(t.z1, 3)} is not a whole number → take the next standard module`;
      if (!t.ok) return `m = ${t.m} mm → z₁ = ${num(d1)}/${t.m} = ${t.z1} (whole ✓), but σd' = ${t.sigmaInduced.toFixed(2)} MPa > σd = ${t.sigmaAllow} MPa → take the next standard module`;
      return `Next higher standard module (Table 12.2, p. 229) → m = ${t.m} mm;  z₁ = d₁/m = ${num(d1)}/${t.m} = ${t.z1} (whole number ✓)`;
    });
    const fin = s5.trials.find((t) => t.whole && t.ok);
    out.step5 = [
      "Fₜ = 1000·P·Cₛ / v   (Eq. 12.7(a), p. 205, P in kW)",
      `v = π·d₁·n₁ / (60 × 1000) = π × ${num(d1)} × ${s2.n1} / 60000 = ${s5.vPrelim.toFixed(2)} m/s   (v is known here because d₁ is known)`,
      `Fₜ = 1000 × ${s5.powerKw} × ${s5.cs} / ${s5.vPrelim.toFixed(2)} = ${s5.ftPrelim.toFixed(2)} N`,
      `Cv: ${cvS.text}`,
      `Lewis (Eq. 12.5(a), p. 205): Fₜ = π·σd·Cv·b·y·m, with b = ${k}m and y = y${wM1} = ${num(s5.yW, 5)} (Step 3)`,
      `${s5.ftPrelim.toFixed(2)} = π × ${s5.sigmaW} × ${k}m × ${num(s5.yW, 5)} × m × ${cvS.cv.toFixed(4)}`,
      `m² = Fₜ / (π·σd·${k}·y·Cv) = ${s5.ftPrelim.toFixed(2)} / (π × ${s5.sigmaW} × ${k} × ${num(s5.yW, 5)} × ${cvS.cv.toFixed(4)}) = ${s5.mSquared.toFixed(3)}  →  m = ${s5.mPrelim.toFixed(3)} mm`,
      ...trialLines,
      `m = ${m} mm,  b = ${k}m = ${c.b} mm,  d₁ = ${num(c.d1)} mm,  d₂ = ${num(c.d2)} mm`,
      `z₁ = d₁/m = ${s2.z1},  z₂ = d₂/m = ${s2.z2}`,
      "Recalculate y₁ and y₂, because m = 1 was assumed:",
      `y₁ = ${A} − ${B}/${s2.z1} = ${num(s3.lewisPinion.y, 5)},  y₂ = ${A} − ${B}/${s2.z2} = ${num(s3.lewisGear.y, 5)}`,
      `σd₁·y₁ = ${s3.pinionStrength.toFixed(2)},  σd₂·y₂ = ${s3.gearStrength.toFixed(2)} → ` +
        (s5.weakerChanged
          ? `the weaker member changes to the ${s3.weakerMember.toLowerCase()}; continue with the ${s3.weakerMember.toLowerCase()}`
          : `the ${s3.weakerMember.toLowerCase()} is still the weaker member`),
      "Note: v depends on d₁, which is fixed by the centre distance, so Cv does not change with m in this path.",
    ];
    out.step5Fin = fin || null;

    out.step6 = [
      `Fₜ = π·σd'·Cv·b·y·m  →  σd' = Fₜ / (π·Cv·b·y${wFin}·m)`,
      `σd' = ${c.ft.toFixed(2)} / (π × ${c.cv.toFixed(4)} × ${c.b} × ${num(yFin, 5)} × ${m}) = ${c.sigmaDInduced.toFixed(2)} MPa`,
      c.staticSafe
        ? `σd' ≤ σd${wFin} (${sigmaFin} MPa) → The gears are safe in static loading.`
        : `σd' > σd${wFin} (${sigmaFin} MPa) → The gears are NOT safe in static loading.`,
    ];

    out.step8 = [
      `Fw = d₁·b·Q·K, with d₁ = m·z₁ = ${m} × ${s2.z1} = ${num(c.d1)} mm, b = ${c.b} mm`,
      `Q = 2·d₂/(d₁ + d₂) = 2·z₂/(z₁ + z₂) = 2 × ${num(c.d2)} / (${num(c.d1)} + ${num(c.d2)}) = ${num(c.Q, 4)}`,
      "Condition Fw ≥ Fd → K ≥ Fd / (d₁·b·Q)",
      `K_required = ${c.fd.toFixed(2)} / (${num(c.d1)} × ${c.b} × ${num(c.Q, 4)}) = ${c.kReq.toFixed(5)} MPa`,
      out.wear,
      c.wearSafe
        ? `K = ${num(c.K, 5)} ≥ K_required = ${c.kReq.toFixed(5)} → Safe in wear.`
        : `K = ${num(c.K, 5)} < K_required = ${c.kReq.toFixed(5)} → Not safe in wear; increase the hardness.`,
      ...(s9.hardness ? [`Suggested hardness: ${s9.hardness.text}`] : []),
    ];

    const aCheck = (m * (s2.z1 + s2.z2)) / 2;
    out.step9 = [
      `m = ${m} mm,  b = ${c.b} mm,  z₁ = ${s2.z1},  z₂ = ${s2.z2}`,
      `d₁ = ${num(c.d1)} mm,  d₂ = ${num(c.d2)} mm`,
      `Centre distance: m(z₁ + z₂)/2 = ${m} × (${s2.z1} + ${s2.z2}) / 2 = ${num(aCheck)} mm ${Math.abs(aCheck - s2.a) < 1e-6 ? "✓" : "✗"} (given ${num(s2.a)} mm)`,
      `n₂ = ${num(s2.n2, 2)} rpm`,
      `Cv: Eq. ${c.cvSel.eq} (${c.cvSel.label.toLowerCase()})`,
      `Static: ${c.staticSafe ? "safe" : "NOT safe"} · Dynamic: ${c.dynamicSafe ? "safe" : "NOT safe"} · Wear: ${c.wearSafe ? "safe" : "NOT safe"}`,
      ...(s9.hardness && (s9.hardness.asked || !c.wearSafe) ? [`Suggested hardness: ${s9.hardness.text}`] : []),
    ];
    return out;
  }

  // Plain-text report for the centre-distance (notebook) path.
  function notebookReport(res, cw, w7) {
    const s1 = res.step1_given;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const ind = (arr, pad = "  ") => arr.map((l) => pad + l);
    return [
      "======================================================================",
      "FORGEAI — SPUR GEAR DESIGN (UNIVERSITY NOTEBOOK SOLUTION)",
      "======================================================================",
      "",
      "Step 1: Given Data",
      ...s1.map((g) => `  - ${g.label}: ${g.value} [${g.tag}]`),
      "",
      `Step 2: ${cw.titles[2]}`,
      ...ind(cw.step2),
      "",
      `Step 3: ${cw.titles[3]}`,
      ...ind(cw.step3),
      `  ${cw.step3Conclusion}`,
      "",
      `Step 4: ${cw.titles[4]}`,
      ...ind(cw.step4, "  - "),
      "",
      `Step 5: ${cw.titles[5]}`,
      ...ind(cw.step5),
      "",
      `Step 6: ${cw.titles[6]}`,
      ...ind(cw.step6),
      "",
      `Step 7: ${cw.titles[7]}`,
      `  ${w7.formula}`,
      `  Known: ${w7.known.map(([k, v]) => `${k} = ${v}`).join(", ")}`,
      `  ${w7.eHead}`,
      `    ${w7.eLine}`,
      `  ${w7.cHead}`,
      ...(w7.cRows ? ["      e        C", ...w7.cRows.map(([e, cv]) => `    ${e.padEnd(8)}  ${cv}`)] : []),
      ...(w7.interpNote ? [`  ${w7.interpNote}`] : []),
      ...w7.interp.map((l) => `    ${l}`),
      `    [ ${w7.cBox} ]`,
      ...w7.fdLines.map((l) => `  ${l}`),
      `  Beam strength ${w7.fsLine}`,
      `  ${w7.verdict}`,
      "",
      `Step 8: ${cw.titles[8]}`,
      ...ind(cw.step8),
      `  Fw = ${c.fw.toFixed(2)} N, Fd = ${c.fd.toFixed(2)} N`,
      "",
      `Step 9: ${cw.titles[9]}`,
      `  ${s9.verdictText}`,
      ...ind(cw.step9, "  - "),
      ...(s9.warnings || []).map((w) => `  ! ${w}`),
      "======================================================================",
    ].join("\n");
  }

  // Page cards for the centre-distance (notebook) path — same card classes as the other path.
  function notebookCards(res, cw) {
    const s1 = res.step1_given;
    const s2 = res.step2_velocityRatio;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const box = (lines) => `<div class="formula-box">${lines.join("<br>")}</div>`;
    const chip = (ok, yes, no) => `<span class="check-chip ${ok ? "is-pass" : "is-fail"}">${ok ? yes : no}</span>`;
    const card = (n, title, right, body) => `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP ${n}</span>
            <h4 class="step-title">${title}</h4>
          </div>
          ${right}
        </div>
        ${body}
      </article>`;
    const kv = (pairs) => `
        <div class="step-kv-grid">
          ${pairs.map(([l, v]) => `
          <div class="step-kv">
            <div class="step-kv-label">${l}</div>
            <div class="step-kv-value">${v}</div>
          </div>`).join("")}
        </div>`;
    return [
      card(1, "Given Data", `<span class="step-ref">Extracted from Question</span>`,
        `<div class="gv-panel" data-gv="before"></div>${kv(s1.map((g) => [`${g.label} · ${g.tag}`, g.value]))}`),
      card(2, cw.titles[2], `<span class="step-ref">Kinematics</span>`,
        box(cw.step2) + kv([["d₁ / d₂", `${num(s2.d1Known)} mm / ${num(s2.d2Known)} mm`], ["n₂", `${num(s2.n2, 2)} rpm`], ["z₁ / z₂ (final, m = " + s5.selectedModule + " mm)", `${s2.z1} / ${s2.z2}`]])),
      card(3, cw.titles[3], `<span class="step-ref">${res.step3_weakest.toothProfileLabel}</span>`,
        box(cw.step3) + `<div class="step-highlight">${cw.step3Conclusion}</div>`),
      card(4, cw.titles[4], `<span class="step-ref">Design Data Handbook Standards</span>`,
        `<ul class="assumptions-list">${cw.step4.map((a) => `<li>${a}</li>`).join("")}</ul>`),
      card(5, cw.titles[5], `<span class="step-ref">Eq. 12.7(a), 12.6, 12.5(a) · Table 12.2</span>`,
        box(cw.step5) + kv([["Calculated module (m)", `${s5.mPrelim.toFixed(3)} mm`], ["Standard module (Table 12.2)", `m = ${s5.selectedModule} mm`], ["Cv", `${c.cv.toFixed(4)} (Eq. ${c.cvSel.eq})`]])),
      card(6, cw.titles[6], chip(c.staticSafe, "Condition Satisfied", "Not Satisfied"), box(cw.step6)),
      card(7, cw.titles[7], chip(c.dynamicSafe, "SAFE", "NOT SAFE"),
        renderStep7Working(res) + kv([["Dynamic Load (Fd)", `${fmt(c.fd, 2)} N`], ["Beam Strength (Fs = σd·b·π·y·m)", `${fmt(c.fs, 2)} N`], ["Comparison (Fs ≥ Fd)", c.dynamicSafe ? "Fs ≥ Fd → Safe" : "Fs < Fd → Not Safe"]])),
      card(8, cw.titles[8], chip(c.wearSafe, "SAFE", "NOT SAFE"),
        box(cw.step8) + kv([["Wear Load Capacity (Fw)", `${fmt(c.fw, 2)} N`], ["Dynamic Load (Fd)", `${fmt(c.fd, 2)} N`], ["Comparison (Fw ≥ Fd)", c.wearSafe ? "Fw ≥ Fd → Safe" : "Fw < Fd → Not Safe"]])),
      card(9, cw.titles[9], chip(s9.allSafe, "SAFE", "NOT SAFE"),
        `<div class="gv-panel" data-gv="after"></div>
        <div class="step-highlight"><strong>${s9.verdictText}</strong></div>
        ${(s9.warnings || []).length ? `<ul class="assumptions-list">${s9.warnings.map((w) => `<li>⚠ ${w}</li>`).join("")}</ul>` : ""}
        ${box(cw.step9)}
        <div class="dimensions-title">Final Recommended Dimensions</div>` +
        kv([["Module (m)", `${s5.selectedModule} mm`], ["Teeth (z₁ / z₂)", `${s2.z1} / ${s2.z2}`], ["Pitch Diameters (d₁ / d₂)", `${num(c.d1)} mm / ${num(c.d2)} mm`], ["Face Width (b) &amp; Center Dist (a)", `b = ${c.b} mm · a = ${fmt(c.centerDistance, 1)} mm`]])),
    ].join("");
  }

  function buildPlainTextReport(res) {
    const s1 = res.step1_given;
    const s2 = res.step2_velocityRatio;
    const s3 = res.step3_weakest;
    const s4 = res.step4_assumptions;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const w7 = step7Working(res);
    const cw = caseWorking(res);
    if (cw.notebook) return notebookReport(res, cw, w7);

    return [
      "======================================================================",
      "FORGEAI — SPUR GEAR DESIGN (UNIVERSITY NOTEBOOK SOLUTION)",
      "======================================================================",
      "",
      "Step 1: Given Data",
      ...s1.map((g) => `  - ${g.label}: ${g.value} [${g.tag}]`),
      "",
      "Step 2: Velocity Ratio and Number of Teeth on Gear",
      ...cw.step2.map((l) => `  ${l}`),
      "",
      "Step 3: Identify the Weakest Member (using sigma_d * y)",
      `  Tooth Profile: ${s3.toothProfileLabel} -> y = ${s3.lewisPinion.formula}`,
      `  Pinion: y1 = ${s3.lewisPinion.y.toFixed(4)}, sigma_d1 * y1 = ${s3.pinionMat.sigmaD} * ${s3.lewisPinion.y.toFixed(4)} = ${s3.pinionStrength.toFixed(3)} MPa`,
      `  Gear  : y2 = ${s3.lewisGear.y.toFixed(4)}, sigma_d2 * y2 = ${s3.gearMat.sigmaD} * ${s3.lewisGear.y.toFixed(4)} = ${s3.gearStrength.toFixed(3)} MPa`,
      `  => ${s3.weakerMember} has the smaller (sigma_d * y) value, so ${s3.weakerMember} is the weaker member. Design is based on ${s3.weakerMember}.`,
      "",
      "Step 4: Assumptions",
      `  - Service factor ${s4.csText}`,
      `  - Face width b = ${s4.faceWidthFactor}m`,
      `  - Velocity factor (Eq. 12.6, p. 205): ${s4.cvText}`,
      ...s4.extraAssumptions.map((a) => `  - ${a}`),
      "",
      "Step 5: Module Calculation based on Static Strength (Lewis Equation, Eq. 12.5a)",
      ...(cw.step5
        ? [...cw.step5.map((l) => `  ${l}`), ...cw.trials.map((l) => `    ${l}`)]
        : [
            `  Ft = (1000 * P * Cs) / v = ${s5.ftNumerator.toFixed(1)} / v [N]`,
            `  v = (pi * d1 * N1) / 60000 = ${s5.vCoeff.toFixed(4)} * m [m/s]`,
            `  Lewis Equation: Ft = pi * sigma_d * Cv * b * y * m, with Cv = ${s5.cvFormula}`,
            `  Solving iteratively: m = ${s5.mPrelim.toFixed(3)} mm (at v = ${s5.vPrelim.toFixed(3)} m/s, Cv = ${s5.cvPrelim.toFixed(4)})`,
            `  Cv at this v: ${s5.cvSelPrelim.text}`,
          ]),
      `  Selecting standard module from Table 12.2: m = ${s5.selectedModule} mm`,
      "",
      "Step 6: Check for Static Loading (Eq. 12.5a)",
      `  b = ${c.b} mm, d1 = ${c.d1} mm, d2 = ${c.d2} mm`,
      `  v = ${c.v.toFixed(3)} m/s, Ft = ${c.ft.toFixed(2)} N`,
      `  Cv re-selected for this v: ${c.cvSel.text}`,
      `  Induced stress sigma_d' = Ft / (pi * Cv * b * y * m) = ${c.sigmaDInduced.toFixed(2)} MPa`,
      `  Allowable stress sigma_d = ${s3.governingMat.sigmaD} MPa -> ${c.staticSafe ? "Condition satisfied (sigma_d' <= sigma_d)" : "Not satisfied (sigma_d' > sigma_d)"}`,
      "",
      "Step 7: Check for Dynamic Loading (Buckingham's Equation, Eq. 12.12)",
      `  ${w7.title}`,
      `  ${w7.formula}`,
      `  Known: ${w7.known.map(([k, v]) => `${k} = ${v}`).join(", ")}`,
      `  ${w7.eHead}`,
      `    ${w7.eLine}`,
      `  ${w7.cHead}`,
      ...(w7.cRows ? ["      e        C", ...w7.cRows.map(([e, cv]) => `    ${e.padEnd(8)}  ${cv}`)] : []),
      ...(w7.interpNote ? [`  ${w7.interpNote}`] : []),
      ...w7.interp.map((l) => `    ${l}`),
      `    [ ${w7.cBox} ]`,
      ...w7.fdLines.map((l) => `  ${l}`),
      `  Beam strength ${w7.fsLine}`,
      `  ${w7.verdict} -> ${c.dynamicSafe ? "SAFE under dynamic loading" : "NOT SAFE under dynamic loading"}`,
      "",
      "Step 8: Check for Wear Loading (Eq. 12.15a & Table 12.16)",
      `  Q = 2*z2 / (z1 + z2) = ${c.Q.toFixed(4)}`,
      `  ${cw.wear}`,
      `  Fw = d1 * b * Q * K = ${c.fw.toFixed(2)} N`,
      `  Fw >= Fd -> ${c.wearSafe ? "SAFE under wear loading" : "NOT SAFE under wear loading"}`,
      "",
      "Step 9: Final Conclusion",
      `  ${s9.verdictText}`,
      ...(s9.warnings || []).map((w) => `  ! ${w}`),
      "======================================================================",
    ].join("\n");
  }

  function renderResults(res) {
    lastResult = res;
    lastPlainText = buildPlainTextReport(res);

    const s1 = res.step1_given;
    const s2 = res.step2_velocityRatio;
    const s3 = res.step3_weakest;
    const s4 = res.step4_assumptions;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const cw = caseWorking(res);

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

    stepsGrid.innerHTML = cw.notebook ? notebookCards(res, cw) : [
      // Step 1
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 1</span>
            <h4 class="step-title">Given Data</h4>
          </div>
          <span class="step-ref">Extracted from Question</span>
        </div>
        <div class="gv-panel" data-gv="before"></div>
        <div class="step-kv-grid">
          ${s1
            .map(
              (item) => `
              <div class="step-kv">
                <div class="step-kv-label">${item.label} · ${item.tag}</div>
                <div class="step-kv-value">${item.value}</div>
              </div>`
            )
            .join("")}
        </div>
      </article>
      `,

      // Step 2
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 2</span>
            <h4 class="step-title">Velocity Ratio and Number of Teeth on Gear</h4>
          </div>
          <span class="step-ref">Kinematics</span>
        </div>
        <div class="formula-box">${cw.step2.join("<br>")}</div>
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Velocity Ratio (i)</div>
            <div class="step-kv-value">${s2.i.toFixed(3)} : 1</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Pinion Teeth (z₁)</div>
            <div class="step-kv-value">${s2.z1} teeth${s2.mode === "centre" ? ` (= ${num(s2.d1Known, 3)}/m, m = ${s5.selectedModule} mm)` : ""}</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Gear Teeth (z₂)</div>
            <div class="step-kv-value">${s2.z2} teeth</div>
          </div>
        </div>
      </article>
      `,

      // Step 3
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 3</span>
            <h4 class="step-title">Identify the Weakest Member (using σd × y)</h4>
          </div>
          <span class="step-ref">${s3.toothProfileLabel} · Eq. 12.5a</span>
        </div>
        <div class="formula-box">y = ${s3.lewisPinion.formula}  |  y₁ = ${s3.lewisPinion.y.toFixed(4)}  |  y₂ = ${s3.lewisGear.y.toFixed(4)}</div>
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Pinion (σd₁ × y₁)</div>
            <div class="step-kv-value">${s3.pinionMat.sigmaD} × ${s3.lewisPinion.y.toFixed(4)} = ${s3.pinionStrength.toFixed(3)} MPa</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Gear (σd₂ × y₂)</div>
            <div class="step-kv-value">${s3.gearMat.sigmaD} × ${s3.lewisGear.y.toFixed(4)} = ${s3.gearStrength.toFixed(3)} MPa</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Weaker Member</div>
            <div class="step-kv-value">${s3.weakerMember} (Governing σd = ${s3.governingMat.sigmaD} MPa)</div>
          </div>
        </div>
        <div class="step-highlight">
          Since (σd × y) for the <strong>${s3.weakerMember}</strong> is smaller, the <strong>${s3.weakerMember}</strong> is the weaker member. Hence, the design is based on the ${s3.weakerMember}.
        </div>
      </article>
      `,

      // Step 4
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 4</span>
            <h4 class="step-title">Assumptions</h4>
          </div>
          <span class="step-ref">Design Data Handbook Standards</span>
        </div>
        <ul class="assumptions-list">
          <li>Service factor ${s4.csText}.</li>
          <li>Face width b = <strong>${s4.faceWidthFactor}m</strong>.</li>
          <li>Velocity factor Cv from Eq. 12.6(a)–(e), p. 205: <strong>${s4.cvText}</strong>.</li>
          ${s4.extraAssumptions.map((a) => `<li>${a}</li>`).join("")}
        </ul>
      </article>
      `,

      // Step 5
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 5</span>
            <h4 class="step-title">Module Calculation based on Static Strength (Lewis Equation)</h4>
          </div>
          <span class="step-ref">Eq. 12.5a, Eq. 12.6a · Table 12.2</span>
        </div>
        ${cw.step5
          ? `<div class="formula-box">${cw.step5.join("<br>")}</div>
        <div class="formula-box">${cw.trials.join("<br>")}</div>`
          : `<div class="formula-box">v = (π × d₁ × N₁) / 60,000 = ${s5.vCoeff.toFixed(4)} × m [m/s]   |   Fₜ = (1000 × P × Cₛ) / v = ${fmt(s5.ftNumerator, 1)} / v [N]</div>
        <div class="formula-box">Lewis Equation: Fₜ = π × σd × Cᵥ × b × y × m<br>Cv at the converged v: ${s5.cvSelPrelim.text}</div>`}
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Converged Velocity &amp; Cᵥ</div>
            <div class="step-kv-value">v = ${fmt(s5.vPrelim, 3)} m/s · Cᵥ = ${s5.cvPrelim.toFixed(4)}</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Calculated Module (m)</div>
            <div class="step-kv-value">${fmt(s5.mPrelim, 3)} mm</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Standard Module (Table 12.2)</div>
            <div class="step-kv-value">m = ${s5.selectedModule} mm</div>
          </div>
        </div>
      </article>
      `,

      // Step 6
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 6</span>
            <h4 class="step-title">Check for Static Loading (with m = ${s5.selectedModule} mm)</h4>
          </div>
          <span class="check-chip ${c.staticSafe ? "is-pass" : "is-fail"}">${c.staticSafe ? "Condition Satisfied" : "Not Satisfied"}</span>
        </div>
        <div class="formula-box">Cv re-selected for v = ${c.v.toFixed(2)} m/s: ${c.cvSel.text}<br>σd' = Fₜ / (π × Cᵥ × b × y × m) = ${fmt(c.ft, 2)} / (π × ${c.cv.toFixed(4)} × ${c.b} × ${s3.governingLewis.y.toFixed(4)} × ${s5.selectedModule}) = ${fmt(c.sigmaDInduced, 2)} MPa</div>
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Recalculated b, v, Cᵥ, Fₜ</div>
            <div class="step-kv-value">b=${c.b} mm, v=${fmt(c.v, 2)} m/s, Fₜ=${fmt(c.ft, 1)} N</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Induced Stress (σd')</div>
            <div class="step-kv-value">${fmt(c.sigmaDInduced, 2)} MPa</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Allowable Stress (σd)</div>
            <div class="step-kv-value">${s3.governingMat.sigmaD} MPa (${c.staticSafe ? "σd' ≤ σd → Condition satisfied" : "σd' > σd → Not satisfied"})</div>
          </div>
        </div>
      </article>
      `,

      // Step 7
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 7</span>
            <h4 class="step-title">Check for Dynamic Loading (Buckingham’s Equation)</h4>
          </div>
          <span class="check-chip ${c.dynamicSafe ? "is-pass" : "is-fail"}">${c.dynamicSafe ? "SAFE" : "NOT SAFE"}</span>
        </div>
        ${renderStep7Working(res)}
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Dynamic Load (Fd)</div>
            <div class="step-kv-value">${fmt(c.fd, 2)} N</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Beam Strength (Fs = σd·b·π·y·m)</div>
            <div class="step-kv-value">${fmt(c.fs, 2)} N</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Comparison (Fs ≥ Fd)</div>
            <div class="step-kv-value">${c.dynamicSafe ? "Fs ≥ Fd → Safe" : "Fs < Fd → Not Safe"}</div>
          </div>
        </div>
      </article>
      `,

      // Step 8
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 8</span>
            <h4 class="step-title">Check for Wear Loading</h4>
          </div>
          <span class="check-chip ${c.wearSafe ? "is-pass" : "is-fail"}">${c.wearSafe ? "SAFE" : "NOT SAFE"}</span>
        </div>
        <div class="formula-box">Fw = d₁ × b × Q × K   |   Q = 2z₂/(z₁+z₂) = ${c.Q.toFixed(4)}<br>${cw.wear}</div>
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Wear Load Capacity (Fw)</div>
            <div class="step-kv-value">${fmt(c.fw, 2)} N</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Dynamic Load (Fd)</div>
            <div class="step-kv-value">${fmt(c.fd, 2)} N</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Comparison (Fw ≥ Fd)</div>
            <div class="step-kv-value">${c.wearSafe ? "Fw ≥ Fd → Safe" : "Fw < Fd → Not Safe"}</div>
          </div>
        </div>
      </article>
      `,

      // Step 9
      `
      <article class="step-card">
        <div class="step-card-header">
          <div class="step-title-group">
            <span class="step-num">STEP 9</span>
            <h4 class="step-title">Final Conclusion</h4>
          </div>
          <span class="check-chip ${s9.allSafe ? "is-pass" : "is-fail"}">${s9.allSafe ? "SAFE" : "NOT SAFE"}</span>
        </div>
        <div class="gv-panel" data-gv="after"></div>
        <div class="step-highlight">
          <strong>${s9.verdictText}</strong>
        </div>
        ${(s9.warnings || []).length ? `<ul class="assumptions-list">${s9.warnings.map((w) => `<li>⚠ ${w}</li>`).join("")}</ul>` : ""}
        <div class="dimensions-title">Final Recommended Dimensions</div>
        <div class="step-kv-grid">
          <div class="step-kv">
            <div class="step-kv-label">Module (m)</div>
            <div class="step-kv-value">${s5.selectedModule} mm</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Teeth (z₁ / z₂)</div>
            <div class="step-kv-value">${s2.z1} / ${s2.z2}</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Pitch Diameters (d₁ / d₂)</div>
            <div class="step-kv-value">${c.d1} mm / ${c.d2} mm</div>
          </div>
          <div class="step-kv">
            <div class="step-kv-label">Face Width (b) &amp; Center Dist (a)</div>
            <div class="step-kv-value">b = ${c.b} mm · a = ${fmt(c.centerDistance, 1)} mm</div>
          </div>
        </div>
      </article>
      `,
    ].join("");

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
  });
})();
