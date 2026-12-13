// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// Detailed Pad Footing Design Engine — Cl. 3.5 (100% Working Loads SLS — NO ULS Load Factors!)
// Covers:
//  1. SLS 4-Corner Soil Bearing Pressure & Uplift / Kern Check (γc = 24.0 kN/m³, γs = 19.0 kN/m³)
//  2. Working-Load Flexure at All 4 Column Faces (Load-Factor Cl. 3.1.3: Mr,c = 0.25·pcb·b·d²)
//  3. Working-Load One-Way Shear at 1.0d from All 4 Column Faces (v = V/(1000·la) ≤ pv, Table 3.1)
//  4. Working-Load Two-Way Punching Shear at Face u0 (≤ 4·pv) & Clipped h/2 Perimeter u1 (Cl. 3.5 & Cl. 3.7.6)
//  5. Tension Anchorage Length (Table 3.1 pba, +40% deformed) & Bar Spacing

import {
  areaPerMeter,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getEffectiveBondStress,
  getMinSteelPct,
  suggestSpacingBars
} from './rebar.js';

const GAMMA_CONC = 24.0; // kN/m3
const GAMMA_SOIL = 19.0; // kN/m3

function fmt(n, dec = 2) {
  return Number.isFinite(n) ? Number(n).toFixed(dec) : '0';
}

