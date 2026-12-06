// Automated Verification Suite for HKBD CoP Concrete 1987 (BS 8110:1985) Web App
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs

import {
  barArea, barPrefix, getStressBlockParams, calcConcreteShearVc,
  getMaxShearStress, getMinTensionSteelPct, getBondBetaTension
} from './js/rebar.js';
import { checkBeamCoP1987 } from './js/beamEngine.js';
import { checkSlabCoP1987, TABLE_3_15_CASES } from './js/slabEngine.js';
import { checkColumnCoP1987 } from './js/columnEngine.js';
import { checkWallCoP1987 } from './js/wallEngine.js';
import { checkPunchingCoP1987 } from './js/punchingEngine.js';
import { checkFootingCoP1987 } from './js/footingEngine.js';
import { checkStairCoP1987 } from './js/stairEngine.js';
import {
  renderBeamSVG, renderSlabSVG, renderColumnSVG, renderWallSVG,
  renderNMChartSVG, renderPunchingSVG, renderFootingSVG, renderStairSVG
} from './js/rcSvg.js';
import { I18N } from './js/i18n.js';
import { buildConcrete1987CalcXlsx } from './js/exportExcel.js';

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) passed++;
  else {
    failed++;
    print(`FAIL: ${msg}`);
  }
}
function near(a, b, tol, msg) {
  assert(Math.abs(a - b) <= tol, `${msg} (got ${a}, expected ${b} ± ${tol})`);
}

// ==================== 1. AUTHENTIC CoP 1987 CORE INVARIANTS ====================
// Uniform Stress Block at C25, C40, C60 (no high-strength reduction in 1987!)
for (const fcu of [20, 35, 50, 60]) {
  const sb = getStressBlockParams(fcu);
  near(sb.lambdaS, 0.90, 1e-6, `C${fcu} lambdaS = 0.90`);
  near(sb.xOverDMax, 0.50, 1e-6, `C${fcu} x/d max = 0.50`);
  near(sb.kPrime, 0.156, 1e-6, `C${fcu} K' = 0.156`);
  near(sb.ecu, 0.0035, 1e-6, `C${fcu} ecu = 0.0035`);
  near(sb.fcd, 0.67 * fcu / 1.5, 1e-5, `C${fcu} fcd = 0.4467*fcu`);
}

// Max shear stress capped at 5.0 MPa (NOT 7.0 MPa!)
near(getMaxShearStress(25), 4.0, 0.01, 'C25 vmax = 4.0 MPa');
near(getMaxShearStress(35), 4.73, 0.02, 'C35 vmax = 4.73 MPa');
near(getMaxShearStress(40), 5.0, 0.01, 'C40 vmax capped at 5.0 MPa');
near(getMaxShearStress(60), 5.0, 0.01, 'C60 vmax capped at 5.0 MPa');

// Table 3.9 vc: depth factor >= 1.0 with min links, >= 0.67 without links
const vcBeamDeep = calcConcreteShearVc(2000, 350, 600, 35, true);
const vcSlabDeep = calcConcreteShearVc(2000, 350, 600, 35, false);
near(vcBeamDeep.depthFactor, 1.0, 0.001, 'Table 3.9 beam d=600 keeps depthFactor=1.0');
assert(vcSlabDeep.depthFactor < 1.0 && vcSlabDeep.depthFactor >= 0.67, 'Table 3.9 slab d=600 reduces depthFactor < 1.0');
assert(vcBeamDeep.vc > vcSlabDeep.vc, 'Beam vc (min links) > Slab vc at d=600mm');

// Table 3.9 fcu capped at 40 MPa
const vc40 = calcConcreteShearVc(1500, 300, 500, 40, true);
const vc60 = calcConcreteShearVc(1500, 300, 500, 60, true);
near(vc40.vc, vc60.vc, 0.001, 'Table 3.9 fcu capped at 40 MPa');

