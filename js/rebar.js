// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// Shared Permissible Stresses (Tables 3.1 & 3.2), Span/Depth Ratios (Table 3.3),
// Long Column Reduction Factor Cr (Table 3.9), Modular Ratio m=15 & Rebar Utilities

export const BAR_DIAS = [8, 10, 12, 16, 20, 25, 32, 40];
export const CONCRETE_GRADES = [20, 25, 30, 35, 40, 45]; // HK CoP 1987 Table 3.1 standard grades
export const STEEL_GRADES = [460, 250];                  // Grade 460 High-Yield (T) & Grade 250 Mild Steel (R)
export const MODULAR_RATIO = 15;                         // Cl. 3.1.3 Elastic Theory modular ratio m = 15

export function barPrefix(fy) {
  return Number(fy) <= 300 ? 'R' : 'T';
}

export function barArea(diaMm) {
  return (Math.PI * diaMm * diaMm) / 4;
}

export function barsArea(count, diaMm) {
  return count * barArea(diaMm);
}

export function areaPerMeter(diaMm, spacingMm, layers = 1) {
  if (spacingMm <= 0) return 0;
  return layers * barArea(diaMm) * (1000 / spacingMm);
}

// HKBD CoP Concrete 1987 Table 3.1 — Permissible Stresses in Concrete (N/mm², Working Load SLS)
// Exact code values for Grades 20, 25, 30, 35, 40, 45 (extended safely if >45 via Cl. 3.1.4 rules)
export const TABLE_3_1_CONCRETE = {
  20: { pcc: 5.0,  pcb: 6.7,  pv: 0.67, pt: 0.16, pba: 0.80, pbl: 1.20 },
  25: { pcc: 6.3,  pcb: 8.3,  pv: 0.77, pt: 0.17, pba: 0.90, pbl: 1.34 },
  30: { pcc: 7.5,  pcb: 10.0, pv: 0.87, pt: 0.18, pba: 1.00, pbl: 1.47 },
  35: { pcc: 8.8,  pcb: 11.7, pv: 0.90, pt: 0.19, pba: 1.00, pbl: 1.50 },
  40: { pcc: 10.0, pcb: 13.3, pv: 0.90, pt: 0.20, pba: 1.00, pbl: 1.50 },
  45: { pcc: 11.3, pcb: 15.0, pv: 0.90, pt: 0.21, pba: 1.00, pbl: 1.50 }
};

export function getConcretePermissibleStresses(fcu, windCase = false) {
  const g = Math.max(20, Number(fcu) || 30);
  let base;
  if (TABLE_3_1_CONCRETE[g]) {
    base = { ...TABLE_3_1_CONCRETE[g] };
  } else {
    // Linear interpolation / code rules between/above grades
    base = {
      pcc: +(0.25 * g).toFixed(2),
      pcb: +(g / 3).toFixed(2),
      pv: +Math.min(0.90, 0.27 + 0.02 * g).toFixed(2),
      pt: +Math.min(0.25, 0.12 + 0.002 * g).toFixed(2),
      pba: +Math.min(1.00, 0.40 + 0.02 * g).toFixed(2),
      pbl: +Math.min(1.50, 0.66 + 0.027 * g).toFixed(2)
    };
  }
  // Cl. 3.1.6: Permissible stresses may be increased by 25% for wind load combinations
  const mult = windCase ? 1.25 : 1.0;
  return {
    fcu: g,
    windFactor: mult,
    pcc: +(base.pcc * mult).toFixed(2),
    pcb: +(base.pcb * mult).toFixed(2),
    pv: +(base.pv * mult).toFixed(3),
    pvMax: +(3.5 * base.pv * mult).toFixed(3),     // Cl. 3.2.7 & Cl. 3.7.6 maximum shear ceiling 3.5 * pv
    pvTorsMax: +(3.5 * base.pv * mult).toFixed(3), // Cl. 3.28 Combined shear + torsion ceiling 3.5 * pv
    pt: +(base.pt * mult).toFixed(3),
    pba: +(base.pba * mult).toFixed(3),
    pbl: +(base.pbl * mult).toFixed(3)
  };
}

