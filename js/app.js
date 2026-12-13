// HKBD Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS Design)
// Interactive Application Controller — 7 RC Modules + Native Live-Formula Excel Export

import { I18N } from './i18n.js';
import { CONCRETE_GRADES, STEEL_GRADES, barPrefix } from './rebar.js';
import { checkBeamCoP1987 } from './beamEngine.js';
import { checkSlabCoP1987, TABLE_3_15_CASES } from './slabEngine.js';
import { checkColumnCoP1987 } from './columnEngine.js';
import { checkWallCoP1987 } from './wallEngine.js';
import { checkPunchingCoP1987 } from './punchingEngine.js';
import { checkFootingCoP1987 } from './footingEngine.js';
import { checkStairCoP1987 } from './stairEngine.js';
import {
  renderBeamSVG,
  renderSlabSVG,
  renderColumnSVG,
  renderWallSVG,
  renderNMChartSVG,
  renderPunchingSVG,
  renderFootingSVG,
  renderStairSVG
} from './rcSvg.js';
import { exportConcrete1987CalcToExcel } from './exportExcel.js';
import { exportActiveCalcToPdf } from './exportPdf.js';

const PRESETS = {
  beam: [
    {
      labelEn: 'Typical Floor Beam (T460/R250)', labelZh: '標準樓面主梁 (T460/R250箍)',
      data: { ref: 'B1 — Typical Floor Beam', beamType: 'rect', fcu: 30, fy: 460, fyv: 250, windCase: false, cover: 35, bw: 350, bf: 1200, hf: 150, h: 650, span_m: 7.0, support: 'continuous', M_kNm: 200, V_kN: 150, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16, linkLegs: 2, linkDia: 10, linkSpacing: 150 }
    },
    {
      labelEn: 'Heavy Transfer Beam (Doubly)', labelZh: '重型轉換梁 (雙筋 SLS)',
      data: { ref: 'TB1 — Transfer Beam', beamType: 'rect', fcu: 25, fy: 460, fyv: 460, windCase: false, cover: 40, bw: 600, bf: 1500, hf: 200, h: 850, span_m: 8.5, support: 'simple', M_kNm: 820, V_kN: 450, T_kNm: 0, nBot: 8, diaBot: 32, nTop: 4, diaTop: 25, linkLegs: 4, linkDia: 16, linkSpacing: 125 }
    },
    {
      labelEn: 'Flanged T-Beam', labelZh: 'T 形翼緣梁 (SLS)',
      data: { ref: 'FB1 — Flanged T-Beam', beamType: 'flanged', fcu: 30, fy: 460, fyv: 460, windCase: false, cover: 35, bw: 300, bf: 1500, hf: 160, h: 600, span_m: 8.0, support: 'simple', M_kNm: 230, V_kN: 140, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16, linkLegs: 2, linkDia: 12, linkSpacing: 125 }
    },
    {
      labelEn: 'Edge Beam with Torsion (Cl. 3.28)', labelZh: '抗扭邊梁 (Cl. 3.28 SLS)',
      data: { ref: 'EB1 — Canopy Edge Beam', beamType: 'rect', fcu: 35, fy: 460, fyv: 460, windCase: false, cover: 35, bw: 400, bf: 1200, hf: 150, h: 700, span_m: 6.5, support: 'continuous', M_kNm: 170, V_kN: 130, T_kNm: 32, nBot: 4, diaBot: 25, nTop: 3, diaTop: 20, linkLegs: 2, linkDia: 12, linkSpacing: 125 }
    }
  ],
  slab: [
    {
      labelEn: 'Two-Way Interior Panel (SLS)', labelZh: '雙向內部樓板 (SLS)',
      data: { ref: 'S1 — Typical Interior Slab', slabType: 'two_way', edgeCase: 'case1', oneWaySupport: 'continuous', fcu: 30, fy: 460, windCase: false, cover: 25, h: 175, lx_m: 5.2, ly_m: 6.4, gk_kPa: 5.6, qk_kPa: 3.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200 }
    },
    {
      labelEn: 'Two-Way Corner Panel (Case 4)', labelZh: '雙向角板 (Case 4)',
      data: { ref: 'S2 — Corner Slab Panel', slabType: 'two_way', edgeCase: 'case4', oneWaySupport: 'continuous', fcu: 35, fy: 460, windCase: false, cover: 25, h: 200, lx_m: 5.5, ly_m: 6.2, gk_kPa: 6.3, qk_kPa: 4.0, diaX: 12, spacingX: 125, diaY: 12, spacingY: 175 }
    },
    {
      labelEn: 'Cantilever Balcony Slab', labelZh: '懸臂露台樓板',
      data: { ref: 'CS1 — Cantilever Balcony', slabType: 'one_way', edgeCase: 'case1', oneWaySupport: 'cantilever', fcu: 30, fy: 460, windCase: false, cover: 30, h: 200, lx_m: 1.8, ly_m: 5.0, gk_kPa: 6.2, qk_kPa: 4.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200 }
    }
  ],
  column: [
    {
      labelEn: 'Typical Short Column (C35)', labelZh: '標準短柱 (C35 SLS)',
      data: { ref: 'C1 — Typical Building Column', fcu: 35, fy: 460, fyv: 250, windCase: false, cover: 40, b: 500, h: 600, l0_m: 4.2, bracing: 'braced', betaX: 0.85, betaY: 0.85, N_kN: 2100, Mx_kNm: 130, My_kNm: 65, Vx_kN: 75, nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 200 }
    },
    {
      labelEn: 'Heavy C45 Tower Column', labelZh: '高層 C45 重型柱 (SLS)',
      data: { ref: 'C2 — Lower Tower Column', fcu: 45, fy: 460, fyv: 460, windCase: false, cover: 40, b: 700, h: 800, l0_m: 4.8, bracing: 'braced', betaX: 0.80, betaY: 0.80, N_kN: 5500, Mx_kNm: 320, My_kNm: 160, Vx_kN: 160, nX: 5, nY: 5, barDia: 32, linkDia: 12, linkSpacing: 200 }
    },
    {
      labelEn: 'Long Column (Table 3.9 Cr)', labelZh: '細長柱 (表 3.9 Cr 折減)',
      data: { ref: 'C3 — Atrium Long Column', fcu: 35, fy: 460, fyv: 460, windCase: false, cover: 40, b: 450, h: 450, l0_m: 6.0, bracing: 'unbraced', betaX: 1.35, betaY: 1.35, N_kN: 850, Mx_kNm: 65, My_kNm: 35, Vx_kN: 45, nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 175 }
    }
  ],
  wall: [
    {
      labelEn: 'Core Shear Wall (C35)', labelZh: '核心筒剪力牆 (C35 SLS)',
      data: { ref: 'SW1 — Core Shear Wall', fcu: 35, fy: 460, windCase: false, cover: 35, hw: 300, Lw: 3600, l0_m: 3.8, bracing: 'braced', beta: 0.75, N_kN: 3200, Min_kNm: 3000, Mout_kNm_m: 18, V_kN: 900, vertDia: 16, vertSpacing: 150, horizDia: 16, horizSpacing: 175 }
    },
    {
      labelEn: 'High-Rise Tower Wall (C45, Wind)', labelZh: '高層承重牆 (C45 風載+25%)',
      data: { ref: 'SW2 — Tower Structural Wall', fcu: 45, fy: 460, windCase: true, cover: 35, hw: 400, Lw: 5000, l0_m: 3.5, bracing: 'braced', beta: 0.75, N_kN: 9000, Min_kNm: 11500, Mout_kNm_m: 32, V_kN: 2200, vertDia: 20, vertSpacing: 150, horizDia: 16, horizSpacing: 150 }
    },
    {
      labelEn: 'Slender Basement Wall (Tbl 3.9)', labelZh: '細長地庫剪力牆 (表 3.9)',
      data: { ref: 'BW1 — Deep Basement Wall', fcu: 30, fy: 460, windCase: false, cover: 40, hw: 250, Lw: 4000, l0_m: 5.2, bracing: 'braced', beta: 0.85, N_kN: 1500, Min_kNm: 800, Mout_kNm_m: 22, V_kN: 420, vertDia: 16, vertSpacing: 150, horizDia: 12, horizSpacing: 200 }
    }
  ],
  punching: [
    {
      labelEn: 'Interior Flat Slab Column (SLS)', labelZh: '無梁樓板中柱沖切 (SLS)',
      data: { ref: 'PS1 — Interior Column Head', fcu: 35, fyv: 460, windCase: false, cover: 25, h: 275, colLocation: 'interior', colShape: 'rect', cx: 500, cy: 500, V_kN: 420, Mt_kNm: 0, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150, linkDia: 10, linksPerPerim: 16 }
    },
    {
      labelEn: 'Heavy Interior (Links Req.)', labelZh: '重載中柱 (需抗沖切箍筋)',
      data: { ref: 'PS2 — Heavy Podium Slab', fcu: 40, fyv: 460, windCase: false, cover: 30, h: 300, colLocation: 'interior', colShape: 'rect', cx: 600, cy: 600, V_kN: 820, Mt_kNm: 50, diaX: 20, spacingX: 150, diaY: 20, spacingY: 150, linkDia: 12, linksPerPerim: 24 }
    },
    {
      labelEn: 'Edge Column Flat Slab', labelZh: '無梁樓板邊柱沖切',
      data: { ref: 'PS3 — Edge Column Head', fcu: 35, fyv: 250, windCase: false, cover: 25, h: 275, colLocation: 'edge', colShape: 'rect', cx: 450, cy: 450, V_kN: 260, Mt_kNm: 35, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150, linkDia: 10, linksPerPerim: 18 }
    }
  ],
  footing: [
    {
      labelEn: 'Typical Square Pad Footing (SLS)', labelZh: '標準方形獨立柱基 (SLS)',
      data: { ref: 'F1 — Typical Pad Footing', fcu: 30, fy: 460, windCase: false, cover: 50, Lx_m: 3.2, Ly_m: 3.2, h: 750, soilDepth_m: 0.5, cx: 500, cy: 500, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 250, Nsls_kN: 1650, Mxsls_kNm: 120, Mysls_kNm: 60, diaX: 20, spacingX: 150, diaY: 20, spacingY: 150 }
    },
    {
      labelEn: 'Eccentric / Off-Center Col', labelZh: '偏心柱獨立基礎 (SLS)',
      data: { ref: 'F2 — Eccentric Column Footing', fcu: 35, fy: 460, windCase: false, cover: 50, Lx_m: 3.8, Ly_m: 3.0, h: 850, soilDepth_m: 0.5, cx: 500, cy: 500, eccentric: true, ex_col_mm: 350, ey_col_mm: 0, qAllow_kPa: 280, Nsls_kN: 1500, Mxsls_kNm: -180, Mysls_kNm: 40, diaX: 20, spacingX: 125, diaY: 20, spacingY: 150 }
    },
    {
      labelEn: 'Heavy Bearing Rock Footing', labelZh: '高承載力岩層柱基',
      data: { ref: 'F3 — Rock-Bearing Pad', fcu: 40, fy: 460, windCase: false, cover: 50, Lx_m: 2.8, Ly_m: 2.8, h: 900, soilDepth_m: 0.6, cx: 600, cy: 600, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 600, Nsls_kN: 3400, Mxsls_kNm: 180, Mysls_kNm: 90, diaX: 25, spacingX: 150, diaY: 25, spacingY: 150 }
    },
    {
      labelEn: 'Moment Balanced Offset Pad', labelZh: '偏心平衡彎矩柱基',
      data: { ref: 'F4 — Moment-Balanced Pad', fcu: 35, fy: 460, windCase: false, cover: 50, Lx_m: 4.0, Ly_m: 2.8, h: 800, soilDepth_m: 0.5, cx: 500, cy: 450, eccentric: true, ex_col_mm: -220, ey_col_mm: 0, qAllow_kPa: 220, Nsls_kN: 1450, Mxsls_kNm: 320, Mysls_kNm: 40, diaX: 20, spacingX: 125, diaY: 16, spacingY: 150 }
    }
  ],
  stair: [
    {
      labelEn: 'HK Escape Stair (4 kPa SLS)', labelZh: '香港走火樓梯 (4 kPa SLS)',
      data: { ref: 'ST1 — Main Escape Staircase', fcu: 30, fy: 460, windCase: false, cover: 25, support: 'simple', hw: 225, riser: 165, going: 250, nTreads: 10, Lland1_m: 0.8, Lland2_m: 0.8, finishes_kPa: 1.5, qk_kPa: 4.0, diaMain: 16, spacingMain: 150, diaTop: 12, spacingTop: 150, diaDist: 10, spacingDist: 200 }
    },
    {
      labelEn: 'Domestic Residential Stair', labelZh: '住宅標準樓梯 (3 kPa SLS)',
      data: { ref: 'ST2 — Residential Flight', fcu: 30, fy: 460, windCase: false, cover: 25, support: 'continuous', hw: 175, riser: 170, going: 250, nTreads: 9, Lland1_m: 0.9, Lland2_m: 0.9, finishes_kPa: 1.2, qk_kPa: 3.0, diaMain: 12, spacingMain: 150, diaTop: 12, spacingTop: 150, diaDist: 10, spacingDist: 200 }
    },
    {
      labelEn: 'Long-Span Atrium Stair', labelZh: '大跨度大堂樓梯 (5 kPa SLS)',
      data: { ref: 'ST3 — Feature Atrium Stair', fcu: 35, fy: 460, windCase: false, cover: 25, support: 'simple', hw: 275, riser: 155, going: 280, nTreads: 12, Lland1_m: 1.0, Lland2_m: 1.0, finishes_kPa: 2.0, qk_kPa: 5.0, diaMain: 20, spacingMain: 150, diaTop: 16, spacingTop: 175, diaDist: 12, spacingDist: 175 }
    }
  ]
};