// Steel Grades T460 & R250 rules (Table 3.27 & Table 3.28)
assert(barPrefix(460) === 'T', 'fy=460 prefix T');
assert(barPrefix(250) === 'R', 'fy=250 prefix R');
near(getMinTensionSteelPct(460, false), 0.13, 1e-6, 'T460 rect min steel 0.13%');
near(getMinTensionSteelPct(250, false), 0.24, 1e-6, 'R250 rect min steel 0.24%');
near(getMinTensionSteelPct(460, true), 0.18, 1e-6, 'T460 flanged min steel 0.18%');
near(getMinTensionSteelPct(250, true), 0.32, 1e-6, 'R250 flanged min steel 0.32%');
near(getBondBetaTension(460), 0.50, 1e-6, 'T460 tension bond beta = 0.50');
near(getBondBetaTension(250), 0.28, 1e-6, 'R250 tension bond beta = 0.28');

// ==================== 2. MODULE 1: RC BEAM (FLEXURE, SHEAR, TORSION, DEFLECTION 5/8*fy) ====================
const beamIn = {
  ref: 'B1', beamType: 'rect', fcu: 35, fy: 460, fyv: 250, cover: 35,
  bw: 350, bf: 1200, hf: 150, h: 650, span_m: 7.0, support: 'continuous',
  M_kNm: 300, V_kN: 220, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16,
  linkLegs: 2, linkDia: 10, linkSpacing: 150
};
const beamRes = checkBeamCoP1987(beamIn);
assert(beamRes.summary.pass, 'Beam B1 (T460/R250) passes');
near(beamRes.flexure.kPrime, 0.156, 1e-4, 'Beam K\' = 0.156');
near(beamRes.shear.vMax, 4.73, 0.02, 'Beam C35 vmax = 4.73');
// Verify fs = (5/8)*460*(AsReq/AsProv)
const expectedFs = (5 / 8) * 460 * Math.min(1, beamRes.flexure.AsReq / beamRes.flexure.AsProv);
near(beamRes.deflection.fs, expectedFs, 1.5, 'Beam deflection uses fs = (5/8)*fy');
assert(beamRes.torsion.active === false && beamRes.torsion.pass === true, 'Beam T=0 torsion inactive');
assert(renderBeamSVG(beamIn, beamRes).includes('<svg'), 'Beam SVG renders');

// Beam with Mild Steel R250 main bars: check 0.24% min steel & beta=0.28 anchorage
const beamMild = checkBeamCoP1987({ ...beamIn, fy: 250, M_kNm: 40 });
near(beamMild.flexure.AsMin, Math.round(0.0024 * 350 * 650), 2, 'R250 beam AsMin = 0.24% bw*h');
const expLbdMild = Math.round((0.87 * 250 * 25) / (4 * 0.28 * Math.sqrt(35)));
near(beamMild.detailing.lbdBot_mm, expLbdMild, 2, 'R250 beam anchorage uses beta=0.28');

// Beam with Torsion (Cl. 3.4.5.13 / BS 8110-2)
const beamTorIn = {
  ref: 'EB1', beamType: 'rect', fcu: 35, fy: 460, fyv: 460, cover: 35,
  bw: 400, bf: 1200, hf: 150, h: 700, span_m: 6.5, support: 'continuous',
  M_kNm: 260, V_kN: 210, T_kNm: 50, nBot: 4, diaBot: 25, nTop: 3, diaTop: 20,
  linkLegs: 2, linkDia: 12, linkSpacing: 125
};
const beamTorRes = checkBeamCoP1987(beamTorIn);
assert(beamTorRes.torsion.active && beamTorRes.torsion.needsReinf, 'Beam EB1 torsion active & needs reinf');
assert(beamTorRes.torsion.AsvSvTorsReq > 0 && beamTorRes.torsion.AsTorsReq > 0, 'Beam EB1 calculates torsion links & long steel');
assert(beamTorRes.torsion.vtu <= 5.0, 'Beam EB1 vtu <= 5.0 MPa');
assert(beamTorRes.summary.pass, 'Beam EB1 passes combined flexure/shear/torsion');

// Beam Torsion crushing failure above 5.0 MPa at C50
const beamTorFail = checkBeamCoP1987({ ...beamTorIn, fcu: 50, T_kNm: 280 });
near(beamTorFail.torsion.vtu, 5.0, 0.01, 'C50 beam torsion vtu capped at 5.0 MPa');
assert(!beamTorFail.torsion.pass && !beamTorFail.summary.pass, 'Excessive torsion fails C50 5.0 MPa cap');

