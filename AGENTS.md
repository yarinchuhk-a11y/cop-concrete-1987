# AGENTS.md — HKBD CoP Concrete 1987 (SLS Working Stress / Load-Factor) Web App

## Project Overview
Zero-build, offline-capable static web application for reinforced concrete structural member design to the **Hong Kong Buildings Department Code of Practice for the Structural Use of Concrete 1987 (HKBD CoP Concrete 1987)** using **Working Stress / Load-Factor (SLS) Design** (CP 114 heritage) with **unfactored working loads (`1.0·Gk + 1.0·Qk`)**.

## Tech Stack
- Pure HTML5, CSS3 (warm bronze-amber heritage theme), ES Modules JavaScript (`type="module"`), SVG, and zero-dependency native OOXML `.xlsx` generation.
- No build tools, no npm packages, no external CDNs.

## Architecture
- `index.html` — Topbar navigation (7 RC modules), EN/繁體中文 toggle, Export Excel button, Print button, print header.
- `styles.css` — Warm amber-bronze theme (`--brand: #b45309`, `--brand-hover: #92400e`, `.btn-top.excel: #059669`) and A4 print layout.
- `js/rebar.js` — Authentic HKBD CoP 1987 SLS tables & helpers:
  - Concrete Grades `C20–C45` (`Table 3.1`: `pcc, pcb, pv, pt, pba, pbl`, `pv` capped at `0.90 MPa` for C35+, `pvMax = 4·pv`, `pvTorsMax = 3.5·pv`).
  - Steel Grades `T460` (`pst=230, psv=175, psc=175`) & `R250` (`pst=140, psv=140, psc=135`) (`Table 3.2`).
  - `Cl. 3.1.6` Wind Combination (`+25%` permissible stresses; steel tensile stress capped at `250 MPa`).
  - `Table 3.3` Span/Overall Depth (`L/h`) ratios, `Table 3.9` Long Column Reduction `Cr`, Modular Ratio `m = 15`, and Load-Factor Flexure solver (`Mr,c = 0.25·pcb·b·d²`).
- `js/beamEngine.js` — Load-Factor Flexure (`Cl. 3.1.3` + Elastic `m=15` ref), Working Shear (`v = Q/(bw·la) ≤ 4·pv`, whole-shear link rule when `v > pv`), `Cl. 3.28` Torsion (`vt` vs `pt`, `v + vt ≤ 3.5·pv`), `Table 3.3` `L/h` deflection, `Table 3.1` `pba` anchorage (`+40%` deformed T460).
- `js/slabEngine.js` — Unfactored working UDL `w = 1.0·Gk + 1.0·Qk`, Two-way (`Table 3.15`) & One-way slabs, Load-Factor flexure, Working shear `v ≤ pv`, `Table 3.3` `lx/h` deflection.
- `js/columnEngine.js` — Short concentric `P0 = pcc·(Ac−Asc) + psc·Asc`, `Table 3.9` `Cr` reduction (`P_allow = Cr·P0`), Dual 25-point Working-Load N–M Envelopes (`pcc` over `0.85x`, steel `[-pst, +psc]`), biaxial interaction `Mx/(Cr·McapX) + My/(Cr·McapY) ≤ 1.0`, working shear `v ≤ pv / 4·pv`, detailing `0.8%–6.0%`.
- `js/wallEngine.js` — `Table 3.9` `Cr`, Out-of-plane & In-plane Working-Load N–M Envelopes, working horizontal shear `v ≤ pv / 4·pv`, vertical/horizontal steel detailing (`0.40%` vert / `0.25%` T460 or `0.30%` R250 horiz).
- `js/punchingEngine.js` — `Cl. 3.7.6` critical perimeter at **`h/2`** from column face (`la = 0.87·d`), face `v0 ≤ 4·pv`, perimeter `v1 ≤ pv` (or up to `2·pv` with whole-shear links), `0.5h` outer rings.
- `js/footingEngine.js` — **100% SLS Working Loads ONLY** (`Nsls, Mxsls, Mysls`, `γc = 24.0 kN/m³`, `γs = 19.0 kN/m³`), 4-corner bearing & kern uplift, 4-face Load-Factor flexure, 1.0d one-way shear (`≤ pv`), clipped `h/2` punching (`≤ pv`, face `≤ 4·pv`), `Table 3.1` `pba` anchorage.
- `js/stairEngine.js` — Unfactored working loads `1.0·Gk + 1.0·Qk` (`γc = 24.0 kN/m³`), 3-segment equilibrium, Load-Factor flexure, waist shear `v ≤ pv`, `Table 3.3` `Leff/hw` deflection (`30`/`35` × `1.15` bonus if flight ≥ 60%).
- `js/rcSvg.js` — Parametric CAD SVG diagrams and Working-Load N–M interaction plots.
- `js/exportExcel.js` — Zero-dependency native `.xlsx` exporter across all 7 modules (**100% live Excel formulas** on every calculated cell; only blue-shaded input cells hold constants; Column & Wall include dual live 25-point Working-Load N–M sheets).
- `js/app.js` — UI state, 22 SLS working-load presets, `+25% Wind Combination (Cl. 3.1.6)` toggle, step-by-step calculation views.
- `js/i18n.js` — Bilingual EN / 繁體中文 dictionary (100% key parity).

## Key HKBD CoP Concrete 1987 (SLS) Invariants (Do Not Regress!)
1. **Unfactored Working Loads (SLS) ONLY**: `w = 1.0·Gk + 1.0·Qk`. Never apply ULS factors (`1.4·Gk + 1.6·Qk`) or BS 8110 `0.87·fy` / `K' = 0.156`.
2. **Table 3.1 Concrete Permissible Stresses (`C20–C45`)**: `pcb = 6.7–15.0 MPa`, `pcc = 5.0–11.3 MPa`, `pv = 0.67–0.90 MPa` (capped at `0.90 MPa` for C35+), `pvMax = 4·pv`, `pvTorsMax = 3.5·pv`, `pt = 0.16–0.21 MPa`, `pba = 0.80–1.00 MPa` (`×1.4` deformed T460).
3. **Table 3.2 Steel Permissible Stresses**: `T460` (`pst=230, psv=175, psc=175 MPa`), `R250` (`pst=140, psv=140, psc=135 MPa`).
4. **Cl. 3.1.6 Wind Increase**: `+25%` permissible stresses for wind combinations; steel tensile stress strictly capped at `250 MPa`.
5. **Load-Factor Flexure**: `Mr,c = 0.25·pcb·b·d²`, `la = d·[0.5 + √(0.25 − 0.75·K)] ≤ 0.95d`, `Ast = M / (pst·la)`.
6. **Whole-Shear Link Rule**: When `v > pv`, shear links carry the **entire** working shear `Asv/sv = Q / (psv·la)`.
7. **Table 3.3 Span / Overall Depth (`L/h`)**: Beams `20/25/10`; 1W Slabs `30/35/12`; 2W Slabs `35/40`; Stairs `30/35` (+15% if flight ≥ 60%).
8. **Table 3.9 Long Column Reduction `Cr`**: `λ ≤ 15 → 1.0`; `15..33 → 1 − (λ−15)/30`; `33..57 → 0.4 − (λ−33)/60`; `λ ≥ 57 → 0.0`.
9. **Cl. 3.7.6 Punching Shear**: Critical perimeter at **`h/2`** from column face.

## Verification Commands
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs
```
