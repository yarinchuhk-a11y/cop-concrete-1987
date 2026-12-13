// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// RC Solid Slab Design Engine — Unfactored Working Loads (w = 1.0·Gk + 1.0·Qk)
// Covers: Two-Way (9 edge restraint cases) & One-Way Slabs, Load-Factor Flexure (Cl. 3.1.3),
// Working Shear (Table 3.1 pv), Span/Overall Depth Deflection (Table 3.3 L/h) & Bar Spacing

import {
  areaPerMeter,
  barPrefix,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getCl319SpanDepthFactor,
  TABLE_3_3_SPAN_OVERALL_DEPTH,
  getMinSteelPct,
  suggestSpacingBars
} from './rebar.js';

// Two-way restrained slab bending moment coefficients (CP 114 / HK CoP 1987)
const RATIOS = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2.0];

export const TABLE_3_15_CASES = {
  case1: { nameEn: 'Case 1: Interior Panel (4 continuous)', nameZh: '情況 1：內部板 (四邊連續)', supportType: 'continuous',
    bsxNeg: [0.031, 0.037, 0.042, 0.046, 0.050, 0.053, 0.059, 0.063],
    bsxPos: [0.024, 0.028, 0.032, 0.035, 0.037, 0.040, 0.044, 0.048], bsyNeg: 0.032, bsyPos: 0.024 },
  case2: { nameEn: 'Case 2: One Short Edge Discontinuous', nameZh: '情況 2：一短邊不連續', supportType: 'continuous',
    bsxNeg: [0.039, 0.044, 0.048, 0.052, 0.055, 0.058, 0.063, 0.067],
    bsxPos: [0.029, 0.033, 0.036, 0.039, 0.041, 0.043, 0.047, 0.050], bsyNeg: 0.037, bsyPos: 0.028 },
  case3: { nameEn: 'Case 3: One Long Edge Discontinuous', nameZh: '情況 3：一長邊不連續', supportType: 'continuous',
    bsxNeg: [0.039, 0.049, 0.056, 0.062, 0.068, 0.073, 0.082, 0.089],
    bsxPos: [0.030, 0.036, 0.042, 0.047, 0.051, 0.055, 0.062, 0.067], bsyNeg: 0.037, bsyPos: 0.028 },
  case4: { nameEn: 'Case 4: Two Adjacent Edges Discontinuous', nameZh: '情況 4：兩相鄰邊不連續 (角板)', supportType: 'continuous',
    bsxNeg: [0.047, 0.056, 0.063, 0.069, 0.074, 0.078, 0.087, 0.093],
    bsxPos: [0.036, 0.042, 0.047, 0.051, 0.055, 0.059, 0.065, 0.070], bsyNeg: 0.045, bsyPos: 0.034 },
  case5: { nameEn: 'Case 5: Two Short Edges Discontinuous', nameZh: '情況 5：兩短邊不連續', supportType: 'continuous',
    bsxNeg: [0.046, 0.050, 0.054, 0.057, 0.060, 0.062, 0.067, 0.070],
    bsxPos: [0.034, 0.038, 0.040, 0.043, 0.045, 0.047, 0.050, 0.053], bsyNeg: 0.000, bsyPos: 0.034 },
  case6: { nameEn: 'Case 6: Two Long Edges Discontinuous', nameZh: '情況 6：兩長邊不連續', supportType: 'continuous',
    bsxNeg: [0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000],
    bsxPos: [0.034, 0.046, 0.056, 0.065, 0.072, 0.078, 0.091, 0.100], bsyNeg: 0.045, bsyPos: 0.034 },
  case7: { nameEn: 'Case 7: Three Edges Discontinuous (1 Long Cont.)', nameZh: '情況 7：三邊不連續 (一長邊連續)', supportType: 'continuous',
    bsxNeg: [0.057, 0.065, 0.071, 0.076, 0.081, 0.084, 0.092, 0.098],
    bsxPos: [0.043, 0.048, 0.053, 0.057, 0.060, 0.063, 0.069, 0.074], bsyNeg: 0.000, bsyPos: 0.044 },
  case8: { nameEn: 'Case 8: Three Edges Discontinuous (1 Short Cont.)', nameZh: '情況 8：三邊不連續 (一短邊連續)', supportType: 'continuous',
    bsxNeg: [0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000],
    bsxPos: [0.042, 0.054, 0.063, 0.071, 0.078, 0.084, 0.096, 0.105], bsyNeg: 0.058, bsyPos: 0.044 },
  case9: { nameEn: 'Case 9: Four Edges Discontinuous (Simply Supported)', nameZh: '情況 9：四邊簡支 (不連續)', supportType: 'simple',
    bsxNeg: [0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000],
    bsxPos: [0.055, 0.065, 0.074, 0.081, 0.087, 0.092, 0.103, 0.111], bsyNeg: 0.000, bsyPos: 0.056 }
};