// Beam Flanged Doubly Reinforced
const beamFlIn = { ...beamIn, ref: 'FB1', beamType: 'flanged', fcu: 45, fyv: 460, bw: 300, bf: 1500, hf: 160, h: 600, M_kNm: 380, V_kN: 240 };
const beamFlRes = checkBeamCoP1987(beamFlIn);
assert(beamFlRes.geometry.beamType === 'flanged' && beamFlRes.flexure.AsMin === Math.round(0.0018 * 300 * 600), 'Flanged T460 min steel = 0.18%');

// ==================== 3. MODULE 2: RC SLAB (TABLE 3.15) ====================
assert(Object.keys(TABLE_3_15_CASES).length === 9, 'Table 3.15 has all 9 edge cases');
const slabIn = {
  ref: 'S1', slabType: 'two_way', edgeCase: 'case1', oneWaySupport: 'continuous',
  fcu: 30, fy: 460, cover: 25, h: 175, lx_m: 5.2, ly_m: 6.4,
  gk_kPa: 5.6, qk_kPa: 3.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200
};
const slabRes = checkSlabCoP1987(slabIn);
assert(slabRes.summary.pass, 'Slab S1 passes');
near(slabRes.loading.n_kPa, 1.4 * 5.6 + 1.6 * 3.0, 0.02, 'Slab UDL n = 1.4Gk + 1.6Qk');
assert(slabRes.shear.vMax <= 5.0, 'Slab vmax <= 5.0');
assert(renderSlabSVG(slabIn, slabRes).includes('<svg'), 'Slab SVG renders');

const slabCantIn = { ...slabIn, ref: 'CS1', slabType: 'one_way', oneWaySupport: 'cantilever', h: 200, lx_m: 1.8, ly_m: 5.0 };
const slabCantRes = checkSlabCoP1987(slabCantIn);
assert(slabCantRes.deflection.basicRatio === 7, 'Cantilever slab basic L/d = 7');

// ==================== 4. MODULE 3: RC COLUMN (CL. 3.8 & TABLE 3.24) ====================
const colIn = {
  ref: 'C1', fcu: 40, fy: 460, fyv: 250, cover: 40, b: 500, h: 600, l0_m: 4.2,
  bracing: 'braced', betaX: 0.85, betaY: 0.85, N_kN: 3100, Mx_kNm: 190, My_kNm: 100, Vx_kN: 110,
  nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 200
};
const colRes = checkColumnCoP1987(colIn);
assert(colRes.summary.pass, 'Column C1 passes');
near(colRes.shear.vMax, 5.0, 0.01, 'Column C40 vmax = 5.0 MPa');
assert(colRes.detailing.minRho === 0.8 && colRes.detailing.maxRho === 6.0, 'Column detailing 0.8%–6.0%');
assert(renderColumnSVG(colIn, colRes).includes('<svg'), 'Column SVG renders');
assert(renderNMChartSVG(colRes.biaxial.activeEnv, colRes.biaxial.N_kN, colRes.biaxial.Meq_kNm, 'x-x', colRes.biaxial.pass).includes('<svg'), 'Column N-M Chart SVG renders');

// Column 4.77% steel should PASS in CoP 1987 (6.0% max) whereas 6.03% FAILS (> 6.0%)
const colHeavyRho = checkColumnCoP1987({ ...colIn, b: 450, h: 450, nX: 4, nY: 4, barDia: 32, linkDia: 10, linkSpacing: 150, N_kN: 2000, Mx_kNm: 80, My_kNm: 40 });
assert(colHeavyRho.rebar.rhoPct > 4.0 && colHeavyRho.rebar.rhoPct <= 6.0, 'Test column has 4% < rho <= 6%');
assert(colHeavyRho.detailing.pass === true, 'CoP 1987 permits column rho up to 6.0% (Cl. 3.12.6)');
const colOver6Pct = checkColumnCoP1987({ ...colIn, b: 400, h: 400, nX: 4, nY: 4, barDia: 32, linkDia: 10, linkSpacing: 150 });
assert(colOver6Pct.rebar.rhoPct > 6.0 && colOver6Pct.detailing.pass === false, 'CoP 1987 rejects column rho > 6.0%');