// HKBD CoP Concrete 1987 Table 3.2 — Permissible Stresses in Steel Reinforcement (N/mm², Working Load SLS)
// Grade 250 (R): pst = 140, psv = 140, psc = 125 MPa
// Grade 460 (T): pst = 230, psv = 175, psc = 175 MPa
// Cl. 3.1.6 Wind increase: +25% up to absolute tensile cap of 250 MPa!
export function getSteelPermissibleStresses(fy, windCase = false) {
  const isMild = Number(fy) <= 300;
  const basePst = isMild ? 140 : 230;
  const basePsv = isMild ? 140 : 175;
  const basePsc = isMild ? 125 : 175;
  const mult = windCase ? 1.25 : 1.0;
  return {
    fy: isMild ? 250 : 460,
    prefix: isMild ? 'R' : 'T',
    isMild,
    pst: +Math.min(250, basePst * mult).toFixed(1),
    psv: +Math.min(250, basePsv * mult).toFixed(1),
    psc: +Math.min(250, basePsc * mult).toFixed(1)
  };
}

// HKBD CoP Concrete 1987 Cl. 3.2.7: Nominal shear links minimum ratio Asv/(bw*sv)
// Grade 250 mild steel: 0.20% (0.0020); Grade 460 high-yield steel: 0.12% (0.0012)
export function getNominalLinkRatio(fyv) {
  return Number(fyv) <= 300 ? 0.0020 : 0.0012;
}

// HKBD CoP Concrete 1987 Cl. 3.1.9: Reduction factor for basic L/h span-to-overall-depth ratios
// 0.90 if steel stress > 140 MPa OR concrete bending stress > 10 MPa; 0.85 if BOTH exceed
export function getCl319SpanDepthFactor(pst, pcb) {
  const steelOver = Number(pst) > 140.0 + 1e-9;
  const concOver = Number(pcb) > 10.0 + 1e-9;
  if (steelOver && concOver) return 0.85;
  if (steelOver || concOver) return 0.90;
  return 1.00;
}

// Cl. 3.1.4 Bond stress: Type 2 deformed high-yield bars (+40% over Table 3.1 plain bar pba)
export function getEffectiveBondStress(fcu, fy, windCase = false) {
  const c = getConcretePermissibleStresses(fcu, windCase);
  const mult = Number(fy) <= 300 ? 1.0 : 1.4;
  return {
    pbaBase: c.pba,
    deformedMult: mult,
    pbaEff: +(c.pba * mult).toFixed(3)
  };
}

// HKBD CoP Concrete 1987 Table 3.3 — Basic Span / Overall Depth (L/h) Ratios (Working Stress)
export const TABLE_3_3_SPAN_OVERALL_DEPTH = {
  beam: { simple: 20, continuous: 25, cantilever: 10 },
  slabOneWay: { simple: 30, continuous: 35, cantilever: 12 },
  slabTwoWay: { simple: 35, continuous: 40 },
  stair: { simple: 30, continuous: 35 }
};

// HKBD CoP Concrete 1987 Table 3.9 — Reduction Coefficient Cr for Long Columns / Walls
// Exact piecewise linear table (le/h from 15 to 57)
const TABLE_3_9_POINTS = [
  [15, 1.00], [18, 0.90], [21, 0.80], [24, 0.70], [27, 0.60],
  [30, 0.50], [33, 0.40], [36, 0.35], [39, 0.30], [42, 0.25],
  [45, 0.20], [48, 0.15], [51, 0.10], [54, 0.05], [57, 0.00]
];

export function getLongColumnReductionCr(slendRatio) {
  const r = Math.max(0, Number(slendRatio) || 0);
  if (r <= 15) return 1.0;
  if (r >= 57) return 0.0;
  for (let i = 0; i < TABLE_3_9_POINTS.length - 1; i++) {
    const [x0, y0] = TABLE_3_9_POINTS[i];
    const [x1, y1] = TABLE_3_9_POINTS[i + 1];
    if (r >= x0 && r <= x1) {
      const val = y0 + ((r - x0) / (x1 - x0)) * (y1 - y0);
      return +val.toFixed(3);
    }
  }
  return 0.0;
}

// Minimum tension steel percentage (HK CoP 1987 / CP 114 detailing: 0.15% T460, 0.25% R250; slabs 0.15% gross)
export function getMinSteelPct(fy, isFlangedWeb = false) {
  if (Number(fy) <= 300) return isFlangedWeb ? 0.30 : 0.25; // Mild steel R250
  return isFlangedWeb ? 0.18 : 0.15;                         // High-yield T460
}

