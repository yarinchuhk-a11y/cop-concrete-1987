// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// RC Structural Wall Design Engine — Working Loads (P, M_in, M_out, V — Unfactored SLS)
// Covers:
//  1. Table 3.9 Long Wall Reduction Coefficient Cr (le/hw = 15..57)
//  2. Out-of-Plane Working-Load N–M Check (1m strip reduced by Cr)
//  3. In-Plane Working-Load N–M Check (Multi-station distributed 2L vertical bars)
//  4. In-Plane Working Horizontal Shear Check (Table 3.1 pv, max 4·pv, whole shear if v > pv)
//  5. Detailing (0.40%–4.00% vert, 0.25% T460 / 0.30% R250 horiz)

import {
  barArea,
  areaPerMeter,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getLongColumnReductionCr
} from './rebar.js';
import { computeWorkingNMEnvelope, getMomentCapacityAtN } from './columnEngine.js';

export function checkWallCoP1987(inputs) {
  const {
    fcu = 35,
    fy = 460,
    windCase = false,
    cover = 35,
    hw = 300,
    Lw = 3600,
    l0_m = 3.8,
    bracing = 'braced',
    beta = 0.75,
    N_kN = 3200,       // Working Total Axial Load P (SLS)
    Min_kNm = 3000,    // Working In-Plane Moment (SLS)
    Mout_kNm_m = 18,   // Working Out-of-Plane Moment (SLS, kNm/m)
    V_kN = 900,        // Working In-Plane Shear Force (SLS)
    vertDia = 16,
    vertSpacing = 150,
    horizDia = 12,
    horizSpacing = 175
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const pre = stl.prefix;
  const { pcc, pv, pvMax } = conc;
  const { pst, psc, psv } = stl;

  const Ac = hw * Lw;
  const AscPerM = areaPerMeter(vertDia, vertSpacing, 2);
  const AshPerM = areaPerMeter(horizDia, horizSpacing, 2);
  const rhoVertPct = (100 * AscPerM) / (hw * 1000);
  const rhoHorizPct = (100 * AshPerM) / (hw * 1000);
  const nStations = Math.max(2, Math.floor((Lw - 2 * cover) / vertSpacing) + 1);
  const AscTotal = nStations * 2 * barArea(vertDia);

  // 1. SLENDERNESS & TABLE 3.9 REDUCTION COEFFICIENT Cr
  const le_mm = beta * l0_m * 1000;
  const slenderness = le_mm / hw;
  const Cr = getLongColumnReductionCr(slenderness);
  const isSlender = slenderness > 15;
  const maxSlendLimit = bracing === 'braced' ? 40 : 30;

  // 2. OUT-OF-PLANE WORKING-LOAD N-M (1m strip, reduced by Cr)
  const Nw_kN_m = N_kN / (Lw / 1000);
  const dVertEdge = cover + horizDia + vertDia / 2;
  const outPlaneBars = [
    { dist: dVertEdge, area: AscPerM / 2 },
    { dist: hw - dVertEdge, area: AscPerM / 2 }
  ];
  const envOut = computeWorkingNMEnvelope(1000, hw, outPlaneBars, fcu, fy, windCase);
  const nwAllow_kN_m = +(Cr * envOut.Ncap_kN).toFixed(1);
  const nwEq = Cr > 0.01 ? Nw_kN_m / Cr : 1e9;
  const McapOut_kNm_m = +(Cr * getMomentCapacityAtN(envOut, nwEq)).toFixed(1);

  const MminOut_kNm_m = (Nw_kN_m * Math.max(0.05 * hw, 20)) / 1000;
  const MdesOut_kNm_m = Math.max(Math.abs(Mout_kNm_m), MminOut_kNm_m);
  const urOutOfPlane = (Cr <= 0.01 || Nw_kN_m > nwAllow_kN_m)
    ? (Cr <= 0.01 ? 9.99 : Nw_kN_m / Math.max(1, nwAllow_kN_m))
    : Math.max(Nw_kN_m / Math.max(1, nwAllow_kN_m), McapOut_kNm_m > 0.1 ? MdesOut_kNm_m / McapOut_kNm_m : 9.99);

  // 3. IN-PLANE WORKING-LOAD N-M (full wall length Lw)
  const inPlaneBars = [];
  for (let i = 0; i < nStations; i++) {
    const pos = dVertEdge + (i / Math.max(1, nStations - 1)) * (Lw - 2 * dVertEdge);
    inPlaneBars.push({ dist: pos, area: 2 * barArea(vertDia) });
  }
  const envIn = computeWorkingNMEnvelope(hw, Lw, inPlaneBars, fcu, fy, windCase);
  const McapIn_kNm = getMomentCapacityAtN(envIn, N_kN);
  const urInPlane = N_kN > envIn.Nuz_kN
    ? 9.99
    : (McapIn_kNm > 0.1 ? Math.abs(Min_kNm) / McapIn_kNm : (Math.abs(Min_kNm) > 0 ? 9.99 : N_kN / Math.max(1, envIn.Ncap_kN)));

  // 4. IN-PLANE WORKING HORIZONTAL SHEAR (Table 3.1 pv, max 4*pv)
  const dEffShear = 0.8 * Lw;
  const v = (Math.abs(V_kN) * 1000) / Math.max(1, hw * dEffShear);
  const AshSvProv = (2 * barArea(horizDia)) / Math.max(1, horizSpacing);
  const AshSvReq = v > pv ? (Math.abs(V_kN) * 1000) / (psv * dEffShear) : 0.0015 * hw;
  const urShear = Math.max(v / pvMax, v > pv ? AshSvReq / Math.max(0.01, AshSvProv) : v / pv);

  // 5. WALL DETAILING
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
  const urDet = detailingPass ? Math.min(0.95, slenderness / maxSlendLimit) : 1.05;

  const formulaSheets = {
    inPlane: [
      {
        label: 'Wall Cross-Section & Permissible Axial Capacity P0 (Tables 3.1–3.2)',
        formula: 'Ac = hw · Lw ;  P_0 = p_cc·(Ac − Asc) + p_sc·Asc',
        sub: `Ac = ${hw}×${Lw} = ${Ac} mm², ${nStations * 2} bars ${pre}${vertDia} (Asc = ${Math.round(AscTotal)} mm²) → P_0 = ${envIn.Nuz_kN} kN`
      },
      {
        label: 'In-Plane Working-Load N–M Interaction (SLS)',
        formula: 'M_in ≤ M_cap,in(P)  (Concrete stress pcc, Steel [-pst, +psc])',
        sub: `At Working P = ${N_kN} kN: M_in = ${Math.abs(Min_kNm)} kNm vs Capacity = ${McapIn_kNm.toFixed(1)} kNm (UR = ${urInPlane.toFixed(3)})`
      }
    ],
    outOfPlane: [
      {
        label: 'Wall Slenderness & Table 3.9 Reduction Coefficient Cr',
        formula: 'l_e = β·l_0 ;  C_r = Table 3.9(l_e/hw) ;  n_w,allow = C_r · P_0,1m',
        sub: `l_e/hw = ${slenderness.toFixed(1)} (${isSlender ? 'SLENDER' : 'STOCKY'}) → C_r = ${Cr.toFixed(3)}; n_w = ${Nw_kN_m.toFixed(1)} vs Allow = ${nwAllow_kN_m} kN/m`
      },
      {
        label: 'Out-of-Plane Working Moment vs Reduced Capacity',
        formula: 'M_des,out = max(|M_out|, n_w·max(0.05hw, 20)) ≤ C_r · M_cap,out(n_w/C_r)',
        sub: `M_des,out = ${MdesOut_kNm_m.toFixed(1)} kNm/m vs C_r·M_cap,out = ${McapOut_kNm_m.toFixed(1)} kNm/m (UR = ${urOutOfPlane.toFixed(3)})`
      }
    ],
    shear: [
      {
        label: 'In-Plane Working Shear Stress v vs pv & 4·pv (Table 3.1)',
        formula: 'd_eff = 0.8·Lw ;  v = V / (hw · d_eff) ≤ 4·p_v ;  if v > p_v → Ash/sh = V / (p_sv·d_eff)',
        sub: `v = ${v.toFixed(2)} MPa (pv = ${pv}, 4·pv = ${pvMax} MPa); Req Ash/sh = ${AshSvReq.toFixed(3)} vs Prov 2L-${pre}${horizDia}-${horizSpacing} (${AshSvProv.toFixed(3)} mm²/mm)`
      }
    ],
    detailing: [
      {
        label: 'HK CoP 1987 Wall Steel Ratios & Spacing',
        formula: `0.40% ≤ ρ_v ≤ 4.00% ;  ρ_h ≥ ${minHorizPct}% ;  s_max ≤ min(3·hw, 400 mm)`,
        sub: `ρ_v = ${rhoVertPct.toFixed(2)}%, ρ_h = ${rhoHorizPct.toFixed(2)}%; s_v = ${vertSpacing}, s_h = ${horizSpacing} ≤ ${maxBarSp} mm`
      }
    ]
  };

  const checks = [
    { key: 'In-Plane Working N–M (SLS)', ur: urInPlane },
    { key: 'Out-of-Plane N–M (Table 3.9 Cr)', ur: urOutOfPlane },
    { key: 'In-Plane Working Shear (Table 3.1)', ur: urShear },
    { key: 'Wall Detailing & Slenderness', ur: urDet }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'wall',
    material: { fcu, fy, windCase, ...conc, pst, psc, psv },
    geometry: { hw, Lw, cover, l0_m, bracing, beta, Ac, nStations },
    rebar: { vertDia, vertSpacing, horizDia, horizSpacing, AscTotal: Math.round(AscTotal), AscPerM: Math.round(AscPerM), AshPerM: Math.round(AshPerM), rhoVertPct: +rhoVertPct.toFixed(2), rhoHorizPct: +rhoHorizPct.toFixed(2), needsLinks },
    slenderness: { le_mm: Math.round(le_mm), slenderness: +slenderness.toFixed(1), Cr, stockyLimit: 15, maxSlendLimit, isSlender },
    inPlane: { N_kN, Min_kNm: Math.abs(Min_kNm), McapIn_kNm: +McapIn_kNm.toFixed(1), Nuz_kN: envIn.Nuz_kN, Ncap_kN: envIn.Ncap_kN, envIn, ur: +urInPlane.toFixed(3), pass: urInPlane <= 1.0 },
    outOfPlane: { Nw_kN_m: +Nw_kN_m.toFixed(1), nwSimpleCap_kN_m: nwAllow_kN_m, MminOut_kNm_m: +MminOut_kNm_m.toFixed(1), MdesOut_kNm_m: +MdesOut_kNm_m.toFixed(1), McapOut_kNm_m, ur: +urOutOfPlane.toFixed(3), pass: urOutOfPlane <= 1.0 },
    shear: { v: +v.toFixed(2), pv, vMax: pvMax, vcWall: pv, AshSvReq: +AshSvReq.toFixed(3), AshSvProv: +AshSvProv.toFixed(3), ur: +urShear.toFixed(3), pass: urShear <= 1.0 && v <= pvMax },
    detailing: { pass: detailingPass, issues: detIssues, minVertPct, maxVertPct, minHorizPct, maxBarSp, needsLinks },
    formulaSheets,
    summary: { pass: governing.ur <= 1.0 && detailingPass, maxUR: +governing.ur.toFixed(3), governingCheck: governing.key }
  };
}