const state = {
  lang: 'en',
  activeModule: 'beam',
  beam: { ...PRESETS.beam[0].data },
  slab: { ...PRESETS.slab[0].data },
  column: { ...PRESETS.column[0].data },
  wall: { ...PRESETS.wall[0].data },
  punching: { ...PRESETS.punching[0].data },
  footing: { ...PRESETS.footing[0].data },
  stair: { ...PRESETS.stair[0].data }
};

const $ = id => document.getElementById(id);
const t = key => I18N[state.lang][key] || key;

function getLocalDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function urClass(ur) {
  if (ur > 1.0) return 'fail';
  if (ur > 0.85) return 'warn';
  return 'pass';
}

function badgeHtml(pass, warnOnly = false) {
  if (!pass) return `<span class="badge badge-fail">${t('fail')}</span>`;
  if (warnOnly) return `<span class="badge badge-warn">${t('warn')}</span>`;
  return `<span class="badge badge-pass">${t('pass')}</span>`;
}

function urBarHtml(ur) {
  const pct = Math.min(100, Math.max(0, ur * 100));
  const cls = urClass(ur);
  return `
    <div class="ur-row">
      <div class="ur-track"><div class="ur-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
      <div class="ur-num" style="color:var(--${cls})">${ur > 9.9 ? '>9.9' : ur.toFixed(3)}</div>
    </div>
  `;
}

function selectOptions(arr, selected, prefix = '', suffix = '') {
  return arr.map(v => `<option value="${v}" ${Number(v) === Number(selected) ? 'selected' : ''}>${prefix}${v}${suffix}</option>`).join('');
}

function steelGradeOptions(selected) {
  return STEEL_GRADES.map(v => {
    const lbl = v <= 300 ? `R${v} (140 MPa)` : `T${v} (230 MPa)`;
    return `<option value="${v}" ${Number(v) === Number(selected) ? 'selected' : ''}>${lbl}</option>`;
  }).join('');
}

function windToggleHtml(d) {
  return `
    <label class="check-toggle-row" style="margin-top:6px;">
      <input type="checkbox" data-k="windCase" ${d.windCase ? 'checked' : ''} />
      <span>${state.lang === 'zh' ? '含風荷載組合 (Cl. 3.1.6 容許應力 +25%，鋼筋 ≤ 250 MPa)' : 'Wind Combination (Cl. 3.1.6 +25% Stress, Steel ≤ 250 MPa)'}</span>
    </label>
  `;
}

// ==================== INITIALIZATION ====================
function init() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.activeModule = tab.dataset.module;
      document.querySelectorAll('.nav-tab').forEach(x => x.classList.toggle('active', x === tab));
      renderSidebar();
      recalculateAndRender();
    });
  });

  $('btnLang').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    applyHeaderI18n();
    renderSidebar();
    recalculateAndRender();
  });

  $('btnExportExcel').addEventListener('click', () => {
    const mod = state.activeModule;
    const d = state[mod];
    let res;
    if (mod === 'beam') res = checkBeamCoP1987(d);
    else if (mod === 'slab') res = checkSlabCoP1987(d);
    else if (mod === 'column') res = checkColumnCoP1987(d);
    else if (mod === 'wall') res = checkWallCoP1987(d);
    else if (mod === 'punching') res = checkPunchingCoP1987(d);
    else if (mod === 'footing') res = checkFootingCoP1987(d);
    else res = checkStairCoP1987(d);
    exportConcrete1987CalcToExcel(mod, d, res, state.lang);
  });

  $('btnPrint').addEventListener('click', () => {
    const mod = state.activeModule;
    const d = state[mod];
    const isZh = state.lang === 'zh';
    const modNames = isZh
      ? { beam: '鋼筋混凝土梁 (SLS)', slab: '鋼筋混凝土樓板 (SLS)', column: '鋼筋混凝土柱 (SLS)', wall: '剪力牆 (SLS)', punching: '沖切剪力 (SLS)', footing: '獨立基礎 (SLS)', stair: '樓梯 (SLS)' }
      : { beam: 'RC Beam (SLS)', slab: 'RC Slab (SLS)', column: 'RC Column (SLS)', wall: 'RC Wall (SLS)', punching: 'Punching Shear (SLS)', footing: 'Pad Footing (SLS)', stair: 'Staircase (SLS)' };
    exportActiveCalcToPdf({
      lang: state.lang,
      filePrefix: 'CoP_Concrete_1987_SLS',
      codeShort: 'CoP Concrete 1987 (SLS)',
      codeTitle: isZh ? '鋼筋混凝土構件設計計算書 (香港守則 1987 SLS)' : 'REINFORCED CONCRETE DESIGN CALCULATION SHEET (CoP 1987 SLS)',
      codeSubtitle: isZh ? '香港屋宇署 1987 年混凝土結構作業守則 (容許應力法 / 荷載係數法 SLS)' : 'Hong Kong Buildings Department - Code of Practice for the Structural Use of Concrete 1987 (SLS)',
      footerText: isZh ? '香港屋宇署 CoP Concrete 1987 (SLS) 設計計算書' : 'HKBD CoP Concrete 1987 (SLS) - Calculation Sheet',
      accentHex: '#B45309',
      moduleKey: mod,
      moduleLabel: modNames[mod] || mod,
      projectRef: d.ref || 'RC87-Member'
    });
  });

  applyHeaderI18n();
  renderSidebar();
  recalculateAndRender();
}

function applyHeaderI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    if (I18N[state.lang][k]) el.textContent = I18N[state.lang][k];
  });
}