function interpCoeff(arr, ratio) {
  const r = Math.max(1.0, Math.min(2.0, ratio));
  for (let i = 0; i < RATIOS.length - 1; i++) {
    if (r >= RATIOS[i] && r <= RATIOS[i + 1]) {
      const f = (r - RATIOS[i]) / (RATIOS[i + 1] - RATIOS[i]);
      return arr[i] + f * (arr[i + 1] - arr[i]);
    }
  }
  return arr[arr.length - 1];
}

export function checkSlabCoP1987(inputs) {
  const {
    fcu = 30,
    fy = 460,
    windCase = false,
    cover = 25,
    h = 175,
    slabType = 'two_way',         // 'two_way' | 'one_way'
    edgeCase = 'case1',
    oneWaySupport = 'continuous', // 'simple' | 'continuous' | 'cantilever'
    lx_m = 5.2,
    ly_m = 6.4,
    gk_kPa = 5.6,                 // Unfactored Dead Load (kPa)
    qk_kPa = 3.0,                 // Unfactored Imposed Load (kPa)
    diaX = 12,
    spacingX = 150,
    diaY = 10,
    spacingY = 200
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const pre = stl.prefix;
  const { pcb, pv, pvMax } = conc;
  const { pst } = stl;

  // SLS UNFACTORED WORKING LOAD: w = 1.0·Gk + 1.0·Qk
  const w_kPa = gk_kPa + qk_kPa;
  const ratio = Math.max(1.0, ly_m / Math.max(0.2, lx_m));
  const isTwoWay = slabType === 'two_way' && ratio <= 2.0;

  let MsxPos = 0, MsxNeg = 0, MsyPos = 0, MsyNeg = 0, Vx_kN_m = 0;
  let betaSxPos = 0, betaSxNeg = 0, betaSyPos = 0, betaSyNeg = 0;
  let supportForDefl = 'continuous';

  if (isTwoWay) {
    const c = TABLE_3_15_CASES[edgeCase] || TABLE_3_15_CASES.case1;
    supportForDefl = c.supportType;
    betaSxPos = interpCoeff(c.bsxPos, ratio);
    betaSxNeg = interpCoeff(c.bsxNeg, ratio);
    betaSyPos = c.bsyPos;
    betaSyNeg = c.bsyNeg;
    MsxPos = betaSxPos * w_kPa * lx_m * lx_m;
    MsxNeg = betaSxNeg * w_kPa * lx_m * lx_m;
    MsyPos = betaSyPos * w_kPa * lx_m * lx_m;
    MsyNeg = betaSyNeg * w_kPa * lx_m * lx_m;
    const bvx = c.supportType === 'continuous' ? Math.min(0.55, 0.36 + 0.09 * (ratio - 1)) : Math.min(0.45, 0.33 + 0.08 * (ratio - 1));
    Vx_kN_m = bvx * w_kPa * lx_m;
  } else {
    supportForDefl = oneWaySupport;
    if (oneWaySupport === 'simple') {
      MsxPos = (w_kPa * lx_m * lx_m) / 8;
      Vx_kN_m = 0.5 * w_kPa * lx_m;
    } else if (oneWaySupport === 'cantilever') {
      MsxNeg = (w_kPa * lx_m * lx_m) / 2;
      Vx_kN_m = w_kPa * lx_m;
    } else {
      MsxPos = 0.086 * w_kPa * lx_m * lx_m;
      MsxNeg = 0.086 * w_kPa * lx_m * lx_m;
      Vx_kN_m = 0.6 * w_kPa * lx_m;
    }
  }

  const dx = h - cover - diaX / 2;
  const dy = h - cover - diaX - diaY / 2;
  const minPct = getMinSteelPct(fy, false); // 0.15% T460, 0.25% R250
  const AsMin = (minPct / 100) * 1000 * h;

  const designDir = (M_kNm_m, d_mm) => {
    const M_Nmm = M_kNm_m * 1e6;
    const K = M_Nmm / Math.max(1, pcb * 1000 * d_mm * d_mm); // <= 0.25 (Load-Factor Mr,c = 0.25*pcb*b*d^2)
    const tooThin = K > 0.25;
    const disc = Math.max(0.001, 0.25 - 0.75 * Math.min(K, 0.25));
    const la = Math.min(0.95 * d_mm, d_mm * (0.5 + Math.sqrt(disc)));
    const AsReq = M_Nmm / Math.max(1, pst * la);
    return {
      Mgov: +M_kNm_m.toFixed(2),
      K: +K.toFixed(4),
      kPrime: 0.25,
      z: +la.toFixed(1),
      AsReq: Math.round(AsReq),
      AsDesign: Math.round(Math.max(AsReq, AsMin)),
      tooThin
    };
  };

  const MgovX = Math.max(MsxPos, MsxNeg);
  const MgovY = Math.max(MsyPos, MsyNeg);
  const flexX = designDir(MgovX, dx);
  const flexY = isTwoWay
    ? designDir(MgovY, dy)
    : { Mgov: 0, K: 0, kPrime: 0.25, z: +(0.95 * dy).toFixed(1), AsReq: 0, AsDesign: Math.round(AsMin), tooThin: false };

  const AsProvX = areaPerMeter(diaX, spacingX, 1);
  const AsProvY = areaPerMeter(diaY, spacingY, 1);
  const urFlexX = flexX.tooThin ? Math.max(1.05, flexX.K / 0.25) : flexX.AsDesign / Math.max(1, AsProvX);
  const urFlexY = flexY.tooThin ? Math.max(1.05, flexY.K / 0.25) : flexY.AsDesign / Math.max(1, AsProvY);

  // Working Shear Check (Cl. 3.2.7): v = Vx / (1000 * dx) <= pv (Table 3.1)
  const v = (Vx_kN_m * 1000) / Math.max(1, 1000 * dx);
  const urShear = Math.max(v / pv, v / pvMax);

  // Deflection Control — Cl. 3.1.9 & Table 3.3 Span / Overall Depth (lx / h)
  const basicSpanOverH = isTwoWay
    ? (supportForDefl === 'continuous' ? TABLE_3_3_SPAN_OVERALL_DEPTH.slabTwoWay.continuous : TABLE_3_3_SPAN_OVERALL_DEPTH.slabTwoWay.simple)
    : (TABLE_3_3_SPAN_OVERALL_DEPTH.slabOneWay[supportForDefl] || 35);
  const cl319Factor = getCl319SpanDepthFactor(pst, pcb);
  const allowSpanOverH = +(basicSpanOverH * cl319Factor).toFixed(2);
  const actualSpanOverH = (lx_m * 1000) / h;
  const urDeflection = actualSpanOverH / allowSpanOverH;

  const maxSpacingMain = Math.min(3 * dx, 300);
  const maxSpacingSec = Math.min(3 * dy, 350);
  const spacingPass = spacingX <= maxSpacingMain && spacingY <= maxSpacingSec;
  const urSpacing = spacingPass
    ? Math.min(0.95, Math.max(spacingX / maxSpacingMain, spacingY / maxSpacingSec))
    : Math.max(1.01, Math.max(spacingX / maxSpacingMain, spacingY / maxSpacingSec));

  const formulaSheets = {
    flexureX: [
      {
        label: 'Unfactored Working Load w (SLS) & Short-Span Working Moments',
        formula: isTwoWay ? 'w = 1.0·Gk + 1.0·Qk ;  M_sx = β_sx · w · lx²' : 'w = 1.0·Gk + 1.0·Qk ;  One-way working moment M_x',
        sub: `w = ${gk_kPa} + ${qk_kPa} = ${w_kPa.toFixed(2)} kN/m²; Msx+ = ${MsxPos.toFixed(2)}, Msx− = ${MsxNeg.toFixed(2)} → M_gov,x = ${MgovX.toFixed(2)} kNm/m`
      },
      {
        label: `Short-Span Load-Factor Flexure (pcb = ${pcb}, pst = ${pst} MPa, Cl. 3.1.3)`,
        formula: 'K = M/(pcb·b·dx²) ≤ 0.25 ;  la = dx·[0.5 + √(0.25 − 0.75K)] ≤ 0.95dx ;  Ast = M/(pst·la)',
        sub: `dx = ${dx.toFixed(1)} mm, K = ${flexX.K}, la = ${flexX.z} mm → As,req = ${flexX.AsReq} (min ${minPct}% = ${Math.round(AsMin)}) vs Prov ${pre}${diaX}-${spacingX} (${Math.round(AsProvX)} mm²/m)`
      }
    ],
    flexureY: [
      {
        label: isTwoWay ? 'Long-Span Working Moment & Flexural Steel (Y-Direction)' : `Transverse Distribution Steel (${minPct}% gross)`,
        formula: isTwoWay ? 'M_sy = β_sy · w · lx² ;  Ast,y = max(M_sy/(pst·la_y), As,min)' : `As,dist ≥ ${minPct}% · b · h`,
        sub: isTwoWay
          ? `M_gov,y = ${MgovY.toFixed(2)} kNm/m (dy = ${dy.toFixed(1)} mm) → As,des = ${flexY.AsDesign} vs Prov ${pre}${diaY}-${spacingY} (${Math.round(AsProvY)} mm²/m)`
          : `As,min = ${Math.round(AsMin)} mm²/m vs Prov ${pre}${diaY}-${spacingY} (${Math.round(AsProvY)} mm²/m)`
      }
    ],
    shear: [
      {
        label: 'Working Shear Stress v vs Permissible Concrete Shear pv (Table 3.1)',
        formula: 'v = V_x / (1000 · l_a) ≤ p_v  (No shear links)',
        sub: `v = (${Vx_kN_m.toFixed(1)}×10³) / (1000×${flexX.z}) = ${v.toFixed(3)} MPa ≤ p_v = ${pv} MPa (UR = ${urShear.toFixed(3)})`
      }
    ],
    deflection: [
      {
        label: 'Span / Overall Depth Ratio Check (HK CoP 1987 Table 3.3)',
        formula: '(lx / h)_actual ≤ Table 3.3 Limit (1W: 30/35/12 ; 2W: 35/40)',
        sub: `Actual lx/h = ${Math.round(lx_m * 1000)} / ${h} = ${actualSpanOverH.toFixed(1)} ≤ Allowable ${allowSpanOverH} (UR = ${urDeflection.toFixed(3)}); Spacing X=${spacingX}≤${Math.round(maxSpacingMain)}, Y=${spacingY}≤${Math.round(maxSpacingSec)} mm`
      }
    ]
  };

  const checks = [
    { key: 'Short-Span Flexure Mx (Load-Factor SLS)', ur: urFlexX },
    { key: 'Long-Span / Dist. Steel My (SLS)', ur: urFlexY },
    { key: 'Slab Working Shear v ≤ pv (Table 3.1)', ur: urShear },
    { key: 'Deflection lx/h (Table 3.3)', ur: urDeflection },
    { key: 'Bar Spacing Limit', ur: urSpacing }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'slab',
    material: { fcu, fy, windCase, ...conc, pst },
    geometry: {
      h, cover, lx_m, ly_m,
      aspectRatio: +ratio.toFixed(2),
      slabType: isTwoWay ? 'two_way' : 'one_way',
      dx: +dx.toFixed(1),
      dy: +dy.toFixed(1)
    },
    loading: {
      gk_kPa, qk_kPa,
      n_kPa: +w_kPa.toFixed(2),
      betaSxPos: +betaSxPos.toFixed(4),
      betaSxNeg: +betaSxNeg.toFixed(4),
      betaSyPos: +betaSyPos.toFixed(4),
      betaSyNeg: +betaSyNeg.toFixed(4),
      MsxPos: +MsxPos.toFixed(2),
      MsxNeg: +MsxNeg.toFixed(2),
      MsyPos: +MsyPos.toFixed(2),
      MsyNeg: +MsyNeg.toFixed(2),
      Vx_kN_m: +Vx_kN_m.toFixed(1)
    },
    flexure: {
      x: { ...flexX, AsProv: Math.round(AsProvX), suggested: suggestSpacingBars(flexX.AsDesign, maxSpacingMain, 1, fy), ur: +urFlexX.toFixed(3), pass: urFlexX <= 1.0 },
      y: { ...flexY, AsProv: Math.round(AsProvY), suggested: suggestSpacingBars(flexY.AsDesign, maxSpacingSec, 1, fy), ur: +urFlexY.toFixed(3), pass: urFlexY <= 1.0 },
      AsMin: Math.round(AsMin)
    },
    shear: {
      v: +v.toFixed(3),
      vc: pv,
      pv,
      vMax: pvMax,
      ur: +urShear.toFixed(3),
      pass: urShear <= 1.0
    },
    deflection: {
      basicRatio: allowSpanOverH,
      allowSpanDepth: allowSpanOverH,
      actualSpanDepth: +actualSpanOverH.toFixed(1),
      ur: +urDeflection.toFixed(3),
      pass: urDeflection <= 1.0
    },
    detailing: {
      spacingX, spacingY,
      maxSpacingMain: Math.round(maxSpacingMain),
      maxSpacingSec: Math.round(maxSpacingSec),
      pass: spacingPass
    },
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0 && spacingPass,
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
