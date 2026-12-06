// HK CoP for the Structural Use of Concrete 1987 (BS 8110:1985)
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

const PRESETS = {
  beam: [
    {
      labelEn: 'Typical Floor Beam (T460/R250)', labelZh: '標準樓面主梁 (T460/R250箍)',
      data: { ref: 'B1 — Typical Floor Beam', beamType: 'rect', fcu: 35, fy: 460, fyv: 250, cover: 35, bw: 350, bf: 1200, hf: 150, h: 650, span_m: 7.0, support: 'continuous', M_kNm: 300, V_kN: 220, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16, linkLegs: 2, linkDia: 10, linkSpacing: 150 }
    },
    {
      labelEn: 'Heavy Transfer Beam (Doubly)', labelZh: '重型轉換梁 (雙筋)',
      data: { ref: 'TB1 — Transfer Beam', beamType: 'rect', fcu: 45, fy: 460, fyv: 460, cover: 40, bw: 500, bf: 1500, hf: 200, h: 1000, span_m: 9.0, support: 'simple', M_kNm: 2450, V_kN: 1150, T_kNm: 0, nBot: 8, diaBot: 32, nTop: 4, diaTop: 32, linkLegs: 4, linkDia: 12, linkSpacing: 125 }
    },
    {
      labelEn: 'Flanged T-Beam', labelZh: 'T 形翼緣梁',
      data: { ref: 'FB1 — Flanged T-Beam', beamType: 'flanged', fcu: 35, fy: 460, fyv: 460, cover: 35, bw: 300, bf: 1500, hf: 160, h: 600, span_m: 8.0, support: 'simple', M_kNm: 380, V_kN: 240, T_kNm: 0, nBot: 4, diaBot: 25, nTop: 2, diaTop: 16, linkLegs: 2, linkDia: 10, linkSpacing: 150 }
    },
    {
      labelEn: 'Edge Beam with Torsion (Cl. 3.4.5.13)', labelZh: '抗扭邊梁 (Cl. 3.4.5.13)',
      data: { ref: 'EB1 — Canopy Edge Beam', beamType: 'rect', fcu: 35, fy: 460, fyv: 460, cover: 35, bw: 400, bf: 1200, hf: 150, h: 700, span_m: 6.5, support: 'continuous', M_kNm: 260, V_kN: 210, T_kNm: 50, nBot: 4, diaBot: 25, nTop: 3, diaTop: 20, linkLegs: 2, linkDia: 12, linkSpacing: 125 }
    }
  ],
  slab: [
    {
      labelEn: 'Two-Way Interior (Tbl 3.15)', labelZh: '雙向內部樓板 (表 3.15)',
      data: { ref: 'S1 — Typical Interior Slab', slabType: 'two_way', edgeCase: 'case1', oneWaySupport: 'continuous', fcu: 30, fy: 460, cover: 25, h: 175, lx_m: 5.2, ly_m: 6.4, gk_kPa: 5.6, qk_kPa: 3.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200 }
    },
    {
      labelEn: 'Two-Way Corner Panel (Case 4)', labelZh: '雙向角板 (Case 4)',
      data: { ref: 'S2 — Corner Slab Panel', slabType: 'two_way', edgeCase: 'case4', oneWaySupport: 'continuous', fcu: 35, fy: 460, cover: 25, h: 200, lx_m: 5.5, ly_m: 6.2, gk_kPa: 6.3, qk_kPa: 4.0, diaX: 12, spacingX: 125, diaY: 12, spacingY: 175 }
    },
    {
      labelEn: 'Cantilever Balcony Slab', labelZh: '懸臂露台樓板',
      data: { ref: 'CS1 — Cantilever Balcony', slabType: 'one_way', edgeCase: 'case1', oneWaySupport: 'cantilever', fcu: 35, fy: 460, cover: 30, h: 200, lx_m: 1.8, ly_m: 5.0, gk_kPa: 6.2, qk_kPa: 4.0, diaX: 12, spacingX: 150, diaY: 10, spacingY: 200 }
    }
  ],
  column: [
    {
      labelEn: 'Typical Braced Column (C40)', labelZh: '標準有支撐柱 (C40)',
      data: { ref: 'C1 — Typical Building Column', fcu: 40, fy: 460, fyv: 250, cover: 40, b: 500, h: 600, l0_m: 4.2, bracing: 'braced', betaX: 0.85, betaY: 0.85, N_kN: 3100, Mx_kNm: 190, My_kNm: 100, Vx_kN: 110, nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 200 }
    },
    {
      labelEn: 'High-Rise C50 Mega Column', labelZh: '高層 C50 重型柱',
      data: { ref: 'C2 — Lower Tower Column', fcu: 50, fy: 460, fyv: 460, cover: 40, b: 700, h: 800, l0_m: 4.8, bracing: 'braced', betaX: 0.80, betaY: 0.80, N_kN: 8600, Mx_kNm: 520, My_kNm: 290, Vx_kN: 240, nX: 5, nY: 5, barDia: 32, linkDia: 12, linkSpacing: 200 }
    },
    {
      labelEn: 'Slender Unbraced Column', labelZh: '無支撐細長柱',
      data: { ref: 'C3 — Atrium Slender Column', fcu: 40, fy: 460, fyv: 460, cover: 40, b: 450, h: 450, l0_m: 6.0, bracing: 'unbraced', betaX: 1.2, betaY: 1.2, N_kN: 1350, Mx_kNm: 110, My_kNm: 55, Vx_kN: 70, nX: 4, nY: 4, barDia: 25, linkDia: 10, linkSpacing: 175 }
    }
  ],
  wall: [
    {
      labelEn: 'Core Shear Wall (C40)', labelZh: '核心筒剪力牆 (C40)',
      data: { ref: 'SW1 — Core Shear Wall', fcu: 40, fy: 460, cover: 35, hw: 300, Lw: 3600, l0_m: 3.8, bracing: 'braced', beta: 0.75, N_kN: 4800, Min_kNm: 4500, Mout_kNm_m: 25, V_kN: 1350, vertDia: 16, vertSpacing: 150, horizDia: 12, horizSpacing: 175 }
    },
    {
      labelEn: 'High-Rise Tower Wall (C50)', labelZh: '高層住宅承重牆 (C50)',
      data: { ref: 'SW2 — Tower Structural Wall', fcu: 50, fy: 460, cover: 35, hw: 400, Lw: 5000, l0_m: 3.5, bracing: 'braced', beta: 0.75, N_kN: 12800, Min_kNm: 14800, Mout_kNm_m: 42, V_kN: 2900, vertDia: 20, vertSpacing: 150, horizDia: 16, horizSpacing: 175 }
    },
    {
      labelEn: 'Slender Basement Wall', labelZh: '細長地庫剪力牆',
      data: { ref: 'BW1 — Deep Basement Wall', fcu: 35, fy: 460, cover: 40, hw: 250, Lw: 4000, l0_m: 5.2, bracing: 'braced', beta: 0.85, N_kN: 2200, Min_kNm: 1100, Mout_kNm_m: 35, V_kN: 600, vertDia: 16, vertSpacing: 150, horizDia: 12, horizSpacing: 200 }
    }
  ],
  punching: [
    {
      labelEn: 'Interior Flat Slab Column', labelZh: '無梁樓板中柱沖切',
      data: { ref: 'PS1 — Interior Column Head', fcu: 35, fyv: 460, cover: 25, h: 275, colLocation: 'interior', colShape: 'rect', cx: 500, cy: 500, V_kN: 750, Mt_kNm: 0, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150, linkDia: 10, linksPerPerim: 16 }
    },
    {
      labelEn: 'Heavy Interior (Links Req.)', labelZh: '重載中柱 (需抗沖切箍筋)',
      data: { ref: 'PS2 — Heavy Podium Slab', fcu: 40, fyv: 460, cover: 30, h: 300, colLocation: 'interior', colShape: 'rect', cx: 600, cy: 600, V_kN: 1450, Mt_kNm: 80, diaX: 20, spacingX: 150, diaY: 20, spacingY: 150, linkDia: 12, linksPerPerim: 20 }
    },
    {
      labelEn: 'Edge Column Flat Slab', labelZh: '無梁樓板邊柱沖切',
      data: { ref: 'PS3 — Edge Column Head', fcu: 35, fyv: 250, cover: 25, h: 275, colLocation: 'edge', colShape: 'rect', cx: 450, cy: 450, V_kN: 450, Mt_kNm: 60, diaX: 16, spacingX: 150, diaY: 16, spacingY: 150, linkDia: 10, linksPerPerim: 16 }
    }
  ],
  footing: [
    {
      labelEn: 'Typical Square Pad Footing', labelZh: '標準方形獨立柱基',
      data: { ref: 'F1 — Typical Pad Footing', fcu: 35, fy: 460, cover: 50, Lx_m: 3.2, Ly_m: 3.2, h: 750, soilDepth_m: 0.5, cx: 500, cy: 500, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 250, Nsls_kN: 1650, Mxsls_kNm: 120, Mysls_kNm: 60, Nuls_kN: 2400, Mxuls_kNm: 175, Myuls_kNm: 90, diaX: 20, spacingX: 150, diaY: 20, spacingY: 150 }
    },
    {
      labelEn: 'Eccentric / Off-Center Col', labelZh: '偏心柱獨立基礎',
      data: { ref: 'F2 — Eccentric Column Footing', fcu: 35, fy: 460, cover: 50, Lx_m: 3.8, Ly_m: 3.0, h: 850, soilDepth_m: 0.5, cx: 500, cy: 500, eccentric: true, ex_col_mm: 350, ey_col_mm: 0, qAllow_kPa: 280, Nsls_kN: 1500, Mxsls_kNm: -180, Mysls_kNm: 40, Nuls_kN: 2200, Mxuls_kNm: -260, Myuls_kNm: 60, diaX: 20, spacingX: 125, diaY: 20, spacingY: 150 }
    },
    {
      labelEn: 'Heavy Bearing Rock Footing', labelZh: '高承載力岩層柱基',
      data: { ref: 'F3 — Rock-Bearing Pad', fcu: 40, fy: 460, cover: 50, Lx_m: 2.8, Ly_m: 2.8, h: 900, soilDepth_m: 0.6, cx: 600, cy: 600, eccentric: false, ex_col_mm: 0, ey_col_mm: 0, qAllow_kPa: 600, Nsls_kN: 3400, Mxsls_kNm: 180, Mysls_kNm: 90, Nuls_kN: 4950, Mxuls_kNm: 260, Myuls_kNm: 130, diaX: 25, spacingX: 150, diaY: 25, spacingY: 150 }
    },
    {
      labelEn: 'Moment Balanced Offset Pad', labelZh: '偏心平衡彎矩柱基',
      data: { ref: 'F4 — Moment-Balanced Pad', fcu: 35, fy: 460, cover: 50, Lx_m: 4.0, Ly_m: 2.8, h: 800, soilDepth_m: 0.5, cx: 500, cy: 450, eccentric: true, ex_col_mm: -220, ey_col_mm: 0, qAllow_kPa: 220, Nsls_kN: 1450, Mxsls_kNm: 320, Mysls_kNm: 40, Nuls_kN: 2100, Mxuls_kNm: 465, Myuls_kNm: 60, diaX: 20, spacingX: 125, diaY: 16, spacingY: 150 }
    }
  ],
  stair: [
    {
      labelEn: 'HK Escape Stair (4 kPa)', labelZh: '香港走火樓梯 (4 kPa)',
      data: { ref: 'ST1 — Main Escape Staircase', fcu: 35, fy: 460, cover: 25, support: 'simple', hw: 225, riser: 165, going: 250, nTreads: 10, Lland1_m: 0.8, Lland2_m: 0.8, finishes_kPa: 1.5, qk_kPa: 4.0, diaMain: 16, spacingMain: 150, diaTop: 12, spacingTop: 150, diaDist: 10, spacingDist: 200 }
    },
    {
      labelEn: 'Domestic Residential Stair', labelZh: '住宅標準樓梯 (3 kPa)',
      data: { ref: 'ST2 — Residential Flight', fcu: 30, fy: 460, cover: 25, support: 'continuous', hw: 175, riser: 170, going: 250, nTreads: 9, Lland1_m: 0.9, Lland2_m: 0.9, finishes_kPa: 1.2, qk_kPa: 3.0, diaMain: 12, spacingMain: 125, diaTop: 12, spacingTop: 125, diaDist: 10, spacingDist: 200 }
    },
    {
      labelEn: 'Long-Span Atrium Stair', labelZh: '大跨度大堂樓梯',
      data: { ref: 'ST3 — Feature Atrium Stair', fcu: 35, fy: 460, cover: 25, support: 'simple', hw: 275, riser: 155, going: 280, nTreads: 12, Lland1_m: 1.0, Lland2_m: 1.0, finishes_kPa: 2.0, qk_kPa: 5.0, diaMain: 20, spacingMain: 125, diaTop: 16, spacingTop: 175, diaDist: 12, spacingDist: 175 }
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
    const lbl = v <= 300 ? `R${v}` : `T${v}`;
    return `<option value="${v}" ${Number(v) === Number(selected) ? 'selected' : ''}>${lbl}</option>`;
  }).join('');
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

  $('btnPrint').addEventListener('click', () => window.print());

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
          <div class="field"><label>fy (MPa)</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>fyv (MPa)</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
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
          <div class="field"><label>Moment M (kNm)</label><input type="number" data-k="M_kNm" value="${d.M_kNm}" step="10"/></div>
          <div class="field"><label>Shear V (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="10"/></div>
          <div class="field"><label>Torsion T (kNm)</label><input type="number" data-k="T_kNm" value="${d.T_kNm || 0}" step="5" min="0"/></div>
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
          <div class="field"><label>Steel Grade fy</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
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
              <option value="continuous" ${d.oneWaySupport === 'continuous' ? 'selected' : ''}>${t('supCont')}</option>
              <option value="simple" ${d.oneWaySupport === 'simple' ? 'selected' : ''}>${t('supSimple')}</option>
              <option value="cantilever" ${d.oneWaySupport === 'cantilever' ? 'selected' : ''}>${t('supCant')}</option>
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
        <div class="mini-note">Factored UDL n = 1.4·Gk + 1.6·Qk (HK CoP 1987 Table 2.1)</div>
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
          <div class="field"><label>fy (MPa)</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>fyv (MPa)</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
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
          <div class="field"><label>Axial N (kN)</label><input type="number" data-k="N_kN" value="${d.N_kN}" step="100"/></div>
          <div class="field"><label>Shear Vx (kN)</label><input type="number" data-k="Vx_kN" value="${d.Vx_kN}" step="10"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Major Mx (kNm)</label><input type="number" data-k="Mx_kNm" value="${d.Mx_kNm}" step="10"/></div>
          <div class="field"><label>Minor My (kNm)</label><input type="number" data-k="My_kNm" value="${d.My_kNm}" step="10"/></div>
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
          <div class="field"><label>Steel Grade fy</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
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
          <div class="field"><label>Total Axial N (kN)</label><input type="number" data-k="N_kN" value="${d.N_kN}" step="200"/></div>
          <div class="field"><label>In-Plane M (kNm)</label><input type="number" data-k="Min_kNm" value="${d.Min_kNm}" step="200"/></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Out-of-Plane (kNm/m)</label><input type="number" data-k="Mout_kNm_m" value="${d.Mout_kNm_m}" step="5"/></div>
          <div class="field"><label>In-Plane V (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="50"/></div>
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
          <div class="field"><label>Link fyv (MPa)</label><select data-k="fyv">${steelGradeOptions(d.fyv)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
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
          <div class="field"><label>Punching Load V (kN)</label><input type="number" data-k="V_kN" value="${d.V_kN}" step="25"/></div>
          <div class="field"><label>Moment Mt (kNm)</label><input type="number" data-k="Mt_kNm" value="${d.Mt_kNm}" step="10"/></div>
        </div>
        <div class="mini-note">Set Mt = 0 to use simplified HK CoP 1987 Cl. 3.7.6.2 β factors (1.15 / 1.40 / 1.50).</div>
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
          <div class="field"><label>fy (MPa)</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
          <div class="field"><label>q_allow (kPa)</label><input type="number" data-k="qAllow_kPa" value="${d.qAllow_kPa}" step="25"/></div>
        </div>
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
        <div class="input-group-title">SLS &amp; ULS Column Actions</div>
        <div class="grid-3">
          <div class="field"><label>N_SLS (kN)</label><input type="number" data-k="Nsls_kN" value="${d.Nsls_kN}" step="50"/></div>
          <div class="field"><label>Mx_SLS</label><input type="number" data-k="Mxsls_kNm" value="${d.Mxsls_kNm}" step="10"/></div>
          <div class="field"><label>My_SLS</label><input type="number" data-k="Mysls_kNm" value="${d.Mysls_kNm}" step="10"/></div>
        </div>
        <div class="grid-3">
          <div class="field"><label>N_ULS (kN)</label><input type="number" data-k="Nuls_kN" value="${d.Nuls_kN}" step="50"/></div>
          <div class="field"><label>Mx_ULS</label><input type="number" data-k="Mxuls_kNm" value="${d.Mxuls_kNm}" step="10"/></div>
          <div class="field"><label>My_ULS</label><input type="number" data-k="Myuls_kNm" value="${d.Myuls_kNm}" step="10"/></div>
        </div>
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
          <div class="field"><label>Steel Grade fy</label><select data-k="fy">${steelGradeOptions(d.fy)}</select></div>
          <div class="field"><label>Cover c (mm)</label><input type="number" data-k="cover" value="${d.cover}" step="5"/></div>
        </div>
      </div>

      <div class="input-group-card">
        <div class="input-group-title">Stair Flight &amp; Landing Geometry</div>
        <div class="field">
          <label>Support Condition</label>
          <select data-k="support">
            <option value="simple" ${d.support === 'simple' ? 'selected' : ''}>Simply Supported (M = Mss, L/d = 20)</option>
            <option value="continuous" ${d.support === 'continuous' ? 'selected' : ''}>Continuous Flight (0.8·Mss, L/d = 26)</option>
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
        <div class="input-group-title">Finishes &amp; Imposed Load</div>
        <div class="grid-2">
          <div class="field"><label>Finishes (kPa)</label><input type="number" data-k="finishes_kPa" value="${d.finishes_kPa}" step="0.2"/></div>
          <div class="field"><label>Live Qk (kPa)</label><input type="number" data-k="qk_kPa" value="${d.qk_kPa}" step="0.5"/></div>
        </div>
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

// -------------------- BEAM VIEW --------------------
function renderBeamResults(d, res) {
  const g = res.geometry, fl = res.flexure, sh = res.shear, tor = res.torsion, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy), preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — ${g.bw}×${g.h}${g.beamType === 'flanged' ? ` (bf=${g.bf})` : ''} C${d.fcu}`,
    res,
    [['Eff. Depth d', `${g.d} mm`], ['Bot Steel', `${d.nBot}${pre}${d.diaBot}`], ['Links', `${d.linkLegs}L-${preL}${d.linkDia}@${d.linkSpacing}`]]
  );

  const summaryBoxes = [
    ['Mode', fl.mode.split('(')[0].trim(), ''],
    ['K / K\'', `${fl.K} / ${fl.kPrime}`, ''],
    ['Lever Arm z', fl.z, `mm (${fl.zOverD}d)`],
    ['As,req / prov', `${fl.AsDesignReq} / ${fl.AsProv}`, 'mm²'],
    ['As\',req / prov', `${fl.AsPrimeReq} / ${fl.AsPrimeProv}`, 'mm²'],
    ['Shear v / vc', `${sh.v} / ${sh.vc}`, 'MPa'],
    ['Torsion vt / vtu', tor.active ? `${tor.vt} / ${tor.vtu}` : '0 / ' + tor.vtu, 'MPa'],
    ['L/d Actual / Allow', `${df.actualSpanDepth} / ${df.allowSpanDepth}`, ''],
    ['Anchorage lbd', dt.lbdBot_mm, `mm (${Math.round(dt.lbdBot_mm / d.diaBot)}Ø)`]
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">C${d.fcu} / ${pre}${d.fy}</span></div>
      ${renderBeamSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.4</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Cover</strong></td><td>fcu = C${d.fcu}, fy = ${d.fy} MPa (${pre}), fyv = ${d.fyv} MPa (${preL}), cover = ${d.cover} mm</td></tr>
          <tr><td><strong>Beam Geometry</strong></td><td>${g.beamType === 'flanged' ? `Flanged: bw=${g.bw}, bf=${g.bf}, hf=${g.hf}` : `Rectangular: bw=${g.bw}`}, h = ${g.h} mm, Span L = ${g.span_m} m (${d.support})</td></tr>
          <tr><td><strong>Factored Actions (ULS)</strong></td><td>M = ${d.M_kNm} kNm, V = ${d.V_kN} kN, T = ${d.T_kNm || 0} kNm</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Bot: ${d.nBot}${pre}${d.diaBot} (${fl.AsProv} mm²), Top: ${d.nTop}${pre}${d.diaTop} (${fl.AsPrimeProv} mm²), Links: ${d.linkLegs}L-${preL}${d.linkDia}@${d.linkSpacing}</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Flexural Capacity (Bending)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.4.4 &amp; Fig. 3.3 — λs=${res.material.lambdaS}, K'=${fl.kPrime}</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>Moment Factor K = M / (b·d²·fcu)</td><td>${fl.K} (K' = ${fl.kPrime})</td></tr>
        <tr><td>Neutral Axis Depth x / Stress Block s</td><td>${fl.x} mm (${fl.xOverD}d) / ${fl.sDepth} mm</td></tr>
        <tr><td>Tension Steel As,req / As,min / As,prov</td><td>${fl.AsReq} / ${fl.AsMin} / <strong>${fl.AsProv} mm²</strong></td></tr>
        <tr><td>Comp. Steel As',req / As',prov</td><td>${fl.AsPrimeReq} / <strong>${fl.AsPrimeProv} mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
      <div class="calc-note">${fl.mode}. Suggested economical bars: <strong>${fl.suggestedBot}</strong> (bot), <strong>${fl.suggestedTop}</strong> (top).</div>
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Shear Capacity &amp; Links</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.5 &amp; Table 3.9 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Design Shear Stress v = V / (bw·d)</td><td>${sh.v} N/mm² (vmax = ${sh.vMax})</td></tr>
        <tr><td>Concrete Shear Stress vc (Table 3.9)</td><td>${sh.vc} N/mm²</td></tr>
        <tr><td>Links Asv/sv Required / Provided</td><td>${sh.AsvSvReq} / <strong>${sh.AsvSvProv} mm²/mm</strong> (sv = ${sh.linkSpacing}/${sh.maxLinkSpacing} mm)</td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
      <div class="calc-note">${sh.regime}</div>
    </div>

    <div class="check-card full-span ${tor.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Torsion &amp; Combined Shear-Torsion Design</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.5.13 / BS 8110-2 Cl. 2.4 (vtu ≤ 5.0 MPa)</div></div>${tor.active ? badgeHtml(tor.pass) : `<span class="badge badge-info">N/A</span>`}</div>
      ${tor.active ? urBarHtml(tor.ur) : ''}
      <table class="calc-table">
        <tr><td>Torsional Stress vt / Threshold vt,min</td><td>${tor.vt} / ${tor.vtMin} N/mm² (Cage x₁×y₁ = ${tor.x1}×${tor.y1} mm)</td></tr>
        <tr><td>Combined Stress (v + vt) vs Ceiling vtu</td><td>${tor.vComb} / ${tor.vtu} N/mm²${tor.y1 < 550 ? ` (Small-sec lim = ${tor.smallSectionLim} MPa)` : ''}</td></tr>
        <tr><td>Torsion Links (Asv/sv)_tors / Combined Required / Prov</td><td>${tor.AsvSvTorsReq} / <strong>${tor.AsvSvCombReq}</strong> / ${sh.AsvSvProv} mm²/mm (sv ≤ ${tor.maxTorsLinkSpacing} mm)</td></tr>
        <tr><td>Longitudinal Torsion Steel As,tors / Total Long. Req vs Prov</td><td>${tor.AsTorsReq} mm² / <strong>${tor.AsLongTotalReq}</strong> vs ${tor.AsLongTotalProv} mm²</td></tr>
      </table>
      ${formulaBlockHtml(fs.torsion)}
      <div class="calc-note">${tor.regime}${tor.needsReinf ? ' Distribute As,tors evenly around link cage perimeter (≥1 bar at each corner, clear spacing ≤ 300 mm).' : ''}</div>
    </div>

    <div class="check-card full-span ${df.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Deflection Control (Span/Depth)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.6 — Tables 3.10, 3.11 (fs = 5/8·fy) &amp; 3.12</div></div>${badgeHtml(df.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Basic L/d × Mft × Mfc (${df.basicRatio} × ${df.Mft} × ${df.Mfc})</td><td>Allowable = <strong>${df.allowSpanDepth}</strong></td></tr>
        <tr><td>Actual L/d vs Allowable L/d</td><td>${df.actualSpanDepth} vs <strong>${df.allowSpanDepth}</strong> (fs = ${df.fs} MPa)</td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>5. Crack Control, Bar Spacing &amp; Anchorage</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.12 — Tables 3.28 &amp; 3.30</div></div>${badgeHtml(dt.pass)}</div>
      <table class="calc-table">
        <tr><td>Single-Layer Clear Spacing vs Limits</td><td>${dt.clearSpacing} mm (Min ≥ ${dt.minClearSpacing}, Max ≤ ${dt.maxCrackSpacing} mm)</td></tr>
        <tr><td>Tension Anchorage Length lbd (${pre}${d.diaBot})</td><td><strong>${dt.lbdBot_mm} mm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
      ${dt.spacingCongested
        ? `<div class="calc-note fail">Congested single layer (${dt.clearSpacing} mm < ${dt.minClearSpacing} mm) — arrange bars in 2 layers or increase bw.</div>`
        : dt.spacingTooWide
        ? `<div class="calc-note warn">Clear spacing exceeds crack control limit (${dt.maxCrackSpacing} mm) — add more smaller bars.</div>`
        : `<div class="calc-note">Bar arrangement satisfies HK CoP Concrete 1987 minimum &amp; crack control spacing limits.</div>`
      }
    </div>
  `;
}

// -------------------- SLAB VIEW --------------------
function renderSlabResults(d, res) {
  const g = res.geometry, ld = res.loading, fx = res.flexure.x, fyRes = res.flexure.y, sh = res.shear, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — h=${g.h}mm (${g.slabType === 'two_way' ? 'Two-Way' : 'One-Way'}) C${d.fcu}`,
    res,
    [['Factored n', `${ld.n_kPa} kPa`], ['Short X', `${pre}${d.diaX}-${d.spacingX}`], ['Long Y', `${pre}${d.diaY}-${d.spacingY}`]]
  );

  const summaryBoxes = [
    ['ly / lx Ratio', g.aspectRatio, g.slabType === 'two_way' ? 'Two-Way' : 'One-Way'],
    ['Eff. Depth dx / dy', `${g.dx} / ${g.dy}`, 'mm'],
    ['Design UDL n', ld.n_kPa, 'kN/m²'],
    ['Msx (+ / −)', `${ld.MsxPos} / ${ld.MsxNeg}`, 'kNm/m'],
    ['Msy (+ / −)', `${ld.MsyPos} / ${ld.MsyNeg}`, 'kNm/m'],
    ['Edge Shear Vx', ld.Vx_kN_m, 'kN/m'],
    ['Suggested X', fx.suggested, ''],
    ['Suggested Y', fyRes.suggested, ''],
    ['L/d Actual / Allow', `${df.actualSpanDepth} / ${df.allowSpanDepth}`, '']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">h = ${g.h} mm</span></div>
      ${renderSlabSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Table 3.15</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Cover</strong></td><td>fcu = C${d.fcu}, fy = ${d.fy} MPa (${pre}), cover = ${d.cover} mm</td></tr>
          <tr><td><strong>Slab Geometry</strong></td><td>${g.slabType === 'two_way' ? `Two-Way (${d.edgeCase})` : `One-Way (${d.oneWaySupport})`}, h = ${g.h} mm, lx = ${g.lx_m} m, ly = ${g.ly_m} m (ly/lx = ${g.aspectRatio})</td></tr>
          <tr><td><strong>Loading</strong></td><td>Dead Gk = ${d.gk_kPa} kPa, Imposed Qk = ${d.qk_kPa} kPa → n = ${ld.n_kPa} kPa</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Short X: ${pre}${d.diaX}-${d.spacingX} (${fx.AsProv} mm²/m), Long Y: ${pre}${d.diaY}-${d.spacingY} (${fyRes.AsProv} mm²/m)</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fx.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Short-Span Flexure (X-Direction)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.4.4 &amp; Table 3.15 (βsx+=${ld.betaSxPos}, βsx−=${ld.betaSxNeg})</div></div>${badgeHtml(fx.pass)}</div>
      ${urBarHtml(fx.ur)}
      <table class="calc-table">
        <tr><td>Governing Moment Msx</td><td>${fx.Mgov} kNm/m (K = ${fx.K}, zx = ${fx.z} mm)</td></tr>
        <tr><td>As,req / As,min / As,prov</td><td>${fx.AsReq} / ${res.flexure.AsMin} / <strong>${fx.AsProv} mm²/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexureX)}
      <div class="calc-note">Recommended short-span mesh: <strong>${fx.suggested}</strong></div>
    </div>

    <div class="check-card full-span ${fyRes.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Long-Span / Distribution Steel (Y-Direction)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.4.4 &amp; Table 3.27 (βsy+=${ld.betaSyPos}, βsy−=${ld.betaSyNeg})</div></div>${badgeHtml(fyRes.pass)}</div>
      ${urBarHtml(fyRes.ur)}
      <table class="calc-table">
        <tr><td>Governing Moment Msy</td><td>${fyRes.Mgov} kNm/m (dy = ${g.dy} mm, zy = ${fyRes.z} mm)</td></tr>
        <tr><td>As,req / As,min / As,prov</td><td>${fyRes.AsReq} / ${res.flexure.AsMin} / <strong>${fyRes.AsProv} mm²/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.flexureY)}
      <div class="calc-note">Recommended long-span / distribution: <strong>${fyRes.suggested}</strong></div>
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Solid Slab Shear (No Links)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.5.5 &amp; Table 3.9 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Design Edge Shear Vx &amp; Stress v</td><td>${ld.Vx_kN_m} kN/m → ${sh.v} N/mm²</td></tr>
        <tr><td>Concrete Capacity vc (Table 3.9)</td><td><strong>${sh.vc} N/mm²</strong> (vmax=${sh.vMax})</td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${df.pass && dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Deflection Control &amp; Bar Spacing Limits</h3><div class="check-clause">HK CoP Concrete 1987 Tables 3.10–3.11 (fs = 5/8·fy) &amp; Cl. 3.12.11</div></div>${badgeHtml(df.pass && dt.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Basic L/d × Mft (${df.basicRatio} × ${df.Mft}) vs Actual lx/dx</td><td>Allow = <strong>${df.allowSpanDepth}</strong> vs Actual = ${df.actualSpanDepth}</td></tr>
        <tr><td>Spacing X / Y vs Max Limits</td><td>${dt.spacingX}/${dt.maxSpacingMain} mm &amp; ${dt.spacingY}/${dt.maxSpacingSec} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
    </div>
  `;
}

// -------------------- COLUMN VIEW --------------------
function renderColumnResults(d, res) {
  const g = res.geometry, sl = res.slenderness, bx = res.biaxial, sh = res.shear, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy), preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — ${g.b}×${g.h} C${d.fcu} (${sl.isSlender ? 'Slender' : 'Short'} ${g.bracing})`,
    res,
    [['Main Steel', `${res.rebar.totalBars}${pre}${d.barDia} (${res.rebar.rhoPct}%)`], ['Ncap (Short)', `${Math.round(bx.Ncap_kN)} kN`], ['Biaxial Meq', `${bx.Meq_kNm} kNm`]]
  );

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">${res.rebar.totalBars}${pre}${d.barDia} (ρ=${res.rebar.rhoPct}%)</span></div>
      ${renderColumnSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('nmChartTitle')}</h2><span class="clause-tag">${bx.biaxialAxis}</span></div>
      ${renderNMChartSVG(bx.activeEnv, bx.N_kN, bx.Meq_kNm, bx.biaxialAxis, bx.pass)}
      <div class="print-only-block" style="margin-top:8px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Geometry</strong></td><td>C${d.fcu}, fy=${d.fy} (${pre}), fyv=${d.fyv} (${preL}), c=${d.cover}mm; b×h=${g.b}×${g.h}mm, l0=${g.l0_m}m (${g.bracing}, βx=${g.betaX}, βy=${g.betaY})</td></tr>
          <tr><td><strong>Factored Actions (ULS)</strong></td><td>N = ${d.N_kN} kN, Mx = ${d.Mx_kNm} kNm, My = ${d.My_kNm} kNm, Vx = ${d.Vx_kN} kN</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>${res.rebar.totalBars}${pre}${d.barDia} (${res.rebar.Asc} mm², ρ=${res.rebar.rhoPct}%), Links: ${preL}${d.linkDia}@${d.linkSpacing} mm</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Slenderness Classification &amp; Additional Moments</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.8.1.3, Cl. 3.8.2.4 &amp; Cl. 3.8.3</div></div><span class="badge ${sl.isSlender ? 'badge-warn' : 'badge-info'}">${sl.isSlender ? 'SLENDER' : 'SHORT'}</span></div>
      <table class="calc-table">
        <tr><td>Slenderness lex/h &amp; ley/b (Short Limit ≤ ${sl.shortLimit})</td><td>${sl.slendX} &amp; ${sl.slendY}</td></tr>
        <tr><td>Total Design Moments Mdes,x / Mdes,y</td><td><strong>${sl.MdesX} / ${sl.MdesY} kNm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.slenderness)}
    </div>

    <div class="check-card full-span ${bx.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Biaxial Bending &amp; Exact Strain-Compatibility N–M Check</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.8.4.5 &amp; Table 3.24 (0.9x Uniform Block)</div></div>${badgeHtml(bx.pass)}</div>
      ${urBarHtml(bx.ur)}
      <table class="calc-table">
        <tr><td>Applied Axial N vs Ncap (Nuz = ${bx.Nuz_kN} kN)</td><td>${bx.N_kN} / ${bx.Ncap_kN} kN</td></tr>
        <tr><td>Equivalent Uniaxial Moment Meq vs Capacity Mcap(N)</td><td>${bx.Meq_kNm} / <strong>${bx.Mcap_kNm} kNm</strong> (β = ${bx.betaBiax})</td></tr>
      </table>
      ${formulaBlockHtml(fs.biaxial)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Column Shear Check (Axial-Compression Enhanced)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.8.4.6 &amp; Table 3.9 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Shear Stress v vs Enhanced vc' (vmax = ${sh.vMax})</td><td>${sh.v} vs <strong>${sh.vcPrime} N/mm²</strong> (base vc=${sh.vcBase})</td></tr>
        <tr><td>Links Asv/sv Required / Provided</td><td>${sh.AsvSvReq} / ${sh.AsvSvProv} mm²/mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. HK CoP Concrete 1987 Column Detailing</h3><div class="check-clause">Cl. 3.12.5.3 &amp; Cl. 3.12.6 (0.8% Min – 6.0% Max Longitudinal Steel)</div></div>${badgeHtml(dt.pass)}</div>
      <table class="calc-table">
        <tr><td>Longitudinal Steel Ratio ρ (0.8% – 6.0%)</td><td><strong>${res.rebar.rhoPct}%</strong> (Asc = ${res.rebar.Asc} mm²)</td></tr>
        <tr><td>Link Diameter &amp; Spacing vs Limits</td><td>${preL}${d.linkDia}@${d.linkSpacing} mm (≥${preL}${dt.minLinkDia}, ≤${dt.maxLinkSp} mm)</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
      ${dt.issues.length ? `<div class="calc-note fail">${dt.issues.join(' • ')}</div>` : `<div class="calc-note">Satisfies HK BD CoP Concrete 1987 Clause 3.12 column detailing requirements.</div>`}
    </div>
  `;
}

// -------------------- WALL VIEW --------------------
function renderWallResults(d, res) {
  const g = res.geometry, sl = res.slenderness, ip = res.inPlane, op = res.outOfPlane, sh = res.shear, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — ${g.hw}×${g.Lw} C${d.fcu} (${sl.isSlender ? 'Slender' : 'Stocky'} ${g.bracing})`,
    res,
    [['Vert Steel', `2L-${pre}${d.vertDia}-${d.vertSpacing} (${res.rebar.rhoVertPct}%)`], ['Horiz Steel', `2L-${pre}${d.horizDia}-${d.horizSpacing} (${res.rebar.rhoHorizPct}%)`], ['le / hw', `${sl.slenderness}`]]
  );

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')} (Plan)</h2><span class="clause-tag">hw=${g.hw} × Lw=${g.Lw}</span></div>
      ${renderWallSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">In-Plane ${t('nmChartTitle')}</h2><span class="clause-tag">Distributed 2L Bars</span></div>
      ${renderNMChartSVG(ip.envIn, ip.N_kN, ip.Min_kNm, 'In-Plane M', ip.pass)}
      <div class="print-only-block" style="margin-top:8px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Geometry</strong></td><td>C${d.fcu}, fy=${d.fy} (${pre}), c=${d.cover}mm; hw×Lw=${g.hw}×${g.Lw}mm, l0=${g.l0_m}m (${g.bracing}, β=${g.beta})</td></tr>
          <tr><td><strong>Factored Actions (ULS)</strong></td><td>N = ${d.N_kN} kN, M_in = ${d.Min_kNm} kNm, M_out = ${d.Mout_kNm_m} kNm/m, V = ${d.V_kN} kN</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Vert: 2L-${pre}${d.vertDia}-${d.vertSpacing} (${res.rebar.rhoVertPct}%), Horiz: 2L-${pre}${d.horizDia}-${d.horizSpacing} (${res.rebar.rhoHorizPct}%)</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${ip.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. In-Plane Combined Axial &amp; Bending (N, M_in)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.9.3 (Exact Multi-Bar Strain Compatibility)</div></div>${badgeHtml(ip.pass)}</div>
      ${urBarHtml(ip.ur)}
      <table class="calc-table">
        <tr><td>Applied Axial N / In-Plane M_in</td><td>${ip.N_kN} kN / ${ip.Min_kNm} kNm (Nuz = ${ip.Nuz_kN} kN)</td></tr>
        <tr><td>In-Plane Moment Capacity Mcap,in(N)</td><td><strong>${ip.McapIn_kNm} kNm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.inPlane)}
    </div>

    <div class="check-card full-span ${op.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Out-of-Plane Axial, Slenderness &amp; Transverse Bending</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.9.3.1, Cl. 3.9.3.6 &amp; Cl. 3.9.3.7</div></div>${badgeHtml(op.pass)}</div>
      ${urBarHtml(op.ur)}
      <table class="calc-table">
        <tr><td>Axial per Meter nw vs Braced Simple Cap</td><td>${op.Nw_kN_m} / ${op.nwSimpleCap_kN_m} kN/m (le/hw = ${sl.slenderness})</td></tr>
        <tr><td>Design M_out vs Out-of-Plane Capacity Mcap,out</td><td>${op.MdesOut_kNm_m} / <strong>${op.McapOut_kNm_m} kNm/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.outOfPlane)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. In-Plane Horizontal Shear Check</h3><div class="check-clause">HK CoP Concrete 1987 Table 3.9 (d_eff = 0.8·Lw, vmax ≤ 5.0 MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Shear Stress v vs Enhanced vc,wall (vmax = ${sh.vMax})</td><td>${sh.v} vs <strong>${sh.vcWall} N/mm²</strong></td></tr>
        <tr><td>Horizontal Steel Ash/sh Req / Prov</td><td>${sh.AshSvReq} / <strong>${sh.AshSvProv} mm²/mm</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. HK 1987 Wall Detailing &amp; Slenderness Limits</h3><div class="check-clause">HK CoP Concrete 1987 Table 3.27 &amp; Cl. 3.12.5</div></div>${badgeHtml(dt.pass, dt.needsLinks)}</div>
      <table class="calc-table">
        <tr><td>Vertical ρv (0.40–4.00%) / Horizontal ρh (≥ ${dt.minHorizPct}%)</td><td><strong>${res.rebar.rhoVertPct}%</strong> / <strong>${res.rebar.rhoHorizPct}%</strong></td></tr>
        <tr><td>Slenderness le/hw (≤ ${sl.maxSlendLimit}) &amp; Spacing (≤ ${dt.maxBarSp} mm)</td><td>${sl.slenderness} · V@${d.vertSpacing} / H@${d.horizSpacing} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
      ${dt.issues.length ? `<div class="calc-note fail">${dt.issues.join(' • ')}</div>`
        : dt.needsLinks ? `<div class="calc-note warn">ρv > 2.0%: Provide transverse links through wall thickness per Cl. 3.12.7.4.</div>`
        : `<div class="calc-note">Satisfies HK BD CoP Concrete 1987 Table 3.27 wall detailing limits.</div>`
      }
    </div>
  `;
}

// -------------------- PUNCHING SHEAR VIEW --------------------
function renderPunchingResults(d, res) {
  const g = res.geometry, f = res.forces, fa = res.face, p1 = res.perimeter1, fs = res.formulaSheets;
  const preL = barPrefix(d.fyv);
  renderBanner(
    `${d.ref} — Slab h=${g.h}mm, ${g.colLocation} ${g.colShape === 'circular' ? `Ø${g.cx}` : `${g.cx}×${g.cy}`} C${d.fcu}`,
    res,
    [['Veff (β·V)', `${f.Veff_kN} kN (β=${f.beta})`], ['v1 / vc', `${p1.v1} / ${p1.vc} MPa`], ['Link Rings', p1.needsLinks ? `${p1.totalReinforcedPerimeters} rings` : 'None Req.']]
  );

  const summaryBoxes = [
    ['Avg Eff. Depth d', g.d, 'mm'],
    ['Avg Top Steel ρ', `${g.rhoAvg}%`, '(√(ρx·ρy))'],
    ['Face Perim u0', g.u0, 'mm'],
    ['Crit. Perim u1', g.u1, 'mm (at 1.5d)'],
    ['Face Shear v0', fa.v0, `MPa (≤${fa.vMax})`],
    ['Crit. Shear v1', p1.v1, `MPa (vc=${p1.vc})`],
    ['2·vc Limit', p1.twoVc, 'MPa'],
    ['ΣAsv Req / Prov', `${p1.AsvReq1} / ${p1.AsvProvPerPerim}`, 'mm²/ring'],
    ['Reinforced Rings', p1.totalReinforcedPerimeters, p1.needsLinks ? '@ 0.75d' : 'Not Req.']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Punching Perimeters (Plan)</h2><span class="clause-tag">Cl. 3.7.7</span></div>
      ${renderPunchingSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.7.7</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Materials &amp; Slab</strong></td><td>C${d.fcu}, fyv=${d.fyv} MPa (${preL}), cover=${d.cover} mm, Flat Slab h=${g.h} mm (d=${g.d} mm)</td></tr>
          <tr><td><strong>Column &amp; Loads</strong></td><td>${g.colLocation} ${g.colShape} (${g.cx}×${g.cy} mm), V = ${f.V_kN} kN, Mt = ${f.Mt_kNm} kNm → β = ${f.beta}</td></tr>
          <tr><td><strong>Reinforcement</strong></td><td>Top Mesh: T${d.diaX}-${d.spacingX} / T${d.diaY}-${d.spacingY} (ρ=${g.rhoAvg}%); Links: ${d.linksPerPerim}-${preL}${d.linkDia}/ring</td></tr>
        </table>
      </div>
    </div>
  `;

  const outerRows = p1.outerPerimeters.length
    ? p1.outerPerimeters.map(o => `<tr><td>Outer Ring +${o.step} (${o.distFromFace_d}d, u=${o.u_mm}mm)</td><td>v = ${o.v} MPa → <strong>${o.needsReinf ? 'Links Req.' : 'OK (≤ vc)'}</strong></td></tr>`).join('')
    : `<tr><td>Outer Perimeters</td><td>No outer shear link rings required.</td></tr>`;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${fa.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Column Face Shear Stress (v0 ≤ vmax)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.7.6.2 &amp; Cl. 3.7.7.2 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(fa.pass)}</div>
      ${urBarHtml(fa.ur)}
      <table class="calc-table">
        <tr><td>Effective Load Veff = β · V</td><td>${f.beta} × ${f.V_kN} = <strong>${f.Veff_kN} kN</strong></td></tr>
        <tr><td>Column Face Perimeter u0 &amp; Stress v0 vs vmax</td><td>u0 = ${g.u0} mm → ${fa.v0} vs <strong>${fa.vMax} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.face)}
    </div>

    <div class="check-card full-span ${p1.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Basic Perimeter u1 (1.5d) &amp; Punching Shear Links</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.7.7.5–6 &amp; Table 3.9</div></div>${badgeHtml(p1.pass)}</div>
      ${urBarHtml(p1.ur)}
      <table class="calc-table">
        <tr><td>Critical Stress v1 vs vc / 2·vc</td><td>${p1.v1} vs ${p1.vc} / ${p1.twoVc} N/mm²</td></tr>
        <tr><td>Links ΣAsv Required / Provided (${d.linksPerPerim}-${preL}${d.linkDia})</td><td>${p1.AsvReq1} / <strong>${p1.AsvProvPerPerim} mm²/ring</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.perimeter1)}
      <div class="calc-note ${p1.exceeds2vc || p1.thinSlabWarn ? 'fail' : ''}">${p1.thinSlabWarn ? 'Slab thickness h < 200 mm: Punching shear links are not permitted (Cl. 3.7.7.5). ' : ''}${p1.linkFormula}</div>
    </div>

    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Successive Outer Control Perimeters (Spaced at 0.75d)</h3><div class="check-clause">Cl. 3.7.7.6 — Inner links at 0.5d &amp; 1.25d, outer rings at 0.75d intervals until v ≤ vc</div></div><span class="badge badge-info">${p1.totalReinforcedPerimeters} Rings</span></div>
      <table class="calc-table">${outerRows}</table>
    </div>
  `;
}

// -------------------- PAD FOOTING VIEW --------------------
function renderFootingResults(d, res) {
  const g = res.geometry, br = res.bearing, fl = res.flexure, ow = res.oneWayShear, pn = res.punching, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — ${g.Lx_m}m × ${g.Ly_m}m × ${g.h}mm C${d.fcu}${g.eccentric ? ` (Eccentric ex=${g.ex_mm}, ey=${g.ey_mm}mm)` : ' (Concentric)'}`,
    res,
    [['qmax (SLS)', `${br.qMax_sls}/${br.qAllow_kPa} kPa`], ['Mesh X/Y', `${pre}${d.diaX}-${d.spacingX} / ${pre}${d.diaY}-${d.spacingY}`], ['Punch v1/vc', `${pn.v1}/${pn.vcPunch} MPa`]]
  );

  const summaryBoxes = [
    ['Col Offset (ex, ey)', `${g.ex_mm}, ${g.ey_mm}`, 'mm'],
    ['Projections aX (L/R)', `${g.aX_left} / ${g.aX_right}`, 'm'],
    ['Projections aY (B/T)', `${g.aY_bot} / ${g.aY_top}`, 'm'],
    ['Self-Weight + Soil', g.Wself_kN, 'kN'],
    ['SLS qmax / qmin', `${br.qMax_sls} / ${br.qMin_sls}`, 'kPa'],
    ['Kern Ratio (≤1.0)', br.kernRatio, br.hasUplift ? 'UPLIFT' : 'OK'],
    ['Eff. Depth dx / dy', `${g.dx} / ${g.dy}`, 'mm'],
    ['Face Mx / My', `${fl.MxFace} / ${fl.MyFace}`, 'kNm/m'],
    ['Anchorage lbd (X/Y)', `${dt.lbdX_mm} / ${dt.lbdY_mm}`, 'mm']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Footing Elevation, Pressure &amp; Plan</h2><span class="clause-tag">Cl. 3.11</span></div>
      ${renderFootingSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.11</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Design Inputs (Materials &amp; Soil)</strong></td><td>fcu = C${d.fcu}, fy = ${d.fy} MPa (${pre}), cover = ${d.cover} mm, q_allow = ${d.qAllow_kPa} kPa, soil = ${d.soilDepth_m} m (γc = 24.0)</td></tr>
          <tr><td><strong>Footing &amp; Column Geometry</strong></td><td>Lx = ${g.Lx_m} m, Ly = ${g.Ly_m} m, h = ${g.h} mm; Col = ${g.cx}×${g.cy} mm; Offset (ex, ey) = (${g.ex_mm}, ${g.ey_mm}) mm</td></tr>
          <tr><td><strong>SLS Column Actions</strong></td><td>N_SLS = ${d.Nsls_kN} kN, Mx_SLS = ${d.Mxsls_kNm} kNm, My_SLS = ${d.Mysls_kNm} kNm</td></tr>
          <tr><td><strong>ULS Column Actions</strong></td><td>N_ULS = ${d.Nuls_kN} kN, Mx_ULS = ${d.Mxuls_kNm} kNm, My_ULS = ${d.Myuls_kNm} kNm</td></tr>
          <tr><td><strong>Bottom Rebar Provision</strong></td><td>X-dir: ${pre}${d.diaX}-${d.spacingX} (${fl.flexX.AsProv} mm²/m), Y-dir: ${pre}${d.diaY}-${d.spacingY} (${fl.flexY.AsProv} mm²/m)</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${br.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. SLS Soil Bearing Pressure, Eccentricity &amp; Uplift Check</h3><div class="check-clause">Geotechnical Serviceability — γc = 24.0 kN/m³, 4-Corner Pressure &amp; Middle-Third Kern</div></div>${badgeHtml(br.pass)}</div>
      ${urBarHtml(br.ur)}
      <table class="calc-table">
        <tr><td>Total SLS Moments (incl. N·e_col) Mx,tot / My,tot</td><td>${br.Mxtot_sls} / ${br.Mytot_sls} kNm</td></tr>
        <tr><td>Maximum Bearing Pressure qmax vs qallow</td><td><strong>${br.qMax_sls} kPa</strong> (≤ ${br.qAllow_kPa} kPa)</td></tr>
        <tr><td>Minimum Corner Pressure qmin (Kern Ratio = ${br.kernRatio})</td><td>${br.qMin_sls} kPa (${br.hasUplift ? 'UPLIFT!' : 'Full Compression'})</td></tr>
      </table>
      ${formulaBlockHtml(fs.bearing)}
      <div class="calc-note ${br.hasUplift ? 'fail' : ''}">${br.upliftNote}</div>
    </div>

    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. ULS Flexural Design at Column Faces (All 4 Faces Checked)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.11.2, Cl. 3.4.4.4 (K'=0.156) &amp; Table 3.27 (As,min = ${fl.AsMin} mm²/m)</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>X-Dir (${fl.govSideX} Face): Mx = ${fl.MxFace} kNm/m → As,design / As,prov</td><td>${fl.flexX.AsDesign} / <strong>${fl.flexX.AsProv} mm²/m</strong> (UR=${fl.flexX.ur})</td></tr>
        <tr><td>Y-Dir (${fl.govSideY} Face): My = ${fl.MyFace} kNm/m → As,design / As,prov</td><td>${fl.flexY.AsDesign} / <strong>${fl.flexY.AsProv} mm²/m</strong> (UR=${fl.flexY.ur})</td></tr>
        <tr><td>Suggested Economical X / Y Mesh</td><td>${fl.flexX.suggested} / ${fl.flexY.suggested}</td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
    </div>

    <div class="check-card full-span ${ow.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. ULS One-Way Beam Shear Check (at 1.0d from Column Faces)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.11.3.3 &amp; Table 3.9</div></div>${badgeHtml(ow.pass)}</div>
      ${urBarHtml(ow.ur)}
      <table class="calc-table">
        <tr><td>X-Dir (${ow.govShearSideX} Face, 1.0dx): v1x vs vc,x</td><td>${ow.v1x} vs <strong>${ow.vcX} N/mm²</strong> (V1x = ${ow.V1x_kN_m} kN/m)</td></tr>
        <tr><td>Y-Dir (${ow.govShearSideY} Face, 1.0dy): v1y vs vc,y</td><td>${ow.v1y} vs <strong>${ow.vcY} N/mm²</strong> (V1y = ${ow.V1y_kN_m} kN/m)</td></tr>
      </table>
      ${formulaBlockHtml(fs.oneWayShear)}
    </div>

    <div class="check-card full-span ${pn.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. ULS Two-Way Punching Shear (Column Face u0 &amp; Clipped 1.5d Perimeter u1)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.11.3.4 &amp; Cl. 3.7.7 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(pn.pass)}</div>
      ${urBarHtml(pn.ur)}
      <table class="calc-table">
        <tr><td>Column Face (u0 = ${pn.u0} mm): v0 vs vmax</td><td>${pn.v0} vs <strong>${pn.vMax} N/mm²</strong></td></tr>
        <tr><td>Clipped 1.5d Perimeter (active u1 = ${pn.u1} mm): Net Vpunch</td><td>${pn.Vpunch_kN} kN (A_in = ${pn.A_inside_m2} m²)</td></tr>
        <tr><td>1.5d Punching Shear Stress v1 vs vc</td><td>${pn.v1} vs <strong>${pn.vcPunch} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.punching)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>5. Anchorage Length, Rebar Banding &amp; Spacing Detailing</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.12.8 (Table 3.28), Cl. 3.11.3.2 &amp; Cl. 3.12.11</div></div>${badgeHtml(dt.pass, dt.needsHookX || dt.needsHookY || fl.needsBandX || fl.needsBandY)}</div>
      <table class="calc-table">
        <tr><td>Tension Anchorage lbd,x / lbd,y (fbu = ${dt.fbu} MPa)</td><td>${dt.lbdX_mm} / ${dt.lbdY_mm} mm (Avail: ${dt.availAnchX_mm} / ${dt.availAnchY_mm} mm)</td></tr>
        <tr><td>Bar Spacing X / Y vs Max Limit (≤ ${dt.maxSp} mm)</td><td>${d.spacingX} / ${d.spacingY} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
    </div>
  `;
}

// -------------------- STAIRCASE VIEW --------------------
function renderStairResults(d, res) {
  const g = res.geometry, ld = res.loading, fl = res.flexure, sh = res.shear, df = res.deflection, dt = res.detailing, fs = res.formulaSheets;
  const pre = barPrefix(d.fy);
  renderBanner(
    `${d.ref} — Waist hw=${g.hw}mm, Leff=${g.Leff_m}m (${g.support === 'continuous' ? 'Continuous' : 'Simply Supported'}) C${d.fcu}`,
    res,
    [['Slope θ', `${g.slopeDeg}° (${g.nTreads}T)`], ['Bot / Top', `${pre}${d.diaMain}-${d.spacingMain} / ${pre}${d.diaTop}-${d.spacingTop}`], ['Cl. 3.10.2.2', df.stairBonus > 1 ? '+15% L/d Bonus' : 'Flight < 60%']]
  );

  const summaryBoxes = [
    ['Effective Span Leff', g.Leff_m, 'm'],
    ['Flight / Total Rise', `${g.Lflight_m}m / ${g.Hflight_m}m`, `(${g.flightPct}%)`],
    ['2R + G Comfort', g.twoRplusG, 'mm (550–700)'],
    ['Flight / Land ULS', `${ld.nFlight_kPa} / ${ld.nLand_kPa}`, 'kN/m²'],
    ['Reactions R1 / R2', `${ld.R1_kN_m} / ${ld.R2_kN_m}`, 'kN/m'],
    ['Design Mspan / Msup', `${ld.Mdes_kNm_m} / ${ld.Msup_kNm_m}`, 'kNm/m'],
    ['Eff. Depth d / d_top', `${g.d} / ${g.dTop}`, 'mm'],
    ['Shear v / vc', `${sh.v} / ${sh.vc}`, 'MPa'],
    ['Anchorage lbd (Main)', dt.lbdMain_mm, `mm (${Math.round(dt.lbdMain_mm / d.diaMain)}Ø)`]
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Staircase Elevation &amp; Rebar Detail</h2><span class="clause-tag">Cl. 3.10</span></div>
      ${renderStairSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">HK CoP 1987 Cl. 3.10</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, u]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${u}</span></div></div>`).join('')}
      </div>
      <div class="print-only-block" style="margin-top:10px;">
        <table class="calc-table">
          <tr><td><strong>Design Inputs (Materials &amp; Cover)</strong></td><td>fcu = C${d.fcu}, fy = ${d.fy} MPa (${pre}), cover = ${d.cover} mm, Support = ${g.support}</td></tr>
          <tr><td><strong>Staircase Geometry</strong></td><td>hw = ${g.hw} mm, R/G = ${g.riser}/${g.going} mm (${g.nTreads} treads / ${g.nRisers} risers), L1 = ${g.Lland1_m} m, Lf = ${g.Lflight_m} m, L2 = ${g.Lland2_m} m</td></tr>
          <tr><td><strong>Applied Loads</strong></td><td>Finishes = ${d.finishes_kPa} kPa, Live Qk = ${d.qk_kPa} kPa, Concrete γc = 24.0 kN/m³</td></tr>
          <tr><td><strong>Provided Reinforcement</strong></td><td>Bot Main: ${pre}${d.diaMain}-${d.spacingMain} (${fl.AsProvMain} mm²/m), Support Top: ${pre}${d.diaTop}-${d.spacingTop} (${fl.AsProvTop} mm²/m), Dist: ${pre}${d.diaDist}-${d.spacingDist} (${fl.AsProvDist} mm²/m)</td></tr>
        </table>
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Staircase Geometry &amp; Sloped Dead / Live Loading</h3><div class="check-clause">HK Building Regs (γc = 24.0 kN/m³) &amp; HK CoP Concrete 1987 Table 2.1</div></div><span class="badge badge-info">θ = ${g.slopeDeg}°</span></div>
      <table class="calc-table">
        <tr><td>Sloped Waist Concrete (24.0·hw/cosθ) &amp; Steps (24.0·R/2)</td><td>${ld.wWaist_kPa} + ${ld.wSteps_kPa} kN/m²</td></tr>
        <tr><td>Flight Dead Gk / Factored ULS n_flight</td><td>${ld.gkFlight_kPa} / <strong>${ld.nFlight_kPa} kN/m²</strong></td></tr>
        <tr><td>Landing Dead Gk / Factored ULS n_land</td><td>${ld.gkLand_kPa} / <strong>${ld.nLand_kPa} kN/m²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.loading)}
    </div>

    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>2. 3-Segment Static Analysis (Reactions, Zero-Shear x0 &amp; Moments)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.10 (${g.support === 'continuous' ? 'Continuous: 0.80·Mss' : 'Simply Supported: 1.00·Mss'})</div></div><span class="badge badge-info">M_span = ${ld.Mdes_kNm_m} kNm/m</span></div>
      <table class="calc-table">
        <tr><td>End Support Reactions R1 (Bottom) / R2 (Top)</td><td>${ld.R1_kN_m} / ${ld.R2_kN_m} kN/m (Vmax = ${ld.Vmax_kN_m} kN/m)</td></tr>
        <tr><td>Zero-Shear Position x0 &amp; Simply-Supported Moment Mss</td><td>x0 = ${ld.x0_m} m → Mss = ${ld.Mss_kNm_m} kNm/m</td></tr>
        <tr><td>Design Midspan Moment Mspan / Support Hogging Msup</td><td><strong>${ld.Mdes_kNm_m} / ${ld.Msup_kNm_m} kNm/m</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.analysis)}
    </div>

    <div class="check-card full-span ${fl.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. Waist Slab Flexure — Midspan Bottom, Support Top &amp; Distribution Steel</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.4.4, Cl. 3.10 &amp; Table 3.27 (As,min = ${fl.AsMin} mm²/m)</div></div>${badgeHtml(fl.pass)}</div>
      ${urBarHtml(fl.ur)}
      <table class="calc-table">
        <tr><td>Midspan Bottom Steel (${pre}${d.diaMain}-${d.spacingMain}): As,design / As,prov</td><td>${fl.AsDesignMain} / <strong>${fl.AsProvMain} mm²/m</strong> (UR=${fl.urMain})</td></tr>
        <tr><td>Support Top Steel (${pre}${d.diaTop}-${d.spacingTop}): As,design / As,prov</td><td>${fl.AsDesignTop} / <strong>${fl.AsProvTop} mm²/m</strong> (UR=${fl.urTop})</td></tr>
        <tr><td>Distribution Steel (${pre}${d.diaDist}-${d.spacingDist}): As,min / As,prov</td><td>${fl.AsMin} / <strong>${fl.AsProvDist} mm²/m</strong> (UR=${fl.urDist})</td></tr>
        <tr><td>Economical Suggestions (Bot / Top / Dist)</td><td>${fl.suggestedMain.split(' ')[0]} / ${fl.suggestedTop.split(' ')[0]} / ${fl.suggestedDist.split(' ')[0]}</td></tr>
      </table>
      ${formulaBlockHtml(fs.flexure)}
    </div>

    <div class="check-card full-span ${sh.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Waist Slab Shear Check (No Shear Links)</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.4.5 &amp; Table 3.9 (vmax ≤ 5.0 MPa)</div></div>${badgeHtml(sh.pass)}</div>
      ${urBarHtml(sh.ur)}
      <table class="calc-table">
        <tr><td>Maximum End Shear Force Vmax</td><td>${ld.Vmax_kN_m} kN/m</td></tr>
        <tr><td>Design Shear Stress v vs Concrete Capacity vc (vmax = ${sh.vMax})</td><td>${sh.v} vs <strong>${sh.vc} N/mm²</strong></td></tr>
      </table>
      ${formulaBlockHtml(fs.shear)}
    </div>

    <div class="check-card full-span ${df.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>5. Deflection Control Check (Span / Effective Depth)</h3><div class="check-clause">HK CoP Concrete 1987 Tables 3.10–3.11 (fs = 5/8·fy) &amp; Cl. 3.10.2.2</div></div>${badgeHtml(df.pass)}</div>
      ${urBarHtml(df.ur)}
      <table class="calc-table">
        <tr><td>Basic L/d × Mft × Stair Bonus (${df.basicRatio} × ${df.Mft} × ${df.stairBonus})</td><td>Allowable = <strong>${df.allowSpanDepth}</strong></td></tr>
        <tr><td>Actual Span/Depth Leff / d (fs = ${df.fs} MPa)</td><td><strong>${df.actualSpanDepth}</strong> (UR = ${df.ur})</td></tr>
      </table>
      ${formulaBlockHtml(fs.deflection)}
    </div>

    <div class="check-card full-span ${dt.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>6. Anchorage Length, Bar Spacing &amp; Re-Entrant Throat Detailing</h3><div class="check-clause">HK CoP Concrete 1987 Cl. 3.12.8 (Table 3.28) &amp; Cl. 3.12.11</div></div>${badgeHtml(dt.pass)}</div>
      <table class="calc-table">
        <tr><td>Tension Anchorage lbd (Main ${pre}${d.diaMain} / Top ${pre}${d.diaTop})</td><td><strong>${dt.lbdMain_mm} mm</strong> / <strong>${dt.lbdTop_mm} mm</strong> (fbu = ${dt.fbu} MPa)</td></tr>
        <tr><td>Bar Spacing (Main / Top / Dist) vs Max Limits</td><td>${dt.spacingMain}/${dt.maxMainSp}, ${dt.spacingTop}/${dt.maxMainSp}, ${dt.spacingDist}/${dt.maxDistSp} mm</td></tr>
      </table>
      ${formulaBlockHtml(fs.detailing)}
    </div>
  `;
}

init();
