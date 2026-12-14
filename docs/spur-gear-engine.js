/**
 * ForgeAI — Autonomous Spur Gear Design Engine (9-Step University Notebook Style)
 * ==============================================================================
 * Pure JavaScript implementation of the standard Machine Design procedure
 * (Design Data Handbook: Eq. 12.5a, 12.6a, 12.12, Table 12.2, 12.7, 12.8, 12.12, 12.13, 12.16).
 */

(function (global) {
  "use strict";

  // Table 12.7 — Allowable Static Stress σd (MN/m² == MPa) and BHN
  const TABLE_12_7_MATERIALS = [
    { id: 1,  name: "Cast Iron Grade 20",                 sigmaD: 47.1,  bhn: 200, E: 103000, category: "cast_iron", aliases: ["cast iron grade 20", "ci grade 20", "fg 200", "grade 20 cast iron"] },
    { id: 2,  name: "Cast Iron Grade 25",                 sigmaD: 56.4,  bhn: 220, E: 103000, category: "cast_iron", aliases: ["cast iron grade 25", "ci grade 25", "fg 220", "grade 25 cast iron"] },
    { id: 3,  name: "Cast Iron Grade 35",                 sigmaD: 56.4,  bhn: 225, E: 103000, category: "cast_iron", aliases: ["cast iron grade 35", "ci grade 35", "fg 350", "grade 35 cast iron", "cast iron"] },
    { id: 4,  name: "Cast Iron Grade 35 (Heat treated)",  sigmaD: 78.5,  bhn: 300, E: 103000, category: "cast_iron", aliases: ["cast iron grade 35 heat treated", "heat treated cast iron", "ci grade 35 heat"] },
    { id: 5,  name: "Cast steel 0.20%C untreated",        sigmaD: 138.3, bhn: 180, E: 206000, category: "steel",     aliases: ["cast steel 0.20%c untreated", "cast steel untreated", "0.20% c cast steel", "cast steel with 0.20% carbon", "cast steel with 0.2% carbon", "cast steel 0.2% c", "cast steel 0.20% c", "cast steel"] },
    { id: 6,  name: "Cast steel 0.20%C heat treated",     sigmaD: 193.2, bhn: 250, E: 206000, category: "steel",     aliases: ["cast steel 0.20%c heat treated", "cast steel heat treated", "heat treated cast steel"] },
    { id: 7,  name: "Bronze",                             sigmaD: 68.7,  bhn: 80,  E: 103000, category: "bronze",    aliases: ["bronze"] },
    { id: 8,  name: "Phosphor gear bronze",               sigmaD: 82.4,  bhn: 100, E: 103000, category: "bronze",    aliases: ["phosphor gear bronze", "phosphor bronze"] },
    { id: 9,  name: "Manganese bronze",                   sigmaD: 138.3, bhn: 100, E: 103000, category: "bronze",    aliases: ["manganese bronze"] },
    { id: 10, name: "Aluminium bronze",                   sigmaD: 152.0, bhn: 180, E: 103000, category: "bronze",    aliases: ["aluminium bronze", "aluminum bronze"] },
    { id: 11, name: "Forged steel ~0.30%C untreated",     sigmaD: 172.6, bhn: 150, E: 206000, category: "steel",     aliases: ["forged steel ~0.30%c untreated", "forged steel 0.30%c untreated", "forged steel untreated", "forged steel"] },
    { id: 12, name: "Forged steel ~0.30%C heat treated",  sigmaD: 220.0, bhn: 200, E: 206000, category: "steel",     aliases: ["forged steel ~0.30%c heat treated", "forged steel 0.30%c heat treated", "forged steel heat treated"] },
    { id: 13, name: "Steel C30 heat treated",             sigmaD: 220.6, bhn: 300, E: 206000, category: "steel",     aliases: ["steel c30 heat treated", "c30 heat treated", "c30 steel", "c-30", "c30", "30c8"] },
    { id: 14, name: "Steel C40 untreated",                sigmaD: 207.0, bhn: 150, E: 206000, category: "steel",     aliases: ["steel c40 untreated", "c40 untreated", "c40 steel", "c-40", "c40", "40c8", "mild steel", "plain carbon steel"] },
    { id: 15, name: "Steel C45 untreated",                sigmaD: 233.4, bhn: 200, E: 206000, category: "steel",     aliases: ["steel c45 untreated", "c45 untreated", "c45 steel", "c-45", "c45", "45c8", "carbon steel"] },
    { id: 16, name: "Alloy steel case hardened",          sigmaD: 345.2, bhn: 650, E: 206000, category: "steel",     aliases: ["alloy steel case hardened", "case hardened alloy steel", "case hardened steel", "alloy steel"] },
    { id: 17, name: "Cr-Ni Steel ~0.45%C heat treated",   sigmaD: 462.0, bhn: 400, E: 206000, category: "steel",     aliases: ["cr-ni steel", "chrome nickel steel", "ni-cr steel", "cr ni steel"] },
    { id: 18, name: "Cr-Va steel ~0.45%C heat treated",   sigmaD: 516.8, bhn: 450, E: 206000, category: "steel",     aliases: ["cr-va steel", "chrome vanadium steel", "cr va steel"] },
  ];

  // Table 12.8 — Service Factor Cs
  const TABLE_12_8_SERVICE_FACTOR = {
    steady:        { label: "Steady",        values: [0.80, 1.00, 1.25] },
    light_shocks:  { label: "Light shocks",  values: [1.00, 1.25, 1.50] },
    medium_shocks: { label: "Medium shocks", values: [1.25, 1.50, 1.80] },
    heavy_shocks:  { label: "Heavy shocks",  values: [1.50, 1.80, 2.00] },
  };

  // Table 12.16 — Load-stress factor K (MPa) for a pinion / gear BHN pair.
  // Fill in the handbook rows as { bhnPinion, bhnGear, K }. While it is empty, K comes from
  // K = (σes² · sin φ / 1.4)(1/E1 + 1/E2) with σes = 2.75·BHN − 70.
  const TABLE_12_16 = [
    // { bhnPinion: 350, bhnGear: 250, K: 1.3741 },
  ];

  // Table 12.2 — Standard Modules (Preferred Series, mm)
  const TABLE_12_2_MODULES = [
    1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50,
  ];

  // Table 12.13 (p. 237) — Maximum probable error in action between gears, e (mm).
  // Class II (accurate / carefully cut gears) ONLY: [module m (mm), e (mm)]
  const TABLE_12_13_ERROR_CLASS_II = [
    [4, 0.0254], [5, 0.0277], [6, 0.0316], [7, 0.0353], [8, 0.0386],
    [10, 0.0445], [12, 0.0492], [15, 0.0537], [20, 0.0580], [25, 0.0607],
  ];

  // Table 12.12 (p. 236) — Values of the dynamic factor C (N/mm)
  const TABLE_12_12_ERRORS = [0.01, 0.02, 0.03, 0.04, 0.06, 0.08, 0.10, 0.12, 0.15];
  const TABLE_12_12_C = {
    "full_14.5": {
      label: "14½° full depth", k: 0.107,
      rows: {
        "cast_iron|cast_iron": [55.2, 110.4, 165.6, 220.9, 331.3, 441.7, 552.1, 662.5, 828.2],
        "cast_iron|steel":     [75.8, 151.6, 227.4, 303.2, 454.8, 606.4, 758.1, 909.7, 1137.1],
        "steel|steel":         [110.3, 220.6, 330.9, 441.3, 662.0, 882.6, 1103.2, 1323.9, 1654.9],
      },
    },
    full_20: {
      label: "20° full depth", k: 0.111,
      rows: {
        "cast_iron|cast_iron": [57.3, 114.5, 171.8, 229.1, 343.6, 458.2, 572.7, 687.3, 859.1],
        "cast_iron|steel":     [78.6, 157.3, 235.9, 314.6, 471.9, 629.2, 786.5, 943.8, 1180.0],
        "steel|steel":         [114.4, 228.9, 343.3, 457.8, 686.7, 915.6, 1144.4, 1373.3, 1716.7],
      },
    },
    stub_20: {
      label: "20° stub", k: 0.115,
      rows: {
        "cast_iron|cast_iron": [59.3, 118.7, 178.0, 237.3, 356.0, 474.6, 593.3, 712.0, 890.0],
        "cast_iron|steel":     [81.4, 162.8, 244.2, 325.6, 488.4, 651.2, 814.0, 976.7, 1221.0],
        "steel|steel":         [118.7, 237.3, 356.0, 474.6, 712.0, 949.3, 1186.6, 1423.9, 1780.0],
      },
    },
  };
  const TABLE_12_12_PAIR_LABELS = {
    "cast_iron|cast_iron": "Cast iron & Cast iron",
    "cast_iron|steel": "Cast iron & Steel",
    "steel|steel": "Steel & Steel",
  };
  const MATERIAL_GROUP_LABELS = { steel: "Steel", cast_iron: "Cast iron", bronze: "Bronze" };

  const DEFAULT_POWER_KW = 10;
  const DEFAULT_PINION_RPM = 1440;
  const DEFAULT_GEAR_RATIO = 3;
  const DEFAULT_PINION_MAT_ID = 15;
  const DEFAULT_GEAR_MAT_ID = 6;
  const DEFAULT_LOAD_TYPE = "medium_shocks";
  const DEFAULT_HOURS_PER_DAY = 10;
  const DEFAULT_FACE_WIDTH_FACTOR = 10;
  const BUCKINGHAM_K3 = 20.67;

  function linearInterpolate(x, points) {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[points.length - 1][0]) {
      const [x0, y0] = points[points.length - 2];
      const [x1, y1] = points[points.length - 1];
      return y1 + ((x - x1) * (y1 - y0)) / (x1 - x0);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      if (x >= x0 && x <= x1) {
        return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
      }
    }
    return points[points.length - 1][1];
  }

  function getMaterialById(id) {
    return TABLE_12_7_MATERIALS.find((m) => m.id === Number(id)) || TABLE_12_7_MATERIALS[14];
  }

  function getServiceFactor(loadType, hoursPerDay) {
    const row = TABLE_12_8_SERVICE_FACTOR[loadType] || TABLE_12_8_SERVICE_FACTOR.medium_shocks;
    if (hoursPerDay <= 3) return { cs: row.values[0], bucket: "Up to 3 hrs/day (Intermittent)" };
    if (hoursPerDay <= 10) return { cs: row.values[1], bucket: "8–10 hrs/day (Normal Shift)" };
    return { cs: row.values[2], bucket: "> 10 hrs/day (Continuous)" };
  }

  // Lewis form factor y = A − B / z
  const LEWIS_COEFF = {
    "full_14.5": [0.124, 0.684], // 14½° full depth
    full_20: [0.154, 0.912],     // 20° full depth
    stub_20: [0.175, 0.95],      // 20° stub
  };

  function lewisFormFactorY(z, toothProfile) {
    const [A, B] = LEWIS_COEFF[toothProfile] || LEWIS_COEFF.full_20;
    const y = A - B / z;
    return { y, Y: Math.PI * y, formula: `${A} − ${B} / z` };
  }

  // Velocity factor Cv — Design Data Handbook p. 205, Eq. 12.6(a)–(e)
  const CV_EQUATIONS = {
    a: { eq: "12.6(a)", label: "Ordinary cut gears", short: "ordinary cut", range: "v ≤ 8 m/s", inRange: (v) => v <= 8,
         cv: (v) => 3.05 / (3.05 + v), formula: "3.05 / (3.05 + v)", sub: (v) => `3.05 / (3.05 + ${v})` },
    b: { eq: "12.6(b)", label: "Carefully cut gears", short: "carefully cut", range: "v ≤ 13 m/s", inRange: (v) => v <= 13,
         cv: (v) => 4.58 / (4.58 + v), formula: "4.58 / (4.58 + v)", sub: (v) => `4.58 / (4.58 + ${v})` },
    c: { eq: "12.6(c)", label: "Very accurately cut and ground metallic gears", short: "very accurately cut and ground", range: "6 ≤ v ≤ 20 m/s", inRange: (v) => v >= 6 && v <= 20,
         cv: (v) => 6.1 / (6.1 + v), formula: "6.1 / (6.1 + v)", sub: (v) => `6.1 / (6.1 + ${v})` },
    d: { eq: "12.6(d)", label: "Hardened steel, ground and lapped precision gears", short: "precision (hardened, ground and lapped)", range: "v > 20 m/s", inRange: (v) => v > 20,
         cv: (v) => 5.55 / (5.55 + Math.sqrt(v)), formula: "5.55 / (5.55 + √v)", sub: (v) => `5.55 / (5.55 + √${v})` },
    e: { eq: "12.6(e)", label: "Non-metallic gears (AGMA)", short: "non-metallic", range: "any v", inRange: () => true,
         cv: (v) => 0.7625 / (1.0167 + v), formula: "0.7625 / (1.0167 + v)", sub: (v) => `0.7625 / (1.0167 + ${v})` },
  };
  const QUALITY_TO_CV = { ordinary: "a", carefully_cut: "b", accurate: "c", precision: "d", non_metallic: "e" };

  // 1) non-metallic → (e); 2) stated quality and v in its range → that equation;
  // 3) otherwise by v: ≤ 8 → (a), ≤ 13 → (b), ≤ 20 → (c), > 20 → (d); 4) note a stated quality that does not fit.
  function selectVelocityFactor(v, quality) {
    const vS = Number(v.toFixed(2));
    const byV = v <= 8 ? "a" : v <= 13 ? "b" : v <= 20 ? "c" : "d";
    const band = { a: "v ≤ 8", b: "8 < v ≤ 13", c: "13 < v ≤ 20", d: "v > 20" }[byV];
    const stated = quality ? QUALITY_TO_CV[quality] : null;
    let key;
    let reason;
    let note = null;
    if (stated === "e") {
      key = "e";
      reason = "non-metallic gears";
    } else if (stated && CV_EQUATIONS[stated].inRange(v)) {
      key = stated;
      reason = `stated: ${CV_EQUATIONS[stated].short}, ${CV_EQUATIONS[stated].range}`;
    } else {
      key = byV;
      reason = band;
      if (stated) note = `v = ${vS} m/s is outside the range of the stated quality (${CV_EQUATIONS[stated].short}, ${CV_EQUATIONS[stated].range}); Eq. ${CV_EQUATIONS[key].eq} used.`;
    }
    const E = CV_EQUATIONS[key];
    const cv = E.cv(v);
    return {
      cv, eq: E.eq, key, label: E.label, range: E.range, formulaText: E.formula,
      desc: `${E.label} (Eq. ${E.eq}, ${E.range})`, reason, note,
      text: `v = ${vS} m/s (${reason}) → Eq. ${E.eq}, ${E.short}: Cv = ${E.sub(vS)} = ${cv.toFixed(4)}`,
    };
  }

  // Error e from Table 12.13 (Class II) for the final standard module.
  // Exact row → read directly; between rows → linear interpolation; outside 4–25 mm → end row.
  function lookupToothError(moduleMm) {
    const T = TABLE_12_13_ERROR_CLASS_II;
    const base = { table: "12.13", page: 237, gearClass: "Class II", module: moduleMm, note: null };
    const first = T[0];
    const last = T[T.length - 1];
    if (moduleMm <= first[0] || moduleMm >= last[0]) {
      const row = moduleMm <= first[0] ? first : last;
      let note = null;
      if (moduleMm < first[0]) note = `m < ${first[0]} mm, e taken at m = ${first[0]} mm`;
      if (moduleMm > last[0]) note = `m > ${last[0]} mm, e taken at m = ${last[0]} mm`;
      return { ...base, e: row[1], interpolated: false, m1: row[0], m2: row[0], e1Row: row[1], e2Row: row[1], note };
    }
    for (let i = 0; i < T.length; i++) {
      if (T[i][0] === moduleMm) {
        return { ...base, e: T[i][1], interpolated: false, m1: T[i][0], m2: T[i][0], e1Row: T[i][1], e2Row: T[i][1] };
      }
    }
    for (let i = 0; i < T.length - 1; i++) {
      const [m1, e1Row] = T[i];
      const [m2, e2Row] = T[i + 1];
      if (moduleMm > m1 && moduleMm < m2) {
        const e = e1Row + ((e2Row - e1Row) * (moduleMm - m1)) / (m2 - m1);
        return { ...base, e, interpolated: true, m1, m2, e1Row, e2Row };
      }
    }
    return { ...base, e: last[1], interpolated: false, m1: last[0], m2: last[0], e1Row: last[1], e2Row: last[1] };
  }

  // Dynamic factor C from Table 12.12 by linear interpolation between the two bracketing
  // error columns: C = C1 + (C2 − C1)(e − e1)/(e2 − e1).
  // Pairs not in the table (e.g. bronze): C = k·e / (1/E1 + 1/E2).
  function lookupDynamicFactorC(errorMm, mat1, mat2, toothProfile) {
    const prof = TABLE_12_12_C[toothProfile] || TABLE_12_12_C.full_20;
    const pairKey = [mat1.category, mat2.category].sort().join("|");
    const values = prof.rows[pairKey];
    const base = { table: "12.12", page: 236, profileLabel: prof.label, e: errorMm };

    if (!values) {
      const g1 = MATERIAL_GROUP_LABELS[mat1.category] || mat1.name;
      const g2 = MATERIAL_GROUP_LABELS[mat2.category] || mat2.name;
      const C = (prof.k * errorMm) / (1 / mat1.E + 1 / mat2.E);
      return {
        ...base, method: "formula", row: `${g1} & ${g2}, ${prof.label}`,
        k: prof.k, E1: mat1.E, E2: mat2.E, C, interpolated: false,
        e1: null, e2: null, C1: null, C2: null,
      };
    }

    const X = TABLE_12_12_ERRORS;
    const row = `${TABLE_12_12_PAIR_LABELS[pairKey]}, ${prof.label}`;
    const exact = X.findIndex((x) => Math.abs(x - errorMm) < 1e-12);
    if (exact !== -1) {
      return {
        ...base, method: "table", row, e1: X[exact], e2: X[exact],
        C1: values[exact], C2: values[exact], C: values[exact], interpolated: false,
      };
    }
    // Bracketing columns e1 ≤ e ≤ e2 (end segment is used if e lies outside 0.01–0.15)
    let i = 0;
    while (i < X.length - 2 && errorMm > X[i + 1]) i++;
    const e1 = X[i];
    const e2 = X[i + 1];
    const C1 = values[i];
    const C2 = values[i + 1];
    const C = C1 + ((C2 - C1) * (errorMm - e1)) / (e2 - e1);
    return { ...base, method: "table", row, e1, e2, C1, C2, C, interpolated: true };
  }

  // Wear: K from Table 12.16 for the BHN pair; if the pair is not in the table,
  // K = (σes² · sin φ / 1.4)(1/E1 + 1/E2) with σes = 2.75·BHN − 70 MPa (BHN of the softer member).
  function calculateWearStressFactorK(mat1, mat2, toothProfile) {
    const phiDeg = toothProfile === "full_14.5" ? 14.5 : 20;
    const softer = mat1.bhn <= mat2.bhn ? "Pinion" : "Gear";
    const bhnEff = Math.min(mat1.bhn, mat2.bhn);
    const entry = TABLE_12_16.find((r) => r.bhnPinion === mat1.bhn && r.bhnGear === mat2.bhn);
    if (entry) {
      return { K: entry.K, sigmaEs: null, bhnEff, softer, phiDeg, source: "table", entry };
    }
    const sigmaEs = Math.max(120, 2.75 * bhnEff - 70);
    const phiRad = (phiDeg * Math.PI) / 180;
    const compliance = 1 / mat1.E + 1 / mat2.E;
    const K = ((sigmaEs * sigmaEs * Math.sin(phiRad)) / 1.4) * compliance;
    return { K, sigmaEs, bhnEff, softer, phiDeg, source: "formula", entry: null };
  }

  function evaluateModule(moduleMm, params) {
    const {
      powerKw, pinionRpm, z1, z2, pinionMat, gearMat,
      governingSigmaD, governingY, governingLewisY, cs, quality, faceWidthFactor, toothProfile,
    } = params;

    const b = faceWidthFactor * moduleMm;
    const d1 = moduleMm * z1;
    const d2 = moduleMm * z2;
    const centerDistance = 0.5 * (d1 + d2);
    const v = (Math.PI * d1 * pinionRpm) / 60000;
    const cvSel = selectVelocityFactor(v, quality);
    const ft = (1000 * powerKw * cs) / v;

    // Step 6: Induced stress σd' = Ft / (π * Cv * b * y * m)
    const sigmaDInduced = ft / (Math.PI * cvSel.cv * b * governingLewisY * moduleMm);
    const staticSafe = sigmaDInduced <= governingSigmaD;

    // Step 7: Buckingham Dynamic Load & Beam Strength Fs
    const errorLookup = lookupToothError(moduleMm); // Table 12.13, Class II
    const e = errorLookup.e;
    const cLookup = lookupDynamicFactorC(e, pinionMat, gearMat, toothProfile); // Table 12.12
    const C = cLookup.C;
    const cbPlusFt = C * b + ft;
    const kv = BUCKINGHAM_K3 * v;
    const fd = ft + (kv * cbPlusFt) / (kv + Math.sqrt(cbPlusFt));
    const fs = governingSigmaD * b * governingY * moduleMm;
    const dynamicSafe = fs >= fd;

    // Step 8: Wear Load (Eq. 12.15a)
    const Q = (2 * z2) / (z1 + z2);
    const wearProps = calculateWearStressFactorK(pinionMat, gearMat, toothProfile);
    const fw = d1 * b * Q * wearProps.K;
    const kReq = fd / (d1 * b * Q); // Fw ≥ Fd  ⇔  K ≥ Fd / (d1·b·Q)
    const wearSafe = fw >= fd;

    return {
      moduleMm, b, d1, d2, centerDistance, v, cv: cvSel.cv, cvSel, ft,
      sigmaDInduced, staticSafe,
      e, C, errorLookup, cLookup, kv, cb: C * b, fd, fs, dynamicSafe,
      Q, K: wearProps.K, sigmaEs: wearProps.sigmaEs, bhnEff: wearProps.bhnEff, softerMember: wearProps.softer, phiDeg: wearProps.phiDeg, kSource: wearProps.source, kEntry: wearProps.entry, kReq, fw, wearSafe,
      allSafe: staticSafe && dynamicSafe && wearSafe,
    };
  }

  // =========================================================================
  // QUESTION READER — every value is taken from the sentence about its member
  // =========================================================================

  const MIN_TEETH = { "full_14.5": 32, full_20: 18, stub_20: 14 }; // minimum z to avoid interference
  const PROFILE_LABELS = {
    "full_14.5": "14½° full-depth involute",
    full_20: "20° full-depth involute",
    stub_20: "20° stub involute",
  };
  const CATEGORY_E = { steel: 206000, cast_iron: 103000, bronze: 103000 };
  const HEAT_TREATED_SIBLING = { 3: 4, 5: 6, 11: 12 };
  const STRESS_UNIT = "(?:MPa|MN\\/m²|MN\\/m2|N\\/mm²|N\\/mm2)";
  const RPM_UNIT = "(?:rpm|r\\.p\\.m\\.?|rev\\/min)";

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\\/~%-]/g, "\\$&");
  }

  // A sentence ends at a period followed by whitespace + a capital letter (or the end of the text),
  // at "?" / "!", at a new line or at ';'. A period inside a number (78.5, 0.30%, 3.9:1) never ends a sentence.
  function splitSentences(text) {
    return text
      .split(/\.(?=\s+[A-Z(]|\s*$)|[?!](?=\s|$)|\n+|;/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Words that name a member. The driving side (motor, driver, input shaft …) is the pinion;
  // the driven side (fan, pump, machine, output shaft …) is the gear.
  // "both gears" / "pinion and gear" mean both; "spur gears" / "pair of gears" name the drive, not a member.
  const PINION_WORDS = "driving\\s+gear|driving\\s+pinion|pinion|driver|motor|input\\s+shaft|driving\\s+shaft|high[\\s-]speed\\s+shaft";
  const GEAR_WORDS = "driven\\s+gear|wheel|fan|pump|compressor|blower|machine|output\\s+shaft|driven\\s+shaft|low[\\s-]speed\\s+shaft|gear";
  const NOT_A_MEMBER = "(?!\\s+(?:ratio|arrangement|pair|drive|train|box|set)\\b)";
  const PINION_WORD_RE = new RegExp(`^(?:${PINION_WORDS})$`, "i");
  const whoOfWord = (w) => (PINION_WORD_RE.test(String(w).toLowerCase().replace(/\s+/g, " ")) ? "pinion" : "gear");

  // Where each member is named in a sentence: { idx, end, who: "pinion" | "gear" | "both", word }
  function memberMentions(s) {
    const out = [];
    const both = /\b(?:both\s+(?:the\s+)?(?:pinion\s+and\s+(?:the\s+)?(?:gear|wheel)|gears|wheels)|(?:the\s+)?pinion\s+and\s+(?:the\s+)?(?:gear|wheel)|(?:the\s+)?(?:gear|wheel)\s+and\s+(?:the\s+)?pinion)\b/gi;
    let m;
    while ((m = both.exec(s))) out.push({ idx: m.index, end: m.index + m[0].length, who: "both", word: "both" });
    const re = new RegExp(`\\b(${PINION_WORDS}|${GEAR_WORDS})(s?)\\b${NOT_A_MEMBER}`, "gi");
    while ((m = re.exec(s))) {
      const at = m.index;
      if (out.some((o) => o.who === "both" && at >= o.idx && at < o.end)) continue;
      const word = m[1].toLowerCase().replace(/\s+/g, " ");
      if (word === "gear" && m[2]) {
        // plural "gears": the whole drive after "spur" / "pair of", otherwise both members ("The gears are made of …")
        if (/(?:spur|helical|pair\s+of|of\s+the)\s+$/i.test(s.slice(Math.max(0, at - 12), at))) continue;
        out.push({ idx: at, end: at + m[0].length, who: "both", word: "gears" });
        continue;
      }
      out.push({ idx: at, end: at + m[0].length, who: whoOfWord(word), word });
    }
    return out.sort((a, b) => a.idx - b.idx);
  }

  // Which member a value at s[start, end) belongs to:
  // "… of the pinion" after it → named in the phrase → (materials only) "cast iron gear" → nearest member named before it.
  // "its" / "it" therefore refer to the subject named last.
  function memberFor(s, mentions, start, end, isMaterial) {
    const after = s.slice(end, end + 40);
    const fol = after.match(new RegExp(`^\\s*(?:of|for|on|in)\\s+(?:the\\s+)?(${PINION_WORDS}|${GEAR_WORDS})\\b(?!s)`, "i"));
    if (fol) return whoOfWord(fol[1]);
    const inside = mentions.filter((x) => x.idx >= start && x.end <= end && x.who !== "both");
    if (inside.length) return inside[inside.length - 1].who;
    if (isMaterial) {
      const directly = after.match(new RegExp(`^\\s*(?:\\([^)]*\\)\\s*)?(${PINION_WORDS}|${GEAR_WORDS})\\b(?!s)${NOT_A_MEMBER}`, "i"));
      if (directly) return whoOfWord(directly[1]);
    }
    const before = mentions.filter((x) => x.end <= start);
    if (before.length) return before[before.length - 1].who;
    return null;
  }

  // Material names in one sentence (Table 12.7 aliases, "steel with 0.3% carbon", plain "steel").
  function findMaterialMentions(s) {
    const lower = s.toLowerCase();
    const cands = [];
    for (const mat of TABLE_12_7_MATERIALS) {
      for (const alias of mat.aliases) {
        const re = new RegExp(`(?<![a-z0-9])${escapeRe(alias)}(?![a-z0-9])`, "g");
        let m;
        while ((m = re.exec(lower))) cands.push({ idx: m.index, end: m.index + alias.length, mat, alias, rank: 2, treatStated: /treated|grade/.test(alias) });
      }
    }
    const gen = /\bsteel\s+(?:with\s+|having\s+|of\s+)?(\d*\.?\d+)\s*%?\s*(?:of\s+)?(?:c\b|carbon)|(\d*\.?\d+)\s*%\s*(?:c\b|carbon)\s+steel\b|\bsteel\s+(\d*\.?\d+)\s*c\b/g;
    let g;
    while ((g = gen.exec(lower))) {
      if (/(?:cast|forged)\s+$/.test(lower.slice(Math.max(0, g.index - 8), g.index))) continue;
      const pct = parseFloat(g[1] || g[2] || g[3]);
      cands.push({ idx: g.index, end: g.index + g[0].length, generic: { category: "steel", pct, name: `Steel ${pct}% C` }, rank: 3 });
    }
    const plain = /\bsteel\b/g;
    while ((g = plain.exec(lower))) {
      cands.push({ idx: g.index, end: g.index + 5, generic: { category: "steel", pct: null, name: "Steel" }, rank: 1 });
    }
    cands.sort((a, b) => (b.end - b.idx) - (a.end - a.idx) || b.rank - a.rank);
    const picked = [];
    for (const c of cands) {
      if (picked.some((p) => c.idx < p.end && p.idx < c.end)) continue;
      if (c.mat && HEAT_TREATED_SIBLING[c.mat.id] && /^[^.]{0,30}?\bheat[\s-]*treated/.test(lower.slice(c.end))) {
        c.mat = getMaterialById(HEAT_TREATED_SIBLING[c.mat.id]);
        c.treatStated = true;
      }
      if (c.mat && /^[^.]{0,30}?\buntreated/.test(lower.slice(c.end))) c.treatStated = true;
      picked.push(c);
    }
    return picked.sort((a, b) => a.idx - b.idx);
  }

  // Values (σd, BHN, materials) that name their member; unnamed ones fill pinion first, then gear.
  function assignToMembers(items) {
    const out = { pinion: null, gear: null };
    const loose = [];
    for (const it of items) {
      if (it.who === "both") {
        if (!out.pinion) out.pinion = it.value;
        if (!out.gear) out.gear = it.value;
      } else if (it.who) {
        if (!out[it.who]) out[it.who] = it.value;
      } else {
        loose.push(it.value);
      }
    }
    if (loose.length === 1 && !out.pinion && !out.gear) {
      out.pinion = loose[0];
      out.gear = loose[0];
    } else {
      for (const v of loose) {
        if (!out.pinion) out.pinion = v;
        else if (!out.gear) out.gear = v;
      }
    }
    return out;
  }

  function fallbackTableMaterial(category, pct) {
    if (category === "cast_iron") return getMaterialById(3);
    if (category === "bronze") return getMaterialById(7);
    if (pct == null) return getMaterialById(15);
    const grades = [[0.3, 13], [0.4, 14], [0.45, 15]];
    grades.sort((a, b) => Math.abs(a[0] - pct) - Math.abs(b[0] - pct));
    return getMaterialById(grades[0][1]);
  }

  // Shorter Table 12.7 name for the "Question understood as" chips: "Forged steel ~0.30%C heat treated" → "Forged steel HT"
  function shortMaterialName(name) {
    return String(name).replace(/\s*~?\d*\.\d+\s*%\s*C\b/i, "").replace(/\s*\(?heat treated\)?/i, " HT").replace(/\s+/g, " ").trim();
  }

  // Ratio phrasings; text in brackets between the keyword and the number is ignored:
  // "velocity ratio (reduction) is 3.9:1", "speed reduction is 3.9 : 1", "reduction of 3.9:1", "ratio 3.9 to 1",
  // "3.9:1 reduction", "i = 3.9". A number followed by rpm / kW / mm (or "1440 to 360 rpm") is not a ratio.
  const RATIO_PATTERNS = [
    /(?:(?:gear|velocity|speed|transmission|reduction)\s+ratio|\bratio|(?:speed\s+)?reduction)(?:\s*\([^)]*\))?\s*(?:is|of|=|:|as|be|to\s+be|equal\s+to|will\s+be)?\s*(?:about\s+|approximately\s+|nearly\s+)?(\d+(?:\.\d+)?)(?!\d|\.\d|\s*(?:rpm|r\.p\.m|rev|kw|hp|mm|cm|%)|\s*(?:to|–|-)\s*\d+(?:\.\d+)?\s*(?:rpm|r\.p\.m|rev))(?:\s*(?::|to)\s*1\b)?/i,
    /(\d+(?:\.\d+)?)\s*:\s*1\s+(?:speed\s+)?(?:reduction|ratio)/i,
    /\bi\s*=\s*(\d+(?:\.\d+)?)/,
  ];

  // Reads the question sentence by sentence. Each value is given to the member its sentence is about,
  // keeps the sentence it came from (src), and is listed in "understood" as Given / Derived / Assumed.
  function parseAndAssumeQuestion(rawText) {
    const text = (rawText || "").trim();
    const lower = text.toLowerCase();
    const sentences = splitSentences(text);
    const givenItems = [];
    const assumptions = [];
    const warnings = [];
    const understood = [];
    const sentenceOf = (frag) => (frag ? sentences.find((s) => s.includes(frag)) || frag : null);
    const add = (label, value, tag = "Given", src = null) => givenItems.push({ label, value, tag, src });
    const chip = (label, tag, src = null) => understood.push({ text: label, tag, src });

    // 1. Power (kW, or HP converted with 1 HP = 0.7457 kW)
    const kwMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kW|kw|KW|kilowatts?|kilo[\s-]watts?)\b/);
    const hpMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:h\.?p\.?|horse[\s-]?power)(?![a-z])/i);
    let powerKw;
    if (kwMatch) {
      powerKw = parseFloat(kwMatch[1]);
      add("Maximum Power (P)", `${powerKw} kW`, "Given", sentenceOf(kwMatch[0]));
      chip(`P = ${powerKw} kW`, "Given", sentenceOf(kwMatch[0]));
    } else if (hpMatch) {
      powerKw = Number((parseFloat(hpMatch[1]) * 0.7457).toFixed(2));
      add("Maximum Power (P)", `${hpMatch[1]} HP (= ${hpMatch[1]} × 0.7457 = ${powerKw} kW)`, "Given", sentenceOf(hpMatch[0]));
      chip(`P = ${hpMatch[1]} HP × 0.7457 = ${powerKw} kW`, "Given", sentenceOf(hpMatch[0]));
    } else {
      powerKw = DEFAULT_POWER_KW;
      add("Maximum Power (P)", `${powerKw} kW`, "Assumed");
      chip(`P = ${powerKw} kW`, "Assumed");
      assumptions.push(`Power P not specified → assumed P = ${DEFAULT_POWER_KW} kW.`);
    }

    // 2. Speeds: each rpm value goes to the member its sentence is about (motor / driver → pinion, fan / driven → gear)
    const rpmItems = [];
    for (const s of sentences) {
      const mentions = memberMentions(s);
      const re = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${RPM_UNIT}`, "gi");
      let m;
      while ((m = re.exec(s))) {
        const value = parseFloat(m[1]);
        const lead = s.slice(Math.max(0, m.index - 40), m.index);
        let who;
        let word = null;
        if (/(?:reduc\w*\s+(?:the\s+)?speed\s+to|to\s+rotate\s+at|output\s+(?:speed\s+)?(?:of|is|at)?|driven\s+(?:shaft\s+)?at)\s*$/i.test(lead)) {
          who = "gear";
          word = "output";
        } else if (/(?:input\s+(?:speed\s+)?(?:of|is|at)?|driver\s+at|driving\s+(?:shaft\s+)?at)\s*$/i.test(lead)) {
          who = "pinion";
          word = "input";
        } else {
          who = memberFor(s, mentions, m.index, m.index + m[0].length);
          const named = mentions.filter((x) => x.end <= m.index && x.who === who).pop();
          word = named ? named.word : null;
        }
        rpmItems.push({ who: who === "both" ? null : who, value, word, src: s });
      }
    }
    let n1Item = rpmItems.find((r) => r.who === "pinion") || null;
    let n2Item = rpmItems.find((r) => r.who === "gear") || null;
    const looseRpm = rpmItems.filter((r) => !r.who);
    if (!n1Item && looseRpm.length) n1Item = looseRpm.shift();
    if (!n2Item) n2Item = looseRpm.find((r) => n1Item && r.value < n1Item.value) || null;

    let pinionRpm;
    if (n1Item) {
      pinionRpm = n1Item.value;
      add("Pinion Speed (N₁)", `${pinionRpm} rpm`, "Given", n1Item.src);
      const via = n1Item.word && !/^(?:pinion|driving pinion)$/.test(n1Item.word) ? ` (${n1Item.word} = pinion)` : "";
      chip(`N₁ = ${pinionRpm} rpm${via}`, "Given", n1Item.src);
    } else {
      pinionRpm = DEFAULT_PINION_RPM;
      add("Pinion Speed (N₁)", `${pinionRpm} rpm`, "Assumed");
      chip(`N₁ = ${pinionRpm} rpm`, "Assumed");
      assumptions.push(`Pinion speed N₁ not specified → assumed N₁ = ${DEFAULT_PINION_RPM} rpm.`);
    }

    let gearRpm = null;
    let gearRpmGiven = false;
    let gearRatio = null;
    let ratioMatch = null;
    for (const re of RATIO_PATTERNS) {
      ratioMatch = text.match(re);
      if (ratioMatch) break;
    }
    const iGiven = ratioMatch ? parseFloat(ratioMatch[1]) : null;
    const iSrc = ratioMatch ? sentenceOf(ratioMatch[0]) : null;

    if (n2Item && n2Item.value > 0 && n2Item.value < pinionRpm) {
      gearRpm = n2Item.value;
      gearRpmGiven = true;
      gearRatio = Number((pinionRpm / gearRpm).toFixed(3));
      add("Gear Speed (N₂)", `${gearRpm} rpm`, "Given", n2Item.src);
      add("Velocity Ratio (i = N₁/N₂)", `${gearRatio}`, "Derived");
      const via = n2Item.word && !/^(?:gear|driven gear|wheel)$/.test(n2Item.word) ? ` (${n2Item.word} = gear)` : "";
      chip(`N₂ = ${gearRpm} rpm${via}`, "Given", n2Item.src);
      chip(`i = N₁/N₂ = ${pinionRpm}/${gearRpm} = ${gearRatio}`, "Derived");
      if (iGiven != null) {
        const diff = Math.abs(pinionRpm / gearRpm - iGiven) / iGiven;
        if (diff > 0.01) {
          warnings.push(`The given speeds give i = N₁/N₂ = ${pinionRpm}/${gearRpm} = ${gearRatio}, but the question also states i = ${iGiven} (${(diff * 100).toFixed(1)} % apart). The given speeds are used.`);
        }
      }
    } else if (iGiven) {
      gearRatio = iGiven;
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      add("Velocity Ratio (i)", `${gearRatio} : 1`, "Given", iSrc);
      add("Gear Speed (N₂ = N₁/i)", `${gearRpm} rpm`, "Derived");
      chip(`i = ${gearRatio}`, "Given", iSrc);
      chip(`N₂ = N₁/i = ${pinionRpm}/${gearRatio} = ${gearRpm} rpm`, "Derived");
    } else {
      gearRatio = DEFAULT_GEAR_RATIO;
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      add("Velocity Ratio (i)", `${gearRatio} : 1`, "Assumed");
      chip(`i = ${gearRatio}`, "Assumed");
      assumptions.push(`Gear speed N₂ / ratio not specified → assumed velocity ratio i = ${DEFAULT_GEAR_RATIO}:1.`);
    }

    // 3. Centre distance (mm; m and cm are converted)
    const aMatch =
      text.match(/cent(?:re|er)(?:[\s-]*to[\s-]*cent(?:re|er))?[\s-]+distance\s*(?:between\s+the\s+(?:shafts|gears|axes)\s*)?(?:is|of|=|:|be|should\s+be|to\s+be|as)?\s*(?:about\s+|approximately\s+|nearly\s+)?(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/i) ||
      text.match(/(?:^|[\s(,])(?:a|C)\s*=\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/);
    let centerDistance = null;
    if (aMatch) {
      const unit = aMatch[2].toLowerCase();
      centerDistance = parseFloat(aMatch[1]) * (unit === "m" ? 1000 : unit === "cm" ? 10 : 1);
      add("Centre Distance (a)", `${centerDistance} mm`, "Given", sentenceOf(aMatch[0]));
      chip(`a = ${centerDistance} mm`, "Given", sentenceOf(aMatch[0]));
    }

    // 4. Tooth profile: 14½° (14 1/2, 14-1/2, 14.5, fourteen and a half) / 20° full depth / 20° stub.
    //    "involute" alone does not change the angle.
    const p145 = text.match(/(?:14\s*(?:½|\.5|[-\s]?1\s*\/\s*2)|fourteen\s+and\s+(?:a\s+)?half)\s*(?:°|º|-?\s*deg(?:ree)?s?|\s*involute|\s*full|\s*pressure)/i);
    const pStub = text.match(/\bstub\b/i);
    const p20 = text.match(/20\s*(?:°|º|-?\s*deg(?:ree)?s?)?\s*(?:full[\s-]*depth|involute|pressure\s+angle)/i) || text.match(/full[\s-]*depth/i);
    let toothProfile;
    const profMatch = p145 || pStub || p20;
    if (profMatch) {
      toothProfile = p145 ? "full_14.5" : pStub ? "stub_20" : "full_20";
      add("Tooth Profile", PROFILE_LABELS[toothProfile], "Given", sentenceOf(profMatch[0]));
      chip(PROFILE_LABELS[toothProfile], "Given", sentenceOf(profMatch[0]));
    } else {
      toothProfile = "full_20";
      add("Tooth Profile", PROFILE_LABELS[toothProfile], "Assumed");
      chip(PROFILE_LABELS[toothProfile], "Assumed");
      assumptions.push("Tooth profile not specified → assumed 20° full-depth involute.");
    }

    // 5. Number of teeth
    const z1Match =
      text.match(/(?:number\s+of\s+)?teeth\s+(?:on|for|of|in)\s+(?:the\s+)?pinion\s*(?:is|are|as|be|to\s+be|equal\s+to|=|:)?\s*(\d+)/i) ||
      text.match(/pinion\s+teeth\s*(?:is|are|as|=|:)?\s*(\d+)/i) ||
      text.match(/pinion\s*(?:has|with|having|of)\s*(\d+)\s*teeth/i) ||
      text.match(/(\d+)\s*teeth\s*(?:on|for|of)\s*(?:the\s*)?pinion/i) ||
      text.match(/\bz\s*[1₁]\s*(?:=|:|is|as)?\s*(\d+)/i);
    const z2Match =
      text.match(/(?:number\s+of\s+)?teeth\s+(?:on|for|of|in)\s+(?:the\s+)?(?:driven\s+)?gear\s*(?:is|are|as|be|to\s+be|equal\s+to|=|:)?\s*(\d+)/i) ||
      text.match(/(?:driven\s+)?gear\s+teeth\s*(?:is|are|as|=|:)?\s*(\d+)/i) ||
      text.match(/(?:driven\s*)?gear\s*(?:has|with|having|of)\s*(\d+)\s*teeth/i) ||
      text.match(/(\d+)\s*teeth\s*(?:on|for|of)\s*(?:the\s*)?(?:driven\s*)?gear/i) ||
      text.match(/\bz\s*[2₂]\s*(?:=|:|is|as)?\s*(\d+)/i);

    let z1 = z1Match ? parseInt(z1Match[1], 10) : null;
    let z2 = z2Match ? parseInt(z2Match[1], 10) : null;
    const z1Given = !!z1;
    const profShort = PROFILE_LABELS[toothProfile].replace(/ involute$/, "");

    if (z1) {
      add("Pinion Teeth (z₁)", `${z1}`, "Given", sentenceOf(z1Match[0]));
      chip(`z₁ = ${z1}`, "Given", sentenceOf(z1Match[0]));
    } else if (z2 && gearRatio) {
      z1 = Math.max(MIN_TEETH[toothProfile], Math.round(z2 / gearRatio));
      add("Pinion Teeth (z₁ = z₂/i)", `${z1}`, "Derived");
      chip(`z₁ = z₂/i = ${z1}`, "Derived");
    } else if (centerDistance) {
      add("Pinion Teeth (z₁)", "Not given → z₁ = d₁/m (centre distance given)", "Derived");
      chip("z₁ = d₁/m (from the centre distance)", "Derived");
    } else {
      z1 = MIN_TEETH[toothProfile];
      add("Pinion Teeth (z₁)", `${z1}`, "Assumed");
      chip(`z₁ = ${z1} (minimum for ${profShort})`, "Assumed");
      assumptions.push(`Assumed: z₁ not given → z₁ = ${z1} (minimum for ${profShort} to avoid interference).`);
    }

    if (z2) {
      add("Gear Teeth (z₂)", `${z2}`, "Given", sentenceOf(z2Match[0]));
      chip(`z₂ = ${z2}`, "Given", sentenceOf(z2Match[0]));
    } else if (z1) {
      const exact = z1 * gearRatio;
      z2 = Math.max(z1, Math.round(exact));
      add("Gear Teeth (z₂ = i·z₁)", `${z2}`, "Derived");
      const actual = z2 / z1;
      const off = Math.abs(actual - gearRatio) / gearRatio;
      chip(`z₂ = round(${gearRatio} × ${z1}) = ${z2}${off > 1e-9 ? ` (actual i = ${num(actual, 3)})` : ""}`, "Derived");
      if (off > 1e-9) {
        assumptions.push(`z₂ = round(i × z₁) = round(${gearRatio} × ${z1}) = round(${num(exact, 3)}) = ${z2} → actual ratio z₂/z₁ = ${num(actual, 3)} (${(off * 100).toFixed(2)} % from i = ${gearRatio}).`);
      }
    }

    // 6. Materials, σd and BHN, read from the sentence about each member (with the sentence kept as src)
    const matItems = [];
    const sigmaItems = [];
    const bhnItems = [];
    const sigmaRe = new RegExp(
      `(?:allowable\\s+(?:static\\s+)?(?:bending\\s+)?stress|safe\\s+(?:static\\s+)?stress|permissible\\s+(?:static\\s+)?stress|σ\\s*d\\s*[12₁₂]?|sigma[_\\s]?d\\s*[12]?)[^0-9]{0,40}?(\\d+(?:\\.\\d+)?)\\s*${STRESS_UNIT}`,
      "gi"
    );
    const bareStressRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${STRESS_UNIT}`, "gi");
    const bhnRe = /(?:(?:brinell\s+)?hardness(?:\s+number)?\s*(?:of|is|=|:)?\s*(\d{2,3})(?:\s*(?:BHN|HB))?|(\d{2,3})\s*(?:BHN|HB)\b|\bBHN\s*(?:of|is|=|:)?\s*(\d{2,3}))/gi;
    for (const s of sentences) {
      const mentions = memberMentions(s);
      const bothHint = /\bboth\b|\beach\b/i.test(s) ? "both" : null;
      for (const c of findMaterialMentions(s)) {
        matItems.push({ who: memberFor(s, mentions, c.idx, c.end, true) || bothHint, value: { ...c, src: s } });
      }
      let m;
      const spans = [];
      sigmaRe.lastIndex = 0;
      while ((m = sigmaRe.exec(s))) {
        spans.push([m.index, m.index + m[0].length]);
        sigmaItems.push({ who: memberFor(s, mentions, m.index, m.index + m[0].length) || bothHint, value: { v: parseFloat(m[1]), src: s } });
      }
      // a bare "220 MPa" counts as σd only in a sentence about a member, and not when it is E, σes or a strength
      if (mentions.length) {
        bareStressRe.lastIndex = 0;
        while ((m = bareStressRe.exec(s))) {
          const at = m.index;
          if (spans.some(([a, b]) => at >= a && at < b)) continue;
          if (/(?:\bE\s*[12₁₂]?\s*=|modulus|young|endurance|σ\s*es|surface|ultimate|yield|tensile|strength)[^0-9]{0,25}$/i.test(s.slice(Math.max(0, at - 30), at))) continue;
          sigmaItems.push({ who: memberFor(s, mentions, at, at + m[0].length) || bothHint, value: { v: parseFloat(m[1]), src: s } });
        }
      }
      bhnRe.lastIndex = 0;
      while ((m = bhnRe.exec(s))) {
        bhnItems.push({ who: memberFor(s, mentions, m.index, m.index + m[0].length) || bothHint, value: { v: parseFloat(m[1] || m[2] || m[3]), src: s } });
      }
    }
    const matFor = assignToMembers(matItems);
    const sigmaFor = assignToMembers(sigmaItems);
    const bhnFor = assignToMembers(bhnItems);

    function buildMaterial(cand, sig, hb, who, defaultId) {
      const sub = who === "pinion" ? "₁" : "₂";
      const Who = who === "pinion" ? "Pinion" : "Gear";
      const sigmaGiven = sig ? sig.v : null;
      const bhnGiven = hb ? hb.v : null;
      const def = getMaterialById(defaultId);
      let mat;
      let source; // where a missing σd / BHN is taken from (null → already explained)
      let named = true;
      if (cand && cand.mat) {
        // A name that fits several Table 12.7 rows (forged steel, cast iron, cast steel …): when both σd and BHN
        // are given, take the row closest to them (unless the question says treated / untreated itself).
        let row = cand.mat;
        if (!cand.treatStated && sigmaGiven != null && bhnGiven != null) {
          const family = TABLE_12_7_MATERIALS.filter((r) => r.name.toLowerCase().includes(cand.alias));
          const dist = (r) => Math.abs(r.sigmaD - sigmaGiven) / sigmaGiven + Math.abs(r.bhn - bhnGiven) / bhnGiven;
          for (const r of family) if (dist(r) < dist(row) - 1e-12) row = r;
          if (row !== cand.mat) {
            assumptions.push(`${Who}: "${cand.alias}" fits ${family.length} rows of Table 12.7; the given σd${sub} = ${sigmaGiven} MPa and BHN${sub} = ${bhnGiven} are closest to ${row.name} (σd = ${row.sigmaD} MPa, BHN ${row.bhn}).`);
          }
        }
        mat = { ...row };
        source = mat.name;
        add(`${Who} Material`, mat.name, "Given", cand.src);
      } else if (cand && cand.generic) {
        const fb = fallbackTableMaterial(cand.generic.category, cand.generic.pct);
        mat = { id: null, name: cand.generic.name, category: cand.generic.category, E: CATEGORY_E[cand.generic.category], sigmaD: fb.sigmaD, bhn: fb.bhn };
        source = `${fb.name} (closest Table 12.7 entry to ${mat.name})`;
        add(`${Who} Material`, mat.name, "Given", cand.src);
      } else if (sigmaGiven != null) {
        named = false;
        mat = { id: null, name: `${Who} material (not named)`, category: "steel", E: CATEGORY_E.steel, sigmaD: sigmaGiven, bhn: def.bhn };
        source = def.name;
        add(`${Who} Material`, "Not named — treated as steel", "Assumed");
        assumptions.push(`${Who} material not named but σd${sub} is given → treated as steel (E = 206000 N/mm²) for Table 12.12 and the wear factor K.`);
      } else {
        named = false;
        mat = { ...def };
        source = null;
        add(`${Who} Material`, mat.name, "Assumed");
        assumptions.push(`${Who} material not specified → assumed ${mat.name} (σd${sub} = ${mat.sigmaD} MPa, BHN = ${mat.bhn}, Table 12.7).`);
      }
      // given σd and BHN always override the table values
      if (sigmaGiven != null) {
        mat.sigmaD = sigmaGiven;
        add(`${Who} Allowable Stress (σd${sub})`, `${sigmaGiven} MPa`, "Given", sig.src);
      } else {
        add(`${Who} Allowable Stress (σd${sub})`, `${mat.sigmaD} MPa (Table 12.7)`, "Assumed");
        if (source) assumptions.push(`σd${sub} not given → σd${sub} = ${mat.sigmaD} MPa from Table 12.7 for ${source}.`);
      }
      mat.bhnGiven = bhnGiven != null;
      if (bhnGiven != null) {
        mat.bhn = bhnGiven;
        add(`${Who} Hardness (BHN${sub})`, `${bhnGiven} BHN`, "Given", hb.src);
      } else {
        add(`${Who} Hardness (BHN${sub})`, `${mat.bhn} BHN (Table 12.7)`, "Assumed");
        if (source) assumptions.push(`BHN${sub} not given → BHN${sub} = ${mat.bhn} from Table 12.7 for ${source}.`);
      }
      const allGiven = named && sigmaGiven != null && bhnGiven != null;
      chip(
        `${Who}: ${named ? shortMaterialName(mat.name) : "material not named"}, σd${sub} = ${mat.sigmaD} MPa, BHN${sub} ${mat.bhn}`,
        allGiven ? "Given" : "Assumed",
        (cand && cand.src) || (sig && sig.src) || (hb && hb.src) || null
      );
      return mat;
    }
    const pinionMat = buildMaterial(matFor.pinion, sigmaFor.pinion, bhnFor.pinion, "pinion", DEFAULT_PINION_MAT_ID);
    const gearMat = buildMaterial(matFor.gear, sigmaFor.gear, bhnFor.gear, "gear", DEFAULT_GEAR_MAT_ID);

    // 7. Face width
    const bMatch = text.match(/b\s*=\s*(\d+(?:\.\d+)?)\s*\*?\s*m\b/i);
    const faceWidthFactor = bMatch ? parseFloat(bMatch[1]) : DEFAULT_FACE_WIDTH_FACTOR;
    if (bMatch) {
      add("Face Width", `b = ${faceWidthFactor}m`, "Given", sentenceOf(bMatch[0]));
      chip(`b = ${faceWidthFactor}m`, "Given", sentenceOf(bMatch[0]));
    } else {
      add("Face Width", `b = ${faceWidthFactor}m`, "Assumed");
      assumptions.push(`Face width b not specified → assumed b = ${DEFAULT_FACE_WIDTH_FACTOR}m (standard proportion, 9.5m ≤ b ≤ 12.5m).`);
    }

    // 8. Load type and service duty → Cs from Table 12.8 (the driven machine is only mentioned, it never changes Cs)
    let loadType = null;
    const loadMatch =
      lower.match(/heavy\s*shocks?/) || lower.match(/(?:medium|moderate)\s*shocks?/) || lower.match(/light\s*shocks?/) || lower.match(/\bsteady|uniform\s+load/);
    if (loadMatch) {
      const w = loadMatch[0];
      loadType = /heavy/.test(w) ? "heavy_shocks" : /medium|moderate/.test(w) ? "medium_shocks" : /light/.test(w) ? "light_shocks" : "steady";
    }
    const loadAssumed = !loadType;
    const drivenMachine = (lower.match(/\b(fan|blower|pump|compressor|conveyor|crusher|hoist|machine tool)s?\b/) || [])[1] || null;
    if (loadType) {
      add("Load Type", TABLE_12_8_SERVICE_FACTOR[loadType].label, "Given", sentenceOf(text.substr(loadMatch.index, loadMatch[0].length)));
      chip(TABLE_12_8_SERVICE_FACTOR[loadType].label, "Given", sentenceOf(text.substr(loadMatch.index, loadMatch[0].length)));
    } else {
      loadType = DEFAULT_LOAD_TYPE;
      add("Load Type", TABLE_12_8_SERVICE_FACTOR[loadType].label, "Assumed");
      assumptions.push(
        "Load type not specified → assumed Medium shocks (Table 12.8)." +
          (drivenMachine ? ` The driven machine is a ${drivenMachine}; Cₛ is not changed automatically — state the load type in the question to change it.` : "")
      );
    }

    let hoursPerDay = null;
    let dutyText = null;
    let dutySrc = null;
    const rangeHrs = text.match(/(\d+(?:\.\d+)?)\s*(?:–|—|-|to)\s*(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr|h)\b/i);
    const singleHrs = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr)\b/i);
    const contMatch = text.match(/\bcontinuous(?:ly)?\b|\b24\s*(?:hours|hrs|hr|h)\b|round[\s-]the[\s-]clock/i);
    const interMatch = text.match(/\bintermittent(?:ly)?\b|\boccasional(?:ly)?\b/i);
    if (contMatch) {
      hoursPerDay = 24;
      dutyText = "Continuous (> 10 hrs/day)";
      dutySrc = sentenceOf(contMatch[0]);
    } else if (rangeHrs) {
      hoursPerDay = parseFloat(rangeHrs[2]);
      dutyText = `${rangeHrs[1]}–${rangeHrs[2]} hrs/day`;
      dutySrc = sentenceOf(rangeHrs[0]);
    } else if (interMatch) {
      hoursPerDay = 3;
      dutyText = "Intermittent (up to 3 hrs/day)";
      dutySrc = sentenceOf(interMatch[0]);
    } else if (singleHrs) {
      hoursPerDay = parseFloat(singleHrs[1]);
      dutyText = `${hoursPerDay} hrs/day`;
      dutySrc = sentenceOf(singleHrs[0]);
    }
    const dutyAssumed = hoursPerDay == null;
    if (dutyAssumed) {
      hoursPerDay = DEFAULT_HOURS_PER_DAY;
      add("Service Duty", "8–10 hrs/day", "Assumed");
      assumptions.push("Service hours not specified → assumed 8–10 hours/day normal shift (Table 12.8).");
    } else {
      add("Service Duty", dutyText, "Given", dutySrc);
      chip(dutyText, "Given", dutySrc);
    }

    // 9. Cutting quality (velocity factor)
    let quality = null;
    const qMatch =
      text.match(/non[\s-]*metallic/i) || text.match(/hardened\s+(?:and\s+)?ground|lapped|precision/i) ||
      text.match(/accurately\s+cut|\bground\b/i) || text.match(/carefully\s*cut/i) || text.match(/ordinary\s*cut|commercial/i);
    if (qMatch) {
      const w = qMatch[0].toLowerCase();
      quality = /non/.test(w) ? "non_metallic" : /hardened|lapped|precision/.test(w) ? "precision" : /accurately|ground/.test(w) ? "accurate" : /carefully/.test(w) ? "carefully_cut" : "ordinary";
      const label = { non_metallic: "Non-metallic gears", precision: "Hardened, ground and lapped (precision)", accurate: "Very accurately cut and ground", carefully_cut: "Carefully cut", ordinary: "Ordinary cut" }[quality];
      add("Cutting Quality", label, "Given", sentenceOf(qMatch[0]));
      chip(label, "Given", sentenceOf(qMatch[0]));
    } else {
      assumptions.push("Gear cutting quality not stated → Cv is chosen from the pitch line velocity (Eq. 12.6(a)–(d), p. 205).");
    }

    // 10. Service factor given directly, and whether a surface hardness is asked for
    const csMatch = text.match(/\b(?:service\s+factor|Cs|Cₛ)\s*(?:of|is|=|:|as)?\s*(\d+(?:\.\d+)?)\b/i);
    const csGiven = csMatch ? parseFloat(csMatch[1]) : null;
    if (csGiven != null) add("Service Factor (Cₛ)", `${csGiven}`, "Given", sentenceOf(csMatch[0]));
    const askHardness = /(?:suggest|recommend|specify|find|determine)[^.]*hardness|surface\s+hardness/i.test(text);

    return {
      givenItems,
      assumptions,
      warnings,
      understood,
      params: {
        powerKw, pinionRpm, gearRpm, gearRpmGiven,
        gearRatio: z1 && z2 ? z2 / z1 : gearRatio,
        z1, z2, z1Given, centerDistance,
        toothProfile, pinionMat, gearMat, loadType, loadAssumed, hoursPerDay, dutyAssumed,
        quality, faceWidthFactor, csGiven, askHardness,
      },
    };
  }

  // =========================================================================
  // 9-STEP UNIVERSITY NOTEBOOK SOLVER
  // =========================================================================

  // Plain number for working text: rounded, trailing zeros dropped.
  function num(n, digits = 3) {
    return String(Number(Number(n).toFixed(digits)));
  }

  function isWhole(x) {
    return Math.abs(x - Math.round(x)) < 1e-6;
  }

  function solveQuestionAutonomously(rawText) {
    const parsed = parseAndAssumeQuestion(rawText);
    const p = parsed.params;
    const assumptions = parsed.assumptions;
    const warnings = [...parsed.warnings];
    const [lewisA, lewisB] = LEWIS_COEFF[p.toothProfile];

    // Service factor (Table 12.8, p. 235): Cs given → use it; steady / light / heavy shock stated → table with
    // the duty; otherwise Cs = 1.5 (medium shock, 8–10 hrs/day), the notebook default — even for continuous duty.
    let service;
    if (p.csGiven != null) {
      service = { cs: p.csGiven, bucket: "given", text: `Cₛ = ${p.csGiven} (given in the question)` };
    } else if (!p.loadAssumed && p.loadType !== "medium_shocks") {
      const t = getServiceFactor(p.loadType, p.hoursPerDay);
      service = { cs: t.cs, bucket: t.bucket, text: `Cₛ = ${t.cs} (Table 12.8, p. 235: ${TABLE_12_8_SERVICE_FACTOR[p.loadType].label}, ${t.bucket})` };
    } else {
      service = { cs: 1.5, bucket: "8–10 hrs/day (Normal Shift)", text: "Cₛ = 1.5 (Table 12.8, p. 235: medium shock, 8–10 hrs/day — default)" };
      if (p.hoursPerDay > 10 && !p.dutyAssumed) {
        assumptions.push("The question states continuous duty, but Cₛ = 1.5 is used as the notebook default (Table 12.8, p. 235); give Cₛ in the question to override it.");
      }
    }
    parsed.understood.push({
      text: p.csGiven != null ? `Cₛ = ${service.cs}` : `Cₛ = ${service.cs} (Table 12.8)`,
      tag: p.csGiven != null ? "Given" : service.text.includes("default") ? "Assumed" : "Derived",
      src: null,
    });
    const ftNumerator = 1000 * p.powerKw * service.cs;
    if (p.csGiven == null) {
      parsed.givenItems.push({ label: "Service Factor (Cₛ)", value: service.text.replace(/^Cₛ = /, ""), tag: "Assumed" });
    }

    // Lewis values, weaker member and evaluateModule() inputs for a given pair of teeth
    function memberSetup(z1, z2) {
      const lewisPinion = lewisFormFactorY(z1, p.toothProfile);
      const lewisGear = lewisFormFactorY(z2, p.toothProfile);
      const pinionStrength = p.pinionMat.sigmaD * lewisPinion.y;
      const gearStrength = p.gearMat.sigmaD * lewisGear.y;
      const weakerMember = pinionStrength <= gearStrength ? "Pinion" : "Gear";
      const governingMat = weakerMember === "Pinion" ? p.pinionMat : p.gearMat;
      const governingLewis = weakerMember === "Pinion" ? lewisPinion : lewisGear;
      return {
        lewisPinion, lewisGear, pinionStrength, gearStrength, weakerMember, governingMat, governingLewis,
        evalParams: {
          powerKw: p.powerKw, pinionRpm: p.pinionRpm, z1, z2,
          pinionMat: p.pinionMat, gearMat: p.gearMat,
          governingSigmaD: governingMat.sigmaD, governingY: governingLewis.Y, governingLewisY: governingLewis.y,
          cs: service.cs, quality: p.quality, faceWidthFactor: p.faceWidthFactor, toothProfile: p.toothProfile,
        },
      };
    }

    const caseB = !!p.centerDistance && !p.z1;
    let setup;
    let checks;
    let step2;
    let step5;
    let assumeM1 = null; // Case B: weakest member found with m = 1 assumed
    let nextSafeModule = null;

    if (!caseB) {
      // ---------------- Case A: z1 known → v and Ft in terms of m ----------------
      setup = memberSetup(p.z1, p.z2);
      const vCoeff = (Math.PI * p.z1 * p.pinionRpm) / 60000; // v = vCoeff * m
      const lewisResidual = (mVal) => {
        const vVal = vCoeff * mVal;
        const { cv } = selectVelocityFactor(vVal, p.quality);
        return Math.PI * setup.governingMat.sigmaD * cv * (p.faceWidthFactor * mVal) * setup.governingLewis.y * mVal - ftNumerator / vVal;
      };
      let low = 0.05;
      let high = 100;
      while (lewisResidual(high) < 0 && high < 1000) high *= 2;
      for (let k = 0; k < 100; k++) {
        const mid = 0.5 * (low + high);
        if (lewisResidual(mid) >= 0) high = mid;
        else low = mid;
      }
      const mPrelim = high;
      const vPrelim = vCoeff * mPrelim;
      const barthPrelim = selectVelocityFactor(vPrelim, p.quality);
      const selectedModule = TABLE_12_2_MODULES.find((mod) => mod >= mPrelim) || TABLE_12_2_MODULES[TABLE_12_2_MODULES.length - 1];
      checks = evaluateModule(selectedModule, setup.evalParams);
      if (!checks.allSafe) {
        for (const mod of TABLE_12_2_MODULES) {
          if (mod > selectedModule && evaluateModule(mod, setup.evalParams).allSafe) {
            nextSafeModule = mod;
            break;
          }
        }
      }

      let consistencyNote = null;
      if (p.centerDistance) {
        const mFromA = (2 * p.centerDistance) / (p.z1 + p.z2);
        const std = TABLE_12_2_MODULES.some((mod) => Math.abs(mod - mFromA) < 1e-6);
        consistencyNote = std
          ? `Check with the given centre distance: m = 2a / (z₁ + z₂) = ${2 * p.centerDistance} / ${p.z1 + p.z2} = ${mFromA.toFixed(3)} mm, a standard module (Table 12.2).`
          : `Check with the given centre distance: m = 2a / (z₁ + z₂) = ${2 * p.centerDistance} / ${p.z1 + p.z2} = ${mFromA.toFixed(3)} mm, which is NOT a standard module (Table 12.2).`;
        if (!std || Math.abs(mFromA - selectedModule) > 1e-6) {
          warnings.push(`${consistencyNote} The Lewis design gives m = ${selectedModule} mm, so a = m(z₁ + z₂)/2 = ${checks.centerDistance.toFixed(1)} mm instead of the given ${p.centerDistance} mm.`);
        }
      }

      step2 = {
        mode: "teeth", n1: p.pinionRpm, n2: p.gearRpm, i: p.gearRatio, z1: p.z1, z2: p.z2,
        z1Given: p.z1Given, a: p.centerDistance, consistencyNote,
      };
      step5 = {
        mode: "teeth", powerKw: p.powerKw, cs: service.cs, ftNumerator, vCoeff,
        cvFormula: barthPrelim.formulaText, mPrelim, vPrelim, cvPrelim: barthPrelim.cv,
        ftPrelim: ftNumerator / vPrelim, selectedModule, trials: null, cvSelPrelim: barthPrelim,
      };
    } else {
      // ---------------- Case B: centre distance given, z1 not given (notebook method) ----------------
      // Step 2: d1 + d2 = 2·Cd, d2 = i·d1 → d1 = 2·Cd/(1 + i); v = π·d1·n1/60000 is known.
      const i = p.gearRatio;
      const a = p.centerDistance;
      const d1 = (2 * a) / (1 + i);
      const d2 = i * d1;
      const v = (Math.PI * d1 * p.pinionRpm) / 60000;
      const cvSel = selectVelocityFactor(v, p.quality);
      const ft = ftNumerator / v;

      // Step 3: weakest member with m = 1 assumed (z1 = d1, z2 = d2)
      const m1 = memberSetup(d1, d2);
      assumeM1 = {
        z1: d1, z2: d2,
        y1: m1.lewisPinion.y, y2: m1.lewisGear.y,
        s1y: m1.pinionStrength, s2y: m1.gearStrength,
        weakerMember: m1.weakerMember,
      };

      // Step 5: Lewis with b = k·m and y from Step 3 → m² = Ft / (π·σd·k·y·Cv)
      const sigmaW = m1.governingMat.sigmaD;
      const yW = m1.governingLewis.y;
      const mSquared = ft / (Math.PI * sigmaW * p.faceWidthFactor * yW * cvSel.cv);
      const mCalc = Math.sqrt(mSquared);

      // Next standard modules (Table 12.2): z1 = d1/m must be whole; then recalculate y and check σd' ≤ σd.
      const trials = [];
      let chosen = null;
      for (const mod of TABLE_12_2_MODULES) {
        if (mod < mCalc - 1e-9) continue;
        const z1r = d1 / mod;
        const z2r = d2 / mod;
        if (!isWhole(z1r) || !isWhole(z2r)) {
          trials.push({ m: mod, z1: z1r, z2: z2r, whole: false });
          continue;
        }
        const z1 = Math.round(z1r);
        const z2 = Math.round(z2r);
        const st = memberSetup(z1, z2);
        const b = p.faceWidthFactor * mod;
        const sigmaInduced = ft / (Math.PI * cvSel.cv * b * st.governingLewis.y * mod);
        const ok = sigmaInduced <= st.governingMat.sigmaD;
        trials.push({
          m: mod, z1, z2, whole: true, b,
          y1: st.lewisPinion.y, y2: st.lewisGear.y, s1y: st.pinionStrength, s2y: st.gearStrength,
          weaker: st.weakerMember, sigmaInduced, sigmaAllow: st.governingMat.sigmaD, ok,
        });
        if (ok) {
          chosen = { m: mod, z1, z2 };
          break;
        }
      }
      if (!chosen) {
        const lastWhole = [...trials].reverse().find((t) => t.whole);
        if (lastWhole) {
          chosen = { m: lastWhole.m, z1: lastWhole.z1, z2: lastWhole.z2 };
          warnings.push(`No standard module with a whole z₁ = d₁/m satisfies σd' ≤ σd; m = ${lastWhole.m} mm is the largest one tried.`);
        } else {
          const mod = TABLE_12_2_MODULES.find((x) => x >= mCalc) || TABLE_12_2_MODULES[TABLE_12_2_MODULES.length - 1];
          const z1 = Math.max(1, Math.round(d1 / mod));
          chosen = { m: mod, z1, z2: Math.round(z1 * i) };
          warnings.push(`d₁ = ${num(d1)} mm is not a whole multiple of any standard module ≥ ${mCalc.toFixed(3)} mm, so z₁ is rounded to ${z1} and the centre distance changes from the given ${a} mm.`);
        }
      }

      setup = memberSetup(chosen.z1, chosen.z2);
      checks = evaluateModule(chosen.m, setup.evalParams);
      if (Math.abs(checks.centerDistance - a) > 1e-6) {
        warnings.push(`With m = ${chosen.m} mm the centre distance is ${checks.centerDistance.toFixed(1)} mm, not the given ${a} mm.`);
      }
      if (!checks.allSafe) {
        for (const mod of TABLE_12_2_MODULES) {
          if (mod <= chosen.m || !isWhole(d1 / mod) || !isWhole(d2 / mod)) continue;
          if (evaluateModule(mod, memberSetup(Math.round(d1 / mod), Math.round(d2 / mod)).evalParams).allSafe) {
            nextSafeModule = mod;
            break;
          }
        }
      }

      step2 = {
        mode: "centre", n1: p.pinionRpm, n2: p.gearRpm, n2Given: p.gearRpmGiven, i, z1: chosen.z1, z2: chosen.z2, z1Given: false,
        a, d1Known: d1, d2Known: d2, vKnown: v, consistencyNote: null,
      };
      step5 = {
        mode: "centre", powerKw: p.powerKw, cs: service.cs, ftNumerator, vCoeff: null,
        cvFormula: cvSel.formulaText, cvSelPrelim: cvSel, mPrelim: mCalc, mSquared, vPrelim: v, cvPrelim: cvSel.cv, ftPrelim: ft,
        sigmaW, yW, weakerAtM1: m1.weakerMember,
        selectedModule: chosen.m, d1Known: d1, d2Known: d2, lewisA, lewisB, trials,
        weakerChanged: setup.weakerMember !== m1.weakerMember,
      };
    }

    // Velocity factor actually used (and a stated quality that does not fit v)
    if (checks.cvSel.note) assumptions.push(checks.cvSel.note);
    if (checks.kSource === "formula") {
      assumptions.push(`K from formula, Table 12.16 not loaded: K = (σes² · sin φ / 1.4)(1/E₁ + 1/E₂), σes = 2.75·BHN − 70 (BHN of the softer member).`);
    }
    // Table 12.12 has no row for this material pair
    if (checks.cLookup.method === "formula") {
      const cl = checks.cLookup;
      assumptions.push(
        `Table 12.12 has no row for ${cl.row.split(",")[0]} → dynamic factor C = k·e / (1/E₁ + 1/E₂) with k = ${cl.k} (${cl.profileLabel}), E₁ = ${cl.E1} N/mm², E₂ = ${cl.E2} N/mm².`
      );
    }
    // Part 4 — interference / minimum teeth
    const zMin = MIN_TEETH[p.toothProfile];
    if (step2.z1 < zMin) {
      warnings.push(`Interference: z₁ = ${step2.z1} is below the minimum of ${zMin} teeth for a ${PROFILE_LABELS[p.toothProfile]} profile. Use more pinion teeth (a smaller module) or a different profile.`);
    }

    // Wear fails → surface hardness needed for Fw = Fd: K = Fd/(d1·b·Q), σes = √(1.4K / (sin φ (1/E1 + 1/E2))), BHN = (σes + 70)/2.75
    // Suggested hardness (wear not safe, BHN not given, or asked for): first Table 12.16 entry with K ≥ K_required,
    // otherwise from the formula.
    let hardness = null;
    const bhnMissing = !p.pinionMat.bhnGiven || !p.gearMat.bhnGiven;
    if (!checks.wearSafe || bhnMissing || p.askHardness) {
      const kReq = checks.kReq;
      const tableEntry = TABLE_12_16.find((r) => r.K >= kReq) || null;
      const compliance = 1 / p.pinionMat.E + 1 / p.gearMat.E;
      const sigmaEsReq = Math.sqrt((1.4 * kReq) / (Math.sin((checks.phiDeg * Math.PI) / 180) * compliance));
      hardness = {
        kReq, tableEntry, sigmaEsReq, bhnReq: Math.ceil((sigmaEsReq + 70) / 2.75), asked: p.askHardness,
        text: tableEntry
          ? `K ≥ ${kReq.toFixed(5)} → choose K = ${tableEntry.K} (Table 12.16) → pinion BHN ${tableEntry.bhnPinion}, gear BHN ${tableEntry.bhnGear}`
          : `K ≥ ${kReq.toFixed(4)} MPa → σes = √(1.4K / (sin ${checks.phiDeg}° (1/E₁ + 1/E₂))) = ${sigmaEsReq.toFixed(1)} MPa → BHN ≥ (σes + 70)/2.75 = ${Math.ceil((sigmaEsReq + 70) / 2.75)} (formula; Table 12.16 not loaded)`,
      };
    }

    let verdictText;
    if (checks.allSafe) {
      verdictText = "The gears are safe under static, dynamic and wear loading.";
    } else if (checks.staticSafe && checks.dynamicSafe && !checks.wearSafe && hardness) {
      verdictText = hardness.tableEntry
        ? `The gears are safe in static and dynamic loading but NOT SAFE in wear. Recommended action: increase the hardness to pinion BHN ${hardness.tableEntry.bhnPinion} / gear BHN ${hardness.tableEntry.bhnGear} (Table 12.16, K = ${hardness.tableEntry.K}).`
        : `The gears are safe in static and dynamic loading but NOT SAFE in wear. Recommended action: surface-harden the gears to at least ${hardness.bhnReq} BHN (K = Fd / (d₁·b·Q) = ${hardness.kReq.toFixed(4)} MPa → σes = ${hardness.sigmaEsReq.toFixed(1)} MPa).`;
    } else if (nextSafeModule) {
      verdictText = `The gears are NOT SAFE under all loading conditions. Recommended action: Increase the standard module to m = ${nextSafeModule} mm.`;
    } else {
      verdictText = "The gears are NOT SAFE. Recommended action: Increase module above 50 mm or upgrade gear material / surface hardness (BHN).";
    }

    const toothProfileLabel = { "full_14.5": "14½° Full-Depth Involute", full_20: "20° Full-Depth Involute", stub_20: "20° Stub Involute" }[p.toothProfile];
    const dutyKey = p.hoursPerDay <= 3 ? "intermittent" : p.hoursPerDay <= 10 ? "normal" : "continuous";

    const result = {
      understood: parsed.understood,
      step1_given: parsed.givenItems,
      step2_velocityRatio: step2,
      step3_weakest: {
        toothProfileLabel,
        lewisPinion: setup.lewisPinion,
        lewisGear: setup.lewisGear,
        pinionMat: p.pinionMat,
        gearMat: p.gearMat,
        pinionStrength: setup.pinionStrength,
        gearStrength: setup.gearStrength,
        weakerMember: setup.weakerMember,
        governingMat: setup.governingMat,
        governingLewis: setup.governingLewis,
        assumeM1,
      },
      step4_assumptions: {
        cs: service.cs,
        serviceBucket: service.bucket,
        loadLabel: TABLE_12_8_SERVICE_FACTOR[p.loadType].label,
        loadAssumed: p.loadAssumed,
        dutyAssumed: p.dutyAssumed,
        faceWidthFactor: p.faceWidthFactor,
        qualityDesc: checks.cvSel.desc,
        csText: service.text,
        cvText: checks.cvSel.text,
        extraAssumptions: assumptions,
      },
      step5_moduleCalc: step5,
      checks,
      step9_conclusion: {
        allSafe: checks.allSafe,
        nextSafeModule,
        verdictText,
        warnings,
        hardness,
      },
      extracted: {
        powerKw: p.powerKw,
        n1: p.pinionRpm,
        n2: p.gearRpm,
        i: step2.i,
        a: p.centerDistance,
        profile: p.toothProfile,
        sigmaD1: p.pinionMat.sigmaD,
        sigmaD2: p.gearMat.sigmaD,
        bhn1: p.pinionMat.bhn,
        bhn2: p.gearMat.bhn,
        pinionMaterial: p.pinionMat.name,
        gearMaterial: p.gearMat.name,
        hoursPerDay: p.hoursPerDay,
        duty: dutyKey,
        loadType: p.loadType,
        loadAssumed: p.loadAssumed,
        cs: service.cs,
        z1Given: p.z1Given,
        z1: step2.z1,
        z2: step2.z2,
        d1: checks.d1,
        d2: checks.d2,
        v: checks.v,
        m: checks.moduleMm,
        b: checks.b,
        e: checks.e,
        C: checks.C,
        weaker: setup.weakerMember,
        weakerAtM1: assumeM1 ? assumeM1.weakerMember : null,
        y1AtM1: assumeM1 ? assumeM1.y1 : null,
        y2AtM1: assumeM1 ? assumeM1.y2 : null,
        mCalc: step5.mPrelim,
        ft: checks.ft,
        cv: checks.cv,
        cvEq: checks.cvSel.eq,
        y1: setup.lewisPinion.y,
        y2: setup.lewisGear.y,
        sigmaInduced: checks.sigmaDInduced,
        staticSafe: checks.staticSafe,
        fd: checks.fd,
        fs: checks.fs,
        dynamicSafe: checks.dynamicSafe,
        Q: checks.Q,
        kReq: checks.kReq,
        K: checks.K,
        wearSafe: checks.wearSafe,
      },
    };
    result.steps = buildSolutionSteps(result);
    return result;
  }

  // =========================================================================
  // SOLUTION BLOCKS: each step as typed display blocks (calc, choice, table, interp,
  // compare, note, selected). Every number is read from the solved result above.
  // Math strings are LaTeX; relations are written with spaces (" = ", " \\ge ") so the
  // renderer can align them on the relation sign.
  // =========================================================================
  function buildSolutionSteps(res) {
    const s1 = res.step1_given;
    const s2 = res.step2_velocityRatio;
    const s3 = res.step3_weakest;
    const s4 = res.step4_assumptions;
    const s5 = res.step5_moduleCalc;
    const c = res.checks;
    const s9 = res.step9_conclusion;
    const centre = s2.mode === "centre";
    const [A, B] = LEWIS_COEFF[res.extracted.profile] || LEWIS_COEFF.full_20;
    const fx = (x, d) => Number(x).toFixed(d);
    const y5 = (y) => num(y, 5);
    const m = s5.selectedModule;
    const k = s4.faceWidthFactor;
    const E1 = s3.pinionMat.E;
    const E2 = s3.gearMat.E;
    const lower = (s) => String(s).toLowerCase();

    const calc = (o) => ({
      type: "calc", find: o.find, symbol: o.symbol || null, formula: o.formula, substitution: o.substitution || null,
      work: o.work || [], result: o.result, unit: o.unit || null, ref: o.ref || null, tag: o.tag || null, tagNote: o.tagNote || null,
    });
    const note = (tone, text) => ({ type: "note", tone, text });
    const choice = (title, condition, decision, ref) => ({ type: "choice", title, condition, decision, ref: ref || null });
    const table = (title, columns, rows, highlightRow) => ({ type: "table", title, columns, rows, highlightRow: highlightRow == null ? null : highlightRow });
    const selected = (label, value, sub, tone) => ({ type: "selected", label, value, sub: sub || null, tone: tone || "ok" });
    const compare = (label, left, op, right, ok, msgOk, msgBad) => ({
      type: "compare", label, left, op, right, verdict: ok ? "safe" : "unsafe", message: ok ? msgOk : msgBad,
    });
    const status = (ok, yes, no) => ({ ok, text: ok ? yes : no });

    // Cv: the rule that picks the equation, then the equation itself (Eq. 12.6(a)–(e), p. 205)
    function cvBlocks(sel, v) {
      const vS = num(v, 2);
      const mt = /^([\d.]+) \/ \(([\d.]+) \+ (√?)v\)$/.exec(CV_EQUATIONS[sel.key].formula);
      const vt = mt[3] ? "\\sqrt{v}" : "v";
      const vs = mt[3] ? `\\sqrt{${vS}}` : vS;
      let cond;
      if (sel.key === "e") cond = "Non-metallic gears";
      else if (/^stated/.test(sel.reason)) cond = `Stated: ${lower(sel.label)} (${sel.range}), v = ${vS} m/s`;
      else cond = `${sel.reason.replace("v", `v = ${vS}`)} m/s`;
      const out = [
        choice("Velocity factor selection", cond, `${sel.label} · Eq. ${sel.eq}`, "p. 205"),
        calc({
          find: "Velocity factor", symbol: "C_v",
          formula: `C_v = \\dfrac{${mt[1]}}{${mt[2]} + ${vt}}`,
          substitution: `C_v = \\dfrac{${mt[1]}}{${mt[2]} + ${vs}}`,
          result: `C_v = ${fx(sel.cv, 4)}`, ref: `Eq. ${sel.eq}, p. 205`,
        }),
      ];
      if (sel.note) out.push(note("warning", sel.note));
      return out;
    }

    const yCalc = (idx, who, z, y) => calc({
      find: `Lewis form factor, ${who}`, symbol: `y_${idx}`,
      formula: `y_${idx} = ${A} - \\dfrac{${B}}{z_${idx}}`,
      substitution: `y_${idx} = ${A} - \\dfrac{${B}}{${num(z)}}`,
      result: `y_${idx} = ${y5(y)}`, ref: s3.toothProfileLabel,
    });
    const strengthTable = (title, z1, z2, y1, y2, s1y, s2y, weaker, d) => table(
      title,
      ["", "z", "σd (MPa)", "y", "σd·y (MPa)"],
      [
        ["Pinion", num(z1), String(s3.pinionMat.sigmaD), y5(y1), fx(s1y, d)],
        ["Gear", num(z2), String(s3.gearMat.sigmaD), y5(y2), fx(s2y, d)],
      ],
      weaker === "Pinion" ? 0 : 1
    );

    const steps = [];
    const titles = centre
      ? {
          2: "Velocity Ratio, Diameters and Teeth",
          3: "Identify the Weakest Member (σd·y)",
          5: "Module Calculation (Lewis Equation)",
          6: "Check for Static Loading",
          7: "Check for Dynamic Loading (Eq. 12.12a, p. 207)",
          8: "Check for Wear Loading (based on pinion values)",
        }
      : {
          2: "Velocity Ratio and Number of Teeth on Gear",
          3: "Identify the Weakest Member (using σd × y)",
          5: "Module Calculation based on Static Strength (Lewis Equation)",
          6: `Check for Static Loading (with m = ${m} mm)`,
          7: "Check for Dynamic Loading (Buckingham’s Equation)",
          8: "Check for Wear Loading",
        };

    // ---------------- Step 1 · Given Data ----------------
    const tagKey = { Given: "given", Derived: "derived", Assumed: "assumed" };
    steps.push({
      number: 1, title: "Given Data", refs: ["Extracted from question"], visual: "before",
      blocks: [table(null, ["Quantity", "Value", "Source"], s1.map((g) => [g.label, g.value, { tag: tagKey[g.tag] || lower(g.tag) }]))],
    });

    // ---------------- Step 2 ----------------
    const b2 = [];
    if (!centre) {
      b2.push(calc({
        find: "Velocity ratio", symbol: "i",
        formula: "i = \\dfrac{n_1}{n_2} = \\dfrac{z_2}{z_1}",
        substitution: `i = \\dfrac{${s2.n1}}{${num(s2.n2, 2)}}`,
        result: `i = ${fx(s2.i, 3)}`,
      }));
      b2.push(calc({
        find: "Number of teeth on the gear", symbol: "z_2",
        formula: "z_2 = i\\,z_1", substitution: `z_2 = ${fx(s2.i, 3)} \\times ${s2.z1}`,
        result: `z_2 = ${s2.z2}`, unit: "teeth",
      }));
      if (s2.consistencyNote) b2.push(note(/NOT/.test(s2.consistencyNote) ? "warning" : "info", s2.consistencyNote));
    } else {
      const i = s2.i;
      if (s2.n2Given) {
        b2.push(calc({
          find: "Velocity ratio", symbol: "i",
          formula: "i = \\dfrac{n_1}{n_2}",
          substitution: `i = \\dfrac{${s2.n1}}{${num(s2.n2, 2)}}`,
          result: `i = ${num(i)}`,
        }));
      } else {
        b2.push(calc({
          find: "Gear speed", symbol: "n_2",
          formula: "n_2 = \\dfrac{n_1}{i}", substitution: `n_2 = \\dfrac{${s2.n1}}{${num(i)}}`,
          result: `n_2 = ${num(s2.n2, 2)}`, unit: "rpm",
        }));
      }
      b2.push(note("info", `i = n₁/n₂ = d₂/d₁ = z₂/z₁ = ${num(i)}, so d₂ = ${num(i)}·d₁ and z₂ = ${num(i)}·z₁.`));
      b2.push(calc({
        find: "Pinion pitch diameter (from the centre distance)", symbol: "d_1",
        formula: "d_1 = \\dfrac{2\\,C_d}{1 + i}",
        substitution: `d_1 = \\dfrac{2 \\times ${num(s2.a)}}{1 + ${num(i)}}`,
        work: [`d_1 = \\dfrac{${num(2 * s2.a)}}{${num(1 + i)}}`],
        result: `d_1 = ${num(s2.d1Known)}`, unit: "mm",
      }));
      b2.push(calc({
        find: "Gear pitch diameter", symbol: "d_2",
        formula: "d_2 = i\\,d_1", substitution: `d_2 = ${num(i)} \\times ${num(s2.d1Known)}`,
        result: `d_2 = ${num(s2.d2Known)}`, unit: "mm",
      }));
      b2.push(note("info", "(d₁ + d₂)/2 = Cd fixes both pitch diameters; z₁ = d₁/m and z₂ = d₂/m follow once m is chosen in Step 5."));
    }
    steps.push({ number: 2, title: titles[2], refs: ["Kinematics"], blocks: b2 });

    // ---------------- Step 3 · Weakest member ----------------
    const b3 = [];
    if (!centre) {
      b3.push(yCalc(1, "pinion", s2.z1, s3.lewisPinion.y));
      b3.push(yCalc(2, "gear", s2.z2, s3.lewisGear.y));
      b3.push(strengthTable("Strength factor σd·y", s2.z1, s2.z2, s3.lewisPinion.y, s3.lewisGear.y, s3.pinionStrength, s3.gearStrength, s3.weakerMember, 3));
      const [lo, hi] = s3.weakerMember === "Pinion" ? [s3.pinionStrength, s3.gearStrength] : [s3.gearStrength, s3.pinionStrength];
      b3.push(selected("Design is based on the weaker member", s3.weakerMember, `σd·y = ${fx(lo, 3)} ≤ ${fx(hi, 3)} · governing σd = ${s3.governingMat.sigmaD} MPa`));
    } else {
      const m1 = s3.assumeM1;
      b3.push(note("assumption", `Assume m = 1 only to find y: z₁ = d₁/m = ${num(m1.z1)}, z₂ = d₂/m = ${num(m1.z2)}.`));
      b3.push(yCalc(1, "pinion (m = 1)", m1.z1, m1.y1));
      b3.push(yCalc(2, "gear (m = 1)", m1.z2, m1.y2));
      b3.push(strengthTable("Strength factor σd·y (m = 1)", m1.z1, m1.z2, m1.y1, m1.y2, m1.s1y, m1.s2y, m1.weakerMember, 3));
      b3.push(selected(
        "Design is based on the weaker member", m1.weakerMember,
        m1.weakerMember === "Pinion"
          ? `σd₁·y₁ = ${fx(m1.s1y, 3)} is less than σd₂·y₂ = ${fx(m1.s2y, 3)}`
          : `σd₂·y₂ = ${fx(m1.s2y, 3)} is less than σd₁·y₁ = ${fx(m1.s1y, 3)}`
      ));
    }
    steps.push({ number: 3, title: titles[3], refs: [s3.toothProfileLabel, "Eq. 12.5(a)"], blocks: b3 });

    // ---------------- Step 4 · Assumptions ----------------
    const csTag = s4.serviceBucket === "given" ? "given" : /default/.test(s4.csText) ? "assumed" : "table";
    const csBasis = (/\((.*)\)$/.exec(s4.csText) || [null, s4.csText])[1];
    const faceAssumed = s4.extraAssumptions.some((a) => /^Face width b not specified/.test(a));
    const cFormula = c.cLookup.method === "formula";
    const rows4 = [
      ["Service factor", `Cₛ = ${s4.cs}`, csBasis, { tag: csTag }],
      ["Face width", `b = ${k}m`, "Eq. 12.5(f), p. 205: 9.5m ≤ b ≤ 12.5m", { tag: faceAssumed ? "assumed" : "given" }],
      ["Velocity factor", "Eq. 12.6(a)–(e)", "Chosen from v, p. 205", { tag: "table" }],
      ["Tooth error e", "Class II, carefully cut", "Table 12.13, p. 237", { tag: "table" }],
      ["Dynamic factor C", cFormula ? "C = k·e / (1/E₁ + 1/E₂)" : "Table 12.12", cFormula ? "Material pair not in Table 12.12" : "p. 236", { tag: cFormula ? "formula-fallback" : "table" }],
    ];
    if (centre) rows4.push(["Trial module", "m = 1", "Only to find y for the weaker member (Step 3)", { tag: "assumed" }]);
    const b4 = [table("Design assumptions", ["Item", "Value", "Basis", "Source"], rows4)];
    s4.extraAssumptions
      .filter((a) => !/^Face width b not specified/.test(a))
      .forEach((a) => b4.push(note(/^K from formula|Table 12\.12 has no row/.test(a) ? "warning" : "assumption", a)));
    steps.push({ number: 4, title: "Assumptions", refs: ["Design Data Handbook"], blocks: b4 });

    // ---------------- Step 5 · Module ----------------
    const b5 = [];
    if (centre) {
      const d1 = s5.d1Known;
      const wSub = s5.weakerAtM1 === "Pinion" ? "₁" : "₂";
      b5.push(calc({
        find: "Pitch line velocity", symbol: "v",
        formula: "v = \\dfrac{\\pi\\,d_1\\,n_1}{60 \\times 1000}",
        substitution: `v = \\dfrac{\\pi \\times ${num(d1)} \\times ${s2.n1}}{60000}`,
        result: `v = ${fx(s5.vPrelim, 2)}`, unit: "m/s",
      }));
      b5.push(note("info", "d₁ is fixed by the centre distance, so v is known before the module."));
      b5.push(calc({
        find: "Tangential load", symbol: "F_t",
        formula: "F_t = \\dfrac{1000\\,P\\,C_s}{v}",
        substitution: `F_t = \\dfrac{1000 \\times ${s5.powerKw} \\times ${s5.cs}}{${fx(s5.vPrelim, 2)}}`,
        result: `F_t = ${fx(s5.ftPrelim, 2)}`, unit: "N", ref: "Eq. 12.7(a), p. 205",
      }));
      b5.push(...cvBlocks(s5.cvSelPrelim, s5.vPrelim));
      b5.push(calc({
        find: `Module from Lewis equation (b = ${k}m, y = y${wSub} = ${y5(s5.yW)})`, symbol: "m",
        formula: "F_t = \\pi\\,\\sigma_d\\,C_v\\,b\\,y\\,m",
        substitution: `${fx(s5.ftPrelim, 2)} = \\pi \\times ${s5.sigmaW} \\times ${k}m \\times ${y5(s5.yW)} \\times m \\times ${fx(s5.cvSelPrelim.cv, 4)}`,
        work: [`m^2 = ${fx(s5.mSquared, 3)}`],
        result: `m = ${fx(s5.mPrelim, 3)}`, unit: "mm", ref: "Eq. 12.5(a), p. 205",
      }));
      s5.trials.filter((t) => !(t.whole && t.ok)).forEach((t) => {
        b5.push(choice(
          "Standard module trial (Table 12.2, p. 229)",
          `m = ${t.m} mm`,
          t.whole
            ? `z₁ = ${num(d1)}/${t.m} = ${t.z1} ✓, but σd' = ${fx(t.sigmaInduced, 2)} > ${t.sigmaAllow} MPa → next module`
            : `z₁ = ${num(d1)}/${t.m} = ${num(t.z1, 3)}, not a whole number → next module`
        ));
      });
      const whole = isWhole(d1 / m);
      b5.push(selected(
        "Standard module (Table 12.2, p. 229)", `m = ${m} mm`,
        whole ? `z₁ = ${num(d1)} / ${m} = ${s2.z1} ✓ whole number` : `z₁ rounded to ${s2.z1} (d₁/m = ${num(d1 / m, 3)})`,
        whole ? "ok" : "bad"
      ));
      b5.push(table(
        "Final dimensions",
        ["m", "b", "d₁", "d₂", "z₁", "z₂"],
        [[`${m} mm`, `${num(c.b)} mm`, `${num(c.d1)} mm`, `${num(c.d2)} mm`, String(s2.z1), String(s2.z2)]]
      ));
      b5.push(strengthTable(
        "Recalculate y₁ and y₂ (m = 1 was assumed)", s2.z1, s2.z2,
        s3.lewisPinion.y, s3.lewisGear.y, s3.pinionStrength, s3.gearStrength, s3.weakerMember, 2
      ));
      b5.push(note("info", s5.weakerChanged
        ? `The weaker member changes to the ${lower(s3.weakerMember)}; the checks continue with the ${lower(s3.weakerMember)}.`
        : `The ${lower(s3.weakerMember)} is still the weaker member.`));
      b5.push(note("info", "v depends on d₁, which is fixed by the centre distance, so Cv does not change with m."));
    } else {
      const yG = s3.governingLewis.y;
      b5.push(calc({
        find: "Pitch line velocity (in terms of m)", symbol: "v",
        formula: "v = \\dfrac{\\pi\\,d_1\\,n_1}{60000} = \\dfrac{\\pi\\,m\\,z_1\\,n_1}{60000}",
        substitution: `v = \\dfrac{\\pi \\times m \\times ${s2.z1} \\times ${s2.n1}}{60000}`,
        result: `v = ${fx(s5.vCoeff, 4)}\\,m`,
      }));
      b5.push(note("info", "With m in mm, v is in m/s."));
      b5.push(calc({
        find: "Tangential load (in terms of v)", symbol: "F_t",
        formula: "F_t = \\dfrac{1000\\,P\\,C_s}{v}",
        substitution: `F_t = \\dfrac{1000 \\times ${s5.powerKw} \\times ${s5.cs}}{v}`,
        result: `F_t = \\dfrac{${num(s5.ftNumerator, 1)}}{v}`, unit: "N", ref: "Eq. 12.7(a), p. 205",
      }));
      b5.push(calc({
        find: `Module from Lewis equation (b = ${k}m, y = ${y5(yG)}, ${lower(s3.weakerMember)})`, symbol: "m",
        formula: "F_t = \\pi\\,\\sigma_d\\,C_v\\,b\\,y\\,m",
        substitution: `\\dfrac{${num(s5.ftNumerator, 1)}}{${fx(s5.vCoeff, 4)}\\,m} = \\pi \\times ${s3.governingMat.sigmaD} \\times C_v \\times ${k}m \\times ${y5(yG)} \\times m`,
        result: `m = ${fx(s5.mPrelim, 3)}`, unit: "mm", ref: "Eq. 12.5(a), p. 205",
      }));
      b5.push(note("info", "Cv depends on v, and v depends on m, so the Lewis equation is solved for m by trial."));
      b5.push(calc({
        find: "Pitch line velocity at this module", symbol: "v",
        formula: `v = ${fx(s5.vCoeff, 4)}\\,m`, substitution: `v = ${fx(s5.vCoeff, 4)} \\times ${fx(s5.mPrelim, 3)}`,
        result: `v = ${fx(s5.vPrelim, 2)}`, unit: "m/s",
      }));
      b5.push(...cvBlocks(s5.cvSelPrelim, s5.vPrelim));
      b5.push(selected("Standard module (Table 12.2, p. 229)", `m = ${m} mm`, `Next standard module ≥ ${fx(s5.mPrelim, 3)} mm`));
    }
    steps.push({ number: 5, title: titles[5], refs: ["Eq. 12.5(a)", "Eq. 12.7(a)", "Eq. 12.6", "Table 12.2"], blocks: b5 });

    // ---------------- Step 6 · Static check ----------------
    const yFin = s3.governingLewis.y;
    const sigFin = s3.governingMat.sigmaD;
    const wIdx = s3.weakerMember === "Pinion" ? 1 : 2;
    const wFin = wIdx === 1 ? "₁" : "₂";
    const b6 = [];
    if (!centre) {
      b6.push(table(`Dimensions with m = ${m} mm`, [`b = ${k}m`, "d₁ = m·z₁", "d₂ = m·z₂"], [[`${num(c.b)} mm`, `${num(c.d1)} mm`, `${num(c.d2)} mm`]]));
      b6.push(calc({
        find: "Pitch line velocity", symbol: "v",
        formula: "v = \\dfrac{\\pi\\,d_1\\,n_1}{60000}",
        substitution: `v = \\dfrac{\\pi \\times ${num(c.d1)} \\times ${s2.n1}}{60000}`,
        result: `v = ${fx(c.v, 2)}`, unit: "m/s",
      }));
      b6.push(calc({
        find: "Tangential load", symbol: "F_t",
        formula: "F_t = \\dfrac{1000\\,P\\,C_s}{v}",
        substitution: `F_t = \\dfrac{1000 \\times ${s5.powerKw} \\times ${s5.cs}}{${fx(c.v, 2)}}`,
        result: `F_t = ${fx(c.ft, 2)}`, unit: "N", ref: "Eq. 12.7(a), p. 205",
      }));
      b6.push(...cvBlocks(c.cvSel, c.v));
    }
    b6.push(calc({
      find: "Induced bending stress", symbol: "\\sigma_d'",
      formula: `\\sigma_d' = \\dfrac{F_t}{\\pi\\,C_v\\,b\\,y_${wIdx}\\,m}`,
      substitution: `\\sigma_d' = \\dfrac{${fx(c.ft, 2)}}{\\pi \\times ${fx(c.cv, 4)} \\times ${num(c.b)} \\times ${y5(yFin)} \\times ${m}}`,
      result: `\\sigma_d' = ${fx(c.sigmaDInduced, 2)}`, unit: "MPa", ref: "Eq. 12.5(a), p. 205",
    }));
    if (centre) b6.push(note("info", `Fₜ = ${fx(c.ft, 2)} N and Cv = ${fx(c.cv, 4)} are the same as in Step 5, because v is fixed by d₁.`));
    b6.push(compare(
      "Static check",
      { name: "σd' (induced)", value: fx(c.sigmaDInduced, 2), unit: "MPa" },
      c.staticSafe ? "≤" : ">",
      { name: `σd${wFin} (allowable)`, value: String(sigFin), unit: "MPa" },
      c.staticSafe, "Condition satisfied: the gears are safe in static loading.", "Not satisfied: the gears are NOT safe in static loading."
    ));
    steps.push({ number: 6, title: titles[6], refs: ["Eq. 12.5(a)"], status: status(c.staticSafe, "Condition Satisfied", "Not Satisfied"), blocks: b6 });

    // ---------------- Step 7 · Dynamic check ----------------
    const el = c.errorLookup;
    const cl = c.cLookup;
    const k3 = num(c.kv / c.v, 2);
    const eTxt = num(el.e, 4);
    const vS = fx(c.v, 2);
    const ftS = fx(c.ft, 2);
    const cS = fx(c.C, 2);
    const cbFt = c.cb + c.ft;
    const b7 = [table("Known values", ["K₃", "v (m/s)", "Fₜ (N)", "b (mm)"], [[k3, vS, ftS, num(c.b)]])];
    if (el.interpolated) {
      b7.push({
        type: "interp", source: `Table ${el.table}, ${el.gearClass} carefully cut gears, p. ${el.page}`, x: "m (mm)", y: "e (mm)",
        rows: [[String(el.m1), num(el.e1Row)], [String(el.module), "?"], [String(el.m2), num(el.e2Row)]],
        working: [
          "e = e_1 + (e_2 - e_1)\\,\\dfrac{m - m_1}{m_2 - m_1}",
          `e = ${num(el.e1Row)} + (${num(el.e2Row)} - ${num(el.e1Row)})\\,\\dfrac{${el.module} - ${el.m1}}{${el.m2} - ${el.m1}}`,
        ],
        result: `e = ${eTxt}`, unit: "mm",
      });
    } else {
      b7.push(table(`Tooth error e from Table ${el.table} (p. ${el.page}), ${el.gearClass} carefully cut gears`, ["m (mm)", "e (mm)"], [[String(el.m1), eTxt]], 0));
    }
    if (el.note) b7.push(note("info", el.note));
    if (cl.method === "formula") {
      b7.push(calc({
        find: "Dynamic factor", symbol: "C",
        formula: "C = \\dfrac{k\\,e}{\\dfrac{1}{E_1} + \\dfrac{1}{E_2}}",
        substitution: `C = \\dfrac{${cl.k} \\times ${eTxt}}{\\dfrac{1}{${cl.E1}} + \\dfrac{1}{${cl.E2}}}`,
        result: `C = ${cS}`, unit: "N/mm", tag: "formula-fallback", tagNote: `${cl.row} is not in Table 12.12`,
      }));
      b7.push(note("warning", `${cl.row} is not in Table ${cl.table} (p. ${cl.page}), so C was found from the formula.`));
    } else if (cl.interpolated) {
      const slope = (cl.C2 - cl.C1) / (cl.e2 - cl.e1);
      const de = cl.e - cl.e1;
      b7.push({
        type: "interp", source: `Table ${cl.table}, ${cl.row}, p. ${cl.page}`, x: "e (mm)", y: "C (N/mm)",
        rows: [[num(cl.e1), num(cl.C1, 2)], [eTxt, "?"], [num(cl.e2), num(cl.C2, 2)]],
        working: [
          `\\dfrac{${num(cl.C2, 2)} - ${num(cl.C1, 2)}}{${num(cl.e2)} - ${num(cl.e1)}} = \\dfrac{C - ${num(cl.C1, 2)}}{${eTxt} - ${num(cl.e1)}}`,
          `${num(slope, 2)} = \\dfrac{C - ${num(cl.C1, 2)}}{${num(de, 5)}}`,
          `C = ${num(cl.C1, 2)} + ${(slope * de).toFixed(2)}`,
        ],
        result: `C = ${cS}`, unit: "N/mm",
      });
    } else {
      b7.push(table(`Dynamic factor C from Table ${cl.table} (p. ${cl.page}), ${cl.row}`, ["e (mm)", "C (N/mm)"], [[num(cl.e1), num(cl.C1, 2)]], 0));
      b7.push(note("info", `e = ${eTxt} is a column of the table, so C is read directly.`));
    }
    b7.push(calc({
      find: "Dynamic load (Buckingham)", symbol: "F_d",
      formula: "F_d = F_t + \\dfrac{K_3\\,v\\,(C\\,b + F_t)}{K_3\\,v + \\sqrt{C\\,b + F_t}}",
      substitution: `F_d = ${ftS} + \\dfrac{(${k3} \\times ${vS})(${cS} \\times ${num(c.b)} + ${ftS})}{(${k3} \\times ${vS}) + \\sqrt{${cS} \\times ${num(c.b)} + ${ftS}}}`,
      work: [
        `F_d = ${ftS} + \\dfrac{${c.kv.toFixed(2)} \\times ${cbFt.toFixed(2)}}{${c.kv.toFixed(2)} + ${Math.sqrt(cbFt).toFixed(2)}}`,
        `F_d = ${ftS} + ${(c.fd - c.ft).toFixed(2)}`,
      ],
      result: `F_d = ${fx(c.fd, 2)}`, unit: "N", ref: "Eq. 12.12(a), p. 207",
    }));
    b7.push(calc({
      find: "Beam strength", symbol: "F_s",
      formula: "F_s = \\sigma_d\\,b\\,\\pi\\,y\\,m",
      substitution: `F_s = ${sigFin} \\times ${num(c.b)} \\times \\pi \\times ${y5(yFin)} \\times ${m}`,
      result: `F_s = ${fx(c.fs, 2)}`, unit: "N", ref: "Eq. 12.16, p. 208",
    }));
    b7.push(compare(
      "Dynamic check",
      { name: "Fs (beam strength)", value: fx(c.fs, 2), unit: "N" },
      c.dynamicSafe ? "≥" : "<",
      { name: "Fd (dynamic load)", value: fx(c.fd, 2), unit: "N" },
      c.dynamicSafe, "Satisfied: the gears are safe in dynamic loading.", "Not satisfied: the gears are NOT safe in dynamic loading."
    ));
    steps.push({ number: 7, title: titles[7], refs: ["Eq. 12.12(a)", "Table 12.13", "Table 12.12", "Eq. 12.16"], status: status(c.dynamicSafe, "SAFE", "NOT SAFE"), blocks: b7 });

    // ---------------- Step 8 · Wear check ----------------
    const b8 = [];
    b8.push(calc({
      find: "Ratio factor", symbol: "Q",
      formula: "Q = \\dfrac{2\\,z_2}{z_1 + z_2}",
      substitution: `Q = \\dfrac{2 \\times ${s2.z2}}{${s2.z1} + ${s2.z2}}`,
      result: `Q = ${num(c.Q, 4)}`,
    }));
    b8.push(calc({
      find: "Required load-stress factor (from Fw ≥ Fd)", symbol: "K_{\\mathrm{req}}",
      formula: "K_{\\mathrm{req}} = \\dfrac{F_d}{d_1\\,b\\,Q}",
      substitution: `K_{\\mathrm{req}} = \\dfrac{${fx(c.fd, 2)}}{${num(c.d1)} \\times ${num(c.b)} \\times ${num(c.Q, 4)}}`,
      result: `K_{\\mathrm{req}} = ${fx(c.kReq, 4)}`, unit: "MPa",
    }));
    if (c.kSource === "table") {
      b8.push(table("Load-stress factor K from Table 12.16", ["BHN pinion", "BHN gear", "K (MPa)"], [[String(c.kEntry.bhnPinion), String(c.kEntry.bhnGear), String(c.K)]], 0));
    } else {
      const fb = { tag: "formula-fallback", tagNote: "K from formula, Table 12.16 not loaded" };
      b8.push(calc({
        find: `Surface endurance limit (softer member: ${lower(c.softerMember)}, BHN ${c.bhnEff})`, symbol: "\\sigma_{es}",
        formula: "\\sigma_{es} = 2.75\\,\\mathrm{BHN} - 70",
        substitution: `\\sigma_{es} = 2.75 \\times ${c.bhnEff} - 70`,
        result: `\\sigma_{es} = ${num(c.sigmaEs, 2)}`, unit: "MPa", ...fb,
      }));
      if (Math.abs(2.75 * c.bhnEff - 70 - c.sigmaEs) > 1e-9) b8.push(note("assumption", `σes is limited to a minimum of ${num(c.sigmaEs, 2)} MPa.`));
      b8.push(calc({
        find: "Load-stress factor", symbol: "K",
        formula: "K = \\dfrac{\\sigma_{es}^2\\,\\sin\\phi}{1.4}\\left(\\dfrac{1}{E_1} + \\dfrac{1}{E_2}\\right)",
        substitution: `K = \\dfrac{${num(c.sigmaEs, 2)}^2 \\times \\sin ${c.phiDeg}^\\circ}{1.4}\\left(\\dfrac{1}{${E1}} + \\dfrac{1}{${E2}}\\right)`,
        result: `K = ${fx(c.K, 4)}`, unit: "MPa", ...fb,
      }));
    }
    b8.push(calc({
      find: "Wear load capacity", symbol: "F_w",
      formula: "F_w = d_1\\,b\\,Q\\,K",
      substitution: `F_w = ${num(c.d1)} \\times ${num(c.b)} \\times ${num(c.Q, 4)} \\times ${fx(c.K, 4)}`,
      result: `F_w = ${fx(c.fw, 2)}`, unit: "N", ref: "Eq. 12.15(a)",
    }));
    b8.push(compare(
      "Wear check",
      { name: "K (available)", value: fx(c.K, 4), unit: "MPa" },
      c.wearSafe ? "≥" : "<",
      { name: "K (required)", value: fx(c.kReq, 4), unit: "MPa" },
      c.wearSafe, "Safe in wear (Fw ≥ Fd).", "NOT SAFE in wear: increase the hardness."
    ));
    if (c.kSource !== "table") b8.push(note("warning", "Table 12.16 is not loaded, so K was found from the formula."));
    const h = s9.hardness;
    if (h) {
      if (h.tableEntry) {
        b8.push(selected("Suggested hardness (Table 12.16)", `Pinion BHN ${h.tableEntry.bhnPinion} / Gear BHN ${h.tableEntry.bhnGear}`, `K = ${h.tableEntry.K} ≥ K_req = ${fx(h.kReq, 4)} MPa`));
      } else {
        b8.push(calc({
          find: c.wearSafe ? "Minimum hardness for Fw = Fd" : "Suggested hardness", symbol: "\\mathrm{BHN}",
          formula: "\\sigma_{es} = \\sqrt{\\dfrac{1.4\\,K_{\\mathrm{req}}}{\\sin\\phi\\left(\\dfrac{1}{E_1} + \\dfrac{1}{E_2}\\right)}}",
          substitution: `\\sigma_{es} = \\sqrt{\\dfrac{1.4 \\times ${fx(h.kReq, 4)}}{\\sin ${c.phiDeg}^\\circ\\left(\\dfrac{1}{${E1}} + \\dfrac{1}{${E2}}\\right)}}`,
          work: [
            `\\sigma_{es} = ${fx(h.sigmaEsReq, 1)}\\,\\mathrm{MPa}`,
            "\\mathrm{BHN} \\ge \\dfrac{\\sigma_{es} + 70}{2.75}",
            `\\mathrm{BHN} \\ge \\dfrac{${fx(h.sigmaEsReq, 1)} + 70}{2.75}`,
            `\\mathrm{BHN} \\ge ${fx((h.sigmaEsReq + 70) / 2.75, 2)}`,
          ],
          result: `\\mathrm{BHN} \\ge ${h.bhnReq}`, tag: "formula-fallback", tagNote: "Table 12.16 not loaded",
        }));
        b8.push(selected("Suggested surface hardness", `BHN ≥ ${h.bhnReq}`, "Rounded up to the next whole BHN", c.wearSafe ? "ok" : "bad"));
      }
    }
    steps.push({ number: 8, title: titles[8], refs: ["Eq. 12.15(a)", "Table 12.16"], status: status(c.wearSafe, "SAFE", "NOT SAFE"), blocks: b8 });

    // ---------------- Step 9 · Conclusion ----------------
    const b9 = [selected("Final verdict", s9.allSafe ? "SAFE" : "NOT SAFE", s9.verdictText, s9.allSafe ? "ok" : "bad")];
    const okTag = (x) => ({ tag: x ? "safe" : "unsafe" });
    b9.push(table("Check summary", ["Check", "Condition", "Values", "Result"], [
      ["Static", "σd' ≤ σd", `${fx(c.sigmaDInduced, 2)} MPa vs ${sigFin} MPa`, okTag(c.staticSafe)],
      ["Dynamic", "Fs ≥ Fd", `${fx(c.fs, 2)} N vs ${fx(c.fd, 2)} N`, okTag(c.dynamicSafe)],
      ["Wear", "Fw ≥ Fd", `${fx(c.fw, 2)} N vs ${fx(c.fd, 2)} N`, okTag(c.wearSafe)],
    ]));
    (s9.warnings || []).forEach((w) => b9.push(note("warning", w)));
    if (centre) {
      const aCheck = (m * (s2.z1 + s2.z2)) / 2;
      const match = Math.abs(aCheck - s2.a) < 1e-6;
      b9.push(calc({
        find: "Centre distance check", symbol: "a",
        formula: "a = \\dfrac{m\\,(z_1 + z_2)}{2}",
        substitution: `a = \\dfrac{${m} \\times (${s2.z1} + ${s2.z2})}{2}`,
        result: `a = ${num(aCheck)}`, unit: "mm",
      }));
      b9.push(note(match ? "info" : "warning", match ? `Equal to the given centre distance of ${num(s2.a)} mm ✓` : `Not equal to the given centre distance of ${num(s2.a)} mm ✗`));
    }
    b9.push(table("Final Recommended Dimensions", ["Quantity", "Value"], [
      ["Module (m)", `${m} mm`],
      ["Teeth (z₁ / z₂)", `${s2.z1} / ${s2.z2}`],
      ["Pitch diameters (d₁ / d₂)", `${num(c.d1)} mm / ${num(c.d2)} mm`],
      ["Face width (b)", `${num(c.b)} mm`],
      ["Centre distance (a)", `${fx(c.centerDistance, 1)} mm`],
      ["Gear speed (n₂)", `${num(s2.n2, 2)} rpm`],
      ["Velocity factor (Cv)", `${fx(c.cv, 4)} (Eq. ${c.cvSel.eq})`],
    ]));
    if (h && (h.asked || !c.wearSafe)) {
      b9.push(selected(
        "Suggested surface hardness",
        h.tableEntry ? `Pinion BHN ${h.tableEntry.bhnPinion} / Gear BHN ${h.tableEntry.bhnGear}` : `BHN ≥ ${h.bhnReq}`,
        h.tableEntry ? `Table 12.16, K = ${h.tableEntry.K}` : `K_req = ${fx(h.kReq, 4)} MPa, σes = ${fx(h.sigmaEsReq, 1)} MPa`,
        c.wearSafe ? "ok" : "bad"
      ));
    }
    steps.push({ number: 9, title: "Final Conclusion", refs: [], visual: "after", status: status(s9.allSafe, "SAFE", "NOT SAFE"), blocks: b9 });

    return steps;
  }

  const api = {
    TABLE_12_7_MATERIALS,
    TABLE_12_8_SERVICE_FACTOR,
    TABLE_12_2_MODULES,
    TABLE_12_16,
    selectVelocityFactor,
    buildSolutionSteps,
    solveQuestionAutonomously,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.ForgeAISpurGearEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
