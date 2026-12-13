// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// RC Beam Design Engine — Rectangular & Flanged T/L-Beams under Unfactored Working Loads (SLS)
// Covers:
//  1. Flexure — Load-Factor Method (Cl. 3.1.3: Mr,c = 0.25·pcb·b·d², la, Ast, Asc) + Elastic m=15 Ref
//  2. Shear — Working Stress (Cl. 3.2.7: v = V/(bw·d1) ≤ 3.5·pv; Cl. 3.2.7(1)(c) half-shear for 0.5·pv < v ≤ pv; whole shear if v > pv)
//  3. Torsion & Combined Shear-Torsion (Cl. 3.28 & Table 3.1: vt vs pt, v + vt ≤ 3.5·pv, links & long steel)
//  4. Deflection Control — Cl. 3.1.9 & Table 3.3 Span / Overall Depth (0.90 / 0.85 stress reductions)
//  5. Bar Spacing & Bond Anchorage Length (Table 3.1 pba, +40% deformed bars)

import {
  barArea,
  barsArea,
  barPrefix,
  MODULAR_RATIO,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getNominalLinkRatio,
  getCl319SpanDepthFactor,
  getEffectiveBondStress,
  TABLE_3_3_SPAN_OVERALL_DEPTH,
  getMinSteelPct,
  suggestBeamBars
} from './rebar.js';