// Helper: Load-Factor Flexural Design (Cl. 3.1.3 / CP 114 Cl. 306) under Working Moment M (N·mm)
// Balanced Concrete Moment Mr,c = 0.25 * pcb * b * d^2 (dn = 0.50 d, la = 0.75 d)
// Singly: la = d * [0.5 + sqrt(0.25 - 3*M / (4*pcb*b*d^2))] <= 0.95*d ; Ast = M / (pst * la)
export function solveLoadFactorFlexure(M_Nmm, b_mm, d_mm, pcb, pst, psc, dPrime_mm = 40) {
  const Mrc_Nmm = 0.25 * pcb * b_mm * d_mm * d_mm;
  const kRatio = M_Nmm / Math.max(1, pcb * b_mm * d_mm * d_mm); // <= 0.25 for singly reinforced
  let la, dn, AstReq, AscReq, mode;

  if (M_Nmm <= Mrc_Nmm) {
    mode = 'Singly Reinforced (Load-Factor SLS)';
    const disc = Math.max(0.001, 0.25 - (0.75 * kRatio));
    la = Math.min(0.95 * d_mm, d_mm * (0.5 + Math.sqrt(disc)));
    dn = 2 * (d_mm - la);
    AstReq = M_Nmm / Math.max(1, pst * la);
    AscReq = 0;
  } else {
    mode = 'Doubly Reinforced (Load-Factor SLS)';
    dn = 0.50 * d_mm;
    la = 0.75 * d_mm;
    AscReq = Math.max(0, (M_Nmm - Mrc_Nmm) / Math.max(1, psc * (d_mm - dPrime_mm)));
    AstReq = Mrc_Nmm / Math.max(1, pst * la) + (AscReq * psc) / Math.max(1, pst);
  }

  // Elastic Modular Ratio (m = 15) balanced reference:
  const n1Elas = (MODULAR_RATIO * pcb) / (MODULAR_RATIO * pcb + pst);
  const a1Elas = 1 - n1Elas / 3;
  const Q_elas = 0.5 * pcb * n1Elas * a1Elas;

  return {
    Mrc_kNm: +(Mrc_Nmm / 1e6).toFixed(2),
    kRatio: +kRatio.toFixed(4),
    kLim: 0.25,
    la: +la.toFixed(1),
    laOverD: +(la / d_mm).toFixed(3),
    dn: +dn.toFixed(1),
    dnOverD: +(dn / d_mm).toFixed(3),
    AstReq: Math.round(AstReq),
    AscReq: Math.round(AscReq),
    mode,
    n1Elas: +n1Elas.toFixed(3),
    a1Elas: +a1Elas.toFixed(3),
    Q_elas: +Q_elas.toFixed(3)
  };
}

export function suggestBeamBars(AsReq_mm2, b_mm, cover_mm, linkDia_mm, fy = 460) {
  const pre = barPrefix(fy);
  if (AsReq_mm2 <= 0) return `2${pre}12 (hanger)`;
  const candidates = [];
  for (const dia of [12, 16, 20, 25, 32, 40]) {
    const n = Math.max(2, Math.ceil(AsReq_mm2 / barArea(dia)));
    if (n > 8) continue;
    const availW = b_mm - 2 * cover_mm - 2 * linkDia_mm - n * dia;
    const clearSp = n > 1 ? availW / (n - 1) : availW;
    if (clearSp >= Math.max(dia, 25) || n <= 6) {
      candidates.push({ n, dia, area: Math.round(n * barArea(dia)), singleLayer: clearSp >= Math.max(dia, 25) });
    }
  }
  candidates.sort((a, b) => (b.singleLayer - a.singleLayer) || (a.area - b.area));
  const best = candidates[0];
  return best ? `${best.n}${pre}${best.dia} (${best.area} mm²)` : 'Check 2 layers';
}

export function suggestSpacingBars(AsReq_mm2_m, maxSpacing = 300, layers = 1, fy = 460) {
  const pre = barPrefix(fy);
  const spacings = [100, 125, 150, 175, 200, 225, 250, 300].filter(s => s <= maxSpacing);
  const candidates = [];
  for (const dia of [10, 12, 16, 20, 25]) {
    for (const sp of spacings) {
      const prov = areaPerMeter(dia, sp, layers);
      if (prov >= AsReq_mm2_m) candidates.push({ dia, sp, prov: Math.round(prov) });
    }
  }
  candidates.sort((a, b) => a.prov - b.prov);
  const best = candidates[0];
  return best ? `${layers > 1 ? layers + 'L-' : ''}${pre}${best.dia}-${best.sp} (${best.prov} mm²/m)` : 'Increase thickness/bar';
}
