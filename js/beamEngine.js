// HK CoP for the Structural Use of Concrete 1987 (BS 8110:1985) — RC Beam Design Engine
// Flexure (Cl. 3.4.4.4, K'=0.156), Shear (Cl. 3.4.5, Table 3.9, vmax=5.0 MPa),
// Torsion (Cl. 3.4.5.13 / BS 8110-2 Cl. 2.4), Deflection (Cl. 3.4.6, fs=5/8·fy, Tbl 3.10–3.12),
// Crack Control & Anchorage (Tables 3.27, 3.28 & 3.30)

import {
  barsArea,
  barArea,
  barPrefix,
  getStressBlockParams,
  calcConcreteShearVc,
  getMaxShearStress,
  getMinTensionSteelPct,
  getBondBetaTension,
  suggestBeamBars
} from './rebar.js';

export function checkBeamCoP1987(inputs) {
  const {
    beamType = 'rect',
    fcu = 30,
    fy = 460,
    fyv = 250,
    cover = 35,
    bw = 350,
    bf = 1200,
    hf = 150,
    h = 650,
    span_m = 6.5,
    support = 'continuous',
    M_kNm = 280,
    V_kN = 210,
    T_kNm = 0,
    nBot = 4,
    diaBot = 25,
    nTop = 2,
    diaTop = 16,
    linkLegs = 2,
    linkDia = 10,
    linkSpacing = 150
  } = inputs;

  const preMain = barPrefix(fy);
  const preLink = barPrefix(fyv);
  const bEff = beamType === 'flanged' ? Math.max(bw, bf) : bw;
  const d = h - cover - linkDia - diaBot / 2;
  const dPrime = cover + linkDia + diaTop / 2;
  const fyd = 0.87 * fy;   // gamma_m = 1.15 (Cl. 2.4.4.1)
  const fyvd = 0.87 * fyv;
  const sb = getStressBlockParams(fcu); // Uniform 1987: K'=0.156, lambda_s=0.90, x/d=0.50

  const AsProv = barsArea(nBot, diaBot);
  const AsPrimeProv = barsArea(nTop, diaTop);
  const M_Nmm = Math.abs(M_kNm) * 1e6;
  const V_N = Math.abs(V_kN) * 1e3;
  const T_Nmm = Math.abs(T_kNm) * 1e6;

  // 1. FLEXURAL DESIGN (Cl. 3.4.4.4 — K' = 0.156)
  let K = M_Nmm / (bEff * d * d * fcu);
  let z = 0, x = 0, sDepth = 0;
  let AsReq = 0, AsPrimeReq = 0;
  let mode = 'Singly Reinforced';
  let flangeGovernsWeb = false;

  const Mf_Nmm = beamType === 'flanged' ? sb.fcd * bEff * hf * (d - hf / 2) : Infinity;

  if (beamType === 'flanged' && M_Nmm > Mf_Nmm) {
    flangeGovernsWeb = true;
    const M_overhang = sb.fcd * (bEff - bw) * hf * (d - hf / 2);
    const M_web = M_Nmm - M_overhang;
    const K_web = M_web / (bw * d * d * fcu);
    K = K_web;
    if (K_web <= sb.kPrime) {
      mode = 'Flanged (NA in Web — Singly Reinforced)';
      const z_web = Math.min(0.95 * d, d * (0.5 + Math.sqrt(Math.max(0.001, 0.25 - K_web / 0.9))));
      sDepth = 2 * (d - z_web);
      x = sDepth / sb.lambdaS;
      z = z_web;
      AsReq = M_overhang / (fyd * (d - hf / 2)) + M_web / (fyd * z_web);
      AsPrimeReq = 0;
    } else {
      mode = 'Flanged (NA in Web — Doubly Reinforced)';
      x = sb.xOverDMax * d;
      sDepth = sb.lambdaS * x;
      const zLim = d - sDepth / 2;
      z = zLim;
      const M_webMax = sb.kPrime * fcu * bw * d * d;
      const epsSc = sb.ecu * (x - dPrime) / Math.max(1, x);
      const fsc = Math.min(fyd, Math.max(0, epsSc * 200000));
      AsPrimeReq = Math.max(0, (M_web - M_webMax) / Math.max(1, fsc * (d - dPrime)));
      AsReq = M_overhang / (fyd * (d - hf / 2)) + M_webMax / (fyd * zLim) + (AsPrimeReq * fsc) / fyd;
    }
  } else {
    if (K <= sb.kPrime) {
      mode = beamType === 'flanged' ? 'Flanged (NA in Flange — Singly Reinforced)' : 'Singly Reinforced';
      z = Math.min(0.95 * d, d * (0.5 + Math.sqrt(Math.max(0, 0.25 - K / 0.9))));
      sDepth = 2 * (d - z);
      x = sDepth / sb.lambdaS;
      AsReq = M_Nmm / (fyd * z);
      AsPrimeReq = 0;
    } else {
      mode = 'Doubly Reinforced (K > 0.156)';
      x = sb.xOverDMax * d;
      sDepth = sb.lambdaS * x;
      z = d - sDepth / 2;
      const M_concMax = sb.kPrime * fcu * bEff * d * d;
      const epsSc = sb.ecu * (x - dPrime) / Math.max(1, x);
      const fsc = Math.min(fyd, Math.max(0, epsSc * 200000));
      AsPrimeReq = Math.max(0, (M_Nmm - M_concMax) / Math.max(1, fsc * (d - dPrime)));
      AsReq = M_concMax / (fyd * z) + (AsPrimeReq * fsc) / fyd;
    }
  }

  // Table 3.27 minimum tension steel (0.13%/0.18% T460; 0.24%/0.32% R250)
  const minPct = getMinTensionSteelPct(fy, beamType === 'flanged');
  const AsMin = (minPct / 100) * bw * h;
  const AsMax = 0.04 * bw * h;
  const AsDesignReq = Math.max(AsReq, AsMin);

  const urTension = AsProv > 0 ? AsDesignReq / AsProv : 9.99;
  const urComp = AsPrimeReq > 0 ? (AsPrimeProv > 0 ? AsPrimeReq / AsPrimeProv : 9.99) : 0;
  const urMaxSteel = AsProv / AsMax;
  const urFlexure = Math.max(urTension, urComp, urMaxSteel > 1.0 ? urMaxSteel : 0);

  // 2. SHEAR DESIGN (Cl. 3.4.5 & Table 3.9 — vmax capped at 5.0 MPa, (400/d)^0.25 >= 1.0)
  const v = V_N / (bw * d);
  const vMax = getMaxShearStress(fcu);
  const vcCalc = calcConcreteShearVc(AsProv, bw, d, fcu, true);
  const vc = vcCalc.vc;

  const AsvSvMin = (0.4 * bw) / fyvd;
  let AsvSvReq = AsvSvMin;
  let shearRegime = 'Minimum links (v ≤ vc + 0.4)';
  if (v > vMax) {
    shearRegime = 'FAIL: Concrete diagonal crushing (v > vmax = 5.0 MPa limit)';
    AsvSvReq = (bw * (v - vc)) / fyvd;
  } else if (v > vc + 0.4) {
    shearRegime = 'Design shear links required (v > vc + 0.4)';
    AsvSvReq = Math.max(AsvSvMin, (bw * (v - vc)) / fyvd);
  } else if (v < 0.5 * vc) {
    shearRegime = 'Nominal / minimum links (v < 0.5·vc)';
    AsvSvReq = AsvSvMin;
  }

  const AsvSvProv = (linkLegs * barArea(linkDia)) / Math.max(1, linkSpacing);
  const maxLinkSpacing = Math.min(0.75 * d, 300);
  const urShearCrush = v / vMax;
  const urShearLinks = AsvSvProv > 0 ? AsvSvReq / AsvSvProv : 9.99;
  const urLinkSpacing = linkSpacing / maxLinkSpacing;
  const urShear = Math.max(urShearCrush, urShearLinks, urLinkSpacing > 1.0 ? urLinkSpacing : 0);

  // 2B. TORSION DESIGN (Cl. 3.4.5.13 & BS 8110-2 Cl. 2.4 / Table 2.3 — vtu capped at 5.0 MPa)
  const torsionActive = T_Nmm > 1;
  const hMin = Math.min(bw, h);
  const hMax = Math.max(bw, h);
  const x1Raw = Math.max(20, bw - 2 * cover - linkDia);
  const y1Raw = Math.max(20, h - 2 * cover - linkDia);
  const x1 = Math.min(x1Raw, y1Raw);
  const y1 = Math.max(x1Raw, y1Raw);

  const vt = (2 * T_Nmm) / (hMin * hMin * (hMax - hMin / 3));
  const vtMin = +Math.min(0.067 * Math.sqrt(fcu), 0.40).toFixed(3);
  const vtu = vMax; // min(0.8*sqrt(fcu), 5.0) in CoP 1987
  const vComb = v + vt;
  const smallSectionLim = y1 < 550 ? +(vtu * (y1 / 550)).toFixed(2) : vtu;
  const needsTorsionReinf = torsionActive && vt > vtMin;

  const AsvSvTorsReq = needsTorsionReinf ? T_Nmm / (0.8 * x1 * y1 * fyvd) : 0;
  const AsvSvCombReq = AsvSvReq + AsvSvTorsReq;
  const AsvSvOuter2Prov = (2 * barArea(linkDia)) / Math.max(1, linkSpacing);
  const maxTorsLinkSpacing = Math.min(x1, y1 / 2, 200);

  const AsTorsReq = needsTorsionReinf ? AsvSvTorsReq * (fyv / fy) * (x1 + y1) : 0;
  const AsLongTotalReq = AsDesignReq + AsPrimeReq + AsTorsReq;
  const AsLongTotalProv = AsProv + AsPrimeProv;

  let urTorsCrush = 0, urTorsSmall = 0, urTorsLinks = 0, urTorsOuter = 0, urTorsSp = 0, urTorsLong = 0;
  let torsionRegime = 'No torsion applied (T = 0)';
  if (torsionActive) {
    urTorsCrush = vComb / vtu;
    urTorsSmall = y1 < 550 ? vt / Math.max(0.01, smallSectionLim) : 0;
    if (vComb > vtu) {
      torsionRegime = 'FAIL: Combined shear + torsion exceeds vtu (≤ 5.0 MPa)';
    } else if (y1 < 550 && vt > smallSectionLim) {
      torsionRegime = `FAIL: Small section (y1=${Math.round(y1)} < 550 mm) vt > vtu·y1/550`;
    } else if (!needsTorsionReinf) {
      torsionRegime = 'Nominal links sufficient (vt ≤ vt,min — BS 8110-2 Table 2.3)';
    } else {
      torsionRegime = 'Closed torsion links & longitudinal torsion bars required (vt > vt,min)';
      urTorsLinks = AsvSvProv > 0 ? AsvSvCombReq / AsvSvProv : 9.99;
      urTorsOuter = AsvSvOuter2Prov > 0 ? AsvSvTorsReq / AsvSvOuter2Prov : 9.99;
      urTorsSp = linkSpacing / Math.max(1, maxTorsLinkSpacing);
      urTorsLong = AsLongTotalProv > 0 ? AsLongTotalReq / AsLongTotalProv : 9.99;
    }
  }
  const urTorsion = torsionActive
    ? Math.max(urTorsCrush, urTorsSmall, urTorsLinks, urTorsOuter, urTorsSp > 1.0 ? urTorsSp : 0, urTorsLong)
    : 0;

  // 3. DEFLECTION CHECK (Cl. 3.4.6 — Tables 3.10, 3.11 & 3.12 — CRITICAL 1987: fs = 5/8 * fy)
  const baseRect = support === 'cantilever' ? 7 : support === 'simple' ? 20 : 26;
  let basicRatio = baseRect;
  if (beamType === 'flanged') {
    const ratioBwBf = bw / bEff;
    const flangeFactor = ratioBwBf <= 0.3 ? 0.8 : 0.8 + 0.2 * ((ratioBwBf - 0.3) / 0.7);
    basicRatio = +(baseRect * flangeFactor).toFixed(2);
  }

  // Table 3.11 (CoP 1987 / BS 8110:1985): fs = (5/8) * fy * (As,req / As,prov)
  const fs = (5 / 8) * fy * Math.min(1.0, AsReq / Math.max(1, AsProv));
  const M_bd2 = M_Nmm / (bEff * d * d);
  const Mft = Math.min(2.0, Math.max(0.55, 0.55 + (477 - fs) / (120 * (0.9 + M_bd2))));

  const compPct = (100 * AsPrimeProv) / (bEff * d);
  const Mfc = Math.min(1.5, 1 + compPct / (3 + compPct));

  const allowSpanDepth = basicRatio * Mft * Mfc;
  const actualSpanDepth = (span_m * 1000) / d;
  const urDeflection = actualSpanDepth / allowSpanDepth;

  // 4. CRACK CONTROL & ANCHORAGE (Cl. 3.12.11 / Table 3.30 & Table 3.28)
  const innerWidth = bw - 2 * cover - 2 * linkDia;
  const clearSpacing = nBot > 1 ? (innerWidth - nBot * diaBot) / (nBot - 1) : innerWidth - diaBot;
  const minClearSpacing = Math.max(diaBot, 25);
  // Table 3.30: 160 mm for fy=460, 300 mm for fy=250 (or 47000/fs <= 300)
  const baseCrackLim = Number(fy) <= 300 ? 300 : 160;
  const maxCrackSpacing = Math.min(300, Math.max(baseCrackLim, Math.round(47000 / Math.max(150, fs))));
  const spacingCongested = clearSpacing < minClearSpacing;
  const spacingTooWide = clearSpacing > maxCrackSpacing;
  const urCrack = spacingTooWide ? clearSpacing / maxCrackSpacing : (spacingCongested ? minClearSpacing / Math.max(1, clearSpacing) : clearSpacing / maxCrackSpacing);

  // Table 3.28 ultimate anchorage bond stress: beta = 0.50 (T460 Type 2) / 0.28 (R250 plain)
  const bondBeta = getBondBetaTension(fy);
  const fbu = bondBeta * Math.sqrt(fcu);
  const lbdBot_mm = Math.round((0.87 * fy * diaBot) / (4 * fbu));

  const formulaSheets = {
    flexure: [
      {
        label: 'Effective Depths & CoP 1987 Uniform Stress Block (Cl. 3.4.4.4, Fig. 3.3)',
        formula: 'd = h − c − Ø_link − Ø_bot/2 ;  f_cd = 0.67·fcu/1.5 ;  λ_s = 0.90, K\' = 0.156',
        sub: `d = ${h} − ${cover} − ${linkDia} − ${diaBot / 2} = ${d.toFixed(1)} mm; d' = ${dPrime.toFixed(1)} mm; f_cd = ${sb.fcd.toFixed(2)} MPa (K' = 0.156 for all grades)`
      },
      {
        label: beamType === 'flanged' ? 'Flanged Beam Moment Factor K vs K\' = 0.156' : 'Rectangular Moment Factor K vs K\' = 0.156',
        formula: beamType === 'flanged' && flangeGovernsWeb
          ? 'M_f = f_cd·b_f·h_f·(d − h_f/2) ;  K_web = (M − M_overhang) / (b_w·d²·fcu)'
          : 'K = M / (b·d²·fcu)  (Singly if K ≤ 0.156, Doubly if K > 0.156)',
        sub: `M = ${M_kNm} kNm → K = ${K.toFixed(4)} vs K' = 0.156 (${mode})`
      },
      {
        label: 'Lever Arm z, Neutral Axis x & Tension/Compression Steel (Table 3.27)',
        formula: AsPrimeReq > 0
          ? 'x = 0.5·d ;  As\' = (M − 0.156·fcu·b·d²)/(f_sc·(d − d\')) ;  As = 0.156·fcu·b·d²/(0.87·fy·z) + As\'·f_sc/(0.87·fy)'
          : `z = d·[0.5 + √(0.25 − K/0.9)] ≤ 0.95d ;  As = M / (0.87·fy·z) ≥ ${minPct}%·b_w·h`,
        sub: `z = ${z.toFixed(1)} mm (${(z / d).toFixed(3)}d), x = ${x.toFixed(1)} mm → As,req = ${Math.round(AsReq)} (min ${Math.round(AsMin)}) vs Prov ${nBot}${preMain}${diaBot} (${Math.round(AsProv)} mm²); As',req = ${Math.round(AsPrimeReq)} vs Prov ${nTop}${preMain}${diaTop} (${Math.round(AsPrimeProv)} mm²)`
      }
    ],
    shear: [
      {
        label: 'Design Shear Stress v & Diagonal Crushing Limit vmax (Cl. 3.4.5.2)',
        formula: 'v = V / (b_w·d) ≤ v_max = min(0.8·√fcu, 5.0 MPa)',
        sub: `v = (${V_kN}×10³) / (${bw}×${d.toFixed(1)}) = ${v.toFixed(2)} N/mm² ≤ v_max = ${vMax} N/mm²`
      },
      {
        label: 'Concrete Shear Stress vc (Table 3.9 — Beam with Links: (400/d)^0.25 ≥ 1.0)',
        formula: 'vc = (0.79/1.25)·(100As/(bw·d))^(1/3)·max(1.0, (400/d)^(1/4))·(min(fcu,40)/25)^(1/3)',
        sub: `0.632 × (${vcCalc.rhoPct})^(1/3) × ${vcCalc.depthFactor} × ${vcCalc.fcuFactor} = ${vc} N/mm²`
      },
      {
        label: 'Shear Links Asv/sv Required vs Provided (Cl. 3.4.5.3)',
        formula: 'Asv/sv ≥ max[ b_w·(v − vc)/(0.87·fyv) , 0.4·b_w/(0.87·fyv) ] ;  sv ≤ 0.75·d',
        sub: `Req = ${AsvSvReq.toFixed(3)} mm²/mm vs Prov ${linkLegs}L-${preLink}${linkDia}@${linkSpacing} (${AsvSvProv.toFixed(3)} mm²/mm); s_v = ${linkSpacing} ≤ ${Math.round(maxLinkSpacing)} mm`
      }
    ],
    torsion: [
      {
        label: 'Torsional Shear Stress vt & Combined Crushing (Cl. 3.4.5.13 / BS 8110-2 Table 2.3)',
        formula: 'v_t = 2·T / [h_min²·(h_max − h_min/3)] ;  v + v_t ≤ v_tu = min(0.8·√fcu, 5.0 MPa)',
        sub: torsionActive
          ? `h_min = ${hMin}, h_max = ${hMax} mm → v_t = ${vt.toFixed(3)} MPa (v_t,min = ${vtMin}); v + v_t = ${vComb.toFixed(2)} ≤ v_tu = ${vtu} MPa${y1 < 550 ? `; Small sec lim = ${smallSectionLim} MPa` : ''}`
          : `T = 0 kNm → v_t = 0.000 MPa (Threshold v_t,min = ${vtMin} MPa, Ceiling v_tu = ${vtu} MPa)`
      },
      {
        label: 'Closed Torsion Links (Asv/sv)_tors & Combined Links (BS 8110-2 Eq. 2)',
        formula: '(Asv/sv)_tors = T / (0.8·x1·y1·0.87·fyv) ;  (Asv/sv)_comb = (Asv/sv)_shear + (Asv/sv)_tors ;  sv ≤ min(x1, y1/2, 200)',
        sub: needsTorsionReinf
          ? `Cage x1×y1 = ${Math.round(x1)}×${Math.round(y1)} mm → Tors links = ${AsvSvTorsReq.toFixed(3)}, Comb req = ${AsvSvCombReq.toFixed(3)} vs Prov ${AsvSvProv.toFixed(3)} mm²/mm; sv = ${linkSpacing} ≤ ${Math.round(maxTorsLinkSpacing)} mm`
          : `v_t ≤ v_t,min (${vtMin} MPa) → No dedicated torsion links required`
      },
      {
        label: 'Additional Longitudinal Torsion Steel As,tors (BS 8110-2 Eq. 3)',
        formula: 'As,tors = (Asv/sv)_tors · (fyv / fy) · (x1 + y1) ;  As,tot,prov ≥ As,req + As\',req + As,tors',
        sub: needsTorsionReinf
          ? `As,tors = ${Math.round(AsTorsReq)} mm² → Total long. req = ${Math.round(AsLongTotalReq)} mm² vs Prov = ${Math.round(AsLongTotalProv)} mm²`
          : `As,tors = 0 mm² (No additional longitudinal torsion steel required)`
      }
    ],
    deflection: [
      {
        label: 'Service Steel Stress fs = (5/8)·fy & Tension Factor Mft (CoP 1987 Table 3.11)',
        formula: 'fs = (5/8)·fy·(As,req/As,prov) ;  Mft = 0.55 + (477 − fs)/[120·(0.9 + M/(b·d²))] ≤ 2.0',
        sub: `fs = 0.625×${fy}×${Math.min(1, AsReq / Math.max(1, AsProv)).toFixed(3)} = ${fs.toFixed(1)} MPa, M/(b·d²) = ${M_bd2.toFixed(2)} → Mft = ${Mft.toFixed(3)}`
      },
      {
        label: 'Compression Factor Mfc (Table 3.12) & Permissible L/d (Table 3.10)',
        formula: 'Mfc = 1 + ρ\'/(3 + ρ\') ≤ 1.5 ;  (L/d)_allow = Basic · Mft · Mfc',
        sub: `ρ' = ${compPct.toFixed(2)}% → Mfc = ${Mfc.toFixed(3)}; Allow = ${basicRatio}×${Mft.toFixed(3)}×${Mfc.toFixed(3)} = ${allowSpanDepth.toFixed(1)} vs Actual ${(span_m * 1000).toFixed(0)}/${d.toFixed(1)} = ${actualSpanDepth.toFixed(1)} (UR = ${urDeflection.toFixed(3)})`
      }
    ],
    detailing: [
      {
        label: 'Single-Layer Clear Bar Spacing & Crack Control (Cl. 3.12.11, Table 3.30)',
        formula: 's_clear = (b_w − 2c − 2Ø_link − n·Ø_bot) / (n − 1) ;  s_min ≤ s_clear ≤ s_max',
        sub: `s_clear = ${clearSpacing.toFixed(1)} mm (min ≥ ${minClearSpacing} mm, max crack ≤ ${maxCrackSpacing} mm for Grade ${fy})`
      },
      {
        label: `Tension Anchorage Length lbd (Table 3.28: β = ${bondBeta} for ${preMain}${fy})`,
        formula: `f_bu = ${bondBeta}·√fcu ;  l_bd = (0.87·fy·Ø_bot) / (4·f_bu)`,
        sub: `f_bu = ${fbu.toFixed(2)} MPa → l_bd (${preMain}${diaBot}) = ${lbdBot_mm} mm (${Math.round(lbdBot_mm / diaBot)}Ø)`
      }
    ]
  };

  const checks = [
    { key: 'Flexure (Cl. 3.4.4.4)', ur: urFlexure },
    { key: 'Shear (Cl. 3.4.5 / Tbl 3.9)', ur: urShear },
    { key: 'Deflection (Tbl. 3.10–3.12)', ur: urDeflection },
    { key: 'Bar Spacing / Cracking (Tbl. 3.30)', ur: (spacingCongested || spacingTooWide) ? Math.max(1.01, urCrack) : Math.min(0.95, urCrack) }
  ];
  if (torsionActive) {
    checks.push({ key: 'Torsion & Shear-Torsion (Cl. 3.4.5.13)', ur: urTorsion });
  }
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'beam',
    geometry: { beamType, bw, bf: bEff, hf, h, cover, d: +d.toFixed(1), dPrime: +dPrime.toFixed(1), span_m },
    material: { fcu, fy, fyv, preMain, preLink, fcd: +sb.fcd.toFixed(2), lambdaS: sb.lambdaS, kPrime: sb.kPrime },
    flexure: {
      mode, flangeGovernsWeb, K: +K.toFixed(4), kPrime: sb.kPrime,
      x: +x.toFixed(1), xOverD: +(x / d).toFixed(3), sDepth: +sDepth.toFixed(1),
      z: +z.toFixed(1), zOverD: +(z / d).toFixed(3),
      AsReq: Math.round(AsReq), AsMin: Math.round(AsMin), AsMax: Math.round(AsMax),
      AsDesignReq: Math.round(AsDesignReq), AsProv: Math.round(AsProv),
      AsPrimeReq: Math.round(AsPrimeReq), AsPrimeProv: Math.round(AsPrimeProv),
      rhoBotPct: +((100 * AsProv) / (bw * h)).toFixed(2),
      suggestedBot: suggestBeamBars(AsDesignReq, bw, cover, linkDia, fy),
      suggestedTop: suggestBeamBars(AsPrimeReq, bw, cover, linkDia, fy),
      ur: +urFlexure.toFixed(3), pass: urFlexure <= 1.0
    },
    shear: {
      v: +v.toFixed(2), vMax, vc, regime: shearRegime,
      AsvSvReq: +AsvSvReq.toFixed(3), AsvSvProv: +AsvSvProv.toFixed(3),
      maxLinkSpacing: Math.round(maxLinkSpacing), linkSpacing,
      ur: +urShear.toFixed(3), pass: urShear <= 1.0
    },
    torsion: {
      active: torsionActive, T_kNm: Math.abs(T_kNm), hMin, hMax,
      x1: +x1.toFixed(1), y1: +y1.toFixed(1),
      vt: +vt.toFixed(3), vtMin, vtu, vComb: +vComb.toFixed(2), smallSectionLim,
      needsReinf: needsTorsionReinf,
      AsvSvTorsReq: +AsvSvTorsReq.toFixed(3), AsvSvCombReq: +AsvSvCombReq.toFixed(3),
      AsvSvOuter2Prov: +AsvSvOuter2Prov.toFixed(3), maxTorsLinkSpacing: Math.round(maxTorsLinkSpacing),
      AsTorsReq: Math.round(AsTorsReq), AsLongTotalReq: Math.round(AsLongTotalReq), AsLongTotalProv: Math.round(AsLongTotalProv),
      regime: torsionRegime, ur: +urTorsion.toFixed(3), pass: urTorsion <= 1.0
    },
    deflection: {
      basicRatio, fs: +fs.toFixed(1), M_bd2: +M_bd2.toFixed(2), Mft: +Mft.toFixed(3), Mfc: +Mfc.toFixed(3),
      allowSpanDepth: +allowSpanDepth.toFixed(1), actualSpanDepth: +actualSpanDepth.toFixed(1),
      ur: +urDeflection.toFixed(3), pass: urDeflection <= 1.0
    },
    detailing: {
      clearSpacing: +clearSpacing.toFixed(1), minClearSpacing, maxCrackSpacing,
      spacingCongested, spacingTooWide, bondBeta, lbdBot_mm,
      pass: !spacingCongested && !spacingTooWide
    },
    formulaSheets,
    summary: { pass: governing.ur <= 1.0, maxUR: +governing.ur.toFixed(3), governingCheck: governing.key }
  };
}
