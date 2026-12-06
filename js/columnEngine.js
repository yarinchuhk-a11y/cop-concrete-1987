// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// RC Column Design Engine — Working Loads (P, Mx, My, Vx — Unfactored SLS)
// Covers:
//  1. Short Column Permissible Axial Load P0 = pcc·(Ac − Asc) + psc·Asc (Table 3.1 & 3.2)
//  2. Long Column Reduction Coefficient Cr (Table 3.9: le/h = 15..57)
//  3. Working-Load Strain-Compatibility N–M Envelopes (both x-x & y-y) with Concrete Stress pcc & Steel [-pst, +psc]
//  4. Biaxial Interaction: Mx/(Cr·McapX) + My/(Cr·McapY) ≤ 1.0 & P ≤ Cr·P0
//  5. Working Shear Check (v = Vx/(b·la) ≤ pv, max 4·pv) & Detailing (0.8%–6.0%)

import {
  barArea,
  barPrefix,
  getConcretePermissibleStresses,
  getSteelPermissibleStresses,
  getLongColumnReductionCr
} from './rebar.js';

export function buildColumnBarLayout(b, h, cover, linkDia, barDia, nX, nY) {
  const nx = Math.max(2, Math.round(nX));
  const ny = Math.max(2, Math.round(nY));
  const dEdge = cover + linkDia + barDia / 2;
  const aBar = barArea(barDia);
  const bars = [];
  for (let i = 0; i < nx; i++) {
    const x = dEdge + (i / (nx - 1)) * (b - 2 * dEdge);
    bars.push({ x, y: dEdge, area: aBar });
    bars.push({ x, y: h - dEdge, area: aBar });
  }
  for (let j = 1; j < ny - 1; j++) {
    const y = dEdge + (j / (ny - 1)) * (h - 2 * dEdge);
    bars.push({ x: dEdge, y, area: aBar });
    bars.push({ x: b - dEdge, y, area: aBar });
  }
  return bars;
}

// Working-Load Permissible Stress / Load-Factor N–M Interaction Envelope
// Concrete compressive stress = pcc over s = min(H, 0.85·x); steel clamped to [-pst, +psc]
export function computeWorkingNMEnvelope(B, H, barPositions, fcu, fy, windCase = false) {
  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const { pcc } = conc;
  const { pst, psc } = stl;
  const epsRef = 0.0020; // Working-level strain profile matching balanced neutral axis
  const Es = 200000;

  const Asc = barPositions.reduce((s, p) => s + p.area, 0);
  const Ac = B * H;
  const P0_N = pcc * (Ac - Asc) + psc * Asc; // Pure concentric permissible axial load
  const Nt_N = -pst * Asc;                   // Pure working tension

  const rawPoints = [{ N: +(Nt_N / 1000).toFixed(1), M: 0, x: 0 }];
  const xRatios = [
    0.06, 0.10, 0.14, 0.18, 0.22, 0.26, 0.30, 0.35, 0.40, 0.45,
    0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.82, 0.90, 1.00, 1.15, 1.35, 1.65, 2.20
  ];

  for (const r of xRatios) {
    const x = r * H;
    const s = Math.min(H, 0.85 * x);
    const Fc = pcc * B * s;
    const Mc = Fc * (H / 2 - s / 2);

    let FsTot = 0;
    let MsTot = 0;
    for (const bar of barPositions) {
      const eps = epsRef * ((x - bar.dist) / x);
      const fs = Math.max(-pst, Math.min(psc, eps * Es));
      const fConcDisplaced = bar.dist <= s ? pcc : 0;
      const Fbar = bar.area * (fs - fConcDisplaced);
      FsTot += Fbar;
      MsTot += Fbar * (H / 2 - bar.dist);
    }
    const N_kN = (Fc + FsTot) / 1000;
    const M_kNm = Math.max(0, (Mc + MsTot) / 1e6);
    rawPoints.push({ N: +N_kN.toFixed(1), M: +M_kNm.toFixed(1), x: +x.toFixed(1) });
  }
  rawPoints.push({ N: +(P0_N / 1000).toFixed(1), M: 0, x: H * 3 });

  let balPt = rawPoints[0];
  for (const pt of rawPoints) if (pt.M > balPt.M) balPt = pt;

  return {
    points: rawPoints,
    Nuz_kN: +(P0_N / 1000).toFixed(1),
    Ncap_kN: +(P0_N / 1000).toFixed(1),
    Nbal_kN: Math.max(0, balPt.N),
    Mbal_kNm: balPt.M,
    Mmax_kNm: balPt.M
  };
}