// ==================== DYNAMIC SIDEBAR RENDERER ====================
function renderSidebar() {
  const mod = state.activeModule;
  const d = state[mod];
  const presets = PRESETS[mod];
  const pre = barPrefix(d.fy || 460);
  const preL = barPrefix(d.fyv || 460);

  const presetBtns = presets.map((p, idx) => `
    <button type="button" class="preset-btn" data-pidx="${idx}">${state.lang === 'zh' ? p.labelZh : p.labelEn}</button>
  `).join('');

  let formHtml = '';
  if (mod === 'beam') {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Main Steel</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Link Steel</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="field">
          <label>${t('beamType')}</label>
          <select data-k="beamType">
            <option value="rect" ${d.beamType === 'rect' ? 'selected' : ''}>${t('beamRect')}</option>
            <option value="flanged" ${d.beamType === 'flanged' ? 'selected' : ''}>${t('beamFlanged')}</option>
          </select>
        </div>
        <div class="grid-3">
          <div class="field"><label>bw (mm)</label><input type="number" data-k="bw" value="${d.bw}" step="25"/></div>
          <div class="field"><label>h (mm)</label><input type="number" data-k="h" value="${d.h}" step="25"/></div>
          <div class="field"><label>Span L (m)</label><input type="number" data-k="span_m" value="${d.span_m}" step="0.2"/></div>
        </div>
        ${d.beamType === 'flanged' ? `
          <div class="grid-2">
            <div class="field"><label>Flange bf (mm)</label><input type="number" data-k="bf" value="${d.bf}" step="50"/></div>
            <div class="field"><label>Flange hf (mm)</label><input type="number" data-k="hf" value="${d.hf}" step="10"/></div>
          </div>
        ` : ''}
        <div class="field">
          <label>${t('beamSupport')}</label>
          <select data-k="support">
            <option value="continuous" ${d.support === 'continuous' ? 'selected' : ''}>${t('supCont')}</option>
            <option value="simple" ${d.support === 'simple' ? 'selected' : ''}>${t('supSimple')}</option>
            <option value="cantilever" ${d.support === 'cantilever' ? 'selected' : ''}>${t('supCant')}</option>
          </select>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-3">
          <div class="field"><label>M_SLS (kNm)</label><input type="number" data-k="M_kNm" value="${d.M_kNm}" step="10"/></div>
          <div class="field"><label>Q_SLS (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="10"/></div>
          <div class="field"><label>T_SLS (kNm)</label><input type="number" data-k="T_kNm" value="${d.T_kNm || 0}" step="5" min="0"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secRebar')}</div>
        <div class="grid-2">
          <div class="field"><label>Bottom Bars (n)</label><input type="number" data-k="nBot" value="${d.nBot}" min="2" max="14"/></div>
          <div class="field"><label>Bottom Ø</label><select data-k="diaBot">${selectOptions([12,16,20,25,32,40], d.diaBot, pre)}</select></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Top Bars (n')</label><input type="number" data-k="nTop" value="${d.nTop}" min="2" max="10"/></div>
          <div class="field"><label>Top Ø</label><select data-k="diaTop">${selectOptions([12,16,20,25,32,40], d.diaTop, pre)}</select></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Link Legs</label><select data-k="linkLegs">${selectOptions([2,3,4,6], d.linkLegs)}</select></div>
          <div class="field"><label>Link Ø</label><select data-k="linkDia">${selectOptions([8,10,12,16], d.linkDia, preL)}</select></div>
          <div class="field"><label>Spacing</label><input type="number" data-k="linkSpacing" value="${d.linkSpacing}" step="25" min="75"/></div>
        </div>
      </div>
    `;
  } else if (mod === 'slab') {
    const edgeOpts = Object.entries(TABLE_3_15_CASES).map(([k, v]) =>
      `<option value="${k}" ${d.edgeCase === k ? 'selected' : ''}>${state.lang === 'zh' ? v.nameZh : v.nameEn}</option>`
    ).join('');
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Steel Grade</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="field">
          <label>${t('slabType')}</label>
          <select data-k="slabType">
            <option value="two_way" ${d.slabType === 'two_way' ? 'selected' : ''}>${t('slabTwoWay')}</option>
            <option value="one_way" ${d.slabType === 'one_way' ? 'selected' : ''}>${t('slabOneWay')}</option>
          </select>
        </div>
        ${d.slabType === 'two_way' ? `
          <div class="field"><label>${t('slabEdgeCase')}</label><select data-k="edgeCase">${edgeOpts}</select></div>
        ` : `
          <div class="field">
            <label>${t('beamSupport')}</label>
            <select data-k="oneWaySupport">
              <option value="continuous" ${d.oneWaySupport === 'continuous' ? 'selected' : ''}>Continuous (L/h ≤ 35)</option>
              <option value="simple" ${d.oneWaySupport === 'simple' ? 'selected' : ''}>Simply Supported (L/h ≤ 30)</option>
              <option value="cantilever" ${d.oneWaySupport === 'cantilever' ? 'selected' : ''}>Cantilever (L/h ≤ 12)</option>
            </select>
          </div>
        `}
        <div class="grid-3">
          <div class="field"><label>Thick h (mm)</label><input type="number" data-k="h" value="${d.h}" step="25"/></div>
          <div class="field"><label>Short lx (m)</label><input type="number" data-k="lx_m" value="${d.lx_m}" step="0.2"/></div>
          <div class="field"><label>Long ly (m)</label><input type="number" data-k="ly_m" value="${d.ly_m}" step="0.2"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-2">
          <div class="field"><label>Dead Gk (kPa)</label><input type="number" data-k="gk_kPa" value="${d.gk_kPa}" step="0.5"/></div>
          <div class="field"><label>Imposed Qk (kPa)</label><input type="number" data-k="qk_kPa" value="${d.qk_kPa}" step="0.5"/></div>
        </div>
        <div class="mini-note">Working Load w = 1.0·Gk + 1.0·Qk (SLS Unfactored — HK CoP 1987)</div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secRebar')}</div>
        <div class="grid-2">
          <div class="field"><label>Short-Span X Ø</label><select data-k="diaX">${selectOptions([10,12,16,20,25], d.diaX, pre)}</select></div>
          <div class="field"><label>Spacing X (mm)</label><input type="number" data-k="spacingX" value="${d.spacingX}" step="25" min="75"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Long-Span Y Ø</label><select data-k="diaY">${selectOptions([10,12,16,20,25], d.diaY, pre)}</select></div>
          <div class="field"><label>Spacing Y (mm)</label><input type="number" data-k="spacingY" value="${d.spacingY}" step="25" min="75"/></div>
        </div>
      </div>
    `;
  } else if (mod === 'column') {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Main Steel</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Link Steel</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="grid-3">
          <div class="field"><label>Width b</label><input type="number" data-k="b" value="${d.b}" step="50"/></div>
          <div class="field"><label>Depth h</label><input type="number" data-k="h" value="${d.h}" step="50"/></div>
          <div class="field"><label>Height l0 (m)</label><input type="number" data-k="l0_m" value="${d.l0_m}" step="0.2"/></div>
        </div>
        <div class="grid-3">
          <div class="field">
            <label>Bracing</label>
            <select data-k="bracing">
              <option value="braced" ${d.bracing === 'braced' ? 'selected' : ''}>${t('braced')}</option>
              <option value="unbraced" ${d.bracing === 'unbraced' ? 'selected' : ''}>${t('unbraced')}</option>
            </select>
          </div>
          <div class="field"><label>βx Factor</label><input type="number" data-k="betaX" value="${d.betaX}" step="0.05"/></div>
          <div class="field"><label>βy Factor</label><input type="number" data-k="betaY" value="${d.betaY}" step="0.05"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-2">
          <div class="field"><label>P_SLS (kN)</label><input type="number" data-k="N_kN" value="${d.N_kN}" step="100"/></div>
          <div class="field"><label>Vx_SLS (kN)</label><input type="number" data-k="Vx_kN" value="${d.Vx_kN}" step="10"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Mx_SLS (kNm)</label><input type="number" data-k="Mx_kNm" value="${d.Mx_kNm}" step="10"/></div>
          <div class="field"><label>My_SLS (kNm)</label><input type="number" data-k="My_kNm" value="${d.My_kNm}" step="10"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secRebar')}</div>
        <div class="grid-3">
          <div class="field"><label>Bars on b (nX)</label><input type="number" data-k="nX" value="${d.nX}" min="2" max="8"/></div>
          <div class="field"><label>Bars on h (nY)</label><input type="number" data-k="nY" value="${d.nY}" min="2" max="8"/></div>
          <div class="field"><label>Main Ø</label><select data-k="barDia">${selectOptions([16,20,25,32,40], d.barDia, pre)}</select></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Link Ø</label><select data-k="linkDia">${selectOptions([8,10,12,16], d.linkDia, preL)}</select></div>
          <div class="field"><label>Link Spacing</label><input type="number" data-k="linkSpacing" value="${d.linkSpacing}" step="25" min="75"/></div>
        </div>
      </div>
    `;
  } else if (mod === 'wall') {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Steel Grade</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="grid-3">
          <div class="field"><label>Thick hw</label><input type="number" data-k="hw" value="${d.hw}" step="25"/></div>
          <div class="field"><label>Length Lw</label><input type="number" data-k="Lw" value="${d.Lw}" step="200"/></div>
          <div class="field"><label>Height l0 (m)</label><input type="number" data-k="l0_m" value="${d.l0_m}" step="0.2"/></div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>${t('wallBracing')}</label>
            <select data-k="bracing">
              <option value="braced" ${d.bracing === 'braced' ? 'selected' : ''}>${t('braced')}</option>
              <option value="unbraced" ${d.bracing === 'unbraced' ? 'selected' : ''}>${t('unbraced')}</option>
            </select>
          </div>
          <div class="field"><label>Eff. Height β</label><input type="number" data-k="beta" value="${d.beta}" step="0.05"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-2">
          <div class="field"><label>P_SLS (kN)</label><input type="number" data-k="N_kN" value="${d.N_kN}" step="200"/></div>
          <div class="field"><label>Min_SLS (kNm)</label><input type="number" data-k="Min_kNm" value="${d.Min_kNm}" step="200"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Mout_SLS (kNm/m)</label><input type="number" data-k="Mout_kNm_m" value="${d.Mout_kNm_m}" step="5"/></div>
          <div class="field"><label>V_SLS (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="50"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secRebar')} (2 Layers)</div>
        <div class="grid-2">
          <div class="field"><label>Vertical Ø (2L)</label><select data-k="vertDia">${selectOptions([10,12,16,20,25,32], d.vertDia, pre)}</select></div>
          <div class="field"><label>Vert Spacing (mm)</label><input type="number" data-k="vertSpacing" value="${d.vertSpacing}" step="25" min="75"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Horizontal Ø (2L)</label><select data-k="horizDia">${selectOptions([10,12,16,20,25], d.horizDia, pre)}</select></div>
          <div class="field"><label>Horiz Spacing (mm)</label><input type="number" data-k="horizSpacing" value="${d.horizSpacing}" step="25" min="75"/></div>
        </div>
      </div>
    `;
  } else if (mod === 'punching') {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Link Steel</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="grid-2">
          <div class="field">
            <label>Column Location</label>
            <select data-k="colLocation">
              <option value="interior" ${d.colLocation === 'interior' ? 'selected' : ''}>Interior (β ≥ 1.15)</option>
              <option value="edge" ${d.colLocation === 'edge' ? 'selected' : ''}>Edge (β ≥ 1.40)</option>
              <option value="corner" ${d.colLocation === 'corner' ? 'selected' : ''}>Corner (β ≥ 1.50)</option>
            </select>
          </div>
          <div class="field">
            <label>Column Shape</label>
            <select data-k="colShape">
              <option value="rect" ${d.colShape === 'rect' ? 'selected' : ''}>Rectangular</option>
              <option value="circular" ${d.colShape === 'circular' ? 'selected' : ''}>Circular (Øcx)</option>
            </select>
          </div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Slab h (mm)</label><input type="number" data-k="h" value="${d.h}" step="25"/></div>
          <div class="field"><label>Col cx (mm)</label><input type="number" data-k="cx" value="${d.cx}" step="50"/></div>
          <div class="field"><label>Col cy (mm)</label><input type="number" data-k="cy" value="${d.cy}" step="50"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-2">
          <div class="field"><label>V_SLS (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="25"/></div>
          <div class="field"><label>Mt_SLS (kNm)</label><input type="number" data-k="Mt_kNm" value="${d.Mt_kNm}" step="10"/></div>
        </div>
        <div class="mini-note">HK CoP 1987 Cl. 3.7.6: Critical perimeter at h/2 from column face under working loads (SLS).</div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Top Slab Steel &amp; Shear Links</div>
        <div class="grid-2">
          <div class="field"><label>Top X Bar Ø</label><select data-k="diaX">${selectOptions([12,16,20,25], d.diaX, 'T')}</select></div>
          <div class="field"><label>Spacing X (mm)</label><input type="number" data-k="spacingX" value="${d.spacingX}" step="25"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Top Y Bar Ø</label><select data-k="diaY">${selectOptions([12,16,20,25], d.diaY, 'T')}</select></div>
          <div class="field"><label>Spacing Y (mm)</label><input type="number" data-k="spacingY" value="${d.spacingY}" step="25"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Punch Link Ø</label><select data-k="linkDia">${selectOptions([8,10,12,16], d.linkDia, preL)}</select></div>
          <div class="field"><label>Legs / Perimeter</label><input type="number" data-k="linksPerPerim" value="${d.linksPerPerim}" step="2" min="4"/></div>
        </div>
      </div>
    `;
  } else if (mod === 'footing') {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')} &amp; Soil</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Steel</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
          <div class="field"><label>q_allow (kPa)</label><input type="number" data-k="qAllow_kPa" value="${d.qAllow_kPa}" step="25"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secGeometry')}</div>
        <div class="grid-3">
          <div class="field"><label>Lx (m)</label><input type="number" data-k="Lx_m" value="${d.Lx_m}" step="0.2"/></div>
          <div class="field"><label>Ly (m)</label><input type="number" data-k="Ly_m" value="${d.Ly_m}" step="0.2"/></div>
          <div class="field"><label>Thick h</label><input type="number" data-k="h" value="${d.h}" step="50"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Col cx</label><input type="number" data-k="cx" value="${d.cx}" step="50"/></div>
          <div class="field"><label>Col cy</label><input type="number" data-k="cy" value="${d.cy}" step="50"/></div>
          <div class="field"><label>Soil (m)</label><input type="number" data-k="soilDepth_m" value="${d.soilDepth_m}" step="0.1"/></div>
        </div>
        <hr class="sub-divider" />
        <label class="check-toggle-row">
          <input type="checkbox" data-k="eccentric" ${d.eccentric ? 'checked' : ''} />
          <span>${state.lang === 'zh' ? '柱身偏心（柱不位於基礎中心）' : 'Column Not at Center (Eccentric Offset)'}</span>
        </label>
        ${d.eccentric ? `
          <div class="grid-2">
            <div class="field"><label>Offset ex (mm, +R/−L)</label><input type="number" data-k="ex_col_mm" value="${d.ex_col_mm}" step="25"/></div>
            <div class="field"><label>Offset ey (mm, +T/−B)</label><input type="number" data-k="ey_col_mm" value="${d.ey_col_mm}" step="25"/></div>
          </div>
          <div class="mini-note">Offset from footing center. Max ±${Math.round(Math.max(0, (d.Lx_m * 1000 - d.cx) / 2))} mm (X), ±${Math.round(Math.max(0, (d.Ly_m * 1000 - d.cy) / 2))} mm (Y).</div>
        ` : ''}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">${t('secLoads')}</div>
        <div class="grid-3">
          <div class="field"><label>N_SLS (kN)</label><input type="number" data-k="Nsls_kN" value="${d.Nsls_kN}" step="50"/></div>
          <div class="field"><label>Mx_SLS</label><input type="number" data-k="Mxsls_kNm" value="${d.Mxsls_kNm}" step="10"/></div>
          <div class="field"><label>My_SLS</label><input type="number" data-k="Mysls_kNm" value="${d.Mysls_kNm}" step="10"/></div>
        </div>
        <div class="mini-note">CoP 1987 uses Working Loads (SLS) for bearing, flexure, one-way shear &amp; h/2 punching.</div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Bottom Footing Rebar Mesh</div>
        <div class="grid-2">
          <div class="field"><label>X-Dir Bar Ø</label><select data-k="diaX">${selectOptions([12,16,20,25,32], d.diaX, pre)}</select></div>
          <div class="field"><label>Spacing X (mm)</label><input type="number" data-k="spacingX" value="${d.spacingX}" step="25"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Y-Dir Bar Ø</label><select data-k="diaY">${selectOptions([12,16,20,25,32], d.diaY, pre)}</select></div>
          <div class="field"><label>Spacing Y (mm)</label><input type="number" data-k="spacingY" value="${d.spacingY}" step="25"/></div>
        </div>
      </div>
    `;
  } else {
    formHtml = `
      <div class="input-group-card">
        <div class="input-group-title">${t('secMaterial')}</div>
        <div class="grid-2">
          <div class="field"><label>${t('labelGrade')}</label><select data-k="fcu">${selectOptions(CONCRETE_GRADES, d.fcu, 'C')}</select></div>
          <div class="field"><label>${t('labelProjectRef')}</label><input type="text" data-k="ref" value="${d.ref}"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Steel Grade</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
        ${windToggleHtml(d)}
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Stair Flight &amp; Landing Geometry</div>
        <div class="field">
          <label>Support Condition (Table 3.3 L/hw)</label>
          <select data-k="support">
            <option value="simple" ${d.support === 'simple' ? 'selected' : ''}>Simply Supported (M = Mss, L/hw ≤ 30)</option>
            <option value="continuous" ${d.support === 'continuous' ? 'selected' : ''}>Continuous Flight (0.8·Mss, L/hw ≤ 35)</option>
          </select>
        </div>
        <div class="grid-3">
          <div class="field"><label>Waist hw</label><input type="number" data-k="hw" value="${d.hw}" step="25"/></div>
          <div class="field"><label>Riser R</label><input type="number" data-k="riser" value="${d.riser}" step="5"/></div>
          <div class="field"><label>Going G</label><input type="number" data-k="going" value="${d.going}" step="10"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>Treads (n)</label><input type="number" data-k="nTreads" value="${d.nTreads}" min="2" max="24"/></div>
          <div class="field"><label>Land 1 (m)</label><input type="number" data-k="Lland1_m" value="${d.Lland1_m}" step="0.1"/></div>
          <div class="field"><label>Land 2 (m)</label><input type="number" data-k="Lland2_m" value="${d.Lland2_m}" step="0.1"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Finishes &amp; Imposed Load (SLS)</div>
        <div class="grid-2">
          <div class="field"><label>Finishes (kPa)</label><input type="number" data-k="finishes_kPa" value="${d.finishes_kPa}" step="0.2"/></div>
          <div class="field"><label>Live Qk (kPa)</label><input type="number" data-k="qk_kPa" value="${d.qk_kPa}" step="0.5"/></div>
        </div>
        <div class="mini-note">Working Load w = 1.0·Gk + 1.0·Qk (γc = 24.0 kN/m³, SLS Unfactored)</div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Waist Slab Reinforcement</div>
        <div class="grid-2">
          <div class="field"><label>Midspan Bot Ø</label><select data-k="diaMain">${selectOptions([10,12,16,20,25], d.diaMain, pre)}</select></div>
          <div class="field"><label>Bot Spacing (mm)</label><input type="number" data-k="spacingMain" value="${d.spacingMain}" step="25"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Support Top Ø</label><select data-k="diaTop">${selectOptions([10,12,16,20,25], d.diaTop, pre)}</select></div>
          <div class="field"><label>Top Spacing (mm)</label><input type="number" data-k="spacingTop" value="${d.spacingTop}" step="25"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Dist. Bar Ø</label><select data-k="diaDist">${selectOptions([10,12,16], d.diaDist, pre)}</select></div>
          <div class="field"><label>Dist. Spacing (mm)</label><input type="number" data-k="spacingDist" value="${d.spacingDist}" step="25"/></div>
        </div>
      </div>
    `;
  }

  $('sidebarPanel').innerHTML = `
    <div class="input-group-card">
      <div class="input-group-title">${t('secPresets')}</div>
      <div class="preset-grid">${presetBtns}</div>
    </div>
    ${formHtml}
  `;

  $('sidebarPanel').querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.pidx, 10);
      state[mod] = { ...PRESETS[mod][idx].data };
      renderSidebar();
      recalculateAndRender();
    });
  });

  $('sidebarPanel').querySelectorAll('[data-k]').forEach(el => {
    const key = el.dataset.k;
    const evt = (el.tagName === 'SELECT' || el.type === 'checkbox') ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (el.type === 'checkbox') {
        state[mod][key] = el.checked;
      } else if (el.type === 'number' || (el.tagName === 'SELECT' && !isNaN(Number(el.value)))) {
        const val = parseFloat(el.value);
        if (Number.isFinite(val)) state[mod][key] = val;
      } else {
        state[mod][key] = el.value;
      }
      if (key === 'beamType' || key === 'slabType' || key === 'eccentric' || key === 'fy' || key === 'fyv') renderSidebar();
      recalculateAndRender();
    });
  });
}

