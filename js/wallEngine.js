// HK CoP for the Structural Use of Concrete 1987 (BS 8110:1985) — RC Structural Wall Engine
// Stocky/Slender Braced & Unbraced Walls (Cl. 3.9.3), In-Plane & Out-of-Plane N–M,
// In-Plane Horizontal Shear (Table 3.9, vmax=5.0), and HK Detailing (Table 3.27 / Cl. 3.12.5)

import { barArea, areaPerMeter, barPrefix, calcConcreteShearVc, getMaxShearStress } from './rebar.js';
import { computeNMEnvelope, getMomentCapacityAtN } from './columnEngine.js';

export function checkWallCoP1987(inputs) {
  const {
    fcu = 35,
    fy = 460,
    cover = 35,
    hw = 300,
    Lw = 3600,
    l0_m = 3.6,
    bracing = 'braced',
    beta = 0.75,
    N_kN = 4500,
    Min_kNm = 4200,
    Mout_kNm_m = 22,
    V_kN = 1250,
    vertDia = 16,
    vertSpacing = 150,
    horizDia = 12,
    horizSpacing = 175
  } = inputs;

  const pre = barPrefix(fy);
  const Ac = hw * Lw;
  const nStations = Math.max(2, Math.floor((Lw - 2 * cover) / Math.max(50, vertSpacing)) + 1);
  const aSingleVert = barArea(vertDia);
  const AscTotal = nStations * 2 * aSingleVert;
  const AscPerM = areaPerMeter(vertDia, vertSpacing, 2);
  const AshPerM = areaPerMeter(horizDia, horizSpacing, 2);
  const rhoVertPct = (100 * AscPerM) / (hw * 1000);
  const rhoHorizPct = (100 * AshPerM) / (hw * 1000);

  // 1. SLENDERNESS & OUT-OF-PLANE (Cl. 3.9.3)
  const le_mm = beta * l0_m * 1000;
  const slenderness = le_mm / hw;
  const stockyLimit = bracing === 'braced' ? 15 : 10;
  const maxSlendLimit = bracing === 'braced' ? 40 : 30;
  const isSlender = slenderness > stockyLimit;

  const dVertOut = cover + horizDia + vertDia / 2;
  const envOut = computeNMEnvelope(1000, hw, [{ dist: dVertOut, area: AscPerM / 2 }, { dist: hw - dVertOut, area: AscPerM / 2 }], fcu, fy);

  const Nw_kN_m = N_kN / (Lw / 1000);
  const Kout = Math.min(1.0, Math.max(0.1, (envOut.Nuz_kN - Nw_kN_m) / Math.max(1, envOut.Nuz_kN - envOut.Nbal_kN)));
  const auOut = isSlender ? ((1 / 2000) * Math.pow(le_mm / hw, 2) * Kout * hw) : 0;
  const MaddOut_kNm_m = (Nw_kN_m * auOut) / 1000;
  const eMinOut = Math.max(0.05 * hw, 20);
  const MminOut_kNm_m = (Nw_kN_m * eMinOut) / 1000;
  const MdesOut_kNm_m = Math.max(Math.abs(Mout_kNm_m) + MaddOut_kNm_m, MminOut_kNm_m);

  const McapOut_kNm_m = getMomentCapacityAtN(envOut, Nw_kN_m);
  const nwSimpleCap_kN_m = (0.35 * fcu * (1000 * hw - AscPerM) + 0.67 * fy * AscPerM) / 1000;
  const urOutOfPlane = Nw_kN_m > envOut.Nuz_kN ? 9.99 : (McapOut_kNm_m > 0.1 ? MdesOut_kNm_m / McapOut_kNm_m : 9.99);

  // 2. IN-PLANE N-M
  const endClear = cover + horizDia + vertDia / 2;
  const inPlaneBars = [];
  for (let i = 0; i < nStations; i++) {
    inPlaneBars.push({ dist: endClear + (i / (nStations - 1)) * (Lw - 2 * endClear), area: 2 * aSingleVert });
  }
  const envIn = computeNMEnvelope(hw, Lw, inPlaneBars, fcu, fy);
  const McapIn_kNm = getMomentCapacityAtN(envIn, N_kN);
  const urInPlane = N_kN > envIn.Nuz_kN ? 9.99 : (McapIn_kNm > 0.1 ? Math.abs(Min_kNm) / McapIn_kNm : (Math.abs(Min_kNm) > 0 ? 9.99 : N_kN / envIn.Ncap_kN));

  // 3. IN-PLANE SHEAR (Table 3.9, vmax = 5.0 MPa)
  const dEffShear = 0.8 * Lw;
  const v = (Math.abs(V_kN) * 1000) / (hw * dEffShear);
  const vMax = getMaxShearStress(fcu);
  const vcBase = calcConcreteShearVc(0.25 * AscTotal, hw, Math.min(dEffShear, 1000), fcu, true).vc;
  const axialStress = (N_kN * 1000) / Ac;
  const vcEnh = Math.min(vMax - vcBase, 0.2 * axialStress);
  const vcWall = +(vcBase + Math.max(0, vcEnh)).toFixed(3);

  const fyvd = 0.87 * fy;
  const AshSvProv = (2 * barArea(horizDia)) / Math.max(1, horizSpacing);
  const AshSvReq = v > vcWall + 0.4 ? (hw * (v - vcWall)) / fyvd : (0.4 * hw) / fyvd;
  const urShear = Math.max(v / vMax, v > vcWall ? AshSvReq / Math.max(0.01, AshSvProv) : 0);

  // 4. CoP 1987 WALL DETAILING (Table 3.27: 0.40% vert, 0.25% T460 / 0.30% R250 horiz)
  const minVertPct = 0.40;
  const maxVertPct = 4.00;
  const minHorizPct = Number(fy) <= 300 ? 0.30 : 0.25;
  const maxBarSp = Math.min(3 * hw, 400);
  const detIssues = [];
  if (rhoVertPct < minVertPct) detIssues.push(`Vertical ρv = ${rhoVertPct.toFixed(2)}% < min 0.40%`);
  if (rhoVertPct > maxVertPct) detIssues.push(`Vertical ρv = ${rhoVertPct.toFixed(2)}% > max 4.00%`);
  if (rhoHorizPct < minHorizPct) detIssues.push(`Horizontal ρh = ${rhoHorizPct.toFixed(2)}% < min ${minHorizPct}%`);
  if (vertSpacing > maxBarSp) detIssues.push(`Vert spacing ${vertSpacing} > max ${maxBarSp} mm`);
  if (horizSpacing > maxBarSp) detIssues.push(`Horiz spacing ${horizSpacing} > max ${maxBarSp} mm`);
  if (slenderness > maxSlendLimit) detIssues.push(`Slenderness le/hw = ${slenderness.toFixed(1)} > max ${maxSlendLimit}`);
  const needsLinks = rhoVertPct > 2.0;
  const detailingPass = detIssues.length === 0;

  const formulaSheets = {
    inPlane: [
      {
        label: 'Wall Cross-Section & Distributed Vertical Bars (2 Faces)',
        formula: 'Ac = hw · Lw ;  Asc,tot = 2 · n_stations · A_bar ;  N_uz = 0.45·fcu·(Ac − Asc) + 0.87·fy·Asc',
        sub: `Ac = ${hw}×${Lw} = ${Ac} mm², ${nStations * 2} bars ${pre}${vertDia} (Asc = ${Math.round(AscTotal)} mm²) → N_uz = ${envIn.Nuz_kN} kN`
      },
      {
        label: 'In-Plane Strain-Compatibility N–M Interaction (Cl. 3.9.3)',
        formula: 'M_in ≤ M_cap,in(N)  (CoP 1987 uniform 0.9x stress block)',
        sub: `At N = ${N_kN} kN: Applied M_in = ${Math.abs(Min_kNm)} kNm vs Capacity M_cap,in = ${McapIn_kNm.toFixed(1)} kNm (UR = ${urInPlane.toFixed(3)})`
      }
    ],
    outOfPlane: [
      {
        label: 'Wall Slenderness & Axial Load per Meter Run (Cl. 3.9.3.1 & 3.9.3.6)',
        formula: 'l_e = β·l_0 ;  l_e/hw ≤ 15 (braced) or 10 (unbraced) ;  n_w = N / L_w',
        sub: `l_e = ${Math.round(le_mm)} mm → l_e/hw = ${slenderness.toFixed(1)} (${isSlender ? 'SLENDER' : 'STOCKY'}, max ${maxSlendLimit}); n_w = ${Nw_kN_m.toFixed(1)} kN/m (Braced cap = ${nwSimpleCap_kN_m.toFixed(1)} kN/m)`
      },
      {
        label: 'Out-of-Plane Additional Moment & Capacity (Cl. 3.9.3.7)',
        formula: 'e_min = max(0.05·hw, 20) ;  M_add = n_w·(l_e/hw)²·K·hw/2000 ;  M_des,out = max(|M_out| + M_add, n_w·e_min)',
        sub: `M_add = ${MaddOut_kNm_m.toFixed(1)}, M_min = ${MminOut_kNm_m.toFixed(1)} → M_des,out = ${MdesOut_kNm_m.toFixed(1)} vs M_cap,out = ${McapOut_kNm_m.toFixed(1)} kNm/m (UR = ${urOutOfPlane.toFixed(3)})`
      }
    ],
    shear: [
      {
        label: 'In-Plane Horizontal Shear Stress (Cl. 3.4.5, vmax ≤ 5.0 MPa)',
        formula: 'd_eff = 0.8·Lw ;  v = V / (hw · d_eff) ≤ v_max = min(0.8·√fcu, 5.0)',
        sub: `d_eff = ${Math.round(dEffShear)} mm → v = ${v.toFixed(2)} MPa (≤ ${vMax} MPa)`
      },
      {
        label: 'Axial-Enhanced Wall Shear vc,wall & Horizontal Bars (Table 3.9)',
        formula: 'v_c,wall = v_c + 0.2·(N/Ac) ;  Ash/sh ≥ max[ hw·(v − v_c,wall)/(0.87·fy), 0.4·hw/(0.87·fy) ]',
        sub: `v_c = ${vcBase} → v_c,wall = ${vcWall} MPa; Ash/sh Req = ${AshSvReq.toFixed(3)} vs Prov 2L-${pre}${horizDia}-${horizSpacing} (${AshSvProv.toFixed(3)} mm²/mm)`
      }
    ],
    detailing: [
      {
        label: 'HK CoP Concrete 1987 Wall Steel Ratios & Spacing (Table 3.27 & Cl. 3.12.5)',
        formula: `0.40% ≤ ρ_v ≤ 4.00% ;  ρ_h ≥ ${minHorizPct}% ;  s_max ≤ min(3·hw, 400 mm)`,
        sub: `ρ_v = ${rhoVertPct.toFixed(2)}% (${Math.round(AscPerM)} mm²/m), ρ_h = ${rhoHorizPct.toFixed(2)}% (${Math.round(AshPerM)} mm²/m); s_v = ${vertSpacing}, s_h = ${horizSpacing} ≤ ${maxBarSp} mm`
      }
    ]
  };

  const checks = [
    { key: 'In-Plane N–M Interaction (Cl. 3.9.3)', ur: urInPlane },
    { key: 'Out-of-Plane Axial + Bending (Cl. 3.9.3.7)', ur: urOutOfPlane },
    { key: 'In-Plane Horizontal Shear (Table 3.9)', ur: urShear },
    { key: 'HK 1987 Wall Detailing (Table 3.27)', ur: detailingPass ? Math.min(0.95, slenderness / maxSlendLimit) : 1.05 }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'wall',
    geometry: { hw, Lw, cover, l0_m, bracing, beta, Ac, nStations },
    rebar: { vertDia, vertSpacing, horizDia, horizSpacing, AscTotal: Math.round(AscTotal), AscPerM: Math.round(AscPerM), AshPerM: Math.round(AshPerM), rhoVertPct: +rhoVertPct.toFixed(2), rhoHorizPct: +rhoHorizPct.toFixed(2), needsLinks },
    slenderness: { le_mm: Math.round(le_mm), slenderness: +slenderness.toFixed(1), stockyLimit, maxSlendLimit, isSlender },
    inPlane: { N_kN, Min_kNm: Math.abs(Min_kNm), McapIn_kNm: +McapIn_kNm.toFixed(1), Nuz_kN: envIn.Nuz_kN, Ncap_kN: envIn.Ncap_kN, envIn, ur: +urInPlane.toFixed(3), pass: urInPlane <= 1.0 },
    outOfPlane: { Nw_kN_m: +Nw_kN_m.toFixed(1), nwSimpleCap_kN_m: +nwSimpleCap_kN_m.toFixed(1), MaddOut_kNm_m: +MaddOut_kNm_m.toFixed(1), MminOut_kNm_m: +MminOut_kNm_m.toFixed(1), MdesOut_kNm_m: +MdesOut_kNm_m.toFixed(1), McapOut_kNm_m: +McapOut_kNm_m.toFixed(1), ur: +urOutOfPlane.toFixed(3), pass: urOutOfPlane <= 1.0 },
    shear: { v: +v.toFixed(2), vMax, vcWall, AshSvReq: +AshSvReq.toFixed(3), AshSvProv: +AshSvProv.toFixed(3), ur: +urShear.toFixed(3), pass: urShear <= 1.0 },
    detailing: { pass: detailingPass, issues: detIssues, minVertPct, maxVertPct, minHorizPct, maxBarSp, needsLinks },
    formulaSheets,
    summary: { pass: governing.ur <= 1.0 && detailingPass, maxUR: +governing.ur.toFixed(3), governingCheck: governing.key }
  };
}
