// Automated Verification Suite for HKBD CoP Concrete 1987 (SLS Working Stress / Load-Factor) Web App
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs

import {
  barArea, barPrefix, CONCRETE_GRADES, STEEL_GRADES, MODULAR_RATIO,
  TABLE_3_1_CONCRETE, getConcretePermissibleStresses, getSteelPermissibleStresses,
  getEffectiveBondStress, TABLE_3_3_SPAN_OVERALL_DEPTH, getLongColumnReductionCr,
  getMinSteelPct, solveLoadFactorFlexure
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

// ==================== 1. AUTHENTIC CoP 1987 SLS WORKING STRESS INVARIANTS ====================
assert(CONCRETE_GRADES.join(',') === '20,25,30,35,40,45', 'Concrete grades C20–C45');
assert(STEEL_GRADES.join(',') === '460,250', 'Steel grades T460 & R250');
assert(MODULAR_RATIO === 15, 'Modular ratio m = 15');

// Table 3.1 Concrete Permissible Stresses (Gravity)
const c20 = getConcretePermissibleStresses(20, false);
near(c20.pcc, 5.0, 1e-6, 'C20 pcc = 5.0');
near(c20.pcb, 6.7, 1e-6, 'C20 pcb = 6.7');
near(c20.pv, 0.67, 1e-6, 'C20 pv = 0.67');
near(c20.pt, 0.16, 1e-6, 'C20 pt = 0.16');
near(c20.pba, 0.80, 1e-6, 'C20 pba = 0.80');
near(c20.pbl, 1.20, 1e-6, 'C20 pbl = 1.20');

const c30 = getConcretePermissibleStresses(30, false);
near(c30.pcc, 7.5, 1e-6, 'C30 pcc = 7.5');
near(c30.pcb, 10.0, 1e-6, 'C30 pcb = 10.0');
near(c30.pv, 0.87, 1e-6, 'C30 pv = 0.87');
near(c30.pvMax, 3.5 * 0.87, 0.01, 'C30 pvMax = 3.5*pv (Cl. 3.2.7)');
near(c30.pvTorsMax, 3.5 * 0.87, 0.01, 'C30 pvTorsMax = 3.5*pv');

const c45 = getConcretePermissibleStresses(45, false);
near(c45.pcc, 11.3, 1e-6, 'C45 pcc = 11.3');
near(c45.pcb, 15.0, 1e-6, 'C45 pcb = 15.0');
near(c45.pv, 0.90, 1e-6, 'C45 pv capped at 0.90 MPa');
near(c45.pt, 0.21, 1e-6, 'C45 pt = 0.21');
near(c45.pba, 1.00, 1e-6, 'C45 pba capped at 1.00');

// Cl. 3.1.6 Wind +25% on Concrete & Steel (with 250 MPa cap on steel!)
const c30w = getConcretePermissibleStresses(30, true);
near(c30w.pcb, 12.5, 1e-6, 'C30 Wind pcb = 1.25 * 10.0 = 12.5');
near(c30w.pv, 1.0875, 0.001, 'C30 Wind pv = 1.25 * 0.87');

const t460 = getSteelPermissibleStresses(460, false);
near(t460.pst, 230, 1e-6, 'T460 pst = 230 MPa');
near(t460.psv, 175, 1e-6, 'T460 psv = 175 MPa');
near(t460.psc, 175, 1e-6, 'T460 psc = 175 MPa');

const t460w = getSteelPermissibleStresses(460, true);
near(t460w.pst, 250, 1e-6, 'T460 Wind pst capped at 250 MPa (not 287.5!)');
near(t460w.psv, 218.75, 0.1, 'T460 Wind psv = 1.25 * 175 = 218.8');
near(t460w.psc, 218.75, 0.1, 'T460 Wind psc = 1.25 * 175 = 218.8');

const r250 = getSteelPermissibleStresses(250, false);
near(r250.pst, 140, 1e-6, 'R250 pst = 140 MPa');
near(r250.psv, 140, 1e-6, 'R250 psv = 140 MPa');
near(r250.psc, 125, 1e-6, 'R250 psc = 125 MPa (Table 3.2)');

const r250w = getSteelPermissibleStresses(250, true);
near(r250w.pst, 175, 1e-6, 'R250 Wind pst = 1.25 * 140 = 175');

// Bond +40% for deformed T460 vs plain R250
near(getEffectiveBondStress(30, 460, false).pbaEff, 1.40, 1e-4, 'C30 T460 deformed bond = 1.4 * 1.00 = 1.40');
near(getEffectiveBondStress(30, 250, false).pbaEff, 1.00, 1e-4, 'C30 R250 plain bond = 1.00');

// Table 3.3 Span / Overall Depth L/h
assert(TABLE_3_3_SPAN_OVERALL_DEPTH.beam.simple === 20 && TABLE_3_3_SPAN_OVERALL_DEPTH.beam.continuous === 25 && TABLE_3_3_SPAN_OVERALL_DEPTH.beam.cantilever === 10, 'Table 3.3 Beam L/h = 20/25/10');
assert(TABLE_3_3_SPAN_OVERALL_DEPTH.slabOneWay.simple === 30 && TABLE_3_3_SPAN_OVERALL_DEPTH.slabOneWay.continuous === 35 && TABLE_3_3_SPAN_OVERALL_DEPTH.slabOneWay.cantilever === 12, 'Table 3.3 1W Slab L/h = 30/35/12');
assert(TABLE_3_3_SPAN_OVERALL_DEPTH.slabTwoWay.simple === 35 && TABLE_3_3_SPAN_OVERALL_DEPTH.slabTwoWay.continuous === 40, 'Table 3.3 2W Slab L/h = 35/40');

// Table 3.9 Long Column Reduction Cr
near(getLongColumnReductionCr(12), 1.00, 1e-6, 'Table 3.9 Cr(12) = 1.00');
near(getLongColumnReductionCr(15), 1.00, 1e-6, 'Table 3.9 Cr(15) = 1.00');
near(getLongColumnReductionCr(18), 0.90, 1e-6, 'Table 3.9 Cr(18) = 0.90');
near(getLongColumnReductionCr(24), 0.70, 1e-6, 'Table 3.9 Cr(24) = 0.70');
near(getLongColumnReductionCr(33), 0.40, 1e-6, 'Table 3.9 Cr(33) = 0.40');
near(getLongColumnReductionCr(36), 0.35, 1e-6, 'Table 3.9 Cr(36) = 0.35');
near(getLongColumnReductionCr(45), 0.20, 1e-6, 'Table 3.9 Cr(45) = 0.20');
near(getLongColumnReductionCr(57), 0.00, 1e-6, 'Table 3.9 Cr(57) = 0.00');

// Steel Prefix & Min Steel %
assert(barPrefix(460) === 'T' && barPrefix(250) === 'R', 'Bar prefix T/R');
near(getMinSteelPct(460, false), 0.15, 1e-6, 'T460 rect min steel 0.15%');
near(getMinSteelPct(250, false), 0.25, 1e-6, 'R250 rect min steel 0.25%');

// Load-Factor Flexure Mr,c = 0.25 * pcb * b * d^2
const lf = solveLoadFactorFlexure(200, 350, 580, 10.0, 230, 175, 50);
near(lf.Mrc_kNm, 0.25 * 10.0 * 350 * 580 * 580 / 1e6, 0.2, 'Load-Factor Mr,c = 0.25*pcb*b*d^2');
assert(!lf.isDoubly && lf.la <= 0.95 * 580 && lf.la >= 0.75 * 580, 'Load-Factor singly reinforced lever arm');

// ==================== 2. MODULE 1: RC BEAM (SLS FLEXURE, WHOLE-SHEAR LINKS, CL. 3.28 TORSION, TABLE 3.3 L/h) ====================
const beamIn = {
  ref: 'B1', beamType: 'rect', fcu: 30, fy: 460, fyv: 250, windCase: false, cover: 35,
  bw: 350, bf: 1200, hf: 150, h: 650, span_m: 7.0, support: 'continuous',
  M_kNm: 200, V_kN: 150, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16,
  linkLegs: 2, linkDia: 10, linkSpacing: 150
};
const beamRes = checkBeamCoP1987(beamIn);
assert(beamRes.summary.pass, 'Beam B1 (SLS T460/R250) passes');
near(beamRes.material.pcb, 10.0, 1e-4, 'Beam C30 pcb = 10.0 MPa');
near(beamRes.material.pst, 230, 1e-4, 'Beam T460 pst = 230 MPa');
near(beamRes.material.psv, 140, 1e-4, 'Beam R250 link psv = 140 MPa');
near(beamRes.shear.vMax, 3.5 * 0.87, 0.01, 'Beam C30 vMax = 3.5*pv = 3.045 MPa (Cl. 3.2.7)');
near(beamRes.deflection.allowSpanDepth, 25 * 0.90, 0.01, 'Continuous beam C30/T460 Cl. 3.1.9 allow L/h = 25 * 0.90 = 22.5');
// Audit Regression 1: bw=400, h=700, C30, V=792.2 kN must FAIL 3.5*pv ceiling
const beamShearAudit = checkBeamCoP1987({ ...beamIn, fcu: 30, bw: 400, h: 700, cover: 35, linkDia: 10, diaBot: 25, V_kN: 792.2, M_kNm: 100 });
assert(beamShearAudit.shear.v > beamShearAudit.shear.vMax && !beamShearAudit.shear.pass && !beamShearAudit.summary.pass, 'Audit regression: bw=400, h=700, C30, V=792.2 kN FAILS 3.5*pv ceiling');
// Audit Regression 2: Cl. 3.2.7(1)(c) 0.5*pv < v <= pv requires half-shear links (0.5*V/(psv*d1)), NOT nominal
const beamHalfShear = checkBeamCoP1987({ ...beamIn, fcu: 30, fyv: 460, bw: 350, h: 650, V_kN: 160, M_kNm: 100, linkLegs: 2, linkDia: 8, linkSpacing: 300 });
assert(beamHalfShear.shear.v > 0.5 * beamHalfShear.shear.pv && beamHalfShear.shear.v <= beamHalfShear.shear.pv, 'Half-shear zone 0.5*pv < v <= pv triggered');
const expHalfShearAsv = (0.5 * 160 * 1000) / (175 * beamHalfShear.geometry.d);
near(beamHalfShear.shear.AsvSvReq, Math.max(0.0012 * 350, expHalfShearAsv), 0.005, 'Cl. 3.2.7(1)(c) half-shear links = MAX(nominal, 0.5*V/(psv*d1))');
// Audit Regression 3: Nominal links Grade 250 = 0.20%, Grade 460 = 0.12%
const beamNom250 = checkBeamCoP1987({ ...beamIn, fyv: 250, V_kN: 20 });
const beamNom460 = checkBeamCoP1987({ ...beamIn, fyv: 460, V_kN: 20 });
near(beamNom250.shear.AsvSvReq, 0.0020 * 350, 0.005, 'Nominal links Grade 250 = 0.20% bw');
near(beamNom460.shear.AsvSvReq, 0.0012 * 350, 0.005, 'Nominal links Grade 460 = 0.12% bw');
// Audit Regression 4: Cl. 3.1.9 continuous beam L/h=24 with pst>140 & pcb>10 => allow 21.25 => FAIL
const beamLhAudit = checkBeamCoP1987({ ...beamIn, fcu: 35, fy: 460, h: 500, span_m: 12.0, support: 'continuous', M_kNm: 80, V_kN: 50 });
near(beamLhAudit.deflection.allowSpanDepth, 21.25, 0.01, 'Audit regression: Cl. 3.1.9 cont beam pst>140 & pcb>10 => allow = 25*0.85 = 21.25');
assert(!beamLhAudit.deflection.pass && !beamLhAudit.summary.pass, 'Audit regression: cont beam L/h = 24 FAILS 21.25 limit');
assert(beamRes.torsion.active === false && beamRes.torsion.pass === true, 'Beam T=0 torsion inactive');
assert(renderBeamSVG(beamIn, beamRes).includes('<svg'), 'Beam SVG renders');

// Beam with Mild Steel R250 main bars: check 0.25% min steel & plain bond pba = 1.00 MPa
const beamMild = checkBeamCoP1987({ ...beamIn, fy: 250, M_kNm: 100 });
near(beamMild.flexure.AsMin, Math.round(0.0025 * 350 * 650), 2, 'R250 beam AsMin = 0.25% bw*h');
const expLbdMild = Math.round((140 * 25) / (4 * 1.00));
near(beamMild.detailing.lbdBot_mm, expLbdMild, 2, 'R250 beam anchorage uses plain pba = 1.00 MPa');

// Beam with Cl. 3.28 Torsion (Working Stress)
const beamTorIn = {
  ref: 'EB1', beamType: 'rect', fcu: 35, fy: 460, fyv: 460, windCase: false, cover: 35,
  bw: 400, bf: 1200, hf: 150, h: 700, span_m: 6.5, support: 'continuous',
  M_kNm: 170, V_kN: 130, T_kNm: 32, nBot: 4, diaBot: 25, nTop: 3, diaTop: 20,
  linkLegs: 2, linkDia: 12, linkSpacing: 125
};
const beamTorRes = checkBeamCoP1987(beamTorIn);
assert(beamTorRes.torsion.active && beamTorRes.torsion.needsReinf, 'Beam EB1 Cl. 3.28 torsion active & needs reinf');
assert(beamTorRes.torsion.AsvSvTorsReq > 0 && beamTorRes.torsion.AsTorsReq > 0, 'Beam EB1 calculates working-stress torsion links & long steel');
near(beamTorRes.torsion.vtu, 3.5 * 0.90, 0.01, 'Beam C35 combined shear+torsion limit = 3.5*pv = 3.15 MPa');
assert(beamTorRes.summary.pass, 'Beam EB1 passes combined SLS flexure/shear/torsion');

// Beam Torsion crushing failure above 3.5*pv
const beamTorFail = checkBeamCoP1987({ ...beamTorIn, T_kNm: 220 });
assert(!beamTorFail.torsion.pass && !beamTorFail.summary.pass, 'Excessive torsion fails Cl. 3.28 3.5*pv cap');

// Beam Flanged
const beamFlIn = { ...beamIn, ref: 'FB1', beamType: 'flanged', fcu: 30, fyv: 460, bw: 300, bf: 1500, hf: 160, h: 600, span_m: 8.0, support: 'simple', M_kNm: 230, V_kN: 140, linkDia: 12, linkSpacing: 125 };
const beamFlRes = checkBeamCoP1987(beamFlIn);
assert(beamFlRes.geometry.beamType === 'flanged' && beamFlRes.summary.pass, 'Flanged T-beam passes SLS');
near(beamFlRes.flexure.AsMin, Math.round(0.0018 * 300 * 600), 2, 'Flanged T460 min steel = 0.18%');

// ==================== 3. MODULE 2: RC SLAB (1.0*Gk + 1.0*Qk, TABLE 3.15, TABLE 3.3 L/h) ====================
assert(Object.keys(TABLE_3_15_CASES).length === 9, 'Table 3.15 has all 9 edge cases');
const slabIn = {
  ref: 'S1', slabType: 'two_way', edgeCase: 'case1', oneWaySupport: 'continuous',
  fcu: 30, fy: 460, windCase: false, cover: 25, h: 175, lx_m: 5.2, ly_m: 6.4,
  gk_kPa: 5.6, qk_kPa: 3.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200
};
const slabRes = checkSlabCoP1987(slabIn);
assert(slabRes.summary.pass, 'Slab S1 (SLS) passes');
near(slabRes.loading.n_kPa, 1.0 * 5.6 + 1.0 * 3.0, 0.01, 'Slab working UDL w = 1.0*Gk + 1.0*Qk (UNFACTORED!)');
near(slabRes.deflection.allowSpanDepth, 40 * 0.90, 0.01, 'Two-way continuous slab C30/T460 Cl. 3.1.9 allow lx/h = 36');
assert(renderSlabSVG(slabIn, slabRes).includes('<svg'), 'Slab SVG renders');

const slabCantIn = { ...slabIn, ref: 'CS1', slabType: 'one_way', oneWaySupport: 'cantilever', h: 200, lx_m: 1.8, ly_m: 5.0 };
const slabCantRes = checkSlabCoP1987(slabCantIn);
near(slabCantRes.deflection.allowSpanDepth, 12 * 0.90, 0.01, 'Cantilever slab C30/T460 Cl. 3.1.9 allow L/h = 10.8');

// ==================== 4. MODULE 3: RC COLUMN (WORKING P0, TABLE 3.9 Cr, WORKING N-M) ====================
const colIn = {
  ref: 'C1', fcu: 35, fy: 460, fyv: 250, windCase: false, cover: 40, b: 500, h: 600, l0_m: 4.2,
  bracing: 'braced', betaX: 0.85, betaY: 0.85, N_kN: 2100, Mx_kNm: 130, My_kNm: 65, Vx_kN: 75,
  nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 200
};
const colRes = checkColumnCoP1987(colIn);
assert(colRes.summary.pass, 'Column C1 (Short SLS) passes');
near(colRes.slenderness.Cr, 1.0, 1e-6, 'Short column Cr = 1.00');
const expP0 = (8.8 * (500 * 600 - colRes.rebar.Asc) + 175 * colRes.rebar.Asc) / 1000;
near(colRes.biaxial.Nuz_kN, expP0, 1.0, 'Column short concentric P0 = pcc*(Ac-Asc) + psc*Asc');
assert(colRes.detailing.minRho === 0.8 && colRes.detailing.maxRho === 6.0, 'Column detailing 0.8%–6.0%');
assert(renderColumnSVG(colIn, colRes).includes('<svg'), 'Column SVG renders');
assert(renderNMChartSVG(colRes.biaxial.activeEnv, colRes.biaxial.N_kN, colRes.biaxial.Meq_kNm, 'x-x', colRes.biaxial.pass).includes('<svg'), 'Column Working N-M Chart SVG renders');

// Long Column (Table 3.9 Cr < 1.0)
const colLongIn = {
  ref: 'C3', fcu: 35, fy: 460, fyv: 460, windCase: false, cover: 40, b: 450, h: 450, l0_m: 6.0,
  bracing: 'unbraced', betaX: 1.35, betaY: 1.35, N_kN: 850, Mx_kNm: 65, My_kNm: 35, Vx_kN: 45,
  nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 175
};
const colLongRes = checkColumnCoP1987(colLongIn);
near(colLongRes.slenderness.slendMax, 18.0, 0.05, 'Long column C3 lambda = 18.0');
near(colLongRes.slenderness.Cr, 0.90, 0.005, 'Long column C3 Table 3.9 Cr = 0.90');
assert(colLongRes.summary.pass, 'Long column C3 passes with Cr = 0.90');

// Column 6.0% steel cap
const colOver6Pct = checkColumnCoP1987({ ...colIn, b: 400, h: 400, nX: 4, nY: 4, barDia: 32, linkDia: 10, linkSpacing: 150 });
assert(colOver6Pct.rebar.rhoPct > 6.0 && colOver6Pct.detailing.pass === false, 'CoP 1987 rejects column rho > 6.0%');

// ==================== 5. MODULE 4: RC WALL (TABLE 3.9 Cr, WORKING N-M, WIND +25%) ====================
const wallIn = {
  ref: 'SW1', fcu: 35, fy: 460, windCase: false, cover: 35, hw: 300, Lw: 3600, l0_m: 3.8,
  bracing: 'braced', beta: 0.75, N_kN: 3200, Min_kNm: 3000, Mout_kNm_m: 18, V_kN: 900,
  vertDia: 16, vertSpacing: 150, horizDia: 16, horizSpacing: 175
};
const wallRes = checkWallCoP1987(wallIn);
assert(wallRes.summary.pass, 'Wall SW1 (SLS) passes');
near(wallRes.shear.pv, 0.90, 0.01, 'Wall C35 pv = 0.90 MPa');
assert(wallRes.detailing.minHorizPct === 0.25, 'Wall T460 min horiz steel = 0.25%');
const wallWindIn = { ...wallIn, ref: 'SW2', fcu: 45, windCase: true, hw: 400, Lw: 5000, l0_m: 3.5, N_kN: 9000, Min_kNm: 11500, Mout_kNm_m: 32, V_kN: 2200, vertDia: 20, horizDia: 16, horizSpacing: 150 };
const wallWind = checkWallCoP1987(wallWindIn);
near(wallWind.material.pst, 250, 0.01, 'Wall Wind T460 pst capped at 250 MPa');
near(wallWind.shear.pv, 1.125, 0.005, 'Wall Wind C45 pv = 1.25 * 0.90 = 1.125');
assert(wallWind.summary.pass, 'Wall SW2 (C45 Wind +25%) passes');
const wallMild = checkWallCoP1987({ ...wallIn, fy: 250 });
assert(wallMild.detailing.minHorizPct === 0.30, 'Wall R250 min horiz steel = 0.30%');
assert(renderWallSVG(wallIn, wallRes).includes('<svg'), 'Wall SVG renders');

// ==================== 6. MODULE 5: PUNCHING SHEAR (CL. 3.7.6 h/2 CRITICAL PERIMETER) ====================
const punchIn = {
  ref: 'PS1', fcu: 35, fyv: 460, windCase: false, cover: 25, h: 275, colLocation: 'interior', colShape: 'rect',
  cx: 500, cy: 500, V_kN: 420, Mt_kNm: 0, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150,
  linkDia: 10, linksPerPerim: 16
};
const punchRes = checkPunchingCoP1987(punchIn);
assert(punchRes.summary.pass, 'Punching PS1 (SLS unreinforced <= 0.8*pv) passes');
near(punchRes.geometry.u1, 2 * (500 + 275) + 2 * (500 + 275), 1, 'Cl. 3.7.6 critical perimeter u1 at h/2 = 2*(cx+h)+2*(cy+h)');
near(punchRes.face.vMax, 3.5 * 0.90, 0.01, 'Punching C35 face limit = 3.5*pv = 3.15 MPa (Cl. 3.7.6)');
near(punchRes.perimeter1.pvUnreinf, 0.8 * 0.90, 0.005, 'Punching C35 unreinforced limit = 0.8*pv = 0.72 MPa (Cl. 3.7.6)');
near(punchRes.perimeter1.v1, (1.15 * 420 * 1000) / (punchRes.geometry.u1 * punchRes.geometry.d), 0.005, 'Punching v1 uses d1 (not 0.87*d)');
assert(renderPunchingSVG(punchIn, punchRes).includes('<svg'), 'Punching SVG renders');

// Heavy Punching requiring links + outer perimeters
const punchHeavyIn = { ...punchIn, ref: 'PS2', fcu: 40, h: 300, cx: 600, cy: 600, V_kN: 820, Mt_kNm: 50, diaX: 20, diaY: 20, linkDia: 12, linksPerPerim: 24 };
const punchHeavy = checkPunchingCoP1987(punchHeavyIn);
assert(punchHeavy.perimeter1.needsLinks && punchHeavy.perimeter1.totalReinforcedPerimeters >= 2, 'Heavy punching triggers working-stress shear links');
assert(punchHeavy.summary.pass, 'Heavy punching PS2 passes with links');

// ==================== 7. MODULE 6: PAD FOOTING (100% SLS WORKING LOADS, h/2 PUNCHING, gamma_c=24.0) ====================
const ftgIn = {
  ref: 'F1', fcu: 30, fy: 460, windCase: false, cover: 50, Lx_m: 3.2, Ly_m: 3.2, h: 750, soilDepth_m: 0.5,
  cx: 500, cy: 500, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 250,
  Nsls_kN: 1650, Mxsls_kNm: 120, Mysls_kNm: 60,
  diaX: 20, spacingX: 150, diaY: 20, spacingY: 150
};
const ftgRes = checkFootingCoP1987(ftgIn);
assert(ftgRes.summary.pass, 'Footing F1 (100% SLS) passes');
near(ftgRes.geometry.Wself_kN, (24.0 * 0.75 + 19.0 * 0.5) * 3.2 * 3.2, 0.2, 'Footing self-weight uses gamma_c = 24.0 kN/m3');
near(ftgRes.punching.u1, 2 * (500 + 750) + 2 * (500 + 750), 1, 'Footing punching perimeter at h/2');
assert(renderFootingSVG(ftgIn, ftgRes).includes('<svg'), 'Footing SVG renders');

const ftgEccIn = { ...ftgIn, ref: 'F2', fcu: 35, Lx_m: 3.8, Ly_m: 3.0, h: 850, eccentric: true, ex_col_mm: 350, qAllow_kPa: 280, Nsls_kN: 1500, Mxsls_kNm: -180, Mysls_kNm: 40, spacingX: 125 };
const ftgEcc = checkFootingCoP1987(ftgEccIn);
assert(ftgEcc.geometry.eccentric && ftgEcc.geometry.ex_mm === 350 && ftgEcc.summary.pass, 'Eccentric Footing F2 (SLS) passes');

// ==================== 8. MODULE 7: STAIRCASE (1.0*Gk + 1.0*Qk, TABLE 3.3 L/h +15% BONUS, gamma_c=24.0) ====================
const stairIn = {
  ref: 'ST1', fcu: 30, fy: 460, windCase: false, cover: 25, support: 'simple', hw: 225,
  riser: 165, going: 250, nTreads: 10, Lland1_m: 0.8, Lland2_m: 0.8,
  finishes_kPa: 1.5, qk_kPa: 4.0, diaMain: 16, spacingMain: 150,
  diaTop: 12, spacingTop: 150, diaDist: 10, spacingDist: 200
};
const stairRes = checkStairCoP1987(stairIn);
assert(stairRes.summary.pass, 'Stair ST1 (SLS) passes');
assert(stairRes.deflection.stairBonus === 1.15, 'Stair ST1 gets +15% flight bonus');
near(stairRes.deflection.allowSpanDepth, 30 * 1.15 * 0.90, 0.1, 'Simple stair C30/T460 Cl. 3.1.9 allow L/h = 30 * 1.15 * 0.90 = 31.05');
const expWaist = 24.0 * (0.225 / Math.cos(Math.atan2(165, 250)));
near(stairRes.loading.wWaist_kPa, expWaist, 0.05, 'Stair waist load uses gamma_c = 24.0 kN/m3');
near(stairRes.loading.nFlight_kPa, stairRes.loading.gkFlight_kPa + 4.0, 0.05, 'Stair flight working load = 1.0*Gk + 1.0*Qk (UNFACTORED!)');
assert(renderStairSVG(stairIn, stairRes).includes('<svg'), 'Stair SVG renders');

function assertCleanSVG(svg, label) {
  assert(typeof svg === 'string' && svg.includes('<svg'), `${label} renders`);
  assert(!svg.includes('NaN'), `${label} contains no NaN`);
  assert(!svg.includes('undefined'), `${label} contains no undefined`);
  assert(!svg.includes('Infinity'), `${label} contains no Infinity`);
}
assertCleanSVG(renderBeamSVG(beamIn, beamRes), 'Beam SVG');
assertCleanSVG(renderSlabSVG(slabIn, slabRes), 'Slab SVG');
assertCleanSVG(renderColumnSVG(colIn, colRes), 'Column SVG');
assertCleanSVG(renderNMChartSVG(colRes.biaxial.activeEnv, colRes.biaxial.N_kN, colRes.biaxial.Meq_kNm, 'x-x', colRes.biaxial.pass), 'Column N-M Chart SVG');
assertCleanSVG(renderNMChartSVG(colLongRes.biaxial.activeEnv, colLongRes.biaxial.N_kN, colLongRes.biaxial.Meq_kNm, 'x-x', colLongRes.biaxial.pass), 'Long Column N-M Chart SVG');
assertCleanSVG(renderWallSVG(wallIn, wallRes), 'Wall SVG');
assertCleanSVG(renderNMChartSVG(wallRes.inPlane.envIn, wallRes.inPlane.N_kN, wallRes.inPlane.Min_kNm, 'In-Plane', wallRes.inPlane.pass), 'Wall N-M Chart SVG');
assertCleanSVG(renderPunchingSVG(punchIn, punchRes), 'Punching SVG');
assertCleanSVG(renderFootingSVG(ftgIn, ftgRes), 'Footing SVG');
assertCleanSVG(renderFootingSVG(ftgEccIn, ftgEcc), 'Eccentric Footing SVG');
assertCleanSVG(renderStairSVG(stairIn, stairRes), 'Stair SVG');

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
  ['column', colLongIn, colLongRes],
  ['wall', wallWindIn, wallWind],
  ['punching', punchHeavyIn, punchHeavy],
  ['footing', ftgEccIn, ftgEcc],
  ['stair', stairIn, stairRes]
];

for (const [mod, inp, res] of moduleCases) {
  for (const lang of ['en', 'zh']) {
    const out = buildConcrete1987CalcXlsx(mod, inp, res, lang);
    assert(out.bytes instanceof Uint8Array && out.bytes.length > 5000, `${mod} (${lang}) xlsx > 5KB`);
    assert(out.bytes[0] === 0x50 && out.bytes[1] === 0x4B, `${mod} (${lang}) valid ZIP PK signature`);
    assert(out.filename.startsWith(`CoP_Concrete_1987_SLS_${mod.toUpperCase()}_`) && out.filename.endsWith('.xlsx'), `${mod} (${lang}) valid SLS filename`);
    assert(out.sheetNames.length === 2, `${mod} (${lang}) has 2 worksheets`);
  }
}

print(`\n=== HKBD CoP Concrete 1987 (SLS) Verification: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  throw new Error(`${failed} verification assertions failed`);
}
