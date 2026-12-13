// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// Detailed RC Staircase Design Engine — Unfactored Working Loads (w = 1.0·Gk + 1.0·Qk, γc = 24.0 kN/m³)
// Covers: Sloped Dead Load on Plan, Exact 3-Segment Static Analysis, Load-Factor Flexure (Cl. 3.1.3),
// Working Shear (Table 3.1 pv), Span/Overall Depth Deflection (Table 3.3 + 15% Flight Bonus) & Anchorage

import {
  areaPerMeter,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getCl319SpanDepthFactor,
  getEffectiveBondStress,
  TABLE_3_3_SPAN_OVERALL_DEPTH,
  getMinSteelPct,
  suggestSpacingBars
} from './rebar.js';

const GAMMA_CONC = 24.0; // kN/m3

function fmt(n, dec = 2) {
  return Number.isFinite(n) ? Number(n).toFixed(dec) : '0';
}

export function checkStairCoP1987(inputs) {
  const {
    fcu = 30,
    fy = 460,
    windCase = false,
    cover = 25,
    support = 'simple',     // 'simple' | 'continuous'
    hw = 225,
    riser = 165,
    going = 250,
    nTreads = 10,
    Lland1_m = 0.8,
    Lland2_m = 0.8,
    finishes_kPa = 1.5,
    qk_kPa = 4.0,
    diaMain = 16,
    spacingMain = 150,
    diaTop = 12,
    spacingTop = 150,
    diaDist = 10,
    spacingDist = 200
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const bond = getEffectiveBondStress(fcu, fy, windCase);
  const pre = stl.prefix;
  const { pcb, pv, pvMax } = conc;
  const { pst } = stl;

  // 1. GEOMETRY & SLOPE
  const nRisers = nTreads + 1;
  const Lflight_m = (nTreads * going) / 1000;
  const Hflight_m = (nRisers * riser) / 1000;
  const Leff_m = Lland1_m + Lflight_m + Lland2_m;
  const flightPct = (Lflight_m / Math.max(0.1, Leff_m)) * 100;

  const slopeRad = Math.atan2(riser, going);
  const slopeDeg = (slopeRad * 180) / Math.PI;
  const cosTheta = Math.cos(slopeRad);
  const twoRplusG = 2 * riser + going;

  // 2. SLOPED DEAD LOAD ON PLAN & UNFACTORED WORKING LOADS (SLS: 1.0 Gk + 1.0 Qk)
  const wWaist_kPa = GAMMA_CONC * ((hw / 1000) / cosTheta);
  const wSteps_kPa = GAMMA_CONC * ((riser / 2) / 1000);
  const gkFlight_kPa = wWaist_kPa + wSteps_kPa + finishes_kPa;
  const wLandConc_kPa = GAMMA_CONC * (hw / 1000);
  const gkLand_kPa = wLandConc_kPa + finishes_kPa;

  const wFlight_kPa = gkFlight_kPa + qk_kPa; // SLS unfactored!
  const wLand_kPa = gkLand_kPa + qk_kPa;     // SLS unfactored!

  // 3. EXACT 3-SEGMENT STATIC ANALYSIS
  const W1 = wLand_kPa * Lland1_m;
  const Wf = wFlight_kPa * Lflight_m;
  const W2 = wLand_kPa * Lland2_m;
  const Wtot = W1 + Wf + W2;
  const x1 = Lland1_m / 2;
  const xf = Lland1_m + Lflight_m / 2;
  const x2 = Lland1_m + Lflight_m + Lland2_m / 2;

  const R2 = (W1 * x1 + Wf * xf + W2 * x2) / Leff_m;
  const R1 = Wtot - R2;
  const Vmax_kN_m = Math.max(R1, R2);

  let x0_m = Leff_m / 2;
  let Mss_kNm_m = 0;
  if (R1 <= W1 && wLand_kPa > 0.01) {
    x0_m = R1 / wLand_kPa;
    Mss_kNm_m = R1 * x0_m - 0.5 * wLand_kPa * x0_m * x0_m;
  } else if (R1 <= W1 + Wf && wFlight_kPa > 0.01) {
    const dxF = (R1 - W1) / wFlight_kPa;
    x0_m = Lland1_m + dxF;
    Mss_kNm_m = R1 * x0_m - W1 * (x0_m - x1) - 0.5 * wFlight_kPa * dxF * dxF;
  } else if (wLand_kPa > 0.01) {
    const xFromRight = R2 / wLand_kPa;
    x0_m = Leff_m - xFromRight;
    Mss_kNm_m = R2 * xFromRight - 0.5 * wLand_kPa * xFromRight * xFromRight;
  }

  const Mspan_kNm_m = support === 'continuous' ? 0.80 * Mss_kNm_m : Mss_kNm_m;
  const Msup_kNm_m  = support === 'continuous' ? 0.80 * Mss_kNm_m : 0;

  // 4. LOAD-FACTOR FLEXURAL DESIGN (SLS WORKING MOMENTS)
  const d = hw - cover - diaMain / 2;
  const dTop = hw - cover - diaTop / 2;
  const minPct = getMinSteelPct(fy, false); // 0.15% T460, 0.25% R250
  const AsMin = (minPct / 100) * 1000 * hw;

  const designFlex = (M_kNm_m, d_mm) => {
    const M_Nmm = M_kNm_m * 1e6;
    const K = M_Nmm / Math.max(1, pcb * 1000 * d_mm * d_mm);
    const tooThin = K > 0.25;
    const disc = Math.max(0.001, 0.25 - 0.75 * Math.min(K, 0.25));
    const la = Math.min(0.95 * d_mm, d_mm * (0.5 + Math.sqrt(disc)));
    const AsReq = M_Nmm / Math.max(1, pst * la);
    return {
      K: +K.toFixed(4),
      kPrime: 0.25,
      z: +la.toFixed(1),
      AsReq: Math.round(AsReq),
      tooThin
    };
  };

  const botFlex = designFlex(Mspan_kNm_m, d);
  const topFlex = Msup_kNm_m > 0.01
    ? designFlex(Msup_kNm_m, dTop)
    : { K: 0, kPrime: 0.25, z: +(0.95 * dTop).toFixed(1), AsReq: 0, tooThin: false };

  const AsDesignMain = Math.max(botFlex.AsReq, AsMin);
  const AsDesignTop = support === 'continuous'
    ? Math.max(topFlex.AsReq, AsMin)
    : Math.max(Math.round(0.5 * botFlex.AsReq), Math.round(AsMin));

  const AsProvMain = areaPerMeter(diaMain, spacingMain, 1);
  const AsProvTop  = areaPerMeter(diaTop, spacingTop, 1);
  const AsProvDist = areaPerMeter(diaDist, spacingDist, 1);

  const urFlexMain = botFlex.tooThin ? Math.max(1.05, botFlex.K / 0.25) : AsDesignMain / Math.max(1, AsProvMain);
  const urFlexTop  = topFlex.tooThin ? Math.max(1.05, topFlex.K / 0.25) : AsDesignTop / Math.max(1, AsProvTop);
  const urDist     = AsMin / Math.max(1, AsProvDist);
  const urFlex     = Math.max(urFlexMain, urFlexTop, urDist);

  // 5. WAIST WORKING SHEAR (Cl. 3.2.7: v = V/(1000*d1) <= pv)
  const v = (Vmax_kN_m * 1000) / Math.max(1, 1000 * d);
  const urShear = Math.max(v / pv, v / pvMax);

  // 6. DEFLECTION — CL. 3.1.9 & TABLE 3.3 SPAN / OVERALL DEPTH (Leff / hw) + 15% FLIGHT BONUS
  const basicRatio = TABLE_3_3_SPAN_OVERALL_DEPTH.stair[support] || 30;
  const cl319Factor = getCl319SpanDepthFactor(pst, pcb);
  const stairBonus = flightPct >= 60 ? 1.15 : 1.00;
  const allowSpanOverH = +(basicRatio * cl319Factor * stairBonus).toFixed(2);
  const actualSpanOverH = (Leff_m * 1000) / hw;
  const urDeflection = actualSpanOverH / allowSpanOverH;

  // 7. ANCHORAGE (Table 3.1 pba) & BAR SPACING
  const lbdMain_mm = Math.round((pst * diaMain) / (4 * bond.pbaEff));
  const lbdTop_mm  = Math.round((pst * diaTop) / (4 * bond.pbaEff));
  const maxMainSp = Math.min(3 * d, 300);
  const maxDistSp = Math.min(3 * d, 350);
  const spacingPass = spacingMain <= maxMainSp && spacingTop <= maxMainSp && spacingDist <= maxDistSp;
  const urSpacing = spacingPass
    ? Math.min(0.95, Math.max(spacingMain / maxMainSp, spacingTop / maxMainSp, spacingDist / maxDistSp))
    : Math.max(1.01, Math.max(spacingMain / maxMainSp, spacingTop / maxMainSp, spacingDist / maxDistSp));

  const formulaSheets = {
    loading: [
      {
        label: 'Flight Slope Angle & Horizontal Geometry',
        formula: 'θ = arctan(R / G) ;  L_flight = n_T · G ;  L_eff = L_1 + L_flight + L_2',
        sub: `θ = ${fmt(slopeDeg, 1)}° (cosθ = ${fmt(cosTheta, 3)}); L_flight = ${fmt(Lflight_m, 2)} m; L_eff = ${fmt(Leff_m, 2)} m (${fmt(flightPct, 1)}% flight)`
      },
      {
        label: 'Unfactored Working Loads (SLS: 1.0·Gk + 1.0·Qk, γc = 24.0 kN/m³)',
        formula: 'w_flight = 24.0·(hw/cosθ + R/2) + g_fin + Q_k ;  w_land = 24.0·hw + g_fin + Q_k',
        sub: `Gk_flight = ${fmt(gkFlight_kPa, 2)} → w_flight = ${fmt(wFlight_kPa, 2)} kN/m²; Gk_land = ${fmt(gkLand_kPa, 2)} → w_land = ${fmt(wLand_kPa, 2)} kN/m²`
      }
    ],
    analysis: [
      {
        label: '3-Segment Equilibrium, Reactions & Zero-Shear Working Moments',
        formula: support === 'continuous' ? 'M_span = 0.80·M_ss ;  M_sup = 0.80·M_ss' : 'M_span = M_ss = M(x_0)',
        sub: `R_1 = ${fmt(R1, 1)}, R_2 = ${fmt(R2, 1)} kN/m (V_max = ${fmt(Vmax_kN_m, 1)}); x_0 = ${fmt(x0_m, 2)} m → M_ss = ${fmt(Mss_kNm_m, 2)} → M_span = ${fmt(Mspan_kNm_m, 2)} kNm/m`
      }
    ],
    flexure: [
      {
        label: `Midspan Load-Factor Flexure (pcb = ${pcb}, pst = ${pst} MPa, Cl. 3.1.3)`,
        formula: 'K = M/(pcb·b·d²) ≤ 0.25 ;  la = d·[0.5+√(0.25−0.75K)] ;  Ast = M/(pst·la)',
        sub: `d = ${fmt(d, 1)} mm, K = ${botFlex.K}, la = ${botFlex.z} mm → As,req = ${botFlex.AsReq} (min ${minPct}% = ${Math.round(AsMin)}) vs Prov ${pre}${diaMain}-${spacingMain} (${Math.round(AsProvMain)} mm²/m)`
      },
      {
        label: 'Support Top Steel & Transverse Distribution Steel',
        formula: support === 'continuous' ? 'As,top = max(M_sup/(pst·la_top), As,min) ;  As,dist ≥ As,min' : 'As,top = max(0.5·As,main, As,min) ;  As,dist ≥ As,min',
        sub: `Top: ${AsDesignTop} vs ${pre}${diaTop}-${spacingTop} (${Math.round(AsProvTop)}); Dist: ${Math.round(AsMin)} vs ${pre}${diaDist}-${spacingDist} (${Math.round(AsProvDist)} mm²/m)`
      }
    ],
    shear: [
      {
        label: 'Waist Working Shear Stress v vs pv (Table 3.1, No Links)',
        formula: 'v = V_max / (1000 · l_a) ≤ p_v',
        sub: `v = (${fmt(Vmax_kN_m, 1)}×10³)/(1000×${botFlex.z}) = ${fmt(v, 3)} MPa ≤ p_v = ${pv} MPa (UR = ${fmt(urShear, 3)})`
      }
    ],
    deflection: [
      {
        label: 'Span / Overall Depth Ratio Check (Table 3.3 + 15% Flight Bonus)',
        formula: '(L_eff / hw)_allow = Basic(30/35) · k_stair (1.15 if flight ≥ 60%)',
        sub: `Flight = ${fmt(flightPct, 1)}% → Allow = ${basicRatio}×${stairBonus} = ${allowSpanOverH} vs Actual ${Math.round(Leff_m * 1000)}/${hw} = ${fmt(actualSpanOverH, 1)} (UR = ${fmt(urDeflection, 3)})`
      }
    ],
    detailing: [
      {
        label: `Tension Anchorage Length (Table 3.1 pba,eff = ${bond.pbaEff} MPa) & Throat Detail`,
        formula: 'l_bd = (p_st · Ø) / (4 · p_ba,eff) ;  2R + G ∈ [550, 700] mm',
        sub: `Main ${pre}${diaMain}: l_bd = ${lbdMain_mm} mm; Top ${pre}${diaTop}: l_bd = ${lbdTop_mm} mm; 2R + G = ${twoRplusG} mm, θ = ${fmt(slopeDeg, 1)}°`
      }
    ]
  };

  const checks = [
    { key: 'Main Midspan Flexure (Load-Factor SLS)', ur: urFlexMain },
    { key: 'Support Top Steel (SLS)', ur: urFlexTop },
    { key: 'Distribution Steel', ur: urDist },
    { key: 'Waist Working Shear v ≤ pv (Table 3.1)', ur: urShear },
    { key: 'Deflection Leff/hw (Table 3.3)', ur: urDeflection },
    { key: 'Bar Spacing Limits', ur: urSpacing }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'stair',
    material: { fcu, fy, windCase, ...conc, pst },
    geometry: {
      hw, riser, going, nTreads, nRisers, cover, support,
      Lland1_m, Lflight_m: +Lflight_m.toFixed(2), Lland2_m,
      Hflight_m: +Hflight_m.toFixed(2),
      Leff_m: +Leff_m.toFixed(2),
      flightPct: +flightPct.toFixed(1),
      slopeDeg: +slopeDeg.toFixed(1),
      cosTheta: +cosTheta.toFixed(3),
      twoRplusG,
      d: +d.toFixed(1),
      dTop: +dTop.toFixed(1)
    },
    loading: {
      wWaist_kPa: +wWaist_kPa.toFixed(2),
      wSteps_kPa: +wSteps_kPa.toFixed(2),
      gkFlight_kPa: +gkFlight_kPa.toFixed(2),
      gkLand_kPa: +gkLand_kPa.toFixed(2),
      nFlight_kPa: +wFlight_kPa.toFixed(2),
      nLand_kPa: +wLand_kPa.toFixed(2),
      R1_kN_m: +R1.toFixed(1),
      R2_kN_m: +R2.toFixed(1),
      x0_m: +x0_m.toFixed(2),
      Mss_kNm_m: +Mss_kNm_m.toFixed(2),
      Mdes_kNm_m: +Mspan_kNm_m.toFixed(2),
      Msup_kNm_m: +Msup_kNm_m.toFixed(2),
      Vmax_kN_m: +Vmax_kN_m.toFixed(1)
    },
    flexure: {
      ...botFlex,
      topFlex,
      AsMin: Math.round(AsMin),
      AsDesignMain: Math.round(AsDesignMain),
      AsDesignTop: Math.round(AsDesignTop),
      AsProvMain: Math.round(AsProvMain),
      AsProvTop: Math.round(AsProvTop),
      AsProvDist: Math.round(AsProvDist),
      urMain: +urFlexMain.toFixed(3),
      urTop: +urFlexTop.toFixed(3),
      urDist: +urDist.toFixed(3),
      suggestedMain: suggestSpacingBars(AsDesignMain, maxMainSp, 1, fy),
      suggestedTop: suggestSpacingBars(AsDesignTop, maxMainSp, 1, fy),
      suggestedDist: suggestSpacingBars(AsMin, maxDistSp, 1, fy),
      ur: +urFlex.toFixed(3),
      pass: urFlex <= 1.0
    },
    shear: {
      v: +v.toFixed(3),
      vc: pv, pv,
      vMax: pvMax,
      ur: +urShear.toFixed(3),
      pass: urShear <= 1.0
    },
    deflection: {
      basicRatio,
      stairBonus,
      allowSpanDepth: allowSpanOverH,
      actualSpanDepth: +actualSpanOverH.toFixed(1),
      ur: +urDeflection.toFixed(3),
      pass: urDeflection <= 1.0
    },
    detailing: {
      fbu: bond.pbaEff,
      lbdMain_mm, lbdTop_mm,
      spacingMain, spacingTop, spacingDist,
      maxMainSp: Math.round(maxMainSp),
      maxDistSp: Math.round(maxDistSp),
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
