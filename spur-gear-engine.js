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
  const DEFAULT_QUALITY = "ordinary"; // Standard textbook default: ordinary cut / Class II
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

  function barthVelocityFactor(v, quality) {
    if (quality === "ordinary") {
      return { cv: 3.05 / (3.05 + v), formulaText: "3.05 / (3.05 + v)", desc: "Ordinary cut gears (v ≤ 8 m/s)" };
    }
    if (quality === "carefully_cut") {
      return { cv: 4.58 / (4.58 + v), formulaText: "4.58 / (4.58 + v)", desc: "Carefully cut gears (v ≤ 13 m/s)" };
    }
    return { cv: 6.1 / (6.1 + v), formulaText: "6.10 / (6.10 + v)", desc: "Very accurately cut & ground (6–20 m/s)" };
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

  // Wear: K = (σes² · sin φ / 1.4)(1/E1 + 1/E2), σes = 2.75·BHN − 70 MPa with the BHN of the softer member.
  // Cast iron & steel at 20° uses the direct handbook value (Table 12.16).
  function calculateWearStressFactorK(mat1, mat2, toothProfile) {
    const phiDeg = toothProfile === "full_14.5" ? 14.5 : 20;
    const pairKey = [mat1.category, mat2.category].sort().join("|");
    const softer = mat1.bhn <= mat2.bhn ? "Pinion" : "Gear";
    const bhnEff = Math.min(mat1.bhn, mat2.bhn);
    if (pairKey === "cast_iron|steel" && phiDeg === 20) {
      return { K: 1.35, sigmaEs: 620, bhnEff, softer, phiDeg, direct: true };
    }
    const sigmaEs = Math.max(120, 2.75 * bhnEff - 70);
    const phiRad = (phiDeg * Math.PI) / 180;
    const compliance = 1 / mat1.E + 1 / mat2.E;
    const K = ((sigmaEs * sigmaEs * Math.sin(phiRad)) / 1.4) * compliance;
    return { K, sigmaEs, bhnEff, softer, phiDeg, direct: false };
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
    const barth = barthVelocityFactor(v, quality);
    const ft = (1000 * powerKw * cs) / v;

    // Step 6: Induced stress σd' = Ft / (π * Cv * b * y * m)
    const sigmaDInduced = ft / (Math.PI * barth.cv * b * governingLewisY * moduleMm);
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
    const wearSafe = fw >= fd;

    return {
      moduleMm, b, d1, d2, centerDistance, v, cv: barth.cv, ft,
      sigmaDInduced, staticSafe,
      e, C, errorLookup, cLookup, kv, cb: C * b, fd, fs, dynamicSafe,
      Q, K: wearProps.K, sigmaEs: wearProps.sigmaEs, bhnEff: wearProps.bhnEff, softerMember: wearProps.softer, phiDeg: wearProps.phiDeg, kDirect: wearProps.direct, fw, wearSafe,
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
  // at a new line or at ';'. A period between digits (0.3%, 220.6, 0.20%) never ends a sentence.
  function splitSentences(text) {
    return text
      .split(/\.(?=\s+[A-Z(]|\s*$)|\n+|;/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Where "pinion" / "gear" is named in a sentence. Plural "gears" means both members.
  function memberMentions(s) {
    const out = [];
    const re = /\b(pinion|gear|wheel)(s?)\b(?!\s+(?:ratio|arrangement|pair|drive|train|box|set)\b)/gi;
    let m;
    while ((m = re.exec(s))) {
      const word = m[1].toLowerCase();
      const who = word === "pinion" ? "pinion" : m[2] ? "both" : "gear";
      out.push({ idx: m.index, end: m.index + m[0].length, who });
    }
    return out;
  }

  // Which member a value at s[start, end) belongs to:
  // "… of the pinion" after it → named in the phrase → (materials only) "cast iron gear" → nearest member named before it.
  function memberFor(s, mentions, start, end, isMaterial) {
    const toWho = (w) => (w.toLowerCase() === "pinion" ? "pinion" : "gear");
    const after = s.slice(end, end + 40);
    const fol = after.match(/^\s*(?:of|for|on|in)\s+(?:the\s+)?(?:driving\s+|driven\s+)?(pinion|gear|wheel)\b(?!s)/i);
    if (fol) return toWho(fol[1]);
    const inside = mentions.filter((x) => x.idx >= start && x.end <= end && x.who !== "both");
    if (inside.length) return inside[inside.length - 1].who;
    if (isMaterial) {
      const directly = after.match(/^\s*(?:\([^)]*\)\s*)?(pinion|gear|wheel)\b(?!s|\s+(?:ratio|arrangement|pair|drive|train|box|set)\b)/i);
      if (directly) return toWho(directly[1]);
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
        while ((m = re.exec(lower))) cands.push({ idx: m.index, end: m.index + alias.length, mat, rank: 2 });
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
      }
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

  function parseAndAssumeQuestion(rawText) {
    const text = (rawText || "").trim();
    const lower = text.toLowerCase();
    const sentences = splitSentences(text);
    const givenItems = [];
    const assumptions = [];
    const add = (label, value, tag = "Given") => givenItems.push({ label, value, tag });

    // 1. Power
    const kwMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kW|kw|KW|kilowatts?)\b/);
    const hpMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hp|HP|H\.P\.)/);
    let powerKw;
    if (kwMatch) {
      powerKw = parseFloat(kwMatch[1]);
      add("Maximum Power (P)", `${powerKw} kW`);
    } else if (hpMatch) {
      powerKw = Number((parseFloat(hpMatch[1]) * 0.7457).toFixed(2));
      add("Maximum Power (P)", `${hpMatch[1]} HP (= ${powerKw} kW)`);
    } else {
      powerKw = DEFAULT_POWER_KW;
      add("Maximum Power (P)", `${powerKw} kW`, "Assumed");
      assumptions.push(`Power P not specified → assumed P = ${DEFAULT_POWER_KW} kW.`);
    }

    // 2. Speeds — each rpm value is given to the member its sentence names
    const rpmItems = [];
    for (const s of sentences) {
      const mentions = memberMentions(s);
      const re = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${RPM_UNIT}`, "gi");
      let m;
      while ((m = re.exec(s))) {
        const value = parseFloat(m[1]);
        const lead = s.slice(Math.max(0, m.index - 40), m.index);
        let who;
        if (/(?:reduc\w*\s+(?:the\s+)?speed\s+to|to\s+rotate\s+at|output\s+speed\s+(?:of|is)?|driven\s+(?:shaft\s+)?at)\s*$/i.test(lead)) who = "gear";
        else who = memberFor(s, mentions, m.index, m.index + m[0].length);
        rpmItems.push({ who: who === "both" ? null : who, value });
      }
    }
    let pinionRpm = (rpmItems.find((r) => r.who === "pinion") || {}).value || null;
    let explicitN2 = (rpmItems.find((r) => r.who === "gear") || {}).value || null;
    const looseRpm = rpmItems.filter((r) => !r.who).map((r) => r.value);
    if (!pinionRpm && looseRpm.length) pinionRpm = looseRpm.shift();
    if (!explicitN2) explicitN2 = looseRpm.find((r) => pinionRpm && r < pinionRpm) || null;

    if (pinionRpm) {
      add("Pinion Speed (N₁)", `${pinionRpm} rpm`);
    } else {
      pinionRpm = DEFAULT_PINION_RPM;
      add("Pinion Speed (N₁)", `${pinionRpm} rpm`, "Assumed");
      assumptions.push(`Pinion speed N₁ not specified → assumed N₁ = ${DEFAULT_PINION_RPM} rpm.`);
    }

    let gearRpm = null;
    let gearRatio = null;
    const ratioMatch =
      text.match(/(?:gear|velocity|speed|transmission|reduction)\s*ratio(?:\s*(?:is|of|=|:|as))?\s*(\d+(?:\.\d+)?)(?:\s*:\s*1)?/i) ||
      text.match(/\bi\s*=\s*(\d+(?:\.\d+)?)/);

    if (explicitN2 && explicitN2 > 0 && explicitN2 < pinionRpm) {
      gearRpm = explicitN2;
      gearRatio = Number((pinionRpm / gearRpm).toFixed(3));
      add("Gear Speed (N₂)", `${gearRpm} rpm`);
      add("Velocity Ratio (i = N₁/N₂)", `${gearRatio}`, "Derived");
    } else if (ratioMatch) {
      gearRatio = parseFloat(ratioMatch[1]);
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      add("Velocity Ratio (i)", `${gearRatio} : 1`);
      add("Gear Speed (N₂ = N₁/i)", `${gearRpm} rpm`, "Derived");
    } else {
      gearRatio = DEFAULT_GEAR_RATIO;
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      add("Velocity Ratio (i)", `${gearRatio} : 1`, "Assumed");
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
      add("Centre Distance (a)", `${centerDistance} mm`);
    }

    // 4. Tooth profile (14½° / 20° full depth / 20° stub)
    let toothProfile;
    if (/14\s*(?:½|\.5|[-\s]?1\s*\/\s*2)\s*(?:°|º|-?\s*deg|-?\s*degrees?|\s*involute|\s*full|\s*pressure)/i.test(text)) {
      toothProfile = "full_14.5";
      add("Tooth Profile", PROFILE_LABELS[toothProfile]);
    } else if (/\bstub\b/i.test(text)) {
      toothProfile = "stub_20";
      add("Tooth Profile", PROFILE_LABELS[toothProfile]);
    } else if (/20\s*(?:°|º|deg(?:ree)?s?)?\s*(?:full[\s-]*depth|involute|pressure\s+angle)/i.test(text) || /full[\s-]*depth/i.test(text)) {
      toothProfile = "full_20";
      add("Tooth Profile", PROFILE_LABELS[toothProfile]);
    } else {
      toothProfile = "full_20";
      add("Tooth Profile", PROFILE_LABELS[toothProfile], "Assumed");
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

    if (z1) {
      add("Pinion Teeth (z₁)", `${z1}`);
    } else if (z2 && gearRatio) {
      z1 = Math.max(MIN_TEETH[toothProfile], Math.round(z2 / gearRatio));
      add("Pinion Teeth (z₁ = z₂/i)", `${z1}`, "Derived");
    } else if (centerDistance) {
      add("Pinion Teeth (z₁)", "Not given → z₁ = d₁/m (centre distance given)", "Derived");
    } else {
      z1 = MIN_TEETH[toothProfile];
      add("Pinion Teeth (z₁)", `${z1}`, "Assumed");
      assumptions.push(`Number of teeth on pinion not specified → assumed z₁ = ${z1}, the minimum number of teeth that avoids interference for a ${PROFILE_LABELS[toothProfile]} profile.`);
    }

    if (z2) {
      add("Gear Teeth (z₂)", `${z2}`);
    } else if (z1) {
      z2 = Math.max(z1, Math.round(z1 * gearRatio));
      add("Gear Teeth (z₂ = i·z₁)", `${z2}`, "Derived");
    }

    // 6. Materials, σd and BHN — read from the sentence about each member
    const matItems = [];
    const sigmaItems = [];
    const bhnItems = [];
    const sigmaRe = new RegExp(
      `(?:allowable\\s+(?:static\\s+)?(?:bending\\s+)?stress|safe\\s+(?:static\\s+)?stress|permissible\\s+(?:static\\s+)?stress|σ\\s*d\\s*[12₁₂]?|sigma[_\\s]?d\\s*[12]?)[^0-9]{0,40}?(\\d+(?:\\.\\d+)?)\\s*${STRESS_UNIT}`,
      "gi"
    );
    const bhnRe = /(?:(?:brinell\s+)?hardness(?:\s+number)?\s*(?:of|is|=|:)?\s*(\d{2,3})(?:\s*(?:BHN|HB))?|(\d{2,3})\s*(?:BHN|HB)\b|\bBHN\s*(?:of|is|=|:)?\s*(\d{2,3}))/gi;
    for (const s of sentences) {
      const mentions = memberMentions(s);
      const bothHint = /\bboth\b|\beach\b/i.test(s) ? "both" : null;
      for (const c of findMaterialMentions(s)) {
        matItems.push({ who: memberFor(s, mentions, c.idx, c.end, true) || bothHint, value: c });
      }
      let m;
      sigmaRe.lastIndex = 0;
      while ((m = sigmaRe.exec(s))) {
        sigmaItems.push({ who: memberFor(s, mentions, m.index, m.index + m[0].length) || bothHint, value: parseFloat(m[1]) });
      }
      bhnRe.lastIndex = 0;
      while ((m = bhnRe.exec(s))) {
        bhnItems.push({ who: memberFor(s, mentions, m.index, m.index + m[0].length) || bothHint, value: parseFloat(m[1] || m[2] || m[3]) });
      }
    }
    const matFor = assignToMembers(matItems);
    const sigmaFor = assignToMembers(sigmaItems);
    const bhnFor = assignToMembers(bhnItems);

    function buildMaterial(cand, sigmaGiven, bhnGiven, who, defaultId) {
      const sub = who === "pinion" ? "₁" : "₂";
      const Who = who === "pinion" ? "Pinion" : "Gear";
      const def = getMaterialById(defaultId);
      let mat;
      let source; // where a missing σd / BHN is taken from (null → already explained)
      if (cand && cand.mat) {
        mat = { ...cand.mat };
        source = mat.name;
        add(`${Who} Material`, mat.name);
      } else if (cand && cand.generic) {
        const fb = fallbackTableMaterial(cand.generic.category, cand.generic.pct);
        mat = { id: null, name: cand.generic.name, category: cand.generic.category, E: CATEGORY_E[cand.generic.category], sigmaD: fb.sigmaD, bhn: fb.bhn };
        source = `${fb.name} (closest Table 12.7 entry to ${mat.name})`;
        add(`${Who} Material`, mat.name);
      } else if (sigmaGiven != null) {
        mat = { id: null, name: `${Who} material (not named)`, category: "steel", E: CATEGORY_E.steel, sigmaD: sigmaGiven, bhn: def.bhn };
        source = def.name;
        add(`${Who} Material`, "Not named — treated as steel", "Assumed");
        assumptions.push(`${Who} material not named but σd${sub} is given → treated as steel (E = 206000 N/mm²) for Table 12.12 and the wear factor K.`);
      } else {
        mat = { ...def };
        source = null;
        add(`${Who} Material`, mat.name, "Assumed");
        assumptions.push(`${Who} material not specified → assumed ${mat.name} (σd${sub} = ${mat.sigmaD} MPa, BHN = ${mat.bhn}, Table 12.7).`);
      }
      if (sigmaGiven != null) {
        mat.sigmaD = sigmaGiven;
        add(`${Who} Allowable Stress (σd${sub})`, `${sigmaGiven} MPa`);
      } else {
        add(`${Who} Allowable Stress (σd${sub})`, `${mat.sigmaD} MPa (Table 12.7)`, "Assumed");
        if (source) assumptions.push(`σd${sub} not given → σd${sub} = ${mat.sigmaD} MPa from Table 12.7 for ${source}.`);
      }
      if (bhnGiven != null) {
        mat.bhn = bhnGiven;
        add(`${Who} Hardness (BHN${sub})`, `${bhnGiven} BHN`);
      } else {
        add(`${Who} Hardness (BHN${sub})`, `${mat.bhn} BHN (Table 12.7)`, "Assumed");
        if (source) assumptions.push(`BHN${sub} not given → BHN${sub} = ${mat.bhn} from Table 12.7 for ${source}.`);
      }
      return mat;
    }
    const pinionMat = buildMaterial(matFor.pinion, sigmaFor.pinion, bhnFor.pinion, "pinion", DEFAULT_PINION_MAT_ID);
    const gearMat = buildMaterial(matFor.gear, sigmaFor.gear, bhnFor.gear, "gear", DEFAULT_GEAR_MAT_ID);

    // 7. Face width
    const bMatch = text.match(/b\s*=\s*(\d+(?:\.\d+)?)\s*\*?\s*m\b/i);
    const faceWidthFactor = bMatch ? parseFloat(bMatch[1]) : DEFAULT_FACE_WIDTH_FACTOR;
    if (bMatch) {
      add("Face Width", `b = ${faceWidthFactor}m`);
    } else {
      add("Face Width", `b = ${faceWidthFactor}m`, "Assumed");
      assumptions.push(`Face width b not specified → assumed b = ${DEFAULT_FACE_WIDTH_FACTOR}m (standard proportion, 9.5m ≤ b ≤ 12.5m).`);
    }

    // 8. Load type and service duty → Cs from Table 12.8
    let loadType = null;
    if (/heavy\s*shock/i.test(lower)) loadType = "heavy_shocks";
    else if (/medium\s*shock|moderate\s*shock/i.test(lower)) loadType = "medium_shocks";
    else if (/light\s*shock/i.test(lower)) loadType = "light_shocks";
    else if (/\bsteady|uniform\s+load/i.test(lower)) loadType = "steady";
    const loadAssumed = !loadType;
    if (loadType) {
      add("Load Type", TABLE_12_8_SERVICE_FACTOR[loadType].label);
    } else {
      loadType = DEFAULT_LOAD_TYPE;
      add("Load Type", TABLE_12_8_SERVICE_FACTOR[loadType].label, "Assumed");
      assumptions.push("Load type not specified → assumed Medium shocks (Table 12.8).");
    }

    let hoursPerDay = null;
    let dutyText = null;
    const rangeHrs = text.match(/(\d+(?:\.\d+)?)\s*(?:–|—|-|to)\s*(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr|h)\b/i);
    const singleHrs = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr)\b/i);
    if (/\bcontinuous(?:ly)?\b|\b24\s*(?:hours|hrs|hr|h)\b|round[\s-]the[\s-]clock/i.test(text)) {
      hoursPerDay = 24;
      dutyText = "Continuous (> 10 hrs/day)";
    } else if (rangeHrs) {
      hoursPerDay = parseFloat(rangeHrs[2]);
      dutyText = `${rangeHrs[1]}–${rangeHrs[2]} hrs/day`;
    } else if (/\bintermittent(?:ly)?\b|\boccasional(?:ly)?\b/i.test(text)) {
      hoursPerDay = 3;
      dutyText = "Intermittent (up to 3 hrs/day)";
    } else if (singleHrs) {
      hoursPerDay = parseFloat(singleHrs[1]);
      dutyText = `${hoursPerDay} hrs/day`;
    }
    const dutyAssumed = hoursPerDay == null;
    if (dutyAssumed) {
      hoursPerDay = DEFAULT_HOURS_PER_DAY;
      add("Service Duty", "8–10 hrs/day", "Assumed");
      assumptions.push("Service hours not specified → assumed 8–10 hours/day normal shift (Table 12.8).");
    } else {
      add("Service Duty", dutyText);
    }

    // 9. Cutting quality (velocity factor)
    let quality = null;
    if (/precision|ground|very accurately cut/i.test(lower)) quality = "precision";
    else if (/carefully\s*cut/i.test(lower)) quality = "carefully_cut";
    else if (/ordinary\s*cut|commercial/i.test(lower)) quality = "ordinary";
    if (!quality) {
      quality = DEFAULT_QUALITY;
      assumptions.push("Gear cutting quality not specified → assumed Ordinary cut gears (Cv = 3.05 / (3.05 + v)) and Class II tooth error 'e' from Table 12.13.");
    }

    return {
      givenItems,
      assumptions,
      params: {
        powerKw, pinionRpm, gearRpm,
        gearRatio: z1 && z2 ? z2 / z1 : gearRatio,
        z1, z2, z1Given, centerDistance,
        toothProfile, pinionMat, gearMat, loadType, loadAssumed, hoursPerDay, dutyAssumed,
        quality, faceWidthFactor,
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
    const warnings = [];
    const [lewisA, lewisB] = LEWIS_COEFF[p.toothProfile];

    const service = getServiceFactor(p.loadType, p.hoursPerDay);
    const ftNumerator = 1000 * p.powerKw * service.cs;
    parsed.givenItems.push({
      label: "Service Factor (Cₛ)",
      value: `${service.cs} (Table 12.8: ${TABLE_12_8_SERVICE_FACTOR[p.loadType].label}, ${service.bucket})`,
      tag: p.loadAssumed || p.dutyAssumed ? "Assumed" : "Derived",
    });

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
    let caseBNote = null;
    let nextSafeModule = null;

    if (!caseB) {
      // ---------------- Case A: z1 known → v and Ft in terms of m ----------------
      setup = memberSetup(p.z1, p.z2);
      const vCoeff = (Math.PI * p.z1 * p.pinionRpm) / 60000; // v = vCoeff * m
      const lewisResidual = (mVal) => {
        const vVal = vCoeff * mVal;
        const { cv } = barthVelocityFactor(vVal, p.quality);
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
      const barthPrelim = barthVelocityFactor(vPrelim, p.quality);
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
        ftPrelim: ftNumerator / vPrelim, selectedModule, trials: null,
      };
    } else {
      // ---------------- Case B: centre distance known → d1, d2 and v known ----------------
      const i = p.gearRatio;
      const a = p.centerDistance;
      const d1 = (2 * a) / (1 + i);
      const d2 = i * d1;
      const v = (Math.PI * d1 * p.pinionRpm) / 60000;
      const barth = barthVelocityFactor(v, p.quality);
      const ft = ftNumerator / v;
      const sd1 = p.pinionMat.sigmaD;
      const sd2 = p.gearMat.sigmaD;

      // Weakest member with z = d/m: σd·y = σd·(A − B·m/d), linear in m.
      const weakerAt = (mVal) => (sd1 * (lewisA - (lewisB * mVal) / d1) <= sd2 * (lewisA - (lewisB * mVal) / d2) ? "Pinion" : "Gear");
      const slope = lewisB * (sd1 / d1 - sd2 / d2);
      const crossover = Math.abs(slope) > 1e-12 ? (lewisA * (sd1 - sd2)) / slope : null;
      const exprP = `σd₁·y₁ = ${sd1} × (${lewisA} − ${lewisB}·m / ${num(d1)})`;
      const exprG = `σd₂·y₂ = ${sd2} × (${lewisA} − ${lewisB}·m / ${num(d2)})`;
      if (crossover === null || crossover <= 0) {
        caseBNote = `With z₁ = d₁/m and z₂ = d₂/m: ${exprP}, ${exprG}. The ${weakerAt(1)} has the lower σd·y for every module m > 0, so the ${weakerAt(1)} is the weaker member.`;
      } else {
        caseBNote = `With z₁ = d₁/m and z₂ = d₂/m: ${exprP}, ${exprG}. The two are equal at m = ${crossover.toFixed(3)} mm; for m < ${crossover.toFixed(3)} mm the ${weakerAt(crossover / 2)} is weaker, for m > ${crossover.toFixed(3)} mm the ${weakerAt(crossover * 2)} is weaker.`;
      }

      // Lewis: Ft = σd·Cv·b·π·y·m with b = k·m, y = A − B·m/d (weaker member at that m)
      const capacity = (mVal) => {
        const y1 = lewisA - (lewisB * mVal) / d1;
        const y2 = lewisA - (lewisB * mVal) / d2;
        return Math.min(sd1 * y1, sd2 * y2) * barth.cv * (p.faceWidthFactor * mVal) * Math.PI * mVal;
      };
      const mMax = (lewisA * d1) / lewisB; // y1 → 0 beyond this
      let mPrelim = null;
      let lo = 0.01;
      let hi = null;
      for (let mm = 0.05; mm < mMax; mm += 0.05) {
        if (capacity(mm) >= ft) { hi = mm; break; }
        lo = mm;
      }
      if (hi !== null) {
        for (let k = 0; k < 80; k++) {
          const mid = 0.5 * (lo + hi);
          if (capacity(mid) >= ft) hi = mid;
          else lo = mid;
        }
        mPrelim = hi;
      } else {
        mPrelim = TABLE_12_2_MODULES[0];
        warnings.push(`The Lewis capacity never reaches Ft = ${ft.toFixed(2)} N for d₁ = ${num(d1)} mm: the given centre distance is too small for this power and these materials.`);
      }

      // Trials: next standard modules with whole z1 = d1/m and z2 = d2/m
      const trials = [];
      let chosen = null;
      for (const mod of TABLE_12_2_MODULES) {
        if (mod < mPrelim - 1e-9) continue;
        const z1r = d1 / mod;
        const z2r = d2 / mod;
        if (!isWhole(z1r) || !isWhole(z2r)) {
          trials.push({ m: mod, z1: z1r, z2: z2r, whole: false });
          continue;
        }
        const z1 = Math.round(z1r);
        const z2 = Math.round(z2r);
        const st = memberSetup(z1, z2);
        const cap = st.governingMat.sigmaD * barth.cv * (p.faceWidthFactor * mod) * Math.PI * st.governingLewis.y * mod;
        const ok = cap >= ft;
        trials.push({ m: mod, z1, z2, whole: true, weaker: st.weakerMember, sigmaD: st.governingMat.sigmaD, y: st.governingLewis.y, capacity: cap, ok });
        if (ok) { chosen = { m: mod, z1, z2 }; break; }
      }
      if (!chosen) {
        const lastWhole = [...trials].reverse().find((t) => t.whole);
        if (lastWhole) {
          chosen = { m: lastWhole.m, z1: lastWhole.z1, z2: lastWhole.z2 };
          warnings.push(`No standard module with a whole z₁ = d₁/m satisfies the Lewis equation; m = ${lastWhole.m} mm is the largest one tried.`);
        } else {
          const mod = TABLE_12_2_MODULES.find((x) => x >= mPrelim) || TABLE_12_2_MODULES[TABLE_12_2_MODULES.length - 1];
          const z1 = Math.max(1, Math.round(d1 / mod));
          chosen = { m: mod, z1, z2: Math.round(z1 * i) };
          warnings.push(`d₁ = ${num(d1)} mm is not a whole multiple of any standard module ≥ ${mPrelim.toFixed(3)} mm, so z₁ is rounded to ${z1} and the centre distance changes from the given ${a} mm.`);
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

      parsed.givenItems.push(
        { label: "Pitch Diameters (d₁ / d₂)", value: `${num(d1)} mm / ${num(d2)} mm (from a and i)`, tag: "Derived" },
        { label: "Pitch Line Velocity (v)", value: `${v.toFixed(2)} m/s`, tag: "Derived" }
      );
      step2 = {
        mode: "centre", n1: p.pinionRpm, n2: p.gearRpm, i, z1: chosen.z1, z2: chosen.z2, z1Given: false,
        a, d1Known: d1, d2Known: d2, vKnown: v, consistencyNote: null,
      };
      step5 = {
        mode: "centre", powerKw: p.powerKw, cs: service.cs, ftNumerator, vCoeff: null,
        cvFormula: barth.formulaText, mPrelim, vPrelim: v, cvPrelim: barth.cv, ftPrelim: ft,
        selectedModule: chosen.m, d1Known: d1, lewisA, lewisB, trials,
      };
    }

    // Part 3 — velocity factor range
    if (p.quality === "ordinary" && checks.v > 10) {
      assumptions.push(`Cv = 3.05 / (3.05 + v) (ordinary cut) is used. v = ${checks.v.toFixed(2)} m/s exceeds the usual range for ordinary-cut gears; check the Cv formula with the handbook.`);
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
    let hardness = null;
    if (!checks.wearSafe && !checks.kDirect) {
      const kReq = checks.fd / (checks.d1 * checks.b * checks.Q);
      const compliance = 1 / p.pinionMat.E + 1 / p.gearMat.E;
      const sigmaEsReq = Math.sqrt((1.4 * kReq) / (Math.sin((checks.phiDeg * Math.PI) / 180) * compliance));
      hardness = { kReq, sigmaEsReq, bhnReq: Math.ceil((sigmaEsReq + 70) / 2.75) };
    }

    let verdictText;
    if (checks.allSafe) {
      verdictText = "The gears are safe under static, dynamic and wear loading.";
    } else if (checks.staticSafe && checks.dynamicSafe && hardness) {
      verdictText = `The gears are safe in static and dynamic loading but NOT SAFE in wear. Recommended action: surface-harden the gears to at least ${hardness.bhnReq} BHN (K = Fd / (d₁·b·Q) = ${hardness.kReq.toFixed(4)} MPa → σes = ${hardness.sigmaEsReq.toFixed(1)} MPa).`;
    } else if (nextSafeModule) {
      verdictText = `The gears are NOT SAFE under all loading conditions. Recommended action: Increase the standard module to m = ${nextSafeModule} mm.`;
    } else {
      verdictText = "The gears are NOT SAFE. Recommended action: Increase module above 50 mm or upgrade gear material / surface hardness (BHN).";
    }

    const toothProfileLabel = { "full_14.5": "14½° Full-Depth Involute", full_20: "20° Full-Depth Involute", stub_20: "20° Stub Involute" }[p.toothProfile];
    const dutyKey = p.hoursPerDay <= 3 ? "intermittent" : p.hoursPerDay <= 10 ? "normal" : "continuous";

    return {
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
        caseBNote,
      },
      step4_assumptions: {
        cs: service.cs,
        serviceBucket: service.bucket,
        loadLabel: TABLE_12_8_SERVICE_FACTOR[p.loadType].label,
        loadAssumed: p.loadAssumed,
        dutyAssumed: p.dutyAssumed,
        faceWidthFactor: p.faceWidthFactor,
        qualityDesc: barthVelocityFactor(checks.v, p.quality).desc,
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
      },
    };
  }

  const api = {
    TABLE_12_7_MATERIALS,
    TABLE_12_8_SERVICE_FACTOR,
    TABLE_12_2_MODULES,
    solveQuestionAutonomously,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.ForgeAISpurGearEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