// ==================== MAIN CALCULATION & RENDERING ====================
function recalculateAndRender() {
  const mod = state.activeModule;
  const d = state[mod];
  const now = getLocalDateStr();
  $('printMeta').innerHTML = `Ref: <strong>${d.ref || mod.toUpperCase()}</strong><br/>Date: ${now}`;

  if (mod === 'beam') renderBeamResults(d, checkBeamCoP1987(d));
  else if (mod === 'slab') renderSlabResults(d, checkSlabCoP1987(d));
  else if (mod === 'column') renderColumnResults(d, checkColumnCoP1987(d));
  else if (mod === 'wall') renderWallResults(d, checkWallCoP1987(d));
  else if (mod === 'punching') renderPunchingResults(d, checkPunchingCoP1987(d));
  else if (mod === 'footing') renderFootingResults(d, checkFootingCoP1987(d));
  else renderStairResults(d, checkStairCoP1987(d));
}

function renderBanner(title, res, kpis) {
  const pass = res.summary.pass;
  const uCls = urClass(res.summary.maxUR);
  $('statusBannerWrap').innerHTML = `
    <div class="status-banner ${pass ? '' : 'fail'}">
      <div class="status-left">
        <div class="status-pill">${pass ? t('statusPass') : t('statusFail')}</div>
        <div>
          <div class="status-title">${title}</div>
          <div class="status-sub">${t('governingCheck')}: <strong class="mono">${res.summary.governingCheck}</strong></div>
        </div>
      </div>
      <div class="kpi-strip">
        <div class="kpi-item">
          <div class="kpi-label">${t('maxRatio')}</div>
          <div class="kpi-val ${uCls}">${res.summary.maxUR > 9.9 ? '>999%' : (res.summary.maxUR * 100).toFixed(1) + '%'}</div>
        </div>
        ${kpis.map(([lbl, val]) => `
          <div class="kpi-item">
            <div class="kpi-label">${lbl}</div>
            <div class="kpi-val">${val}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function formulaBlockHtml(steps) {
  if (!steps || !steps.length) return '';
  return `
    <div class="formula-list">
      ${steps.map(s => `
        <div class="formula-step">
          <div class="formula-label">${s.label}</div>
          <div class="formula-eq">${s.formula}</div>
          <div class="formula-sub">= ${s.sub}</div>
        </div>
      `).join('')}
    </div>
  `;
}

// -------------------- BEAM VIEW (SLS WORKING STRESS) --------------------
function renderBeamResults(d, res) {
  const g = res.geometry, m = res.material, fl = res.flexure, sh = res.shear, tor = res.torsion, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy), preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — ${g.bw}×${g.h}${g.beamType === 'flanged' ? ` (bf=${g.bf})` : ''} C${d.fcu} [SLS]`,
    res,
    [['pcb / pst', `${m.pcb} / ${m.pst} MPa`], ['Bot Steel', `${d.nBot}${pre}${d.diaBot}`], ['Links', `${d.linkLegs}L-${preL}${d.linkDia}@${d.linkSpacing}`]]
  );

  const summaryBoxes = [
    ['Permissible pcb / pv', `${m.pcb} / ${m.pv}`, 'MPa'],
    ['Steel pst / psv', `${m.pst} / ${m.psv}`, 'MPa'],
    ['Mr,c (0.25·pcb·bd²)', fl.Mrc_kNm, 'kNm'],
    ['Lever Arm la', fl.la, `mm (${fl.zOverD}d)`],
    ['Ast,req / prov', `${fl.AsDesignReq} / ${fl.AsProv}`, 'mm²'],
    ['Asc,req / prov', `${fl.AsPrimeReq} / ${fl.AsPrimeProv}`, 'mm²'],
    ['Shear v / pv (4pv)', `${sh.v} / ${sh.pv}`, `(${sh.vMax})`],
    ['Torsion vt / pt', tor.active ? `${tor.vt} / ${tor.vtMin}` : `0 / ${tor.vtMin}`, 'MPa'],
    ['L/h Actual / Allow', `${df.actualSpanDepth} / ${df.allowSpanDepth}`, 'Tbl 3.3']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">C${d.fcu} / ${pre}${d.fy} (SLS)</span></div>
      ${renderBeamSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Tbl 3.1–3.3</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Permissible Stresses</strong></td><td>C${d.fcu} (pcb=${m.pcb}, pv=${m.pv}), ${pre}${d.fy} (pst=${m.pst}, psc=${m.psc}), ${preL}${d.fyv} (psv=${m.psv})${d.windCase ? ' [+25% Wind]' : ''}</td></tr>
          <tr><td><strong>Working Actions (SLS Unfactored)</strong></td><td>M = ${d.M_kNm} kNm, Q = ${d.V_kN} kN, T = ${d.T_kNm || 0} kNm</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Bot: ${d.nBot}${pre}${d.diaBot} (${fl.AsProv} mm²), Top: ${d.nTop}${pre}${d.diaTop} (${fl.AsPrimeProv} mm²), Links: ${d.linkLegs}L-${preL}${d.linkDia}@${d.linkSpacing}</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Working-Load Flexure (Load-Factor Method)</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.3, Tables 3.1–3.2 (Mr,c = 0.25·pcb·b·d², Elastic m = 15 Q = ${m.Q_elas})</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>Flexural Factor K = M / (pcb·b·d²)</td><td>${fl.K} (Limit ≤ 0.25 singly; Mr,c = ${fl.Mrc_kNm} kNm)</td></tr>
        <tr><td>Lever Arm la / Depth dn</td><td>${fl.la} mm (${fl.zOverD}d) / ${fl.x} mm</td></tr>
        <tr><td>Tension Steel Ast,req / As,min / As,prov</td><td>${fl.AsReq} / ${fl.AsMin} / <strong>${fl.AsProv} mm²</strong></td></tr>
        <tr><td>Comp. Steel Asc,req / As',prov</td><td>${fl.AsPrimeReq} / <strong>${fl.AsPrimeProv} mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
      <div class="calc-note">${fl.mode}. Suggested: <strong>${fl.suggestedBot}</strong> (bot), <strong>${fl.suggestedTop}</strong> (top).</div>
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Working Shear &amp; Links (Cl. 3.2.7)</h3><div class="check-clause">HK CoP 1987 Cl. 3.2.7 &amp; Table 3.1 (0.5·pv = ${sh.halfPv}, pv = ${sh.pv}, 3.5·pv = ${sh.vMax} MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Working Shear Stress v = V / (bw·d₁)</td><td>${sh.v} N/mm² (pv = ${sh.pv}, 3.5·pv = ${sh.vMax})</td></tr>
        <tr><td>Links Asv/sv Required / Provided (Nom. ${(sh.nomLinkRatio * 100).toFixed(2)}%)</td><td>${sh.AsvSvReq} / <strong>${sh.AsvSvProv} mm²/mm</strong> (sv = ${sh.linkSpacing}/${sh.maxLinkSpacing} mm)</td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
      <div class="calc-note">${sh.regime}</div>
    </div>

    <div class="check-card full-span ${tor.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Working Torsion &amp; Combined Shear-Torsion</h3><div class="check-clause">HK CoP 1987 Cl. 3.28 &amp; Table 3.1 (pt = ${tor.vtMin}, v + vt ≤ 3.5·pv = ${tor.vtu} MPa)</div></div>${tor.active ? badgeHtml(tor.pass) : `<span class="badge badge-info">N/A</span>`}</div>
      ${tor.active ? urBarHtml(tor.ur) : ''}
      <table class="calc-table">
        <tr><td>Torsional Stress vt / Threshold pt (Table 3.1)</td><td>${tor.vt} / ${tor.vtMin} N/mm² (Cage x₁×y₁ = ${tor.x1}×${tor.y1} mm)</td></tr>
        <tr><td>Combined Stress (v + vt) vs Ceiling 3.5·pv</td><td>${tor.vComb} / ${tor.vtu} N/mm²${tor.y1 < 550 ? ` (Small-sec lim = ${tor.smallSectionLim} MPa)` : ''}</td></tr>
        <tr><td>Torsion Links (Asv/sv)_T / Combined Req / Prov</td><td>${tor.AsvSvTorsReq} / <strong>${tor.AsvSvCombReq}</strong> / ${sh.AsvSvProv} mm²/mm (sv ≤ ${tor.maxTorsLinkSpacing} mm)</td></tr>
        <tr><td>Longitudinal Torsion Steel As,tors / Total Req vs Prov</td><td>${tor.AsTorsReq} mm² / <strong>${tor.AsLongTotalReq}</strong> vs ${tor.AsLongTotalProv} mm²</td></tr>
      </table>
      ${formulaBlockHtml(fs.torsion)}
      <div class="calc-note">${tor.regime}</div>
    </div>

    <div class="check-card full-span ${df.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Deflection Control (Span / Overall Depth L/h)</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.9 &amp; Table 3.3 (Basic ${df.basicSpanDepth} × ${df.cl319Factor.toFixed(2)} = ${df.allowSpanDepth})</div></div>${badgeHtml(df.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Actual L / h vs Cl. 3.1.9 Adjusted Limit</td><td><strong>${df.actualSpanDepth}</strong> vs <strong>${df.allowSpanDepth}</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>5. Bar Spacing &amp; Bond Anchorage Length</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.4 &amp; Table 3.1 (pba,eff = ${dt.pbaEff} MPa)</div></div>${badgeHtml(dt.pass)}</div>
      <table class="calc-table">
        <tr><td>Single-Layer Clear Spacing vs Limits</td><td>${dt.clearSpacing} mm (Min ≥ ${dt.minClearSpacing}, Max ≤ ${dt.maxCrackSpacing} mm)</td></tr>
        <tr><td>Tension Anchorage Length lbd (${pre}${d.diaBot})</td><td><strong>${dt.lbdBot_mm} mm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
    </div>
  `;
}