// ==================== 5. MODULE 4: RC WALL (CL. 3.9.3 & TABLE 3.27) ====================
const wallIn = {
  ref: 'SW1', fcu: 40, fy: 460, cover: 35, hw: 300, Lw: 3600, l0_m: 3.8,
  bracing: 'braced', beta: 0.75, N_kN: 4800, Min_kNm: 4500, Mout_kNm_m: 25, V_kN: 1350,
  vertDia: 16, vertSpacing: 150, horizDia: 12, horizSpacing: 175
};
const wallRes = checkWallCoP1987(wallIn);
assert(wallRes.summary.pass, 'Wall SW1 passes');
near(wallRes.shear.vMax, 5.0, 0.01, 'Wall C40 vmax = 5.0 MPa');
assert(wallRes.detailing.minHorizPct === 0.25, 'Wall T460 min horiz steel = 0.25%');
const wallMild = checkWallCoP1987({ ...wallIn, fy: 250 });
assert(wallMild.detailing.minHorizPct === 0.30, 'Wall R250 min horiz steel = 0.30%');
assert(renderWallSVG(wallIn, wallRes).includes('<svg'), 'Wall SVG renders');

// ==================== 6. MODULE 5: PUNCHING SHEAR (CL. 3.7.7) ====================
const punchIn = {
  ref: 'PS1', fcu: 35, fyv: 460, cover: 25, h: 275, colLocation: 'interior', colShape: 'rect',
  cx: 500, cy: 500, V_kN: 750, Mt_kNm: 0, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150,
  linkDia: 10, linksPerPerim: 16
};
const punchRes = checkPunchingCoP1987(punchIn);
assert(punchRes.summary.pass, 'Punching PS1 passes');
near(punchRes.forces.beta, 1.15, 0.001, 'Interior column simplified beta = 1.15');
near(punchRes.face.vMax, 4.73, 0.02, 'Punching C35 vmax = 4.73');
assert(renderPunchingSVG(punchIn, punchRes).includes('<svg'), 'Punching SVG renders');

// Heavy Punching requiring links + outer perimeters
const punchHeavy = checkPunchingCoP1987({ ...punchIn, fcu: 40, h: 300, cx: 600, cy: 600, V_kN: 1450, Mt_kNm: 80, diaX: 20, diaY: 20, linkDia: 12, linksPerPerim: 20 });
assert(punchHeavy.perimeter1.needsLinks && punchHeavy.perimeter1.totalReinforcedPerimeters >= 2, 'Heavy punching triggers links');
near(punchHeavy.face.vMax, 5.0, 0.01, 'Punching C40 vmax = 5.0 MPa');
assert(punchHeavy.summary.pass, 'Heavy punching PS2 passes with links');

// ==================== 7. MODULE 6: PAD FOOTING (CL. 3.11, gamma_c = 24.0) ====================
const ftgIn = {
  ref: 'F1', fcu: 35, fy: 460, cover: 50, Lx_m: 3.2, Ly_m: 3.2, h: 750, soilDepth_m: 0.5,
  cx: 500, cy: 500, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 250,
  Nsls_kN: 1650, Mxsls_kNm: 120, Mysls_kNm: 60, Nuls_kN: 2400, Mxuls_kNm: 175, Myuls_kNm: 90,
  diaX: 20, spacingX: 150, diaY: 20, spacingY: 150
};
const ftgRes = checkFootingCoP1987(ftgIn);
assert(ftgRes.summary.pass, 'Footing F1 passes');
near(ftgRes.geometry.Wself_kN, (24.0 * 0.75 + 19.0 * 0.5) * 3.2 * 3.2, 0.2, 'Footing self-weight uses gamma_c = 24.0 kN/m3');
assert(ftgRes.punching.vMax <= 5.0, 'Footing vmax <= 5.0 MPa');
assert(renderFootingSVG(ftgIn, ftgRes).includes('<svg'), 'Footing SVG renders');