export function getMomentCapacityAtN(envelope, N_kN) {
  const pts = envelope.points;
  if (N_kN > envelope.Nuz_kN || N_kN < pts[0].N) return 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if ((N_kN >= a.N && N_kN <= b.N) || (N_kN >= b.N && N_kN <= a.N)) {
      const dN = b.N - a.N;
      if (Math.abs(dN) < 1e-3) return Math.max(a.M, b.M);
      const f = (N_kN - a.N) / dN;
      return Math.max(0, a.M + f * (b.M - a.M));
    }
  }
  return 0;
}

export function checkColumnCoP1987(inputs) {
  const {
    fcu = 35,
    fy = 460,
    fyv = 250,
    windCase = false,
    cover = 40,
    b = 500,
    h = 600,
    l0_m = 4.2,
    bracing = 'braced',
    betaX = 0.85,
    betaY = 0.85,
    N_kN = 2100,    // Working Axial Compression P (SLS, unfactored)
    Mx_kNm = 130,   // Working Major Moment Mx (SLS, unfactored)
    My_kNm = 65,    // Working Minor Moment My (SLS, unfactored)
    Vx_kN = 75,     // Working Shear Vx (SLS, unfactored)
    nX = 4,
    nY = 4,
    barDia = 25,
    linkDia = 10,
    linkSpacing = 200
  } = inputs;

  const conc = getConcretePermissibleStresses(fcu, windCase);
  const stl = getSteelPermissibleStresses(fy, windCase);
  const stlV = getSteelPermissibleStresses(fyv, windCase);
  const pre = stl.prefix;
  const preL = stlV.prefix;
  const { pcc, pv, pvMax } = conc;
  const { pst, psc } = stl;
  const psv = stlV.psv;

  const Ac = b * h;
  const bars = buildColumnBarLayout(b, h, cover, linkDia, barDia, nX, nY);
  const totalBars = bars.length;
  const Asc = bars.reduce((s, x) => s + x.area, 0);
  const rhoPct = (100 * Asc) / Ac;

  // Working-Load N-M Envelopes (both axes)
  const envX = computeWorkingNMEnvelope(b, h, bars.map(p => ({ dist: p.y, area: p.area })), fcu, fy, windCase);
  const envY = computeWorkingNMEnvelope(h, b, bars.map(p => ({ dist: p.x, area: p.area })), fcu, fy, windCase);

  // 1. SLENDERNESS & TABLE 3.9 REDUCTION COEFFICIENT Cr
  const lex_mm = betaX * l0_m * 1000;
  const ley_mm = betaY * l0_m * 1000;
  const slendX = lex_mm / h;
  const slendY = ley_mm / b;
  const slendMax = Math.max(slendX, slendY);
  const Cr = getLongColumnReductionCr(slendMax);
  const isSlender = slendMax > 15;
  const maxSlendLimit = 57;

  // Minimum eccentricity check (min 0.05*h or 20mm)
  const MminX = (N_kN * Math.min(0.05 * h, 20)) / 1000;
  const MminY = (N_kN * Math.min(0.05 * b, 20)) / 1000;
  const MdesX = Math.max(Math.abs(Mx_kNm), MminX);
  const MdesY = Math.max(Math.abs(My_kNm), MminY);

  // 2. WORKING-LOAD BIAXIAL INTERACTION (Reduced by Table 3.9 Cr)
  const P0_short_kN = envX.Ncap_kN;
  const P_allow_kN = +(Cr * P0_short_kN).toFixed(1);
  // Equivalent short-column axial load P_eq = N / Cr for N-M envelope lookup
  const Neq_kN = Cr > 0.01 ? N_kN / Cr : 1e9;
  const McapX_short = getMomentCapacityAtN(envX, Neq_kN);
  const McapY_short = getMomentCapacityAtN(envY, Neq_kN);
  const McapX_allow = +(Cr * McapX_short).toFixed(1);
  const McapY_allow = +(Cr * McapY_short).toFixed(1);

  // Scaled display envelope (multiplied by Cr for chart display!)
  const dEdge = cover + linkDia + barDia / 2;
  const hPrime = h - dEdge;
  const bPrime = b - dEdge;
  const isMajorX = (MdesX / Math.max(1, McapX_allow || 1)) >= (MdesY / Math.max(1, McapY_allow || 1));
  const rawActiveEnv = isMajorX ? envX : envY;
  const activeEnv = {
    ...rawActiveEnv,
    Nuz_kN: +(Cr * rawActiveEnv.Nuz_kN).toFixed(1),
    Ncap_kN: +(Cr * rawActiveEnv.Ncap_kN).toFixed(1),
    Mbal_kNm: +(Cr * rawActiveEnv.Mbal_kNm).toFixed(1),
    Mmax_kNm: +(Cr * rawActiveEnv.Mmax_kNm).toFixed(1),
    points: rawActiveEnv.points.map(pt => ({ ...pt, N: +(Cr * pt.N).toFixed(1), M: +(Cr * pt.M).toFixed(1) }))
  };

  let urNM;
  if (Cr <= 0.01 || N_kN > P_allow_kN) {
    urNM = Cr <= 0.01 ? 9.99 : +(N_kN / Math.max(1, P_allow_kN)).toFixed(3);
  } else {
    const rX = McapX_allow > 0.1 ? MdesX / McapX_allow : (MdesX > 0 ? 9.99 : 0);
    const rY = McapY_allow > 0.1 ? MdesY / McapY_allow : (MdesY > 0 ? 9.99 : 0);
    urNM = Math.max(N_kN / Math.max(1, P_allow_kN), rX + rY);
  }

  // 3. COLUMN WORKING SHEAR (Table 3.1 pv, max 4*pv)
  const laCol = 0.85 * hPrime;
  const v = (Math.abs(Vx_kN) * 1000) / Math.max(1, b * laCol);
  const AsvSvProv = (2 * barArea(linkDia)) / Math.max(1, linkSpacing);
  const AsvSvReq = v > pv ? (Math.abs(Vx_kN) * 1000) / (psv * laCol) : 0;
  const urShear = Math.max(v / pvMax, AsvSvReq > 0 ? AsvSvReq / Math.max(0.01, AsvSvProv) : v / pv);

  // 4. HK CoP 1987 COLUMN DETAILING (0.8% min – 6.0% max)
  const minRho = 0.8;
  const maxRho = 6.0;
  const minLinkDia = Math.max(6, Math.ceil(barDia / 4));
  const maxLinkSp = Math.min(12 * barDia, b, h, 300);
  const detIssues = [];
  if (rhoPct < minRho) detIssues.push(`ρ = ${rhoPct.toFixed(2)}% < min 0.8%`);
  if (rhoPct > maxRho) detIssues.push(`ρ = ${rhoPct.toFixed(2)}% > max 6.0%`);
  if (linkDia < minLinkDia) detIssues.push(`Link Ø${linkDia} < min Ø${minLinkDia}`);
  if (linkSpacing > maxLinkSp) detIssues.push(`Link spacing ${linkSpacing} > max ${maxLinkSp} mm`);
  if (slendMax >= maxSlendLimit) detIssues.push(`Slenderness ${slendMax.toFixed(1)} ≥ max 57 (Table 3.9)`);
  const detailingPass = detIssues.length === 0;
  const urDet = detailingPass ? Math.min(0.95, rhoPct / maxRho) : 1.05;

  const formulaSheets = {
    slenderness: [
      {
        label: 'Effective Heights & Table 3.9 Long Column Reduction Coefficient Cr',
        formula: 'l_ex = β_x·l_0 ;  l_ey = β_y·l_0 ;  C_r = Table 3.9(max(l_ex/h, l_ey/b))',
        sub: `l_ex/h = ${slendX.toFixed(1)}, l_ey/b = ${slendY.toFixed(1)} → max λ = ${slendMax.toFixed(1)} (${isSlender ? 'LONG COLUMN' : 'SHORT COLUMN'}) → C_r = ${Cr.toFixed(3)}`
      },
      {
        label: 'Short & Reduced Permissible Concentric Load P_allow (Cl. 3.3)',
        formula: 'P_0 = p_cc·(Ac − Asc) + p_sc·Asc ;  P_allow = C_r · P_0',
        sub: `pcc = ${pcc}, psc = ${psc} MPa → P_0 = ${P0_short_kN} kN → P_allow = ${Cr.toFixed(3)}×${P0_short_kN} = ${P_allow_kN} kN (vs Working P = ${N_kN} kN)`
      }
    ],
    biaxial: [
      {
        label: 'Working Design Moments (incl. Min Eccentricity e_min = min(0.05h, 20 mm))',
        formula: 'M_des,x = max(|M_x|, P·e_min,x) ;  M_des,y = max(|M_y|, P·e_min,y)',
        sub: `M_des,x = ${MdesX.toFixed(1)} kNm, M_des,y = ${MdesY.toFixed(1)} kNm`
      },
      {
        label: 'Working-Load Biaxial Interaction Check (Table 3.9 Cr Applied)',
        formula: 'UR_NM = M_des,x / (C_r·M_cap,x(P/C_r)) + M_des,y / (C_r·M_cap,y(P/C_r)) ≤ 1.0',
        sub: `M_cap,x = ${McapX_allow} kNm, M_cap,y = ${McapY_allow} kNm → ${MdesX.toFixed(1)}/${McapX_allow} + ${MdesY.toFixed(1)}/${McapY_allow} = ${urNM.toFixed(3)}`
      }
    ],
    shear: [
      {
        label: 'Column Working Shear Check (Table 3.1 pv, max 4·pv)',
        formula: 'v = V_x / (b · 0.85·h\') ≤ p_v  (if v > p_v, Asv/sv = V_x / (p_sv·0.85·h\'))',
        sub: `v = ${v.toFixed(2)} MPa vs p_v = ${pv} MPa (4·p_v = ${pvMax} MPa); Links Req = ${AsvSvReq.toFixed(3)} vs Prov ${preL}${linkDia}@${linkSpacing} (${AsvSvProv.toFixed(3)} mm²/mm)`
      }
    ],
    detailing: [
      {
        label: 'HK CoP 1987 Column Detailing (0.8% ≤ ρ ≤ 6.0%)',
        formula: '0.8% ≤ 100·Asc/(b·h) ≤ 6.0% ;  Ø_link ≥ max(6, Ø/4) ;  s_v ≤ min(12Ø, b, h, 300)',
        sub: `ρ = ${rhoPct.toFixed(2)}% (${totalBars}${pre}${barDia}, Asc = ${Math.round(Asc)} mm²); Links ${preL}${linkDia}@${linkSpacing} mm (max ${maxLinkSp} mm)`
      }
    ]
  };

  const checks = [
    { key: 'Working-Load N–M Biaxial (Cl. 3.3 / Tbl 3.9)', ur: urNM },
    { key: 'Column Working Shear (Table 3.1)', ur: urShear },
    { key: 'Column Detailing (0.8%–6.0%)', ur: urDet }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'column',
    material: { fcu, fy, fyv, windCase, ...conc, pst, psc, psv },
    geometry: { b, h, cover, l0_m, bracing, betaX, betaY, Ac, hPrime: +hPrime.toFixed(1), bPrime: +bPrime.toFixed(1) },
    rebar: { nX, nY, barDia, linkDia, linkSpacing, totalBars, Asc: Math.round(Asc), rhoPct: +rhoPct.toFixed(2), bars },
    slenderness: {
      lex_mm: Math.round(lex_mm),
      ley_mm: Math.round(ley_mm),
      slendX: +slendX.toFixed(1),
      slendY: +slendY.toFixed(1),
      slendMax: +slendMax.toFixed(1),
      shortLimit: 15,
      maxSlendLimit,
      Cr,
      isSlender,
      MminX_kNm: +MminX.toFixed(1),
      MminY_kNm: +MminY.toFixed(1),
      MdesX: +MdesX.toFixed(1),
      MdesY: +MdesY.toFixed(1)
    },
    biaxial: {
      N_kN,
      biaxialAxis: isMajorX ? 'x-x (Biaxial Eq.)' : 'y-y (Biaxial Eq.)',
      Meq_kNm: +(isMajorX
        ? (MdesX + (McapY_allow > 0.1 ? MdesY * (McapX_allow / McapY_allow) : MdesY))
        : (MdesY + (McapX_allow > 0.1 ? MdesX * (McapY_allow / McapX_allow) : MdesX))
      ).toFixed(1),
      Mcap_kNm: isMajorX ? McapX_allow : McapY_allow,
      McapX_allow,
      McapY_allow,
      Nuz_kN: P0_short_kN,
      Ncap_kN: P_allow_kN,
      Nbal_kN: +(Cr * rawActiveEnv.Nbal_kN).toFixed(1),
      activeEnv,
      envX,
      envY,
      ur: +urNM.toFixed(3),
      pass: urNM <= 1.0 && N_kN <= P_allow_kN
    },
    shear: {
      v: +v.toFixed(2),
      pv,
      vMax: pvMax,
      AsvSvReq: +AsvSvReq.toFixed(3),
      AsvSvProv: +AsvSvProv.toFixed(3),
      ur: +urShear.toFixed(3),
      pass: urShear <= 1.0 && v <= pvMax
    },
    detailing: {
      pass: detailingPass,
      issues: detIssues,
      minRho, maxRho, minLinkDia, maxLinkSp
    },
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0 && detailingPass,
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