// -------------------- SLAB VIEW (SLS WORKING STRESS) --------------------
function renderSlabResults(d, res) {
  const g = res.geometry, m = res.material, ld = res.loading, fx = res.flexure.x, fyRes = res.flexure.y, sh = res.shear, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — h=${g.h}mm (${g.slabType === 'two_way' ? 'Two-Way' : 'One-Way'}) C${d.fcu} [SLS]`,
    res,
    [['Working w', `${ld.n_kPa} kPa`], ['Short X', `${pre}${d.diaX}-${d.spacingX}`], ['Long Y', `${pre}${d.diaY}-${d.spacingY}`]]
  );

  const summaryBoxes = [
    ['Permissible pcb / pv', `${m.pcb} / ${m.pv}`, 'MPa'],
    ['Steel pst', m.pst, 'MPa'],
    ['Working UDL w (SLS)', ld.n_kPa, 'kN/m²'],
    ['Msx (+ / −)', `${ld.MsxPos} / ${ld.MsxNeg}`, 'kNm/m'],
    ['Msy (+ / −)', `${ld.MsyPos} / ${ld.MsyNeg}`, 'kNm/m'],
    ['Edge Shear Vx', ld.Vx_kN_m, 'kN/m'],
    ['Suggested X', fx.suggested, ''],
    ['Suggested Y', fyRes.suggested, ''],
    ['lx/h Actual / Allow', `${df.actualSpanDepth} / ${df.allowSpanDepth}`, 'Tbl 3.3']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">h = ${g.h} mm (SLS)</span></div>
      ${renderSlabSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Tbl 3.1–3.3</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Permissible</strong></td><td>C${d.fcu} (pcb=${m.pcb}, pv=${m.pv}), ${pre}${d.fy} (pst=${m.pst}), cover=${d.cover}mm</td></tr>
          <tr><td><strong>Working Load (SLS)</strong></td><td>Gk = ${d.gk_kPa} kPa + Qk = ${d.qk_kPa} kPa → w = ${ld.n_kPa} kPa (unfactored)</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Short X: ${pre}${d.diaX}-${d.spacingX} (${fx.AsProv} mm²/m), Long Y: ${pre}${d.diaY}-${d.spacingY} (${fyRes.AsProv} mm²/m)</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fx.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Short-Span Flexure (X-Direction — SLS Load-Factor)</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.3 (βsx+=${ld.betaSxPos}, βsx−=${ld.betaSxNeg})</div></div>${badgeHtml(fx.pass)}</div>
      ${urBarHtml(fx.ur)}
      <table class="calc-table">
        <tr><td>Governing Working Moment Msx</td><td>${fx.Mgov} kNm/m (K = ${fx.K} ≤ 0.25, la = ${fx.z} mm)</td></tr>
        <tr><td>Ast,req / As,min / As,prov</td><td>${fx.AsReq} / ${res.flexure.AsMin} / <strong>${fx.AsProv} mm²/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexureX)}
    </div>

    <div class="check-card full-span ${fyRes.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Long-Span / Distribution Steel (Y-Direction)</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.3 (βsy+=${ld.betaSyPos}, βsy−=${ld.betaSyNeg})</div></div>${badgeHtml(fyRes.pass)}</div>
      ${urBarHtml(fyRes.ur)}
      <table class="calc-table">
        <tr><td>Governing Working Moment Msy</td><td>${fyRes.Mgov} kNm/m (dy = ${g.dy} mm, la = ${fyRes.z} mm)</td></tr>
        <tr><td>Ast,req / As,min / As,prov</td><td>${fyRes.AsReq} / ${res.flexure.AsMin} / <strong>${fyRes.AsProv} mm²/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexureY)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Working Slab Shear (No Links)</h3><div class="check-clause">HK CoP 1987 Table 3.1 (pv = ${sh.pv} MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Working Shear Stress v = Vx / (1000·la)</td><td>${sh.v} vs <strong>pv = ${sh.pv} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${df.pass && dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Deflection Control (Table 3.3 lx/h) &amp; Bar Spacing</h3><div class="check-clause">HK CoP 1987 Table 3.3 (1W: 30/35/12 ; 2W: 35/40)</div></div>${badgeHtml(df.pass && dt.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Actual lx/h vs Table 3.3 Limit</td><td><strong>${df.actualSpanDepth}</strong> vs <strong>${df.allowSpanDepth}</strong></td></tr>
        <tr><td>Spacing X / Y vs Max Limits</td><td>${dt.spacingX}/${dt.maxSpacingMain} mm &amp; ${dt.spacingY}/${dt.maxSpacingSec} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
    </div>
  `;
}

