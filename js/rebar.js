// HK CoP for the Structural Use of Concrete 1987 (BS 8110:1985)
// Shared Material, Uniform Stress Block, Table 3.9 Shear, Bond & Metric Rebar Utilities

export const BAR_DIAS = [8, 10, 12, 16, 20, 25, 32, 40];
export const CONCRETE_GRADES = [20, 25, 30, 35, 40, 45, 50, 60];
export const STEEL_GRADES = [460, 250]; // Grade 460 High-Yield (T) & Grade 250 Mild Steel (R)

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

// HK CoP Concrete 1987 Clause 3.4.4.4 & Fig. 3.3 — Uniform Rectangular Stress Block
// Note: CoP 1987 uses constant lambda_s = 0.90, x_max/d = 0.50, K' = 0.156, ecu = 0.0035 across all grades.
export function getStressBlockParams(fcu) {
  const fcd = (0.67 * fcu) / 1.5; // 0.4467 * fcu (~0.45 * fcu)
  return {
    fcd,
    lambdaS: 0.90,
    xOverDMax: 0.50,
    kPrime: 0.156,
    ecu: 0.0035
  };
}

// HK CoP Concrete 1987 Table 3.9 — Design Concrete Shear Stress vc (N/mm2)
// CRITICAL 1987 RULE:
//  - For beams/members WITH minimum links: (400/d)^0.25 >= 1.0 (does NOT reduce below 1.0 when d > 400 mm)
//  - For slabs/footings/punching WITHOUT links: (400/d)^0.25 >= 0.67 (reduces for d > 400 mm)
//  - fcu capped at 40 N/mm2 (Table 3.9 Note 2)
export function calcConcreteShearVc(As_mm2, bv_mm, d_mm, fcu, hasMinLinks = true) {
  const rhoPct = Math.max(0.15, Math.min(3.0, (100 * As_mm2) / Math.max(1, bv_mm * d_mm)));
  const rawDepthFactor = Math.pow(400 / Math.max(50, d_mm), 0.25);
  const depthFactor = hasMinLinks ? Math.max(1.0, rawDepthFactor) : Math.max(0.67, rawDepthFactor);
  const fcuEff = Math.min(40, Math.max(20, fcu));
  const fcuFactor = Math.pow(fcuEff / 25, 1 / 3);
  const vc = (0.79 / 1.25) * Math.pow(rhoPct, 1 / 3) * depthFactor * fcuFactor;
  return {
    vc: +vc.toFixed(3),
    rhoPct: +rhoPct.toFixed(3),
    depthFactor: +depthFactor.toFixed(3),
    fcuFactor: +fcuFactor.toFixed(3)
  };
}

// HK CoP Concrete 1987 Clause 3.4.5.2 — Maximum Design Shear Stress vmax
// CRITICAL 1987 RULE: Capped at 5.0 N/mm2 (CoP 2013 raised this to 7.0 N/mm2)
export function getMaxShearStress(fcu) {
  return +Math.min(0.8 * Math.sqrt(fcu), 5.0).toFixed(2);
}

// HK CoP Concrete 1987 Table 3.27 — Minimum tension steel percentage (% of bh or bw*h)
export function getMinTensionSteelPct(fy, isFlangedWeb = false) {
  if (Number(fy) <= 300) return isFlangedWeb ? 0.32 : 0.24; // Mild steel R250
  return isFlangedWeb ? 0.18 : 0.13;                         // High-yield T460
}

// HK CoP Concrete 1987 Table 3.28 — Ultimate Anchorage Bond Stress coeff beta (tension)
// Plain R250 = 0.28 ; Type 2 Deformed T460 = 0.50
export function getBondBetaTension(fy) {
  return Number(fy) <= 300 ? 0.28 : 0.50;
}

// HK CoP Concrete 1987 Clause 2.4.4.1 — Steel gamma_m = 1.15 -> fyd = 0.87 * fy
export function designSteelStress(fy) {
  return 0.87 * fy;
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
