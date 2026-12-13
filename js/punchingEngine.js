// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / SLS Design)
// Flat Slab Punching Shear Engine — Clause 3.7.6 (Critical Perimeter at h/2 from Column Face)
// Working Loads V & Mt (Unfactored SLS), Cl. 3.7.6: v = V/(u·d1), unreinforced limit 0.8·pv, ceiling 3.5·pv

import {
  barArea,
  areaPerMeter,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses
} from './rebar.js';

export function checkPunchingCoP1987(inputs) {
  const {
    fcu = 35,
    fyv = 460,                // 460 (T: psv=175) or 250 (R: psv=140)
    windCase = false,
    cover = 25,
    h = 275,                  // flat slab thickness (mm)
    colLocation = 'interior', // 'interior' | 'edge' | 'corner'
    colShape = 'rect',        // 'rect' | 'circular'
    cx = 500,                 // column dimension x (or diameter if circular) (mm)
    cy = 500,                 // column dimension y (mm)
    V_kN = 500,               // Working column reaction / punching load (SLS, unfactored)
    Mt_kNm = 0,               // Working unbalanced moment (SLS, 0 = simplified beta)
    diaX = 16,
    spacingX = 150,
    diaY = 16,
    spacingY = 150,
    linkDia = 10,
    linksPerPerim = 16
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stlV = getSteelPermissibleStresses(fyv, windCase);
  const linkPre = stlV.prefix;
  const { pv, pvMax } = conc;
  const { psv } = stlV;

  // Effective depths (Cl. 3.7.6 uses average effective depth d1 directly, NOT 0.87·d)
  const dx = h - cover - diaX / 2;
  const dy = h - cover - diaX - diaY / 2;
  const d = (dx + dy) / 2;

  const AsX = areaPerMeter(diaX, spacingX, 1);
  const AsY = areaPerMeter(diaY, spacingY, 1);
  const rhoX = (100 * AsX) / (1000 * dx);
  const rhoY = (100 * AsY) / (1000 * dy);
  const rhoAvg = Math.sqrt(Math.max(0.01, rhoX * rhoY));

  // HK CoP 1987 Cl. 3.7.6: Critical perimeter u1 at distance h/2 from column periphery
  let u0 = 0, u1 = 0, xPerim = 0, perimIncrement = 0;
  if (colShape === 'circular' && colLocation === 'interior') {
    u0 = Math.PI * cx;
    u1 = Math.PI * (cx + h);
    xPerim = cx + h;
    perimIncrement = Math.PI * h; // delta u per 0.5h outward step
  } else {
    const c1 = cx;
    const c2 = colShape === 'circular' ? cx : cy;
    if (colLocation === 'interior') {
      u0 = 2 * (c1 + c2);
      u1 = 2 * (c1 + c2) + 4 * h;
      xPerim = c1 + h;
      perimIncrement = 4 * h; // per 0.5h step around all 4 sides
    } else if (colLocation === 'edge') {
      u0 = c1 + 2 * c2;
      u1 = c1 + 2 * c2 + 2 * h;
      xPerim = c1 + h;
      perimIncrement = 2 * h;
    } else {
      u0 = c1 + c2;
      u1 = c1 + c2 + h;
      xPerim = c1 + 0.5 * h;
      perimIncrement = h;
    }
  }

  // Moment transfer magnification factor beta
  const betaSimple = colLocation === 'interior' ? 1.15 : colLocation === 'edge' ? 1.40 : 1.50;
  let beta = betaSimple;
  let betaNote = `Simplified (${colLocation} column)`;
  if (Math.abs(Mt_kNm) > 0.01 && V_kN > 0.1) {
    const betaCalc = 1 + (1.5 * Math.abs(Mt_kNm) * 1e6) / (V_kN * 1000 * xPerim);
    beta = Math.max(betaSimple, betaCalc);
    betaNote = `Moment transfer: max(${betaSimple}, 1 + 1.5·Mt/(V·x))`;
  }

  const Veff_N = beta * Math.abs(V_kN) * 1000;

  // 1. Column Face Shear Stress v0 = Veff / (u0 * d1) <= 3.5 * pv (Cl. 3.7.6)
  const v0 = Veff_N / Math.max(1, u0 * d);
  const urFace = v0 / pvMax;

  // 2. Critical Perimeter u1 (at h/2) Shear Stress v1 = Veff / (u1 * d1) vs 0.8 * pv (Cl. 3.7.6)
  const v1 = Veff_N / Math.max(1, u1 * d);
  const pvUnreinf = +(0.8 * pv).toFixed(3); // Cl. 3.7.6: without shear links, v <= 0.8 * pv
  const needsLinks = v1 > pvUnreinf;
  const maxReinfLimit = pvMax; // Cl. 3.7.6: upper limit 3.5 * pv
  const exceedsMax = v1 > maxReinfLimit;

  // 3. Punching Shear Links (when v1 > 0.8*pv, whole shear carried across 2 inner rings; cap 3.5*pv)
  let AsvReq1 = 0;
  let linkFormula = `v1 ≤ 0.8·pv (${pvUnreinf} MPa, Cl. 3.7.6) — No punching shear reinforcement required`;
  if (needsLinks) {
    AsvReq1 = (0.5 * Veff_N) / psv;
    if (!exceedsMax) {
      linkFormula = `0.8·pv < v1 ≤ 3.5·pv (Cl. 3.7.6): Punching links across 2 inner rings → ΣAsv = 0.5·Veff / psv per ring`;
    } else {
      linkFormula = `FAIL: v1 > 3.5·pv (${maxReinfLimit} MPa, Cl. 3.7.6) — Increase slab thickness h or add drop panel`;
    }
  }

  // Trace successive outer perimeters at 0.5h + 0.5h*k until vk <= 0.8*pv
  const outerPerimeters = [];
  if (needsLinks && !exceedsMax) {
    let k = 1;
    let uk = u1;
    let vk = v1;
    while (vk > pvUnreinf && k <= 8) {
      uk = u1 + k * perimIncrement;
      vk = Veff_N / (uk * d);
      outerPerimeters.push({
        step: k,
        distFromFace_d: +(0.5 + 0.5 * k).toFixed(2),
        u_mm: Math.round(uk),
        v: +vk.toFixed(3),
        needsReinf: vk > pvUnreinf
      });
      k++;
    }
  }

  const totalReinforcedPerimeters = needsLinks
    ? 2 + outerPerimeters.filter(p => p.needsReinf).length
    : 0;

  const AsvProvPerPerim = linksPerPerim * barArea(linkDia);
  const urLinks = needsLinks
    ? (exceedsMax ? Math.max(1.05, v1 / maxReinfLimit) : AsvReq1 / Math.max(1, AsvProvPerPerim))
    : v1 / pvUnreinf;

  const thinSlabWarn = needsLinks && h < 200;

  const formulaSheets = {
    face: [
      {
        label: 'Average Effective Depth d₁ (Cl. 3.7.6)',
        formula: 'd₁ = (d_x + d_y) / 2  (used directly in v = V / (u · d₁))',
        sub: `d_x = ${dx.toFixed(1)}, d_y = ${dy.toFixed(1)} → d₁ = ${d.toFixed(1)} mm (ρ_avg = ${rhoAvg.toFixed(2)}%)`
      },
      {
        label: 'Effective Working Punching Load Veff (SLS — Unfactored)',
        formula: Math.abs(Mt_kNm) > 0.01 ? 'β = max(β_min, 1 + 1.5·M_t/(V·x)) ;  V_eff = β · V' : 'V_eff = β · V  (β = 1.15 int / 1.40 edge / 1.50 corner)',
        sub: `β = ${beta.toFixed(3)} → V_eff = ${beta.toFixed(3)} × ${V_kN} = ${(Veff_N / 1000).toFixed(1)} kN`
      },
      {
        label: 'Column Face Perimeter u0 & Maximum Shear Check (v0 ≤ 3.5·pv, Cl. 3.7.6)',
        formula: 'v_0 = V_eff / (u_0 · d₁) ≤ 3.5 · p_v',
        sub: `u_0 = ${Math.round(u0)} mm → v_0 = (${(Veff_N / 1000).toFixed(1)}×10³) / (${Math.round(u0)}×${d.toFixed(1)}) = ${v0.toFixed(3)} MPa ≤ ${pvMax} MPa (UR = ${urFace.toFixed(3)})`
      }
    ],
    perimeter1: [
      {
        label: 'HK CoP 1987 Cl. 3.7.6 Critical Perimeter u1 (at h/2 from Column Face)',
        formula: colShape === 'circular' && colLocation === 'interior'
          ? 'u_1 = π·(D + h) ;  v_1 = V_eff / (u_1 · d₁)'
          : 'u_1 = u_0 + k·h (4h int / 2h edge / 1h corner) ;  v_1 = V_eff / (u_1 · d₁)',
        sub: `u_1 = ${Math.round(u1)} mm → v_1 = (${(Veff_N / 1000).toFixed(1)}×10³) / (${Math.round(u1)}×${d.toFixed(1)}) = ${v1.toFixed(3)} MPa`
      },
      {
        label: 'Permissible Punching Shear Limits (Cl. 3.7.6 & Table 3.1)',
        formula: 'Unreinforced limit = 0.8 · p_v ;  Upper ceiling = 3.5 · p_v',
        sub: `C${fcu}: p_v = ${pv} MPa → 0.8·p_v = ${pvUnreinf} MPa, 3.5·p_v = ${maxReinfLimit} MPa`
      },
      {
        label: 'Punching Shear Links ΣAsv per Perimeter (Cl. 3.7.6, Table 3.2 psv)',
        formula: needsLinks
          ? 'ΣAsv = 0.5 · V_eff / p_sv  (per ring across 2 inner rings when v₁ > 0.8·p_v)'
          : 'v_1 ≤ 0.8·p_v → No punching shear reinforcement required',
        sub: needsLinks
          ? `Required ΣAsv = ${Math.round(AsvReq1)} mm²/ring vs Provided ${linksPerPerim}-${linkPre}${linkDia} (${Math.round(AsvProvPerPerim)} mm²/ring, UR = ${urLinks.toFixed(3)}); Total rings = ${totalReinforcedPerimeters}`
          : `v_1 = ${v1.toFixed(3)} ≤ 0.8·p_v = ${pvUnreinf} MPa (UR = ${(v1 / pvUnreinf).toFixed(3)})`
      }
    ]
  };

  const checks = [
    { key: 'Column Face Shear v0 ≤ 3.5·pv (Cl. 3.7.6)', ur: urFace },
    { key: needsLinks ? 'Punching Links & v1 ≤ 3.5·pv (Cl. 3.7.6)' : 'Critical Perimeter h/2: v1 ≤ 0.8·pv (Cl. 3.7.6)', ur: urLinks }
  ];
  if (thinSlabWarn) {
    checks.push({ key: 'Min Slab Thickness h ≥ 200mm for Links', ur: 200 / h });
  }
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'punching',
    material: { fcu, fyv, windCase, ...conc, psv },
    geometry: {
      h, cover, colLocation, colShape, cx, cy: colShape === 'circular' ? cx : cy,
      dx: +dx.toFixed(1), dy: +dy.toFixed(1), d: +d.toFixed(1), la: +d.toFixed(1),
      u0: Math.round(u0), u1: Math.round(u1),
      rhoAvg: +rhoAvg.toFixed(2)
    },
    forces: {
      V_kN, Mt_kNm,
      beta: +beta.toFixed(3),
      betaNote,
      Veff_kN: +(Veff_N / 1000).toFixed(1)
    },
    face: {
      v0: +v0.toFixed(3),
      vMax: pvMax,
      ur: +urFace.toFixed(3),
      pass: urFace <= 1.0
    },
    perimeter1: {
      v1: +v1.toFixed(3),
      vc: pvUnreinf,
      pv,
      pvUnreinf,
      twoVc: maxReinfLimit,
      vMax: maxReinfLimit,
      needsLinks,
      exceeds2vc: exceedsMax,
      linkFormula,
      AsvReq1: Math.round(AsvReq1),
      AsvProvPerPerim: Math.round(AsvProvPerPerim),
      totalReinforcedPerimeters,
      outerPerimeters,
      thinSlabWarn,
      ur: +urLinks.toFixed(3),
      pass: !exceedsMax && (!needsLinks || AsvProvPerPerim >= AsvReq1) && !thinSlabWarn
    },
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0 && !exceedsMax && !thinSlabWarn,
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