// -------------------- COLUMN VIEW (SLS WORKING STRESS + TABLE 3.9 Cr) --------------------
function renderColumnResults(d, res) {
  const g = res.geometry, m = res.material, sl = res.slenderness, bx = res.biaxial, sh = res.shear, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy), preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — ${g.b}×${g.h} C${d.fcu} (${sl.isSlender ? `Long Cr=${sl.Cr}` : 'Short Cr=1.0'}) [SLS]`,
    res,
    [['Main Steel', `${res.rebar.totalBars}${pre}${d.barDia} (${res.rebar.rhoPct}%)`], ['P_allow (Cr·P0)', `${Math.round(bx.Ncap_kN)} kN`], ['Table 3.9 Cr', `${sl.Cr}`]]
  );

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">${res.rebar.totalBars}${pre}${d.barDia} (ρ=${res.rebar.rhoPct}%)</span></div>
      ${renderColumnSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('nmChartTitle')}</h2><span class="clause-tag">${bx.biaxialAxis} (Cr=${sl.Cr})</span></div>
      ${renderNMChartSVG(bx.activeEnv, bx.N_kN, bx.Meq_kNm, bx.biaxialAxis, bx.pass)}
      <div class="print-only-block" style="margin-top:8px;">
        <table class="calc-table">
          <tr><td><strong>Permissible Stresses</strong></td><td>C${d.fcu} (pcc=${m.pcc}, pv=${m.pv}), ${pre}${d.fy} (pst=${m.pst}, psc=${m.psc}), ${preL}${d.fyv} (psv=${m.psv})</td></tr>
          <tr><td><strong>Working Actions (SLS)</strong></td><td>P = ${d.N_kN} kN, Mx = ${d.Mx_kNm} kNm, My = ${d.My_kNm} kNm, Vx = ${d.Vx_kN} kN</td></tr>
          <tr><td><strong>Reinforcement</strong></td><td>${res.rebar.totalBars}${pre}${d.barDia} (${res.rebar.Asc} mm², ρ=${res.rebar.rhoPct}%), Links: ${preL}${d.linkDia}@${d.linkSpacing} mm</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Slenderness &amp; Table 3.9 Long Column Reduction Coefficient Cr</h3><div class="check-clause">HK CoP 1987 Cl. 3.3 &amp; Table 3.9 (le/h ≤ 15 → Cr = 1.0)</div></div><span class="badge ${sl.isSlender ? 'badge-warn' : 'badge-info'}">Cr = ${sl.Cr}</span></div>
      <table class="calc-table">
        <tr><td>Slenderness lex/h &amp; ley/b (max λ = ${sl.slendMax})</td><td>${sl.slendX} &amp; ${sl.slendY} → <strong>Cr = ${sl.Cr}</strong></td></tr>
        <tr><td>Short P0 vs Reduced Permissible Load P_allow = Cr·P0</td><td>${bx.Nuz_kN} kN → <strong>${bx.Ncap_kN} kN</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.slenderness)}
    </div>

    <div class="check-card full-span ${bx.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Working-Load Biaxial N–M Interaction (SLS)</h3><div class="check-clause">HK CoP 1987 Cl. 3.3 — Concrete pcc = ${m.pcc}, Steel [-${m.pst}, +${m.psc}] MPa</div></div>${badgeHtml(bx.pass)}</div>
      ${urBarHtml(bx.ur)}
      <table class="calc-table">
        <tr><td>Working Axial P vs Reduced Capacity P_allow</td><td>${bx.N_kN} / <strong>${bx.Ncap_kN} kN</strong></td></tr>
        <tr><td>Design Moments Mdes,x / Mdes,y vs Allowable Mcap,x / Mcap,y</td><td>${sl.MdesX}/${bx.McapX_allow} &amp; ${sl.MdesY}/${bx.McapY_allow} kNm</td></tr>
      </table>
      ${formulaBlockHtml(fs.biaxial)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Column Working Shear Check</h3><div class="check-clause">HK CoP 1987 Table 3.1 (pv = ${sh.pv}, 3.5·pv = ${sh.vMax} MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Working Shear Stress v vs pv / 3.5·pv</td><td>${sh.v} vs ${sh.pv} / ${sh.vMax} N/mm²</td></tr>
        <tr><td>Links Asv/sv Required / Provided</td><td>${sh.AsvSvReq} / ${sh.AsvSvProv} mm²/mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Column Detailing Limits (0.8%–6.0%)</h3><div class="check-clause">HK CoP 1987 Detailing &amp; Table 3.9 (λ &lt; 57)</div></div>${badgeHtml(dt.pass)}</div>
      <table class="calc-table">
        <tr><td>Longitudinal Steel Ratio ρ (0.8% – 6.0%)</td><td><strong>${res.rebar.rhoPct}%</strong> (Asc = ${res.rebar.Asc} mm²)</td></tr>
        <tr><td>Link Diameter &amp; Spacing vs Limits</td><td>${preL}${d.linkDia}@${d.linkSpacing} mm (≥${preL}${dt.minLinkDia}, ≤${dt.maxLinkSp} mm)</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
      ${dt.issues.length ? `<div class="calc-note fail">${dt.issues.join(' • ')}</div>` : `<div class="calc-note">Satisfies HK CoP Concrete 1987 column detailing requirements.</div>`}
    </div>
  `;
}

