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
    { id: 5,  name: "Cast steel 0.20%C untreated",        sigmaD: 138.3, bhn: 180, E: 206000, category: "steel",     aliases: ["cast steel 0.20%c untreated", "cast steel untreated", "0.20% c cast steel", "cast steel"] },
    { id: 6,  name: "Cast steel 0.20%C heat treated",     sigmaD: 193.2, bhn: 250, E: 206000, category: "steel",     aliases: ["cast steel 0.20%c heat treated", "cast steel heat treated", "heat treated cast steel"] },
    { id: 7,  name: "Bronze",                             sigmaD: 68.7,  bhn: 80,  E: 103000, category: "bronze",    aliases: ["bronze"] },
    { id: 8,  name: "Phosphor gear bronze",               sigmaD: 82.4,  bhn: 100, E: 103000, category: "bronze",    aliases: ["phosphor gear bronze", "phosphor bronze"] },
    { id: 9,  name: "Manganese bronze",                   sigmaD: 138.3, bhn: 100, E: 103000, category: "bronze",    aliases: ["manganese bronze"] },
    { id: 10, name: "Aluminium bronze",                   sigmaD: 152.0, bhn: 180, E: 103000, category: "bronze",    aliases: ["aluminium bronze", "aluminum bronze"] },
    { id: 11, name: "Forged steel ~0.30%C untreated",     sigmaD: 172.6, bhn: 150, E: 206000, category: "steel",     aliases: ["forged steel ~0.30%c untreated", "forged steel 0.30%c untreated", "forged steel untreated", "forged steel"] },
    { id: 12, name: "Forged steel ~0.30%C heat treated",  sigmaD: 220.0, bhn: 200, E: 206000, category: "steel",     aliases: ["forged steel ~0.30%c heat treated", "forged steel 0.30%c heat treated", "forged steel heat treated"] },
    { id: 13, name: "Steel C30 heat treated",             sigmaD: 220.6, bhn: 300, E: 206000, category: "steel",     aliases: ["steel c30 heat treated", "c30 heat treated", "c30 steel", "c-30", "c30"] },
    { id: 14, name: "Steel C40 untreated",                sigmaD: 207.0, bhn: 150, E: 206000, category: "steel",     aliases: ["steel c40 untreated", "c40 untreated", "c40 steel", "c-40", "c40", "mild steel", "plain carbon steel"] },
    { id: 15, name: "Steel C45 untreated",                sigmaD: 233.4, bhn: 200, E: 206000, category: "steel",     aliases: ["steel c45 untreated", "c45 untreated", "c45 steel", "c-45", "c45", "carbon steel"] },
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
    full_14_5: {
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
    if (hoursPerDay <= 3) return { cs: row.values[0], bucket: "≤ 3 hrs/day (Intermittent)" };
    if (hoursPerDay <= 10) return { cs: row.values[1], bucket: "8–10 hrs/day (Normal Shift)" };
    return { cs: row.values[2], bucket: "> 10 hrs/day (Continuous)" };
  }

  function lewisFormFactorY(z, toothProfile) {
    if (toothProfile === "stub_20") {
      const y = 0.175 - 0.95 / z;
      return { y, Y: Math.PI * y, formula: "0.175 − 0.95 / z" };
    }
    const y = 0.154 - 0.912 / z;
    return { y, Y: Math.PI * y, formula: "0.154 − 0.912 / z" };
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

  function calculateWearStressFactorK(mat1, mat2) {
    const pairKey = [mat1.category, mat2.category].sort().join("|");
    // Standard Design Data Handbook Table 12.16 values
    if (pairKey === "cast_iron|steel") {
      return { K: 1.35, sigmaEs: 620, bhnEff: Math.min(mat1.bhn, mat2.bhn) };
    }
    const bhnEff =
      mat1.category === "steel" && mat2.category === "steel"
        ? 0.5 * (mat1.bhn + mat2.bhn)
        : Math.min(mat1.bhn, mat2.bhn);
    const sigmaEs = Math.max(120, 2.75 * bhnEff - 70);
    const phiRad = (20 * Math.PI) / 180;
    const compliance = 1 / mat1.E + 1 / mat2.E;
    const K = ((sigmaEs * sigmaEs * Math.sin(phiRad)) / 1.4) * compliance;
    return { K, sigmaEs, bhnEff };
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
    const wearProps = calculateWearStressFactorK(pinionMat, gearMat);
    const fw = d1 * b * Q * wearProps.K;
    const wearSafe = fw >= fd;

    return {
      moduleMm, b, d1, d2, centerDistance, v, cv: barth.cv, ft,
      sigmaDInduced, staticSafe,
      e, C, errorLookup, cLookup, kv, cb: C * b, fd, fs, dynamicSafe,
      Q, K: wearProps.K, sigmaEs: wearProps.sigmaEs, bhnEff: wearProps.bhnEff, fw, wearSafe,
      allSafe: staticSafe && dynamicSafe && wearSafe,
    };
  }

  function matchMaterialFromFragment(fragment) {
    if (!fragment) return null;
    const text = fragment.toLowerCase();
    const candidates = [];
    for (const mat of TABLE_12_7_MATERIALS) {
      for (const alias of mat.aliases) {
        const idx = text.indexOf(alias);
        if (idx !== -1) candidates.push({ mat, aliasLen: alias.length, idx });
      }
    }
    if (!candidates.length) return null;
    candidates.sort((a, b) => b.aliasLen - a.aliasLen || a.idx - b.idx);
    return candidates[0].mat;
  }

  function parseAndAssumeQuestion(rawText) {
    const text = (rawText || "").trim();
    const lower = text.toLowerCase();
    const givenItems = [];
    const assumptions = [];

    // 1. Power
    const kwMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kW|kw|kilowatt)/);
    const hpMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hp|HP|H\.P\.)/);
    let powerKw;
    if (kwMatch) {
      powerKw = parseFloat(kwMatch[1]);
      givenItems.push({ label: "Maximum Power (P)", value: `${powerKw} kW` });
    } else if (hpMatch) {
      powerKw = Number((parseFloat(hpMatch[1]) * 0.7457).toFixed(2));
      givenItems.push({ label: "Maximum Power (P)", value: `${hpMatch[1]} HP (= ${powerKw} kW)` });
    } else {
      powerKw = DEFAULT_POWER_KW;
      assumptions.push(`Power P not specified → assumed P = ${DEFAULT_POWER_KW} kW.`);
    }

    // 2. Speeds & Ratio
    const pinionRpmMatch =
      text.match(/pinion[^.\n;]*?(\d+(?:\.\d+)?)\s*(?:rpm|r\.p\.m\.|rev\/min)/i) ||
      text.match(/(?:at|speed(?:\s+of)?|rotating at|running at)\s*(\d+(?:\.\d+)?)\s*(?:rpm|r\.p\.m\.|rev\/min)/i);
    const gearRpmMatch = text.match(/(?:the\s+)?(?:driven\s+)?gear\b(?!\s+(?:ratio|arrangement|pair|drive|train))[^.\n;]*?(?:at|running at|speed(?:\s+of)?)\s*(\d+(?:\.\d+)?)\s*(?:rpm|r\.p\.m\.|rev\/min)/i);
    const allRpms = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:rpm|r\.p\.m\.|rev\/min)/gi)].map((m) => parseFloat(m[1]));

    let pinionRpm = pinionRpmMatch ? parseFloat(pinionRpmMatch[1]) : (allRpms[0] || null);
    if (pinionRpm) {
      givenItems.push({ label: "Pinion Speed (N₁)", value: `${pinionRpm} rpm` });
    } else {
      pinionRpm = DEFAULT_PINION_RPM;
      assumptions.push(`Pinion speed N₁ not specified → assumed N₁ = ${DEFAULT_PINION_RPM} rpm.`);
    }

    let gearRpm = null;
    let gearRatio = null;
    const explicitN2 = gearRpmMatch ? parseFloat(gearRpmMatch[1]) : null;
    const validN2 =
      explicitN2 && explicitN2 > 0 && explicitN2 < pinionRpm
        ? explicitN2
        : allRpms.find((r) => r > 0 && r < pinionRpm);

    const ratioMatch = text.match(/(?:gear|velocity|speed|transmission|reduction)\s*ratio(?:\s*(?:is|of|=|:))?\s*(\d+(?:\.\d+)?)(?:\s*:\s*1)?/i);

    if (validN2) {
      gearRpm = validN2;
      gearRatio = Number((pinionRpm / gearRpm).toFixed(3));
      givenItems.push({ label: "Gear Speed (N₂)", value: `${gearRpm} rpm` });
    } else if (ratioMatch) {
      gearRatio = parseFloat(ratioMatch[1]);
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      givenItems.push({ label: "Velocity Ratio (i)", value: `${gearRatio}:1` });
    } else {
      gearRatio = DEFAULT_GEAR_RATIO;
      gearRpm = Number((pinionRpm / gearRatio).toFixed(2));
      assumptions.push(`Gear speed N₂ / ratio not specified → assumed velocity ratio i = ${DEFAULT_GEAR_RATIO}:1.`);
    }

    // 3. Number of Teeth
    const z1Match =
      text.match(/(?:number\s+of\s+)?teeth\s+(?:on|for|of|in)\s+(?:the\s+)?pinion\s*(?:is|are|as|be|to\s+be|equal\s+to|=|:)?\s*(\d+)/i) ||
      text.match(/pinion\s+teeth\s*(?:is|are|as|=|:)?\s*(\d+)/i) ||
      text.match(/pinion\s*(?:has|with|having|of)\s*(\d+)\s*teeth/i) ||
      text.match(/(\d+)\s*teeth\s*(?:on|for|of)\s*(?:the\s*)?pinion/i) ||
      text.match(/\bz\s*1\s*(?:=|:|is|as)?\s*(\d+)/i);
    const z2Match =
      text.match(/(?:number\s+of\s+)?teeth\s+(?:on|for|of|in)\s+(?:the\s+)?(?:driven\s+)?gear\s*(?:is|are|as|be|to\s+be|equal\s+to|=|:)?\s*(\d+)/i) ||
      text.match(/(?:driven\s+)?gear\s+teeth\s*(?:is|are|as|=|:)?\s*(\d+)/i) ||
      text.match(/(?:driven\s*)?gear\s*(?:has|with|having|of)\s*(\d+)\s*teeth/i) ||
      text.match(/(\d+)\s*teeth\s*(?:on|for|of)\s*(?:the\s*)?(?:driven\s*)?gear/i) ||
      text.match(/\bz\s*2\s*(?:=|:|is|as)?\s*(\d+)/i);

    let z1 = z1Match ? parseInt(z1Match[1], 10) : null;
    let z2 = z2Match ? parseInt(z2Match[1], 10) : null;

    if (z1) {
      givenItems.push({ label: "Pinion Teeth (z₁)", value: `${z1}` });
    } else if (z2 && gearRatio) {
      z1 = Math.max(12, Math.round(z2 / gearRatio));
      assumptions.push(`Pinion teeth z₁ not specified → computed from z₂ / i = ${z1} teeth.`);
    } else {
      z1 = 20;
      assumptions.push("Number of teeth on pinion not specified → assumed z₁ = 20 teeth.");
    }

    if (z2) {
      givenItems.push({ label: "Gear Teeth (z₂)", value: `${z2}` });
    } else {
      z2 = Math.max(z1, Math.round(z1 * gearRatio));
    }

    // 4. Tooth Profile (20° stub vs 20° full depth)
    let toothProfile;
    if (/20\s*(?:°|deg|degree)?\s*stub/i.test(lower) || /stub\s*involute/i.test(lower)) {
      toothProfile = "stub_20";
      givenItems.push({ label: "Tooth Profile", value: "20° stub involute" });
    } else if (/20\s*(?:°|deg|degree)?\s*full[\s-]*depth/i.test(lower)) {
      toothProfile = "full_20";
      givenItems.push({ label: "Tooth Profile", value: "20° full-depth involute" });
    } else {
      toothProfile = "full_20";
      assumptions.push("Tooth profile not specified → assumed 20° full-depth involute.");
    }

    // 5. Materials & Explicit Allowable Static Stress (σd)
    const bothMatMatch = text.match(/both\s+(?:pinion\s+and\s+gear|gears?)\s+(?:are\s+)?(?:made\s+of|of)\s+((?:[^.;\n,]|\.(?=\d))+)/i);
    const pinionMatMatch = text.match(/pinion[^.;\n]*?(?:made\s+of|of)\s+((?:[^.;\n,]|\.(?=\d))+?)(?:\s+(?:and|while)\s+(?:the\s+)?(?:driven\s+)?gear|\.(?!\d)|[;\n,]|$)/i);
    const gearMatMatch = text.match(/(?:and|while)?\s*(?:the\s+)?(?:driven\s+)?gear\s+(?:is\s+)?(?:made\s+of|of)\s+((?:[^.;\n,]|\.(?=\d))+)/i);

    let pinionMat = null;
    let gearMat = null;

    if (bothMatMatch) {
      const m = matchMaterialFromFragment(bothMatMatch[1]);
      if (m) {
        pinionMat = { ...m };
        gearMat = { ...m };
      }
    } else {
      if (pinionMatMatch) {
        const m = matchMaterialFromFragment(pinionMatMatch[1]);
        if (m) pinionMat = { ...m };
      } else {
        const pmAlt = text.match(/([a-z0-9\s.~%-]+?)\s+pinion/i);
        if (pmAlt) {
          const m = matchMaterialFromFragment(pmAlt[1]);
          if (m) pinionMat = { ...m };
        }
      }
      if (gearMatMatch) {
        const m = matchMaterialFromFragment(gearMatMatch[1]);
        if (m) gearMat = { ...m };
      } else {
        for (const gmAlt of text.matchAll(/([a-z0-9\s.~%-]{3,40}?)\s+gear\b/gi)) {
          const m = matchMaterialFromFragment(gmAlt[1]);
          if (m) { gearMat = { ...m }; break; }
        }
      }
    }

    // Check for explicit σd values in MPa / MN/m²
    const pinionSigmaMatch = text.match(/pinion[^.\n;]*?(?:allowable\s+(?:static\s+)?stress|σd1?|sigma_d1?)\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(?:MPa|MN\/m²|MN\/m2|N\/mm²|N\/mm2)/i);
    const gearSigmaMatch =
      text.match(/(?:the\s+)?(?:driven\s+)?gear\b(?!\s+(?:ratio|arrangement|pair|drive|train))(?:[^.\n;]|\.(?=\d))*?(?:allowable\s+(?:static\s+)?stress|σd2?|sigma_d2?)\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(?:MPa|MN\/m²|MN\/m2|N\/mm²|N\/mm2)/i) ||
      // "... allowable static stress for the gear is 50 MPa" (stress named before the gear)
      text.match(/(?:allowable\s+(?:static\s+)?stress|σd\s*2?|sigma_d2?)\s+(?:for|of|on|in)\s+(?:the\s+)?(?:driven\s+)?gear\b(?!\s+(?:ratio|arrangement|pair|drive|train))\s*(?:is|=|:|as)?\s*(\d+(?:\.\d+)?)\s*(?:MPa|MN\/m²|MN\/m2|N\/mm²|N\/mm2)/i);

    if (!pinionMat) {
      pinionMat = { ...getMaterialById(DEFAULT_PINION_MAT_ID) };
      if (!pinionSigmaMatch) {
        assumptions.push(`Pinion material not specified → assumed ${pinionMat.name} (σd₁ = ${pinionMat.sigmaD} MPa, BHN = ${pinionMat.bhn}).`);
      }
    } else {
      givenItems.push({ label: "Pinion Material", value: pinionMat.name });
    }

    if (!gearMat) {
      gearMat = { ...getMaterialById(DEFAULT_GEAR_MAT_ID) };
      if (!gearSigmaMatch) {
        assumptions.push(`Gear material not specified → assumed ${gearMat.name} (σd₂ = ${gearMat.sigmaD} MPa, BHN = ${gearMat.bhn}).`);
      }
    } else {
      givenItems.push({ label: "Gear Material", value: gearMat.name });
    }

    if (pinionSigmaMatch) {
      pinionMat.sigmaD = parseFloat(pinionSigmaMatch[1]);
      givenItems.push({ label: "Pinion Allowable Stress (σd₁)", value: `${pinionMat.sigmaD} MPa` });
    }
    if (gearSigmaMatch) {
      gearMat.sigmaD = parseFloat(gearSigmaMatch[1]);
      givenItems.push({ label: "Gear Allowable Stress (σd₂)", value: `${gearMat.sigmaD} MPa` });
    }

    // 6. Face Width Factor, Load Type, Hours, Quality
    const bMatch = text.match(/b\s*=\s*(\d+(?:\.\d+)?)\s*\*?\s*m/i);
    const faceWidthFactor = bMatch ? parseFloat(bMatch[1]) : DEFAULT_FACE_WIDTH_FACTOR;
    if (!bMatch) {
      assumptions.push(`Face width b not specified → assumed b = ${DEFAULT_FACE_WIDTH_FACTOR}m (standard proportion).`);
    } else {
      givenItems.push({ label: "Face Width", value: `b = ${faceWidthFactor}m` });
    }

    let loadType = null;
    if (/heavy\s*shock/i.test(lower)) loadType = "heavy_shocks";
    else if (/medium\s*shock/i.test(lower)) loadType = "medium_shocks";
    else if (/light\s*shock/i.test(lower)) loadType = "light_shocks";
    else if (/steady/i.test(lower)) loadType = "steady";

    if (loadType) {
      givenItems.push({ label: "Load Type", value: TABLE_12_8_SERVICE_FACTOR[loadType].label });
    } else {
      loadType = DEFAULT_LOAD_TYPE;
      assumptions.push("Load type not specified → assumed Medium shocks (Service factor Cs = 1.5 from Table 12.8).");
    }

    const hrsMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hrs|hr)\s*(?:per\s*day|\/day|a\s*day|daily)?/i);
    const hoursPerDay = hrsMatch ? parseFloat(hrsMatch[1]) : DEFAULT_HOURS_PER_DAY;
    if (hrsMatch) {
      givenItems.push({ label: "Service Hours", value: `${hoursPerDay} hrs/day` });
    } else {
      assumptions.push("Service hours not specified → assumed 8–10 hours/day normal shift.");
    }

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
        powerKw, pinionRpm, gearRpm, gearRatio: z2 / z1, z1, z2,
        toothProfile, pinionMat, gearMat, loadType, hoursPerDay, quality, faceWidthFactor,
      },
    };
  }

  // =========================================================================
  // 9-STEP UNIVERSITY NOTEBOOK SOLVER
  // =========================================================================

  function solveQuestionAutonomously(rawText) {
    const parsed = parseAndAssumeQuestion(rawText);
    const p = parsed.params;

    // Step 3: Weakest Member using σd × y
    const lewisPinion = lewisFormFactorY(p.z1, p.toothProfile);
    const lewisGear = lewisFormFactorY(p.z2, p.toothProfile);
    const pinionStrength = p.pinionMat.sigmaD * lewisPinion.y;
    const gearStrength = p.gearMat.sigmaD * lewisGear.y;

    const weakerMember = pinionStrength <= gearStrength ? "Pinion" : "Gear";
    const governingMat = weakerMember === "Pinion" ? p.pinionMat : p.gearMat;
    const governingLewis = weakerMember === "Pinion" ? lewisPinion : lewisGear;

    // Step 4 & 5: Cs, v in terms of m, Ft in terms of m, Lewis Eq
    const service = getServiceFactor(p.loadType, p.hoursPerDay);
    const ftNumerator = 1000 * p.powerKw * service.cs;
    const vCoeff = (Math.PI * p.z1 * p.pinionRpm) / 60000; // v = vCoeff * m

    function lewisResidual(mVal) {
      const vVal = vCoeff * mVal;
      const { cv } = barthVelocityFactor(vVal, p.quality);
      const ftVal = ftNumerator / vVal;
      const allowFt = Math.PI * governingMat.sigmaD * cv * (p.faceWidthFactor * mVal) * governingLewis.y * mVal;
      return allowFt - ftVal;
    }

    let low = 0.05;
    let high = 100;
    while (lewisResidual(high) < 0 && high < 1000) high *= 2;
    for (let i = 0; i < 100; i++) {
      const mid = 0.5 * (low + high);
      if (lewisResidual(mid) >= 0) high = mid;
      else low = mid;
    }
    const mPrelim = high;
    const vPrelim = vCoeff * mPrelim;
    const barthPrelim = barthVelocityFactor(vPrelim, p.quality);
    const ftPrelim = ftNumerator / vPrelim;

    // Step 5 & 6: Select standard module from Table 12.2 & check Static Loading (σd' <= σd)
    const initialStdModule =
      TABLE_12_2_MODULES.find((mod) => mod >= mPrelim) ||
      TABLE_12_2_MODULES[TABLE_12_2_MODULES.length - 1];

    const evalParams = {
      powerKw: p.powerKw,
      pinionRpm: p.pinionRpm,
      z1: p.z1,
      z2: p.z2,
      pinionMat: p.pinionMat,
      gearMat: p.gearMat,
      governingSigmaD: governingMat.sigmaD,
      governingY: governingLewis.Y,
      governingLewisY: governingLewis.y,
      cs: service.cs,
      quality: p.quality,
      faceWidthFactor: p.faceWidthFactor,
      toothProfile: p.toothProfile,
    };

    const checks = evaluateModule(initialStdModule, evalParams);
    if (checks.cLookup.method === "formula") {
      const cl = checks.cLookup;
      parsed.assumptions.push(
        `Table 12.12 has no row for ${cl.row.split(",")[0]} → dynamic factor C = k·e / (1/E₁ + 1/E₂) with k = ${cl.k} (${cl.profileLabel}), E₁ = ${cl.E1} N/mm², E₂ = ${cl.E2} N/mm².`
      );
    }

    // Step 9: Verdict & next safe standard module
    let nextSafeModule = null;
    if (!checks.allSafe) {
      for (const mod of TABLE_12_2_MODULES) {
        if (mod > initialStdModule) {
          const cand = evaluateModule(mod, evalParams);
          if (cand.allSafe) {
            nextSafeModule = mod;
            break;
          }
        }
      }
    }

    const verdictText = checks.allSafe
      ? "The gears are safe under static, dynamic and wear loading."
      : nextSafeModule
        ? `The gears are NOT SAFE under all loading conditions. Recommended action: Increase the standard module to m = ${nextSafeModule} mm.`
        : "The gears are NOT SAFE. Recommended action: Increase module above 50 mm or upgrade gear material / surface hardness (BHN).";

    return {
      step1_given: parsed.givenItems,
      step2_velocityRatio: {
        n1: p.pinionRpm,
        n2: p.gearRpm,
        i: p.gearRatio,
        z1: p.z1,
        z2: p.z2,
      },
      step3_weakest: {
        toothProfileLabel: p.toothProfile === "stub_20" ? "20° Stub Involute" : "20° Full-Depth Involute",
        lewisPinion,
        lewisGear,
        pinionMat: p.pinionMat,
        gearMat: p.gearMat,
        pinionStrength,
        gearStrength,
        weakerMember,
        governingMat,
        governingLewis,
      },
      step4_assumptions: {
        cs: service.cs,
        serviceBucket: service.bucket,
        faceWidthFactor: p.faceWidthFactor,
        qualityDesc: barthPrelim.desc,
        extraAssumptions: parsed.assumptions,
      },
      step5_moduleCalc: {
        powerKw: p.powerKw,
        cs: service.cs,
        ftNumerator,
        vCoeff,
        cvFormula: barthPrelim.formulaText,
        mPrelim,
        vPrelim,
        cvPrelim: barthPrelim.cv,
        ftPrelim,
        selectedModule: initialStdModule,
      },
      checks,
      step9_conclusion: {
        allSafe: checks.allSafe,
        nextSafeModule,
        verdictText,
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