const ftgEcc = checkFootingCoP1987({ ...ftgIn, ref: 'F2', Lx_m: 3.8, Ly_m: 3.0, h: 850, eccentric: true, ex_col_mm: 350, qAllow_kPa: 280, Nsls_kN: 1500, Mxsls_kNm: -180, Mysls_kNm: 40, Nuls_kN: 2200, Mxuls_kNm: -260, Myuls_kNm: 60, spacingX: 125 });
assert(ftgEcc.geometry.eccentric && ftgEcc.geometry.ex_mm === 350 && ftgEcc.summary.pass, 'Eccentric Footing F2 passes');

// ==================== 8. MODULE 7: STAIRCASE (CL. 3.10, +15% BONUS, gamma_c = 24.0, fs = 5/8*fy) ====================
const stairIn = {
  ref: 'ST1', fcu: 35, fy: 460, cover: 25, support: 'simple', hw: 225,
  riser: 165, going: 250, nTreads: 10, Lland1_m: 0.8, Lland2_m: 0.8,
  finishes_kPa: 1.5, qk_kPa: 4.0, diaMain: 16, spacingMain: 150,
  diaTop: 12, spacingTop: 150, diaDist: 10, spacingDist: 200
};
const stairRes = checkStairCoP1987(stairIn);
assert(stairRes.summary.pass, 'Stair ST1 passes');
assert(stairRes.deflection.stairBonus === 1.15, 'Stair ST1 gets +15% Cl. 3.10.2.2 bonus');
const expWaist = 24.0 * (0.225 / Math.cos(Math.atan2(165, 250)));
near(stairRes.loading.wWaist_kPa, expWaist, 0.05, 'Stair waist load uses gamma_c = 24.0 kN/m3');
const expStairFs = (5 / 8) * 460 * Math.min(1, stairRes.flexure.AsReq / stairRes.flexure.AsProvMain);
near(stairRes.deflection.fs, expStairFs, 1.5, 'Stair deflection uses fs = (5/8)*fy');
assert(renderStairSVG(stairIn, stairRes).includes('<svg'), 'Stair SVG renders');

// ==================== 9. FORMULA SHEETS & i18n PARITY ====================
const enKeys = Object.keys(I18N.en).sort();
const zhKeys = Object.keys(I18N.zh).sort();
assert(enKeys.length === zhKeys.length && enKeys.every((k, i) => k === zhKeys[i]), 'i18n EN & ZH 100% key parity');

for (const [name, res] of [['beam', beamTorRes], ['slab', slabRes], ['column', colRes], ['wall', wallRes], ['punching', punchRes], ['footing', ftgRes], ['stair', stairRes]]) {
  assert(res.formulaSheets && Object.keys(res.formulaSheets).length >= 2, `${name} has detailed formulaSheets`);
}

// ==================== 10. NATIVE LIVE-FORMULA EXCEL (.XLSX) EXPORT ====================
const moduleCases = [
  ['beam', beamTorIn, beamTorRes],
  ['slab', slabIn, slabRes],
  ['column', colIn, colRes],
  ['wall', wallIn, wallRes],
  ['punching', punchHeavy ? { ...punchIn, fcu: 40, h: 300, cx: 600, cy: 600, V_kN: 1450, Mt_kNm: 80, diaX: 20, diaY: 20, linkDia: 12, linksPerPerim: 20 } : punchIn, punchHeavy],
  ['footing', ftgIn, ftgRes],
  ['stair', stairIn, stairRes]
];

for (const [mod, inp, res] of moduleCases) {
  for (const lang of ['en', 'zh']) {
    const out = buildConcrete1987CalcXlsx(mod, inp, res, lang);
    assert(out.bytes instanceof Uint8Array && out.bytes.length > 5000, `${mod} (${lang}) xlsx > 5KB`);
    assert(out.bytes[0] === 0x50 && out.bytes[1] === 0x4B, `${mod} (${lang}) valid ZIP PK signature`);
    assert(out.filename.startsWith(`CoP_Concrete_1987_${mod.toUpperCase()}_`) && out.filename.endsWith('.xlsx'), `${mod} (${lang}) valid filename`);
    assert(out.sheetNames.length === 2, `${mod} (${lang}) has 2 worksheets`);
  }
}

print(`\n=== HKBD CoP Concrete 1987 Verification: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  throw new Error(`${failed} verification assertions failed`);
}