// -------------------- WALL VIEW (SLS WORKING STRESS + TABLE 3.9 Cr) --------------------
function renderWallResults(d, res) {
  const g = res.geometry, m = res.material, sl = res.slenderness, ip = res.inPlane, op = res.outOfPlane, sh = res.shear, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — ${g.hw}×${g.Lw} C${d.fcu} (Cr=${sl.Cr}) [SLS]`,
    res,
    [['Vert Steel', `2L-${pre}${d.vertDia}-${d.vertSpacing} (${res.rebar.rhoVertPct}%)`], ['Horiz Steel', `2L-${pre}${d.horizDia}-${d.horizSpacing} (${res.rebar.rhoHorizPct}%)`], ['Table 3.9 Cr', `${sl.Cr} (λ=${sl.slenderness})`]]
  );

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')} (Plan)</h2><span class="clause-tag">hw=${g.hw} × Lw=${g.Lw}</span></div>
      ${renderWallSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">In-Plane ${t('nmChartTitle')}</h2><span class="clause-tag">SLS Working Envelope</span></div>
      ${renderNMChartSVG(ip.envIn, ip.N_kN, ip.Min_kNm, 'In-Plane M', ip.pass)}
      <div class="print-only-block" style="margin-top:8px;">
        <table class="calc-table">
          <tr><td><strong>Permissible Stresses</strong></td><td>C${d.fcu} (pcc=${m.pcc}, pv=${m.pv}), ${pre}${d.fy} (pst=${m.pst}, psc=${m.psc})</td></tr>
          <tr><td><strong>Working Actions (SLS)</strong></td><td>P = ${d.N_kN} kN, M_in = ${d.Min_kNm} kNm, M_out = ${d.Mout_kNm_m} kNm/m, V = ${d.V_kN} kN</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${ip.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. In-Plane Working Axial &amp; Bending (SLS)</h3><div class="check-clause">HK CoP 1987 Cl. 3.4 — Concrete pcc = ${m.pcc}, Steel [-${m.pst}, +${m.psc}] MPa</div></div>${badgeHtml(ip.pass)}</div>
      ${urBarHtml(ip.ur)}
      <table class="calc-table">
        <tr><td>Working Axial P / In-Plane M_in</td><td>${ip.N_kN} kN / ${ip.Min_kNm} kNm (P0 = ${ip.Nuz_kN} kN)</td></tr>
        <tr><td>Allowable In-Plane Working Moment M_allow,in(P)</td><td><strong>${ip.McapIn_kNm} kNm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.inPlane)}
    </div>

    <div class="check-card full-span ${op.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Out-of-Plane Axial &amp; Bending (Table 3.9 Cr = ${sl.Cr})</h3><div class="check-clause">HK CoP 1987 Cl. 3.4 &amp; Table 3.9</div></div>${badgeHtml(op.pass)}</div>
      ${urBarHtml(op.ur)}
      <table class="calc-table">
        <tr><td>Working Axial nw vs Reduced Allowable Cr·P0,1m</td><td>${op.Nw_kN_m} / <strong>${op.nwSimpleCap_kN_m} kN/m</strong></td></tr>
        <tr><td>Working M_des,out vs Reduced M_allow,out</td><td>${op.MdesOut_kNm_m} / <strong>${op.McapOut_kNm_m} kNm/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.outOfPlane)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. In-Plane Working Horizontal Shear</h3><div class="check-clause">HK CoP 1987 Table 3.1 (pv = ${sh.pv}, 3.5·pv = ${sh.vMax} MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Working Shear Stress v vs pv / 3.5·pv</td><td>${sh.v} vs ${sh.pv} / ${sh.vMax} N/mm²</td></tr>
        <tr><td>Horizontal Steel Ash/sh Req / Prov</td><td>${sh.AshSvReq} / <strong>${sh.AshSvProv} mm²/mm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Wall Detailing &amp; Slenderness Limits</h3><div class="check-clause">HK CoP 1987 Wall Detailing</div></div>${badgeHtml(dt.pass, dt.needsLinks)}</div>
      <table class="calc-table">
        <tr><td>Vertical ρv (0.40–4.00%) / Horizontal ρh (≥ ${dt.minHorizPct}%)</td><td><strong>${res.rebar.rhoVertPct}%</strong> / <strong>${res.rebar.rhoHorizPct}%</strong></td></tr>
        <tr><td>Slenderness le/hw (≤ ${sl.maxSlendLimit}) &amp; Spacing (≤ ${dt.maxBarSp} mm)</td><td>${sl.slenderness} · V@${d.vertSpacing} / H@${d.horizSpacing} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
      ${dt.issues.length ? `<div class="calc-note fail">${dt.issues.join(' • ')}</div>` : `<div class="calc-note">Satisfies HK CoP 1987 wall detailing limits.</div>`}
    </div>
  `;
}

// -------------------- PUNCHING SHEAR VIEW (CL. 3.7.6 h/2, SLS) --------------------
function renderPunchingResults(d, res) {
  const g = res.geometry, f = res.forces, fa = res.face, p1 = res.perimeter1, fs = res.formulaSheets;
  const preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — Slab h=${g.h}mm, ${g.colLocation} ${g.colShape === 'circular' ? `Ø${g.cx}` : `${g.cx}×${g.cy}`} C${d.fcu} [SLS]`,
    res,
    [['Veff (SLS)', `${f.Veff_kN} kN (β=${f.beta})`], ['v1 / pv (h/2)', `${p1.v1} / ${p1.pv} MPa`], ['Link Rings', p1.needsLinks ? `${p1.totalReinforcedPerimeters} rings` : 'None Req.']]
  );

  const summaryBoxes = [
    ['Eff. Depth d / la', `${g.d} / ${g.la}`, 'mm'],
    ['Face Perim u0', g.u0, 'mm'],
    ['Crit. Perim u1 (h/2)', g.u1, 'mm'],
    ['Face Shear v0', fa.v0, `MPa (≤${fa.vMax})`],
    ['Crit. Shear v1', p1.v1, `MPa (pv=${p1.pv})`],
    ['2·pv Limit', p1.twoVc, 'MPa'],
    ['ΣAsv Req / Prov', `${p1.AsvReq1} / ${p1.AsvProvPerPerim}`, 'mm²/ring'],
    ['Reinforced Rings', p1.totalReinforcedPerimeters, p1.needsLinks ? '@ 0.5h' : 'Not Req.'],
    ['Avg Top Steel ρ', `${g.rhoAvg}%`, '']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Punching Perimeters (h/2 Plan)</h2><span class="clause-tag">Cl. 3.7.6</span></div>
      ${renderPunchingSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.7.6</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  const outerRows = p1.outerPerimeters.length
    ? p1.outerPerimeters.map(o => `<tr><td>Outer Ring +${o.step} (${o.distFromFace_d}h, u=${o.u_mm}mm)</td><td>v = ${o.v} MPa → <strong>${o.needsReinf ? 'Links Req.' : 'OK (≤ pv)'}</strong></td></tr>`).join('')
    : `<tr><td>Outer Perimeters</td><td>No outer shear link rings required.</td></tr>`;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fa.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Column Face Working Shear (v0 ≤ 3.5·pv)</h3><div class="check-clause">HK CoP 1987 Cl. 3.7.6 &amp; Table 3.1 (3.5·pv = ${fa.vMax} MPa)</div></div>${badgeHtml(fa.pass)}</div>
      ${urBarHtml(fa.ur)}
      <table class="calc-table">
        <tr><td>Effective Working Load Veff = β · V</td><td>${f.beta} × ${f.V_kN} = <strong>${f.Veff_kN} kN</strong></td></tr>
        <tr><td>Face Perimeter u0 &amp; Stress v0 = Veff/(u0·d₁) vs 3.5·pv</td><td>u0 = ${g.u0} mm → ${fa.v0} vs <strong>${fa.vMax} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.face)}
    </div>

    <div class="check-card full-span ${p1.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Critical Perimeter u1 (at h/2) &amp; Punching Links</h3><div class="check-clause">HK CoP 1987 Cl. 3.7.6 (Unreinf. 0.8·pv = ${p1.pvUnreinf}, Max 3.5·pv = ${p1.vMax} MPa)</div></div>${badgeHtml(p1.pass)}</div>
      ${urBarHtml(p1.ur)}
      <table class="calc-table">
        <tr><td>Critical Stress v1 = Veff/(u1·d₁) vs 0.8·pv / 3.5·pv</td><td>${p1.v1} vs ${p1.pvUnreinf} / ${p1.vMax} N/mm²</td></tr>
        <tr><td>Links ΣAsv Required / Provided (${d.linksPerPerim}-${preL}${d.linkDia})</td><td>${p1.AsvReq1} / <strong>${p1.AsvProvPerPerim} mm²/ring</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.perimeter1)}
      <div class="calc-note ${p1.exceeds2vc || p1.thinSlabWarn ? 'fail' : ''}">${p1.linkFormula}</div>
    </div>

    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Successive Outer Control Perimeters (0.5h Steps)</h3><div class="check-clause">Cl. 3.7.6 — Outer rings until v ≤ 0.8·pv</div></div><span class="badge badge-info">${p1.totalReinforcedPerimeters} Rings</span></div>
      <table class="calc-table">${outerRows}</table>
    </div>
  `;
}