export function checkBeamCoP1987(inputs) {
  const {
    fcu = 30,
    fy = 460,               // 460 (T) or 250 (R)
    fyv = 250,              // 460 (T) or 250 (R)
    windCase = false,       // Cl. 3.1.6: +25% permissible stress (steel tensile cap 250 MPa)
    cover = 35,
    beamType = 'rect',      // 'rect' | 'flanged'
    bw = 350,
    bf = 1200,
    hf = 150,
    h = 650,
    span_m = 7.0,
    support = 'continuous', // 'simple' | 'continuous' | 'cantilever'
    M_kNm = 200,            // Working Bending Moment (SLS, unfactored)
    V_kN = 150,             // Working Shear Force Q (SLS, unfactored)
    T_kNm = 0,              // Working Torsion Moment T (SLS, unfactored)
    nBot = 4,
    diaBot = 25,
    nTop = 2,
    diaTop = 16,
    linkLegs = 2,
    linkDia = 10,
    linkSpacing = 150
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const stlV = getSteelPermissibleStresses(fyv, windCase);
  const bond = getEffectiveBondStress(fcu, fy, windCase);

  const pre = stl.prefix;
  const preL = stlV.prefix;
  const { pcb, pv, pvMax, pvTorsMax, pt } = conc;
  const { pst, psc } = stl;
  const psv = stlV.psv;

  const bEff = beamType === 'flanged' ? Math.max(bw, bf) : bw;
  const d = h - cover - linkDia - diaBot / 2;
  const dPrime = cover + linkDia + diaTop / 2;
  const M_Nmm = Math.abs(M_kNm) * 1e6;
  const V_N = Math.abs(V_kN) * 1e3;
  const T_Nmm = Math.abs(T_kNm) * 1e6;

  // =========================================================================
  // 1. FLEXURAL DESIGN — LOAD-FACTOR METHOD (SLS Working Moment M, Cl. 3.1.3)
  //    Balanced concrete capacity: Mr,c = 0.25 * pcb * b * d^2 (dn = 0.50d, la = 0.75d)
  // =========================================================================
  let kRatio = M_Nmm / Math.max(1, pcb * bEff * d * d);
  let la = 0, dn = 0;
  let AsReq = 0, AsPrimeReq = 0;
  let mode = 'Singly Reinforced (Load-Factor SLS)';
  let flangeGovernsWeb = false;
  const Mrc_rect = 0.25 * pcb * bEff * d * d;
  const Mf_Nmm = beamType === 'flanged' ? (2 / 3) * pcb * bEff * hf * (d - hf / 2) : Infinity;

  if (beamType === 'flanged' && M_Nmm > Mf_Nmm) {
    flangeGovernsWeb = true;
    const M_ovh = (2 / 3) * pcb * (bEff - bw) * hf * (d - hf / 2);
    const M_web = M_Nmm - M_ovh;
    const Mrc_web = 0.25 * pcb * bw * d * d;
    kRatio = M_web / Math.max(1, pcb * bw * d * d);
    if (M_web <= Mrc_web) {
      mode = 'Flanged (NA in Web — Singly Reinforced SLS)';
      la = Math.min(0.95 * d, d * (0.5 + Math.sqrt(Math.max(0.001, 0.25 - 0.75 * kRatio))));
      dn = 2 * (d - la);
      AsReq = M_ovh / (pst * (d - hf / 2)) + M_web / (pst * la);
      AsPrimeReq = 0;
    } else {
      mode = 'Flanged (NA in Web — Doubly Reinforced SLS)';
      dn = 0.50 * d;
      la = 0.75 * d;
      AsPrimeReq = Math.max(0, (M_web - Mrc_web) / Math.max(1, psc * (d - dPrime)));
      AsReq = M_ovh / (pst * (d - hf / 2)) + Mrc_web / (pst * la) + (AsPrimeReq * psc) / pst;
    }
  } else {
    if (M_Nmm <= Mrc_rect) {
      mode = beamType === 'flanged' ? 'Flanged (NA in Flange — Singly SLS)' : 'Singly Reinforced (Load-Factor SLS)';
      la = Math.min(0.95 * d, d * (0.5 + Math.sqrt(Math.max(0.001, 0.25 - 0.75 * kRatio))));
      dn = 2 * (d - la);
      AsReq = M_Nmm / (pst * la);
      AsPrimeReq = 0;
    } else {
      mode = 'Doubly Reinforced (Load-Factor SLS)';
      dn = 0.50 * d;
      la = 0.75 * d;
      AsPrimeReq = Math.max(0, (M_Nmm - Mrc_rect) / Math.max(1, psc * (d - dPrime)));
      AsReq = Mrc_rect / (pst * la) + (AsPrimeReq * psc) / pst;
    }
  }

  // Elastic Modular Ratio (m = 15) balanced reference
  const n1Elas = (MODULAR_RATIO * pcb) / (MODULAR_RATIO * pcb + pst);
  const a1Elas = 1 - n1Elas / 3;
  const Q_elas = 0.5 * pcb * n1Elas * a1Elas;

  const minSteelPct = getMinSteelPct(fy, beamType === 'flanged');
  const AsMin = (minSteelPct / 100) * bw * h;
  const AsMax = 0.04 * bw * h;
  const AsDesignReq = Math.max(AsReq, AsMin);
  const AsProv = barsArea(nBot, diaBot);
  const AsPrimeProv = barsArea(nTop, diaTop);

  const urFlexTension = AsProv > 0 ? AsDesignReq / AsProv : 9.99;
  const urFlexComp = AsPrimeReq > 0 ? (AsPrimeProv > 0 ? AsPrimeReq / AsPrimeProv : 9.99) : 0;
  const urMaxSteel = AsProv > AsMax ? AsProv / AsMax : 0;
  const urFlex = Math.max(urFlexTension, urFlexComp, urMaxSteel);

  // =========================================================================
  // 2. SHEAR DESIGN — WORKING STRESS (HK CoP 1987 Cl. 3.2.7 & Table 3.1)
  //    v = V / (bw * d1) <= 3.5 * pv
  //    v <= 0.5*pv: nominal links (0.20% Grade 250 / 0.12% Grade 460)
  //    0.5*pv < v <= pv (Cl. 3.2.7(1)(c)): links for half shear = 0.5*V/(psv*d1)
  //    pv < v <= 3.5*pv (Cl. 3.2.7(1)(a)/(b)): links for whole shear = V/(psv*d1)
  // =========================================================================
  const v = V_N / Math.max(1, bw * d);
  const halfPv = +(0.5 * pv).toFixed(3);
  const AsvSvProv = (linkLegs * barArea(linkDia)) / Math.max(1, linkSpacing);
  const nomLinkRatio = getNominalLinkRatio(fyv);
  const AsvSvMin = nomLinkRatio * bw;
  let AsvSvReq = AsvSvMin;
  let shearRegime = '';
  if (v > pvMax) {
    AsvSvReq = Math.max(AsvSvMin, V_N / Math.max(1, psv * d));
    shearRegime = `FAIL: Working shear v (${v.toFixed(3)}) > 3.5·pv (${pvMax} MPa, Cl. 3.2.7) — Increase section size or grade`;
  } else if (v <= halfPv) {
    AsvSvReq = AsvSvMin;
    shearRegime = `v ≤ 0.5·pv (${halfPv} MPa): Nominal links provided (${(nomLinkRatio * 100).toFixed(2)}% bw, Cl. 3.2.7)`;
  } else if (v <= pv) {
    AsvSvReq = Math.max(AsvSvMin, (0.5 * V_N) / Math.max(1, psv * d));
    shearRegime = `0.5·pv < v ≤ pv (Cl. 3.2.7(1)(c)): Links carry 0.5·V → Asv/sv = 0.5·V/(psv·d1) = ${AsvSvReq.toFixed(3)} mm²/mm`;
  } else {
    AsvSvReq = Math.max(AsvSvMin, V_N / Math.max(1, psv * d));
    shearRegime = `pv < v ≤ 3.5·pv (Cl. 3.2.7): Whole shear V carried by links → Asv/sv = V/(psv·d1) = ${AsvSvReq.toFixed(3)} mm²/mm`;
  }

  const maxLinkSpacing = Math.round(Math.min(0.75 * d, 300));
  const linkSpacingPass = linkSpacing <= maxLinkSpacing;
  const urShearStress = v / pvMax;
  const urShearLinks = AsvSvProv > 0 ? AsvSvReq / AsvSvProv : 9.99;
  const urShear = Math.max(urShearStress, urShearLinks, linkSpacingPass ? 0 : linkSpacing / maxLinkSpacing);

  // =========================================================================
  // 3. TORSION & COMBINED SHEAR-TORSION (Cl. 3.28 & Table 3.1 — Working Load T)
  //    vt = 2T / [hmin^2 * (hmax - hmin/3)] ; threshold pt ; combined v + vt <= 3.5*pv
  // =========================================================================
  const torsionActive = T_Nmm > 1;
  const hMin = Math.min(bw, h);
  const hMax = Math.max(bw, h);
  const x1 = Math.max(20, Math.min(bw - 2 * cover - linkDia, h - 2 * cover - linkDia));
  const y1 = Math.max(20, Math.max(bw - 2 * cover - linkDia, h - 2 * cover - linkDia));
  const vt = torsionActive ? (2 * T_Nmm) / Math.max(1, hMin * hMin * (hMax - hMin / 3)) : 0;
  const vtu = pvTorsMax; // 3.5 * pv (Cl. 3.28)
  const vComb = v + vt;
  const smallSectionLim = y1 < 550 ? +(vtu * (y1 / 550)).toFixed(3) : vtu;
  const needsTorsReinf = torsionActive && vt > pt;

  const AsvSvTorsReq = needsTorsReinf ? T_Nmm / Math.max(1, 0.8 * x1 * y1 * psv) : 0;
  const AsvSvCombReq = AsvSvReq + AsvSvTorsReq;
  const AsvSvOuter2Prov = (2 * barArea(linkDia)) / Math.max(1, linkSpacing);
  const AsTorsReq = needsTorsReinf ? AsvSvTorsReq * (psv / pst) * (x1 + y1) : 0;
  const AsLongTotalReq = AsDesignReq + AsPrimeReq + AsTorsReq;
  const AsLongTotalProv = AsProv + AsPrimeProv;
  const maxTorsLinkSpacing = Math.round(Math.min(x1, y1 / 2, 200));

  const urTorsCrush = torsionActive ? vComb / vtu : 0;
  const urTorsSmall = torsionActive && y1 < 550 ? vt / Math.max(0.01, smallSectionLim) : 0;
  const urTorsLinksComb = needsTorsReinf ? (AsvSvProv > 0 ? AsvSvCombReq / AsvSvProv : 9.99) : 0;
  const urTorsLinksOuter = needsTorsReinf ? (AsvSvOuter2Prov > 0 ? AsvSvTorsReq / AsvSvOuter2Prov : 9.99) : 0;
  const urTorsSpacing = needsTorsReinf && linkSpacing > maxTorsLinkSpacing ? linkSpacing / Math.max(1, maxTorsLinkSpacing) : 0;
  const urTorsLong = needsTorsReinf ? (AsLongTotalProv > 0 ? AsLongTotalReq / AsLongTotalProv : 9.99) : 0;
  const urTorsion = torsionActive
    ? Math.max(urTorsCrush, urTorsSmall, urTorsLinksComb, urTorsLinksOuter, urTorsSpacing, urTorsLong)
    : 0;

  let torsionRegime = 'T = 0 — No torsional check required';
  if (torsionActive) {
    if (vComb > vtu) {
      torsionRegime = `FAIL: Combined stress v + vt (${vComb.toFixed(2)}) > 3.5·pv (${vtu} MPa) — Enlarge section`;
    } else if (y1 < 550 && vt > smallSectionLim) {
      torsionRegime = `FAIL: Small section (y1 = ${y1.toFixed(0)} < 550 mm): vt (${vt.toFixed(2)}) > 3.5·pv·y1/550 (${smallSectionLim} MPa)`;
    } else if (!needsTorsReinf) {
      torsionRegime = `vt (${vt.toFixed(3)}) ≤ pt (${pt} MPa): Nominal closed links sufficient (Cl. 3.28)`;
    } else {
      torsionRegime = `vt > pt: Closed torsion links (${AsvSvTorsReq.toFixed(3)} mm²/mm) + ${Math.round(AsTorsReq)} mm² longitudinal steel required`;
    }
  }

  // =========================================================================
  // 4. DEFLECTION CONTROL — CL. 3.1.9 & TABLE 3.3 SPAN / OVERALL DEPTH (L / h)
  //    Basic: Simple = 20, Continuous = 25, Cantilever = 10
  //    Cl. 3.1.9 Reduction: ×0.90 if pst > 140 OR pcb > 10; ×0.85 if BOTH exceed
  // =========================================================================
  const basicSpanOverH = TABLE_3_3_SPAN_OVERALL_DEPTH.beam[support] || 25;
  const cl319Factor = getCl319SpanDepthFactor(pst, pcb);
  const allowSpanOverH = +(basicSpanOverH * cl319Factor).toFixed(2);
  const actualSpanOverH = (span_m * 1000) / h;
  const urDeflection = actualSpanOverH / allowSpanOverH;

  // =========================================================================
  // 5. BAR SPACING & TENSION ANCHORAGE (Table 3.1 pba, +40% deformed)
  // =========================================================================
  const availWidth = bw - 2 * cover - 2 * linkDia - nBot * diaBot;
  const clearSpacing = nBot > 1 ? availWidth / (nBot - 1) : availWidth;
  const minClearSpacing = Math.max(diaBot, 25);
  const maxCrackSpacing = fy <= 300 ? 300 : 185;
  const spacingCongested = clearSpacing < minClearSpacing;
  const spacingTooWide = clearSpacing > maxCrackSpacing;
  const spacingPass = !spacingCongested && !spacingTooWide;
  const lbdBot_mm = Math.round((pst * diaBot) / (4 * bond.pbaEff));

  const urDet = spacingTooWide
    ? Math.max(1.01, clearSpacing / maxCrackSpacing)
    : spacingCongested
    ? Math.max(1.01, minClearSpacing / Math.max(1, clearSpacing))
    : Math.min(0.95, clearSpacing / maxCrackSpacing);

  // =========================================================================
  // 6. FULL STEP-BY-STEP FORMULA SHEETS (SLS WORKING STRESS / LOAD-FACTOR)
  // =========================================================================
  const formulaSheets = {
    flexure: [
      {
        label: `HK CoP 1987 Permissible Stresses (Tables 3.1–3.2${windCase ? ', +25% Wind Cl. 3.1.6' : ''})`,
        formula: 'Table 3.1: pcb, pv, pt, pba ;  Table 3.2: pst, psc, psv ;  Elastic m = 15',
        sub: `C${fcu}: pcb = ${pcb} MPa, pv = ${pv} MPa; ${pre}${fy}: pst = ${pst} MPa, psc = ${psc} MPa (Elastic balanced Q = ${Q_elas.toFixed(3)} N/mm²)`
      },
      {
        label: 'Effective Depth d & Concrete Moment of Resistance Mr,c (Load-Factor Cl. 3.1.3)',
        formula: 'd = h − c − Ø_link − Ø_bot/2 ;  Mr,c = 0.25 · pcb · b · d²',
        sub: `d = ${d.toFixed(1)} mm (d' = ${dPrime.toFixed(1)} mm); Mr,c = 0.25×${pcb}×${bEff}×${d.toFixed(1)}² / 10⁶ = ${(Mrc_rect / 1e6).toFixed(1)} kNm vs Working M = ${Math.abs(M_kNm)} kNm`
      },
      {
        label: 'Lever Arm la & Working-Load Flexural Reinforcement (Load-Factor Method)',
        formula: AsPrimeReq > 0
          ? 'la = 0.75·d ;  Asc = (M − Mr,c) / [psc·(d − d\')] ;  Ast = Mr,c/(pst·la) + Asc·(psc/pst)'
          : 'la = d·[0.5 + √(0.25 − 0.75·M/(pcb·b·d²))] ≤ 0.95d ;  Ast = M / (pst · la)',
        sub: `la = ${la.toFixed(1)} mm (${(la / d).toFixed(3)}d, dn = ${dn.toFixed(1)} mm) → Ast,req = ${Math.round(AsReq)} mm² (min ${minSteelPct}% = ${Math.round(AsMin)}), Asc,req = ${Math.round(AsPrimeReq)} mm² vs Prov ${nBot}${pre}${diaBot} (${Math.round(AsProv)} mm²)`
      }
    ],
    shear: [
      {
        label: 'Working Shear Stress v & Ceiling 3.5·pv (Cl. 3.2.7 & Table 3.1)',
        formula: 'v = V / (b_w · d₁) ≤ 3.5 · p_v',
        sub: `v = (${Math.abs(V_kN)}×10³) / (${bw}×${d.toFixed(1)}) = ${v.toFixed(3)} MPa (0.5·pv = ${halfPv}, pv = ${pv}, 3.5·pv = ${pvMax} MPa)`
      },
      {
        label: 'Shear Reinforcement Asv/sv (Cl. 3.2.7(1)(c) Half-Shear / Whole-Shear Rule)',
        formula: v > pv
          ? 'v > pv → Whole shear by links: Asv/sv = V / (psv · d₁)'
          : (v > halfPv
            ? '0.5·pv < v ≤ pv (Cl. 3.2.7(1)(c)) → Half shear by links: Asv/sv = 0.5·V / (psv · d₁)'
            : `v ≤ 0.5·pv → Nominal links Asv/sv ≥ ${(nomLinkRatio * 100).toFixed(2)}% · bw`),
        sub: `Req Asv/sv = ${AsvSvReq.toFixed(3)} mm²/mm vs Prov ${linkLegs}L-${preL}${linkDia}@${linkSpacing} (${AsvSvProv.toFixed(3)} mm²/mm, sv ≤ ${maxLinkSpacing} mm, UR = ${urShear.toFixed(3)})`
      }
    ],
    torsion: torsionActive ? [
      {
        label: 'Working Torsional Shear Stress vt & Threshold pt (Cl. 3.28 & Table 3.1)',
        formula: 'v_t = 2·T / [h_min² · (h_max − h_min/3)]  vs  p_t (Table 3.1)',
        sub: `h_min = ${hMin}, h_max = ${hMax} mm → v_t = ${vt.toFixed(3)} MPa vs p_t = ${pt} MPa (Cage x₁×y₁ = ${x1.toFixed(0)}×${y1.toFixed(0)} mm)`
      },
      {
        label: 'Combined Shear + Torsion Ceiling (Cl. 3.28: v + vt ≤ 3.5·pv)',
        formula: y1 < 550 ? 'v + v_t ≤ 3.5·p_v  &  v_t ≤ 3.5·p_v·(y_1/550)' : 'v + v_t ≤ 3.5 · p_v',
        sub: `v + v_t = ${v.toFixed(2)} + ${vt.toFixed(2)} = ${vComb.toFixed(2)} MPa ≤ ${vtu} MPa${y1 < 550 ? `; small-sec lim = ${smallSectionLim} MPa` : ''}`
      },
      {
        label: 'Closed Torsion Links & Longitudinal Torsion Steel (Working Stresses psv, pst)',
        formula: needsTorsReinf
          ? '(Asv/sv)_T = T / (0.8·x₁·y₁·p_sv) ;  As,tors = (Asv/sv)_T · (p_sv/p_st) · (x₁ + y₁)'
          : 'v_t ≤ p_t → Nominal closed links sufficient',
        sub: needsTorsReinf
          ? `(Asv/sv)_T = ${AsvSvTorsReq.toFixed(3)} → Combined = ${AsvSvCombReq.toFixed(3)} vs Prov ${AsvSvProv.toFixed(3)} mm²/mm; As,tors = ${Math.round(AsTorsReq)} mm² (Total Long ${Math.round(AsLongTotalReq)} vs ${Math.round(AsLongTotalProv)} mm²)`
          : `v_t = ${vt.toFixed(3)} ≤ p_t = ${pt} MPa (UR = ${urTorsion.toFixed(3)})`
      }
    ] : [
      {
        label: 'Torsion Check (HK CoP 1987 Cl. 3.28)',
        formula: 'T = 0 kNm (No working torsion applied)',
        sub: `Threshold p_t = ${pt} MPa, Combined ceiling 3.5·p_v = ${vtu} MPa — Not Applicable`
      }
    ],
    deflection: [
      {
        label: 'Span / Overall Depth Ratio Check (HK CoP 1987 Cl. 3.1.9 & Table 3.3)',
        formula: `Basic L/h = ${basicSpanOverH} × Cl. 3.1.9 Factor (${cl319Factor.toFixed(2)}: 0.90 if pst>140 or pcb>10; 0.85 if both)`,
        sub: `Actual L/h = ${Math.round(span_m * 1000)} / ${h} = ${actualSpanOverH.toFixed(2)} ≤ Allowable ${allowSpanOverH} (pst=${pst}, pcb=${pcb} MPa; UR = ${urDeflection.toFixed(3)})`
      }
    ],
    detailing: [
      {
        label: 'Single-Layer Clear Bar Spacing Check',
        formula: 's_clear = (bw − 2c − 2Ø_link − n·Ø) / (n − 1)',
        sub: `s_clear = ${clearSpacing.toFixed(1)} mm (Min ≥ ${minClearSpacing} mm, Max ≤ ${maxCrackSpacing} mm)`
      },
      {
        label: `Tension Anchorage Length lbd (Table 3.1 pba = ${bond.pbaBase} × ${bond.deformedMult} = ${bond.pbaEff} MPa)`,
        formula: 'l_bd = (p_st · Ø) / (4 · p_ba,eff)',
        sub: `(${pst} × ${diaBot}) / (4 × ${bond.pbaEff}) = ${lbdBot_mm} mm (${Math.round(lbdBot_mm / diaBot)}Ø)`
      }
    ]
  };

  const checks = [
    { key: 'Flexure Capacity (Load-Factor SLS)', ur: urFlex },
    { key: 'Shear Capacity & Links (Cl. 3.2.7)', ur: urShear },
    ...(torsionActive ? [{ key: 'Torsion & Shear-Torsion (Cl. 3.28)', ur: urTorsion }] : []),
    { key: 'Deflection L/h (Cl. 3.1.9 & Tbl 3.3)', ur: urDeflection },
    { key: 'Bar Spacing & Detailing', ur: urDet }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'beam',
    material: { fcu, fy, fyv, windCase, ...conc, pst, psc, psv, m: MODULAR_RATIO, Q_elas: +Q_elas.toFixed(3) },
    geometry: { bw, bf: bEff, hf, h, cover, d: +d.toFixed(1), dPrime: +dPrime.toFixed(1), beamType, span_m },
    flexure: {
      mode,
      flangeGovernsWeb,
      Mrc_kNm: +(Mrc_rect / 1e6).toFixed(1),
      K: +kRatio.toFixed(4),
      kPrime: 0.25,
      la: +la.toFixed(1),
      z: +la.toFixed(1),
      zOverD: +(la / d).toFixed(3),
      x: +dn.toFixed(1),
      xOverD: +(dn / d).toFixed(3),
      sDepth: +dn.toFixed(1),
      AsReq: Math.round(AsReq),
      AsMin: Math.round(AsMin),
      AsMax: Math.round(AsMax),
      AsDesignReq: Math.round(AsDesignReq),
      AsProv: Math.round(AsProv),
      AsPrimeReq: Math.round(AsPrimeReq),
      AsPrimeProv: Math.round(AsPrimeProv),
      suggestedBot: suggestBeamBars(AsDesignReq, bw, cover, linkDia, fy),
      suggestedTop: suggestBeamBars(AsPrimeReq, bw, cover, linkDia, fy),
      ur: +urFlex.toFixed(3),
      pass: urFlex <= 1.0
    },
    shear: {
      v: +v.toFixed(3),
      halfPv,
      pv,
      vc: pv,
      vMax: pvMax,
      nomLinkRatio,
      AsvSvReq: +AsvSvReq.toFixed(3),
      AsvSvProv: +AsvSvProv.toFixed(3),
      linkSpacing,
      maxLinkSpacing,
      regime: shearRegime,
      ur: +urShear.toFixed(3),
      pass: urShear <= 1.0 && v <= pvMax && linkSpacingPass
    },
    torsion: {
      active: torsionActive,
      T_kNm: Math.abs(T_kNm),
      hMin, hMax,
      x1: +x1.toFixed(1),
      y1: +y1.toFixed(1),
      vt: +vt.toFixed(3),
      vtMin: pt,
      vtu,
      vComb: +vComb.toFixed(3),
      smallSectionLim,
      needsReinf: needsTorsReinf,
      AsvSvTorsReq: +AsvSvTorsReq.toFixed(3),
      AsvSvCombReq: +AsvSvCombReq.toFixed(3),
      AsvSvOuter2Prov: +AsvSvOuter2Prov.toFixed(3),
      AsTorsReq: Math.round(AsTorsReq),
      AsLongTotalReq: Math.round(AsLongTotalReq),
      AsLongTotalProv: Math.round(AsLongTotalProv),
      maxTorsLinkSpacing,
      regime: torsionRegime,
      ur: +urTorsion.toFixed(3),
      pass: !torsionActive || (urTorsion <= 1.0 && vComb <= vtu && (y1 >= 550 || vt <= smallSectionLim))
    },
    deflection: {
      basicSpanDepth: basicSpanOverH,
      cl319Factor,
      allowSpanDepth: allowSpanOverH,
      actualSpanDepth: +actualSpanOverH.toFixed(2),
      ur: +urDeflection.toFixed(3),
      pass: urDeflection <= 1.0
    },
    detailing: {
      clearSpacing: +clearSpacing.toFixed(1),
      minClearSpacing,
      maxCrackSpacing,
      spacingCongested,
      spacingTooWide,
      pbaEff: bond.pbaEff,
      lbdBot_mm,
      pass: spacingPass
    },
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0 && v <= pvMax && spacingPass && (!torsionActive || urTorsion <= 1.0),
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