export function checkFootingCoP1987(inputs) {
  const {
    fcu = 30,
    fy = 460,
    windCase = false,
    cover = 50,
    Lx_m = 3.2,
    Ly_m = 3.2,
    h = 750,
    soilDepth_m = 0.5,
    cx = 500,
    cy = 500,
    eccentric = false,
    ex_col_mm = 0,
    ey_col_mm = 0,
    qAllow_kPa = 250,
    // ALL DESIGN ACTIONS ARE WORKING LOADS (SLS — UNFACTORED)
    Nsls_kN = 1650,
    Mxsls_kNm = 120,
    Mysls_kNm = 60,
    diaX = 20,
    spacingX = 150,
    diaY = 20,
    spacingY = 150
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const bond = getEffectiveBondStress(fcu, fy, windCase);
  const pre = stl.prefix;
  const { pcb, pv, pvMax } = conc;
  const { pst } = stl;

  const Lx_mm = Math.max(500, Lx_m * 1000);
  const Ly_mm = Math.max(500, Ly_m * 1000);
  const A_ftg = Lx_m * Ly_m;

  const maxEx = Math.max(0, (Lx_mm - cx) / 2);
  const maxEy = Math.max(0, (Ly_mm - cy) / 2);
  const ex_mm = eccentric ? Math.max(-maxEx, Math.min(maxEx, ex_col_mm)) : 0;
  const ey_mm = eccentric ? Math.max(-maxEy, Math.min(maxEy, ey_col_mm)) : 0;
  const ex_m = ex_mm / 1000;
  const ey_m = ey_mm / 1000;
  const isEccentric = Math.abs(ex_mm) > 0.5 || Math.abs(ey_mm) > 0.5;

  const aX_right = Math.max(0, Lx_m / 2 - ex_m - cx / 2000);
  const aX_left  = Math.max(0, Lx_m / 2 + ex_m - cx / 2000);
  const aY_top   = Math.max(0, Ly_m / 2 - ey_m - cy / 2000);
  const aY_bot   = Math.max(0, Ly_m / 2 + ey_m - cy / 2000);

  const dx = h - cover - diaX / 2;
  const dy = h - cover - diaX - diaY / 2;
  const dAvg = (dx + dy) / 2;

  const wConc_kPa = GAMMA_CONC * (h / 1000);
  const wSoil_kPa = GAMMA_SOIL * soilDepth_m;
  const Wself_kN = (wConc_kPa + wSoil_kPa) * A_ftg;
  const Ptot_sls = Nsls_kN + Wself_kN;

  // =========================================================================
  // 1. SLS BEARING PRESSURE, ECCENTRICITY & UPLIFT
  // =========================================================================
  const Mxtot_sls = Mxsls_kNm + Nsls_kN * ex_m;
  const Mytot_sls = Mysls_kNm + Nsls_kN * ey_m;

  const ex_tot_m = Ptot_sls > 0.1 ? Mxtot_sls / Ptot_sls : 0;
  const ey_tot_m = Ptot_sls > 0.1 ? Mytot_sls / Ptot_sls : 0;
  const kernRatio = (6 * Math.abs(ex_tot_m)) / Lx_m + (6 * Math.abs(ey_tot_m)) / Ly_m;

  const Zx_soil = (Ly_m * Lx_m * Lx_m) / 6;
  const Zy_soil = (Lx_m * Ly_m * Ly_m) / 6;
  const qAvg_sls = Ptot_sls / A_ftg;
  const dqX_sls = Mxtot_sls / Zx_soil;
  const dqY_sls = Mytot_sls / Zy_soil;

  const qRight_sls = qAvg_sls + dqX_sls;
  const qLeft_sls  = qAvg_sls - dqX_sls;

  const qCorners_sls = [
    qAvg_sls + dqX_sls + dqY_sls,
    qAvg_sls + dqX_sls - dqY_sls,
    qAvg_sls - dqX_sls + dqY_sls,
    qAvg_sls - dqX_sls - dqY_sls
  ];
  const qMax_elastic = Math.max(...qCorners_sls);
  const qMin_sls = Math.min(...qCorners_sls);
  const hasUplift = qMin_sls < -0.05;

  let qMax_sls = qMax_elastic;
  let upliftNote = 'No base tension (q_min ≥ 0, resultant within middle-third kern)';
  if (hasUplift) {
    const effLx = Math.max(0.2 * Lx_m, 3 * (Lx_m / 2 - Math.abs(ex_tot_m)));
    const effLy = Math.max(0.2 * Ly_m, 3 * (Ly_m / 2 - Math.abs(ey_tot_m)));
    if (Math.abs(ey_tot_m) < 0.005 && Math.abs(ex_tot_m) > Lx_m / 6) {
      qMax_sls = (2 * Ptot_sls) / (Ly_m * effLx);
      upliftNote = `Uniaxial uplift: cracked contact length = ${fmt(effLx, 2)}m, redistributed q_max = ${fmt(qMax_sls, 1)} kPa`;
    } else if (Math.abs(ex_tot_m) < 0.005 && Math.abs(ey_tot_m) > Ly_m / 6) {
      qMax_sls = (2 * Ptot_sls) / (Lx_m * effLy);
      upliftNote = `Uniaxial uplift: cracked contact length = ${fmt(effLy, 2)}m, redistributed q_max = ${fmt(qMax_sls, 1)} kPa`;
    } else {
      upliftNote = `Biaxial base uplift (q_min = ${fmt(qMin_sls, 1)} kPa < 0, kern = ${fmt(kernRatio, 2)} > 1.0)`;
    }
  }
  const urBearing = qMax_sls / Math.max(1, qAllow_kPa);

  // =========================================================================
  // 2. NET WORKING SOIL PRESSURE (SLS) & 4-FACE FLEXURE (Load-Factor Cl. 3.1.3)
  // =========================================================================
  const qnet_avg = Nsls_kN / A_ftg;
  const dqnet_X = Mxtot_sls / Zx_soil;
  const dqnet_Y = Mytot_sls / Zy_soil;
  const qnet_peak = qnet_avg + Math.abs(dqnet_X) + Math.abs(dqnet_Y);

  const qxAt = x_m => Math.max(0, qnet_avg + (2 * dqnet_X / Lx_m) * x_m);
  const qyAt = y_m => Math.max(0, qnet_avg + (2 * dqnet_Y / Ly_m) * y_m);

  const xFaceR = ex_m + cx / 2000;
  const xFaceL = ex_m - cx / 2000;
  const yFaceT = ey_m + cy / 2000;
  const yFaceB = ey_m - cy / 2000;

  const qFaceXR = qxAt(xFaceR), qEdgeXR = qxAt(Lx_m / 2);
  const qFaceXL = qxAt(xFaceL), qEdgeXL = qxAt(-Lx_m / 2);
  const MxRight = (aX_right * aX_right / 6) * (qFaceXR + 2 * qEdgeXR);
  const MxLeft  = (aX_left  * aX_left  / 6) * (qFaceXL + 2 * qEdgeXL);
  const govSideX = MxRight >= MxLeft ? 'Right' : 'Left';
  const MxFace_kNm_m = Math.max(MxRight, MxLeft);
  const aX_gov = govSideX === 'Right' ? aX_right : aX_left;
  const qFaceX_gov = govSideX === 'Right' ? qFaceXR : qFaceXL;
  const qEdgeX_gov = govSideX === 'Right' ? qEdgeXR : qEdgeXL;

  const qFaceYT = qyAt(yFaceT), qEdgeYT = qyAt(Ly_m / 2);
  const qFaceYB = qyAt(yFaceB), qEdgeYB = qyAt(-Ly_m / 2);
  const MyTop = (aY_top * aY_top / 6) * (qFaceYT + 2 * qEdgeYT);
  const MyBot = (aY_bot * aY_bot / 6) * (qFaceYB + 2 * qEdgeYB);
  const govSideY = MyTop >= MyBot ? 'Top' : 'Bottom';
  const MyFace_kNm_m = Math.max(MyTop, MyBot);
  const aY_gov = govSideY === 'Top' ? aY_top : aY_bot;
  const qFaceY_gov = govSideY === 'Top' ? qFaceYT : qFaceYB;
  const qEdgeY_gov = govSideY === 'Top' ? qEdgeYT : qEdgeYB;

  const minPct = getMinSteelPct(fy, false); // 0.15% T460, 0.25% R250
  const AsMin = (minPct / 100) * 1000 * h;

  const calcFlex = (M_kNm_m, d_mm) => {
    const M_Nmm = M_kNm_m * 1e6;
    const K = M_Nmm / Math.max(1, pcb * 1000 * d_mm * d_mm); // <= 0.25
    const disc = Math.max(0.001, 0.25 - 0.75 * Math.min(K, 0.25));
    const la = Math.min(0.95 * d_mm, d_mm * (0.5 + Math.sqrt(disc)));
    const AsReq = M_Nmm / Math.max(1, pst * la);
    return {
      K: +K.toFixed(4),
      kPrime: 0.25,
      z: +la.toFixed(1),
      AsReq: Math.round(AsReq),
      AsDesign: Math.round(Math.max(AsReq, AsMin)),
      tooThin: K > 0.25
    };
  };

  const flexX = calcFlex(MxFace_kNm_m, dx);
  const flexY = calcFlex(MyFace_kNm_m, dy);
  const AsProvX = areaPerMeter(diaX, spacingX, 1);
  const AsProvY = areaPerMeter(diaY, spacingY, 1);

  const urFlexX = flexX.tooThin ? Math.max(1.05, flexX.K / 0.25) : flexX.AsDesign / Math.max(1, AsProvX);
  const urFlexY = flexY.tooThin ? Math.max(1.05, flexY.K / 0.25) : flexY.AsDesign / Math.max(1, AsProvY);
  const urFlex = Math.max(urFlexX, urFlexY);

  const bandWidthY_mm = cy + 3 * dx;
  const needsBandX = Ly_mm > 1.5 * bandWidthY_mm;
  const bandWidthX_mm = cx + 3 * dy;
  const needsBandY = Lx_mm > 1.5 * bandWidthX_mm;

  // =========================================================================
  // 3. WORKING-LOAD ONE-WAY SHEAR AT 1.0d (Table 3.1 pv)
  // =========================================================================
  const remXR = Math.max(0, aX_right - dx / 1000);
  const remXL = Math.max(0, aX_left  - dx / 1000);
  const V1xR = remXR > 0 ? 0.5 * (qxAt(xFaceR + dx / 1000) + qEdgeXR) * remXR : 0;
  const V1xL = remXL > 0 ? 0.5 * (qxAt(xFaceL - dx / 1000) + qEdgeXL) * remXL : 0;
  const govShearSideX = V1xR >= V1xL ? 'Right' : 'Left';
  const V1x_kN_m = Math.max(V1xR, V1xL);
  const remX_gov = govShearSideX === 'Right' ? remXR : remXL;

  const remYT = Math.max(0, aY_top - dy / 1000);
  const remYB = Math.max(0, aY_bot - dy / 1000);
  const V1yT = remYT > 0 ? 0.5 * (qyAt(yFaceT + dy / 1000) + qEdgeYT) * remYT : 0;
  const V1yB = remYB > 0 ? 0.5 * (qyAt(yFaceB - dy / 1000) + qEdgeYB) * remYB : 0;
  const govShearSideY = V1yT >= V1yB ? 'Top' : 'Bottom';
  const V1y_kN_m = Math.max(V1yT, V1yB);
  const remY_gov = govShearSideY === 'Top' ? remYT : remYB;

  const v1x = (V1x_kN_m * 1000) / Math.max(1, 1000 * dx);
  const v1y = (V1y_kN_m * 1000) / Math.max(1, 1000 * dy);
  const urOneWay = Math.max(v1x / pv, v1y / pv);

  // =========================================================================
  // 4. WORKING-LOAD TWO-WAY PUNCHING SHEAR (Cl. 3.7.6: FACE u0 ≤ 3.5·pv & h/2 u1 ≤ 0.8·pv using d1)
  // =========================================================================
  const flushRight = aX_right < 0.005;
  const flushLeft  = aX_left  < 0.005;
  const flushTop   = aY_top   < 0.005;
  const flushBot   = aY_bot   < 0.005;
  const u0 = (flushRight ? 0 : cy) + (flushLeft ? 0 : cy) + (flushTop ? 0 : cx) + (flushBot ? 0 : cx);
  const u0Safe = Math.max(cx + cy, u0);
  const v0 = (Nsls_kN * 1000) / Math.max(1, u0Safe * dAvg);
  const urFace = v0 / pvMax;

  // HK CoP 1987 Cl. 3.5 & Cl. 3.7.6: Critical punching perimeter at h/2 from column face
  const halfH_mm = 0.5 * h;
  const rawXL = ex_mm - cx / 2 - halfH_mm;
  const rawXR = ex_mm + cx / 2 + halfH_mm;
  const rawYB = ey_mm - cy / 2 - halfH_mm;
  const rawYT = ey_mm + cy / 2 + halfH_mm;

  const clipXL = Math.max(-Lx_mm / 2, rawXL);
  const clipXR = Math.min( Lx_mm / 2, rawXR);
  const clipYB = Math.max(-Ly_mm / 2, rawYB);
  const clipYT = Math.min( Ly_mm / 2, rawYT);

  const actLeft  = rawXL > -Lx_mm / 2 + 1;
  const actRight = rawXR <  Lx_mm / 2 - 1;
  const actBot   = rawYB > -Ly_mm / 2 + 1;
  const actTop   = rawYT <  Ly_mm / 2 - 1;

  const clipW_mm = Math.max(0, clipXR - clipXL);
  const clipH_mm = Math.max(0, clipYT - clipYB);
  const u1 = (actLeft ? clipH_mm : 0) + (actRight ? clipH_mm : 0) + (actBot ? clipW_mm : 0) + (actTop ? clipW_mm : 0);
  const outsideFtg = u1 < 1;

  const A_inside_m2 = (clipW_mm / 1000) * (clipH_mm / 1000);
  const xBarClip_m = (clipXL + clipXR) / 2000;
  const yBarClip_m = (clipYB + clipYT) / 2000;
  const qnet_clipAvg = Math.max(0, qnet_avg + (2 * dqnet_X / Lx_m) * xBarClip_m + (2 * dqnet_Y / Ly_m) * yBarClip_m);
  const Vup_inside_kN = qnet_clipAvg * A_inside_m2;
  const Vpunch_kN = outsideFtg ? 0 : Math.max(0, Nsls_kN - Vup_inside_kN);
  const v1 = outsideFtg ? 0 : (Vpunch_kN * 1000) / Math.max(1, u1 * dAvg);
  const pvPunch = +(0.8 * pv).toFixed(3);

  const urPunchCrit = outsideFtg ? 0 : v1 / pvPunch;
  const urPunch = Math.max(urFace, urPunchCrit);

  // =========================================================================
  // 5. DETAILING & TENSION ANCHORAGE (Table 3.1 pba)
  // =========================================================================
  const lbdX_mm = Math.round((pst * diaX) / (4 * bond.pbaEff));
  const lbdY_mm = Math.round((pst * diaY) / (4 * bond.pbaEff));
  const availAnchX_mm = Math.round(Math.min(aX_left, aX_right) * 1000 - cover);
  const availAnchY_mm = Math.round(Math.min(aY_bot, aY_top) * 1000 - cover);
  const needsHookX = availAnchX_mm < lbdX_mm;
  const needsHookY = availAnchY_mm < lbdY_mm;

  const maxSp = Math.min(3 * dAvg, 300);
  const spacingPass = spacingX <= maxSp && spacingY <= maxSp;
  const urSpacing = spacingPass ? Math.min(0.95, Math.max(spacingX, spacingY) / maxSp) : 1.05;

  const formulaSheets = {
    bearing: [
      {
        label: 'Footing Self-Weight & Total SLS Load (γc = 24.0 kN/m³)',
        formula: 'W_self = (24.0·h + 19.0·h_s)·Lx·Ly ;  P_tot = N_SLS + W_self',
        sub: `W_self = ${fmt(Wself_kN, 1)} kN → P_tot = ${Nsls_kN} + ${fmt(Wself_kN, 1)} = ${fmt(Ptot_sls, 1)} kN`
      },
      {
        label: 'SLS 4-Corner Soil Bearing Pressure & Middle-Third Kern',
        formula: 'q = P_tot/A ± 6·M_x,tot/(Ly·Lx²) ± 6·M_y,tot/(Lx·Ly²)',
        sub: `M_x,tot = ${fmt(Mxtot_sls, 1)}, M_y,tot = ${fmt(Mytot_sls, 1)} kNm → q_max = ${fmt(qMax_sls, 1)} kPa (≤ ${qAllow_kPa}), q_min = ${fmt(qMin_sls, 1)} kPa (Kern = ${fmt(kernRatio, 3)})`
      }
    ],
    flexure: [
      {
        label: `Net Working Soil Pressure (SLS) & X-Face Moment (${govSideX}, a_x = ${fmt(aX_gov, 2)} m)`,
        formula: 'q_net(x,y) = N_SLS/A + Δq_x + Δq_y ;  M_x = (a_x²/6)·(q_face + 2·q_edge)',
        sub: `q_net,avg = ${fmt(qnet_avg, 1)} kPa → M_x = ${fmt(MxFace_kNm_m, 1)} kNm/m (dx = ${fmt(dx, 1)} mm)`
      },
      {
        label: `X & Y Load-Factor Flexural Steel (pcb = ${pcb}, pst = ${pst} MPa, Cl. 3.1.3)`,
        formula: 'K = M/(pcb·b·d²) ≤ 0.25 ;  la = d·[0.5+√(0.25−0.75K)] ;  Ast = M/(pst·la)',
        sub: `X: K=${flexX.K}, la=${flexX.z} → As,des=${flexX.AsDesign} vs ${pre}${diaX}-${spacingX} (${Math.round(AsProvX)}); Y: M_y=${fmt(MyFace_kNm_m, 1)} → As,des=${flexY.AsDesign} vs ${pre}${diaY}-${spacingY} (${Math.round(AsProvY)} mm²/m)`
      }
    ],
    oneWayShear: [
      {
        label: `Working-Load One-Way Shear at 1.0d (${govShearSideX} / ${govShearSideY}, Cl. 3.2.7 & Table 3.1 pv = ${pv} MPa)`,
        formula: 'v_1x = V_1x / (1000·d_x) ≤ p_v ;  v_1y = V_1y / (1000·d_y) ≤ p_v',
        sub: `v_1x = ${fmt(v1x, 3)} MPa (V_1x=${fmt(V1x_kN_m, 1)}), v_1y = ${fmt(v1y, 3)} MPa (V_1y=${fmt(V1y_kN_m, 1)}) ≤ p_v = ${pv} MPa (UR = ${fmt(urOneWay, 3)})`
      }
    ],
    punching: [
      {
        label: 'Column Face Working Shear Check (v0 ≤ 3.5·pv, Cl. 3.7.6 & Table 3.1)',
        formula: 'v_0 = N_SLS / (u_0 · d_avg) ≤ 3.5 · p_v',
        sub: `u_0 = ${Math.round(u0Safe)} mm, d_avg = ${fmt(dAvg, 1)} mm → v_0 = ${fmt(v0, 3)} MPa ≤ ${pvMax} MPa`
      },
      {
        label: `HK CoP 1987 Cl. 3.5 & 3.7.6 Clipped h/2 Punching Perimeter (v1 ≤ 0.8·pv = ${pvPunch} MPa)`,
        formula: 'V_punch = N_SLS − q_net,clip · A_h/2 ;  v_1 = V_punch / (u_1 · d_avg) ≤ 0.8 · p_v',
        sub: outsideFtg
          ? 'h/2 perimeter outside footing edges → does not govern'
          : `Box ${Math.round(clipW_mm)}×${Math.round(clipH_mm)} mm (u_1 = ${Math.round(u1)} mm, V_p = ${fmt(Vpunch_kN, 1)} kN) → v_1 = ${fmt(v1, 3)} MPa ≤ 0.8·p_v = ${pvPunch} MPa (UR = ${fmt(urPunchCrit, 3)})`
      }
    ],
    detailing: [
      {
        label: `Tension Anchorage Length (Table 3.1 pba = ${bond.pbaBase} × ${bond.deformedMult} = ${bond.pbaEff} MPa)`,
        formula: 'l_bd = (p_st · Ø) / (4 · p_ba,eff)',
        sub: `l_bd,x = ${lbdX_mm} mm (avail ${availAnchX_mm} mm${needsHookX ? ' — hook req' : ' — OK'}), l_bd,y = ${lbdY_mm} mm (avail ${availAnchY_mm} mm${needsHookY ? ' — hook req' : ' — OK'})`
      }
    ]
  };

  const checks = [
    { key: 'SLS Bearing Pressure (qmax ≤ qallow)', ur: hasUplift ? Math.max(1.01, urBearing) : urBearing },
    { key: 'Working-Load Flexure X & Y (Cl. 3.5)', ur: urFlex },
    { key: 'One-Way Shear at 1.0d (Table 3.1 pv)', ur: urOneWay },
    { key: 'Punching Shear Face & h/2 (Cl. 3.7.6)', ur: urPunch },
    { key: 'Bar Spacing Limit', ur: urSpacing }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'footing',
    material: { fcu, fy, windCase, ...conc, pst },
    geometry: {
      Lx_m, Ly_m, h, cover, cx, cy, soilDepth_m,
      eccentric: isEccentric,
      ex_mm: Math.round(ex_mm),
      ey_mm: Math.round(ey_mm),
      maxEx: Math.round(maxEx),
      maxEy: Math.round(maxEy),
      dx: +dx.toFixed(1), dy: +dy.toFixed(1), dAvg: +dAvg.toFixed(1), laAvg: +(0.87 * dAvg).toFixed(1),
      aX_left: +aX_left.toFixed(2), aX_right: +aX_right.toFixed(2),
      aY_bot: +aY_bot.toFixed(2), aY_top: +aY_top.toFixed(2),
      Wself_kN: +Wself_kN.toFixed(1)
    },
    bearing: {
      qAllow_kPa,
      Mxtot_sls: +Mxtot_sls.toFixed(1),
      Mytot_sls: +Mytot_sls.toFixed(1),
      ex_tot_mm: Math.round(ex_tot_m * 1000),
      ey_tot_mm: Math.round(ey_tot_m * 1000),
      kernRatio: +kernRatio.toFixed(3),
      qMax_sls: +qMax_sls.toFixed(1),
      qMin_sls: +qMin_sls.toFixed(1),
      qAvg_sls: +qAvg_sls.toFixed(1),
      qLeft_sls: +qLeft_sls.toFixed(1),
      qRight_sls: +qRight_sls.toFixed(1),
      qu_peak: +qnet_peak.toFixed(1),
      hasUplift,
      upliftNote,
      ur: +urBearing.toFixed(3),
      pass: urBearing <= 1.0 && !hasUplift
    },
    flexure: {
      govSideX, govSideY,
      MxFace: +MxFace_kNm_m.toFixed(1),
      MyFace: +MyFace_kNm_m.toFixed(1),
      flexX: { ...flexX, AsProv: Math.round(AsProvX), suggested: suggestSpacingBars(flexX.AsDesign, 300, 1, fy), ur: +urFlexX.toFixed(3), pass: urFlexX <= 1.0 },
      flexY: { ...flexY, AsProv: Math.round(AsProvY), suggested: suggestSpacingBars(flexY.AsDesign, 300, 1, fy), ur: +urFlexY.toFixed(3), pass: urFlexY <= 1.0 },
      AsMin: Math.round(AsMin),
      needsBandX, needsBandY,
      ur: +urFlex.toFixed(3),
      pass: urFlex <= 1.0
    },
    oneWayShear: {
      govShearSideX, govShearSideY,
      V1x_kN_m: +V1x_kN_m.toFixed(1),
      V1y_kN_m: +V1y_kN_m.toFixed(1),
      v1x: +v1x.toFixed(3),
      v1y: +v1y.toFixed(3),
      vcX: pv, vcY: pv, pv,
      ur: +urOneWay.toFixed(3),
      pass: urOneWay <= 1.0
    },
    punching: {
      u0: Math.round(u0Safe),
      v0: +v0.toFixed(3),
      vMax: pvMax,
      u1: Math.round(u1),
      clipBox: { clipXL, clipXR, clipYB, clipYT, actLeft, actRight, actBot, actTop },
      A_inside_m2: +A_inside_m2.toFixed(2),
      Vpunch_kN: +Vpunch_kN.toFixed(1),
      v1: +v1.toFixed(3),
      vcPunch: pvPunch, pvPunch, pv,
      outsideFtg,
      ur: +urPunch.toFixed(3),
      pass: urPunch <= 1.0
    },
    detailing: {
      fbu: bond.pbaEff,
      lbdX_mm, lbdY_mm,
      availAnchX_mm, availAnchY_mm,
      needsHookX, needsHookY,
      maxSp: Math.round(maxSp),
      spacingPass,
      pass: spacingPass
    },
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0 && !hasUplift,
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