// -------------------- PAD FOOTING VIEW (100% SLS WORKING LOADS) --------------------
function renderFootingResults(d, res) {
  const g = res.geometry, m = res.material, br = res.bearing, fl = res.flexure, ow = res.oneWayShear, pn = res.punching, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — ${g.Lx_m}m × ${g.Ly_m}m × ${g.h}mm C${d.fcu}${g.eccentric ? ` (Eccentric ex=${g.ex_mm}mm)` : ' (Concentric)'} [SLS]`,
    res,
    [['qmax (SLS)', `${br.qMax_sls}/${br.qAllow_kPa} kPa`], ['Mesh X/Y', `${pre}${d.diaX}-${d.spacingX} / ${pre}${d.diaY}-${d.spacingY}`], ['Punch v1/pv', `${pn.v1}/${pn.pv} MPa`]]
  );

  const summaryBoxes = [
    ['Permissible pcb / pv', `${m.pcb} / ${m.pv}`, 'MPa'],
    ['Steel pst', m.pst, 'MPa'],
    ['Self-Weight + Soil', g.Wself_kN, 'kN'],
    ['SLS qmax / qmin', `${br.qMax_sls} / ${br.qMin_sls}`, 'kPa'],
    ['Kern Ratio (≤1.0)', br.kernRatio, br.hasUplift ? 'UPLIFT' : 'OK'],
    ['Projections aX (L/R)', `${g.aX_left} / ${g.aX_right}`, 'm'],
    ['Face Mx / My (SLS)', `${fl.MxFace} / ${fl.MyFace}`, 'kNm/m'],
    ['Punch u1 (h/2)', pn.u1, 'mm'],
    ['Anchorage lbd (X/Y)', `${dt.lbdX_mm} / ${dt.lbdY_mm}`, 'mm']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Footing Elevation, Pressure &amp; Plan (h/2)</h2><span class="clause-tag">Cl. 3.5 (SLS)</span></div>
      ${renderFootingSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.5</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Permissible Stresses</strong></td><td>C${d.fcu} (pcb=${m.pcb}, pv=${m.pv}), ${pre}${d.fy} (pst=${m.pst}), q_allow=${d.qAllow_kPa} kPa</td></tr>
          <tr><td><strong>Working Actions (SLS Only)</strong></td><td>N_SLS = ${d.Nsls_kN} kN, Mx_SLS = ${d.Mxsls_kNm} kNm, My_SLS = ${d.Mysls_kNm} kNm</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${br.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. SLS Soil Bearing Pressure, Eccentricity &amp; Uplift</h3><div class="check-clause">γc = 24.0 kN/m³, γs = 19.0 kN/m³ — 4-Corner Pressure &amp; Kern</div></div>${badgeHtml(br.pass)}</div>
      ${urBarHtml(br.ur)}
      <table class="calc-table">
        <tr><td>Maximum Bearing Pressure qmax vs qallow</td><td><strong>${br.qMax_sls} kPa</strong> (≤ ${br.qAllow_kPa} kPa)</td></tr>
        <tr><td>Minimum Corner Pressure qmin (Kern = ${br.kernRatio})</td><td>${br.qMin_sls} kPa (${br.hasUplift ? 'UPLIFT!' : 'Full Compression'})</td></tr>
      </table>
      ${formulaBlockHtml(fs.bearing)}
    </div>

    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Working-Load Flexure at Column Faces (Load-Factor SLS)</h3><div class="check-clause">HK CoP 1987 Cl. 3.5 &amp; Cl. 3.1.3 (Mr,c = 0.25·pcb·b·d², As,min = ${fl.AsMin} mm²/m)</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>X-Dir (${fl.govSideX}): Mx = ${fl.MxFace} kNm/m → As,des / As,prov</td><td>${fl.flexX.AsDesign} / <strong>${fl.flexX.AsProv} mm²/m</strong> (UR=${fl.flexX.ur})</td></tr>
        <tr><td>Y-Dir (${fl.govSideY}): My = ${fl.MyFace} kNm/m → As,des / As,prov</td><td>${fl.flexY.AsDesign} / <strong>${fl.flexY.AsProv} mm²/m</strong> (UR=${fl.flexY.ur})</td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
    </div>

    <div class="check-card full-span ${ow.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Working One-Way Shear at 1.0d from Column Faces</h3><div class="check-clause">HK CoP 1987 Cl. 3.5 &amp; Table 3.1 (pv = ${ow.pv} MPa)</div></div>${badgeHtml(ow.pass)}</div>
      ${urBarHtml(ow.ur)}
      <table class="calc-table">
        <tr><td>X-Dir (${ow.govShearSideX}) &amp; Y-Dir (${ow.govShearSideY}) vs pv</td><td>${ow.v1x} &amp; ${ow.v1y} vs <strong>pv = ${ow.pv} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.oneWayShear)}
    </div>

    <div class="check-card full-span ${pn.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Working Two-Way Punching Shear (Face u0 &amp; Clipped h/2 u1)</h3><div class="check-clause">HK CoP 1987 Cl. 3.5 &amp; Cl. 3.7.6 (v0 ≤ 3.5·pv, v1 ≤ 0.8·pv)</div></div>${badgeHtml(pn.pass)}</div>
      ${urBarHtml(pn.ur)}
      <table class="calc-table">
        <tr><td>Column Face (u0 = ${pn.u0} mm): v0 vs 3.5·pv</td><td>${pn.v0} vs <strong>${pn.vMax} N/mm²</strong></td></tr>
        <tr><td>Clipped h/2 Perimeter (u1 = ${pn.u1} mm): v1 vs pv</td><td>${pn.v1} vs <strong>${pn.pv} N/mm²</strong> (V_p = ${pn.Vpunch_kN} kN)</td></tr>
      </table>
      ${formulaBlockHtml(fs.punching)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>5. Bond Anchorage Length &amp; Bar Spacing</h3><div class="check-clause">HK CoP 1987 Table 3.1 (pba,eff = ${dt.fbu} MPa)</div></div>${badgeHtml(dt.pass, dt.needsHookX || dt.needsHookY)}</div>
      <table class="calc-table">
        <tr><td>Tension Anchorage lbd,x / lbd,y</td><td>${dt.lbdX_mm} / ${dt.lbdY_mm} mm (Avail: ${dt.availAnchX_mm} / ${dt.availAnchY_mm} mm)</td></tr>
        <tr><td>Bar Spacing X / Y vs Max Limit (≤ ${dt.maxSp} mm)</td><td>${d.spacingX} / ${d.spacingY} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
    </div>
  `;
}

// -------------------- STAIRCASE VIEW (SLS WORKING LOADS) --------------------
function renderStairResults(d, res) {
  const g = res.geometry, m = res.material, ld = res.loading, fl = res.flexure, sh = res.shear, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — Waist hw=${g.hw}mm, Leff=${g.Leff_m}m (${g.support === 'continuous' ? 'Continuous' : 'Simple'}) C${d.fcu} [SLS]`,
    res,
    [['Slope θ', `${g.slopeDeg}° (${g.nTreads}T)`], ['Bot / Top', `${pre}${d.diaMain}-${d.spacingMain} / ${pre}${d.diaTop}-${d.spacingTop}`], ['Table 3.3 L/hw', `${df.actualSpanDepth}/${df.allowSpanDepth}`]]
  );

  const summaryBoxes = [
    ['Permissible pcb / pv', `${m.pcb} / ${m.pv}`, 'MPa'],
    ['Steel pst', m.pst, 'MPa'],
    ['Effective Span Leff', g.Leff_m, 'm'],
    ['Working w_fl / w_land', `${ld.nFlight_kPa} / ${ld.nLand_kPa}`, 'kN/m²'],
    ['Reactions R1 / R2', `${ld.R1_kN_m} / ${ld.R2_kN_m}`, 'kN/m'],
    ['Working Mspan / Msup', `${ld.Mdes_kNm_m} / ${ld.Msup_kNm_m}`, 'kNm/m'],
    ['Shear v / pv', `${sh.v} / ${sh.pv}`, 'MPa'],
    ['L/hw Actual / Allow', `${df.actualSpanDepth} / ${df.allowSpanDepth}`, 'Tbl 3.3'],
    ['Anchorage lbd', dt.lbdMain_mm, 'mm']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Staircase Elevation &amp; Rebar Detail</h2><span class="clause-tag">SLS Working Load</span></div>
      ${renderStairSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Tbl 3.1–3.3</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Geometry &amp; Unfactored Working Loads (1.0·Gk + 1.0·Qk)</h3><div class="check-clause">HK CoP 1987 SLS (γc = 24.0 kN/m³)</div></div><span class="badge badge-info">θ = ${g.slopeDeg}°</span></div>
      <table class="calc-table">
        <tr><td>Flight Working Load w_flight / Landing w_land</td><td><strong>${ld.nFlight_kPa}</strong> / <strong>${ld.nLand_kPa} kN/m²</strong></td></tr>
        <tr><td>Working Reactions R1 / R2 &amp; Design Span Moment</td><td>${ld.R1_kN_m} / ${ld.R2_kN_m} kN/m → <strong>M_span = ${ld.Mdes_kNm_m} kNm/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.loading)}
      ${formulaBlockHtml(fs.analysis)}
    </div>

    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Waist Slab Flexure — Load-Factor SLS (Bottom, Top &amp; Dist.)</h3><div class="check-clause">HK CoP 1987 Cl. 3.1.3 (Mr,c = 0.25·pcb·b·d², As,min = ${fl.AsMin} mm²/m)</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>Midspan Bottom (${pre}${d.diaMain}-${d.spacingMain}): As,des / As,prov</td><td>${fl.AsDesignMain} / <strong>${fl.AsProvMain} mm²/m</strong> (UR=${fl.urMain})</td></tr>
        <tr><td>Support Top (${pre}${d.diaTop}-${d.spacingTop}): As,des / As,prov</td><td>${fl.AsDesignTop} / <strong>${fl.AsProvTop} mm²/m</strong> (UR=${fl.urTop})</td></tr>
        <tr><td>Distribution (${pre}${d.diaDist}-${d.spacingDist}): As,min / As,prov</td><td>${fl.AsMin} / <strong>${fl.AsProvDist} mm²/m</strong> (UR=${fl.urDist})</td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Waist Working Shear (v ≤ pv, No Links)</h3><div class="check-clause">HK CoP 1987 Table 3.1 (pv = ${sh.pv} MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Working Shear Stress v vs pv</td><td>${sh.v} vs <strong>${sh.pv} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${df.pass && dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Deflection (Table 3.3 L_eff/hw) &amp; Bond Anchorage</h3><div class="check-clause">HK CoP 1987 Table 3.3 (Basic ${df.basicRatio} × ${df.stairBonus}) &amp; Table 3.1 Bond</div></div>${badgeHtml(df.pass && dt.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Actual L_eff / hw vs Allowable</td><td><strong>${df.actualSpanDepth}</strong> vs <strong>${df.allowSpanDepth}</strong></td></tr>
        <tr><td>Tension Anchorage lbd (Main / Top)</td><td><strong>${dt.lbdMain_mm} mm</strong> / <strong>${dt.lbdTop_mm} mm</strong> (pba,eff = ${dt.fbu} MPa)</td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
      ${formulaBlockHtml(fs.detailing)}
    </div>
  `;
}

init();
