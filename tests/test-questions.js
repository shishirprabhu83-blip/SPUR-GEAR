/**
 * ForgeAI — question-reading regression tests.
 * Every question is solved with Engine.solveQuestionAutonomously() and each extracted value
 * (result.extracted.*) is compared with the expected one.
 *
 *   Browser: open tests/run-tests.html
 *   Node:    node tests/test-questions.js
 */
(function (root) {
  "use strict";

  const PCT = { rel: 0.01 };

  // "Motor drives a machine" question: the motor is the pinion side, the fan the gear side.
  const MOTOR_Q =
    "A 12 kW motor running at 1170 rpm drives a fan through a pair of spur gears. The pinion is made of forged steel with an allowable static stress of 220 MPa and a hardness of 200 BHN. The gear is made of cast iron with an allowable static stress of 78.5 MPa and a hardness of 300 BHN. The velocity ratio (reduction) is 3.9:1. Assuming a 14½° full-depth involute tooth profile, design the spur gears and check them for static, dynamic and wear loads.";

  const TESTS = [
    {
      name: "Test 1 — centre distance given, 14½° involute, given BHN, continuous duty",
      question:
        "Specify the details of a pair of 14½° involute spur gears to transmit 20 kW at 1200 rpm of the pinion. The gear ratio is 3:1 and the centre distance is 400 mm. The pinion is made of C30 steel with an allowable static stress of 220.6 MPa and a hardness of 300 BHN. The gear is made of steel with 0.3% carbon, with an allowable static stress of 220 MPa and a hardness of 200 BHN. The drive is to be safe for continuous operation. Check the design for dynamic and wear loads.",
      expect: [
        ["Power P (kW)", "powerKw", 20],
        ["N₁ (rpm)", "n1", 1200],
        ["i", "i", 3],
        ["Centre distance a (mm)", "a", 400],
        ["Tooth profile", "profile", "full_14.5"],
        ["σd₁ (MPa)", "sigmaD1", 220.6],
        ["BHN₁", "bhn1", 300],
        ["σd₂ (MPa)", "sigmaD2", 220],
        ["BHN₂", "bhn2", 200],
        ["Duty", "duty", "continuous"],
        ["Load type", "loadType", "medium_shocks"],
        ["Load type assumed", "loadAssumed", true],
        ["Cs (notebook default 1.5, even for continuous duty)", "cs", 1.5],
        ["z₁ given", "z1Given", false],
        ["d₁ (mm)", "d1", 200, 1e-9],
        ["d₂ (mm)", "d2", 600, 1e-9],
        ["v (m/s)", "v", 12.57, 0.005],
        ["z₁ = 200/m is whole", (x) => Number.isInteger(x.z1) && x.z1 * x.m === 200, true],
        ["z₂ = 3·z₁", (x) => x.z2 === 3 * x.z1, true],
      ],
    },
    {
      name: "Test 2 — z₁ given, 20° full depth, 8–10 h/day, medium shock",
      question:
        "Design a pair of spur gears to transmit 20 kW of power from a shaft rotating at 1000 rpm to a parallel shaft that is to rotate at 310 rpm. The drive operates for 8–10 hours per day under medium shock. Assume 31 teeth on the pinion and a 20° full-depth involute tooth profile. The pinion is made of C40 steel (untreated) with an allowable static stress of 206.81 MPa. The gear is made of cast steel with 0.20% carbon (untreated) with an allowable static stress of 137.34 MPa.",
      expect: [
        ["z₁", "z1", 31],
        ["N₁ (rpm)", "n1", 1000],
        ["N₂ (rpm)", "n2", 310],
        ["Cs", "cs", 1.5],
        ["σd₁ (MPa)", "sigmaD1", 206.81],
        ["σd₂ (MPa)", "sigmaD2", 137.34],
        ["Tooth profile", "profile", "full_20"],
        ["m (mm)", "m", 5],
        ["b (mm)", "b", 50],
        ["e (mm)", "e", 0.0277, 1e-9],
        ["C (N/mm)", "C", 316.99, 0.01],
      ],
    },
    {
      name: "Test 3 — 20° stub, both speeds given",
      question:
        "A spur gear arrangement has a pinion made of cast steel rotating at 900 rpm. The pinion drives a cast iron gear running at 150 rpm. The teeth have a 20° stub involute profile, and the maximum power to be transmitted is 25 kW. The pinion has 16 teeth with an allowable static stress of 103 MPa, and the allowable static stress for the gear is 50 MPa. Design the pair of spur gears. Determine the module based on static strength and check the gears for dynamic and wear loads.",
      expect: [
        ["z₁", "z1", 16],
        ["N₁ (rpm)", "n1", 900],
        ["N₂ (rpm)", "n2", 150],
        ["i", "i", 6],
        ["z₂", "z2", 96],
        ["Tooth profile", "profile", "stub_20"],
        ["σd₁ (MPa)", "sigmaD1", 103],
        ["σd₂ (MPa)", "sigmaD2", 50],
        ["Weaker member", "weaker", "Gear"],
      ],
    },
    {
      name: "Test 4 — Load Example wording (\"the gear has allowable static stress of …\")",
      question:
        "A spur gear arrangement has a pinion made of cast steel rotating at 900 rpm. The pinion drives a cast iron gear running at 150 rpm. The teeth are of 20° stub involute profile. The maximum power to be transmitted is 25 kW. The pinion has 16 teeth with allowable static stress of 103 MPa and the gear has allowable static stress of 50 MPa.",
      expect: [
        ["z₁", "z1", 16],
        ["z₂", "z2", 96],
        ["σd₁ (MPa)", "sigmaD1", 103],
        ["σd₂ (MPa)", "sigmaD2", 50],
        ["Pinion material", "pinionMaterial", "Cast steel 0.20%C untreated"],
        ["Gear material", "gearMaterial", "Cast Iron Grade 35"],
        ["m (mm)", "m", 10],
      ],
    },
    {
      name: "Test A — centre distance path, notebook method (±1 %)",
      question:
        "Specify the details of a pair of 14½° involute spur gears to transmit 20 kW at 1200 rpm of the pinion. The gear ratio is 3:1 and the centre distance is 400 mm. The pinion is made of C30 steel with an allowable static stress of 220.6 MPa and a hardness of 300 BHN. The gear is made of steel with 0.3% carbon, with an allowable static stress of 220 MPa and a hardness of 200 BHN. The drive is to be safe for continuous operation. Check the design for dynamic and wear loads.",
      expect: [
        ["n₂ (rpm)", "n2", 400, PCT],
        ["d₁ (mm)", "d1", 200, PCT],
        ["d₂ (mm)", "d2", 600, PCT],
        ["y₁ at m = 1", "y1AtM1", 0.12058, PCT],
        ["y₂ at m = 1", "y2AtM1", 0.1228, PCT],
        ["Weaker member at m = 1", "weakerAtM1", "Pinion"],
        ["Cs", "cs", 1.5, PCT],
        ["v (m/s)", "v", 12.56, PCT],
        ["Ft (N)", "ft", 2388.5, PCT],
        ["Cv", "cv", 0.2672, PCT],
        ["Cv equation", "cvEq", "12.6(b)"],
        ["m calculated (mm)", "mCalc", 3.27, PCT],
        ["Standard m (mm)", "m", 4],
        ["b (mm)", "b", 40, PCT],
        ["z₁", "z1", 50],
        ["z₂", "z2", 150],
        ["y₁ (m = 4)", "y1", 0.11032, PCT],
        ["y₂ (m = 4)", "y2", 0.1194, PCT],
        ["σd' (MPa)", "sigmaInduced", 161.2, PCT],
        ["Safe in static loading", "staticSafe", true],
        ["e (mm)", "e", 0.0254, PCT],
        ["C (N/mm)", "C", 280.16, PCT],
        ["Fs (N)", "fs", 12229, PCT],
        ["Fs ≥ Fd (safe in dynamic loading)", "dynamicSafe", true],
        ["Q", "Q", 1.5, PCT],
      ],
    },
    {
      name: "Test C — motor drives a fan (motor = pinion, ratio in brackets, 14½°, given σd and BHN)",
      question: MOTOR_Q,
      expect: [
        ["P (kW)", "powerKw", 12],
        ["N₁ (rpm, motor = pinion)", "n1", 1170],
        ["N₂ = 1170/3.9 (rpm)", "n2", 300],
        ["i (z₂/z₁ = 125/32 = 3.906, ±1 % of 3.9)", "i", 3.9, PCT],
        ["Tooth profile", "profile", "full_14.5"],
        ["Pinion material", "pinionMaterial", "Forged steel ~0.30%C heat treated"],
        ["σd₁ (MPa)", "sigmaD1", 220],
        ["BHN₁", "bhn1", 200],
        ["Gear material", "gearMaterial", "Cast Iron Grade 35 (Heat treated)"],
        ["σd₂ (MPa)", "sigmaD2", 78.5],
        ["BHN₂", "bhn2", 300],
        ["z₁ given", "z1Given", false],
        ["z₁ (minimum for 14½°)", "z1", 32],
        ["z₂ = round(3.9 × 32)", "z2", 125],
        ["Cs (load type not given)", "cs", 1.5],
        ["Load type assumed", "loadAssumed", true],
        ["Weaker member", "weaker", "Gear"],
        ["Table 12.12 row", (x, r) => r.checks.cLookup.row, "Cast iron & Steel, 14½° full depth"],
        ["Steps 5–7 use σd₂", (x, r) => r.step3_weakest.governingMat.sigmaD, 78.5],
        ["v uses d₁ = m·z₁ and N₁", (x) => Math.abs(x.v - (Math.PI * x.m * x.z1 * x.n1) / 60000) < 1e-9, true],
      ],
    },
    {
      name: "Test C1 — \"the speed reduction is 3.9 : 1\"",
      question: MOTOR_Q.replace("The velocity ratio (reduction) is 3.9:1.", "The speed reduction is 3.9 : 1."),
      expect: [["N₂ (rpm)", "n2", 300], ["i", "i", 3.9, PCT]],
    },
    {
      name: "Test C2 — \"the fan runs at 300 rpm\" (no ratio)",
      question: MOTOR_Q.replace("The velocity ratio (reduction) is 3.9:1.", "The fan runs at 300 rpm."),
      expect: [["N₁ (rpm)", "n1", 1170], ["N₂ (rpm)", "n2", 300], ["i", "i", 3.9, PCT]],
    },
    {
      name: "Test C3 — \"14 1/2 degree involute teeth\"",
      question: MOTOR_Q.replace("Assuming a 14½° full-depth involute tooth profile", "Assuming 14 1/2 degree involute teeth"),
      expect: [["Tooth profile", "profile", "full_14.5"], ["z₁", "z1", 32]],
    },
    {
      name: "Test C4 — values in brackets: \"pinion of forged steel (BHN 200, σd = 220 MPa)\"",
      question:
        "A 12 kW motor running at 1170 rpm drives a fan through a pair of spur gears. The pinion of forged steel (BHN 200, σd = 220 MPa) drives a gear of cast iron (BHN 300, σd = 78.5 MPa). The velocity ratio is 3.9. The teeth are 14½° full depth involute.",
      expect: [
        ["σd₁ (MPa)", "sigmaD1", 220], ["BHN₁", "bhn1", 200], ["σd₂ (MPa)", "sigmaD2", 78.5], ["BHN₂", "bhn2", 300],
        ["Pinion material", "pinionMaterial", "Forged steel ~0.30%C heat treated"],
        ["Gear material", "gearMaterial", "Cast Iron Grade 35 (Heat treated)"],
        ["N₂ (rpm)", "n2", 300],
      ],
    },
    {
      name: "Test C5 — semicolon list: \"pinion: forged steel, 220 MPa, 200 BHN; gear: cast iron, 78.5 MPa, 300 BHN\"",
      question:
        "A 12 kW motor running at 1170 rpm drives a fan through a pair of spur gears with a velocity ratio of 3.9:1 and 14½° full-depth involute teeth. Materials — pinion: forged steel, 220 MPa, 200 BHN; gear: cast iron, 78.5 MPa, 300 BHN.",
      expect: [
        ["σd₁ (MPa)", "sigmaD1", 220], ["BHN₁", "bhn1", 200], ["σd₂ (MPa)", "sigmaD2", 78.5], ["BHN₂", "bhn2", 300],
        ["Pinion material", "pinionMaterial", "Forged steel ~0.30%C heat treated"],
        ["Gear material", "gearMaterial", "Cast Iron Grade 35 (Heat treated)"],
        ["i", "i", 3.9, PCT],
      ],
    },
    {
      name: "Test C6 — \"a 16 HP motor running at 1440 rpm\"",
      question: MOTOR_Q.replace("A 12 kW motor running at 1170 rpm", "A 16 HP motor running at 1440 rpm"),
      expect: [["P (kW) = 16 × 0.7457", "powerKw", 11.93], ["N₁ (rpm)", "n1", 1440], ["i", "i", 3.9, PCT]],
    },
    {
      name: "Test C7 — N₂ and i both given but they disagree → given speeds used, with a warning",
      question: "A 5 kW motor runs at 1440 rpm and the fan runs at 480 rpm. The velocity ratio is 2. The pinion and gear are made of C45 steel.",
      expect: [
        ["N₂ (rpm)", "n2", 480],
        ["i = N₁/N₂", "i", 3],
        ["warning shown", (x, r) => r.step9_conclusion.warnings.some((w) => /also states i = 2/.test(w)), true],
      ],
    },
    {
      name: "Test B — velocity factor Cv selection (Eq. 12.6, p. 205)",
      unit: (engine) =>
        [
          [5, null, "12.6(a)", 0.3789],
          [8, null, "12.6(a)", 0.276],
          [12.56, null, "12.6(b)", 0.2672],
          [15, null, "12.6(c)", 0.2891],
          [25, null, "12.6(d)", 0.5261],
          [5, "non_metallic", "12.6(e)", 0.1267],
        ].flatMap(([v, quality, eq, cv]) => {
          const sel = engine.selectVelocityFactor(v, quality);
          const tag = `v = ${v}${quality ? " (" + quality + ")" : ""}`;
          return [
            { label: `${tag} → equation`, expected: eq, actual: sel.eq, pass: sel.eq === eq },
            { label: `${tag} → Cv`, expected: cv, actual: Number(sel.cv.toFixed(4)), pass: Math.abs(sel.cv - cv) <= 5e-5 },
          ];
        }),
    },
  ];

  // tol: a number (absolute) or PCT (±1 % of the expected value)
  function check(actual, expected, tol) {
    if (typeof expected === "number" && typeof actual === "number") {
      if (tol === PCT) return Math.abs(actual - expected) <= 0.01 * Math.abs(expected);
      return Math.abs(actual - expected) <= (tol == null ? 1e-9 : tol);
    }
    return actual === expected;
  }

  function runAll(engine) {
    return TESTS.map((t) => {
      if (t.unit) {
        let rows;
        let error = null;
        try {
          rows = t.unit(engine);
        } catch (e) {
          rows = [];
          error = String(e && e.stack ? e.stack : e);
        }
        return { name: t.name, question: "(unit test — no question)", error, rows, pass: !error && rows.every((r) => r.pass), result: null };
      }
      let res = null;
      let error = null;
      try {
        res = engine.solveQuestionAutonomously(t.question);
      } catch (e) {
        error = String(e && e.stack ? e.stack : e);
      }
      const rows = t.expect.map(([label, key, expected, tol]) => {
        if (!res) return { label, expected, actual: "(no result)", pass: false };
        const x = res.extracted;
        const actual = typeof key === "function" ? key(x, res) : x[key];
        return { label, expected, actual, pass: check(actual, expected, tol) };
      });
      return { name: t.name, question: t.question, error, rows, pass: !error && rows.every((r) => r.pass), result: res };
    });
  }

  const api = { TESTS, runAll };
  root.ForgeTests = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  // node tests/test-questions.js
  if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
    const engine = require("../spur-gear-engine.js");
    const results = runAll(engine);
    let failed = 0;
    for (const r of results) {
      console.log(`\n${r.pass ? "PASS" : "FAIL"}  ${r.name}`);
      if (r.error) console.log("  ERROR " + r.error);
      for (const row of r.rows) {
        if (!row.pass) failed++;
        console.log(`  ${row.pass ? "✓" : "✗"} ${row.label}: expected ${JSON.stringify(row.expected)}, got ${JSON.stringify(row.actual)}`);
      }
    }
    console.log(`\n${failed ? failed + " check(s) FAILED" : "All checks passed"}`);
    process.exit(failed ? 1 : 0);
  }
})(typeof window !== "undefined" ? window : globalThis);
