# AGENTS.md — HKBD CoP Concrete 1987 Web App

## Project Overview
Zero-build, offline-capable static web application for reinforced concrete structural member design to the **Hong Kong Buildings Department Code of Practice for the Structural Use of Concrete 1987 (HKBD CoP Concrete 1987 / BS 8110:1985)**.

## Tech Stack
- Pure HTML5, CSS3 (warm bronze-amber heritage theme), ES Modules JavaScript (`type="module"`), SVG, and zero-dependency native OOXML `.xlsx` generation.
- No build tools, no npm packages, no external CDNs.

## Architecture
- `index.html` — Topbar navigation (7 RC modules), EN/繁體中文 toggle, Export Excel button, Print button, print header.
- `styles.css` — Warm amber-bronze theme (`--brand: #b45309`, `--brand-hover: #92400e`, `.btn-top.excel: #059669`) and A4 print layout.
- `js/rebar.js` — Shared HK CoP 1987 material constants (`C20–C60`, `T460` & `R250`), uniform stress block (`λs=0.90, x/d=0.50, K'=0.156, εcu=0.0035`), Table 3.9 shear (`vc`), `vmax <= 5.0 MPa`, Table 3.27 min steel, Table 3.28 bond (`β=0.50/0.28`).
- `js/beamEngine.js` — Beam Flexure (`Cl. 3.4.4.4`), Shear (`Cl. 3.4.5 / Table 3.9`), Torsion (`Cl. 3.4.5.13 / BS 8110-2`), Deflection (`Tables 3.10–3.12, fs=5/8·fy`), Crack/Anchorage (`Tables 3.28 & 3.30`).
- `js/slabEngine.js` — Two-way (`Table 3.15`) & One-way solid slabs, Table 3.9 shear, Table 3.11 deflection (`fs=5/8·fy`).
- `js/columnEngine.js` — Exact 25-point strain-compatibility N–M envelope (`0.9x` uniform block), Cl. 3.8 slenderness, Table 3.24 biaxial, Table 3.9 shear (`vmax <= 5.0 MPa`), Cl. 3.12.5–6 detailing (`0.8%–6.0%`).
- `js/wallEngine.js` — Cl. 3.9.3 In-plane & Out-of-plane N–M envelopes, Table 3.9 shear (`vmax <= 5.0 MPa`), Table 3.27 detailing (`0.40%` vert / `0.25%` T460 or `0.30%` R250 horiz).
- `js/punchingEngine.js` — Cl. 3.7.7 flat slab punching shear (face `v0 <= 5.0 MPa`, `u1` at 1.5d, shear links up to `2·vc`, successive 0.75d outer perimeters).
- `js/footingEngine.js` — Cl. 3.11 concentric & eccentric pad footing (`γc = 24.0 kN/m³`, SLS 4-corner bearing/uplift, ULS 4-face flexure, 1.0d one-way shear, clipped 1.5d punching, Table 3.28 anchorage).
- `js/stairEngine.js` — Cl. 3.10 waist-slab staircase (`γc = 24.0 kN/m³`, 3-segment equilibrium, Table 3.11 `fs=5/8·fy` + Cl. 3.10.2.2 `+15%` flight deflection bonus).
- `js/rcSvg.js` — Parametric CAD SVG diagrams and live N–M interaction charts.
- `js/exportExcel.js` — Zero-dependency native `.xlsx` exporter across all 7 modules (**100% live Excel formulas** on every calculated cell; only blue-shaded input cells hold constants; Column & Wall include live 25-point N–M envelope Sheet 2).
- `js/app.js` — UI state, 22 HK CoP 1987 presets, interactive sidebar, step-by-step calculation views.
- `js/i18n.js` — Bilingual EN / 繁體中文 dictionary (100% key parity).

## Key HKBD CoP Concrete 1987 Invariants (Do Not Regress!)
1. **Steel grades**: Grade 460 (`T`) and Grade 250 (`R`) with `γm = 1.15` (`fyd = 0.87·fy`).
2. **Uniform Stress Block**: `λs = 0.90, x_max/d = 0.50, K' = 0.156, εcu = 0.0035` for all concrete grades `C20–C60`; `z = d·[0.5 + √(0.25 − K/0.9)] ≤ 0.95d`.
3. **Max Shear & Torsion Stress**: `vmax = vtu = min(0.8·√fcu, 5.0 MPa)`.
4. **Table 3.9 `vc`**: `fcu` capped at 40 MPa; depth factor `(400/d)^0.25 >= 1.0` when minimum links are provided (beams, columns, walls), and `>= 0.67` without links (slabs, punching, footings, stairs).
5. **Deflection Service Stress**: `fs = (5/8)·fy·(As,req / As,prov)` (Table 3.11).
6. **Table 3.27 Min Steel & Table 3.28 Bond**: `0.13%/0.18%` (T460) vs `0.24%/0.32%` (R250); `β = 0.50` (T460) vs `0.28` (R250); Column `0.8%–6.0%`; Wall horizontal `0.25%` (T460) / `0.30%` (R250).
7. **Concrete Unit Weight**: `γc = 24.0 kN/m³` in Footing and Staircase dead loads.

## Verification Commands
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs
```
