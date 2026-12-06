# CoP Concrete 1987 — HKBD Structural Concrete Designer

A zero-build, offline-capable, bilingual (English / 繁體中文) structural reinforced concrete design suite complying with the **Hong Kong Buildings Department Code of Practice for the Structural Use of Concrete 1987 (HKBD CoP Concrete 1987 / BS 8110:1985)**.

## 7 Integrated Design Modules
1. **RC Beam (`Cl. 3.4` & `Cl. 3.4.5.13`)** — Rectangular & Flanged T/L-beams, singly/doubly reinforced (`K' = 0.156`), Table 3.9 shear (`vmax ≤ 5.0 MPa`), combined **Torsion & Shear-Torsion** (`Cl. 3.4.5.13 / BS 8110-2`), deflection (`Tables 3.10–3.12, fs = 5/8·fy`), crack spacing & Table 3.28 tension anchorage.
2. **RC Solid Slab (`Cl. 3.5` & `Table 3.15`)** — All 9 two-way edge restraint cases (`Table 3.15`) plus one-way simple, continuous, and cantilever slabs.
3. **RC Column (`Cl. 3.8` & `Table 3.24`)** — Exact 25-point strain-compatibility N–M interaction envelope (`0.9x` uniform stress block), braced/unbraced slenderness, Table 3.24 biaxial bending, axial-enhanced shear (`vmax ≤ 5.0 MPa`), and Cl. 3.12.5–6 detailing (`0.8%–6.0%`).
4. **RC Structural Wall (`Cl. 3.9.3` & `Table 3.27`)** — In-plane & out-of-plane N–M envelopes, slenderness additional moments, in-plane horizontal shear, and Table 3.27 vertical/horizontal reinforcement checks (`0.40%` vert, `0.25%` T460 / `0.30%` R250 horiz).
5. **Flat Slab Punching Shear (`Cl. 3.7.7`)** — Interior, edge & corner columns (rectangular or circular), moment transfer magnification `β` (`Cl. 3.7.6.2`), face shear `v0 ≤ 5.0 MPa`, basic 1.5d perimeter `u1`, shear links up to `2·vc`, and successive 0.75d outer perimeters.
6. **Pad Footing (`Cl. 3.11`)** — Concentric & eccentric column placement (`γc = 24.0 kN/m³`), 4-corner SLS soil bearing & kern uplift check, 4-face ULS flexure, 1.0d one-way shear, clipped 1.5d punching shear, banding (`Cl. 3.11.3.2`), and Table 3.28 anchorage.
7. **RC Staircase (`Cl. 3.10`)** — Sloped dead load on plan (`γc = 24.0 kN/m³`), exact 3-segment static analysis, midspan/support/distribution flexure, waist shear, and deflection with `Cl. 3.10.2.2` `+15%` flight bonus (`fs = 5/8·fy`).

## Key Capabilities
- **Authentic HKBD CoP Concrete 1987 Provisions**: Grade 460 (`T`) & Mild Steel Grade 250 (`R`) steel grades, uniform `K' = 0.156` / `λs = 0.90` stress block across `C20–C60`, `vmax = vtu ≤ 5.0 MPa`, Table 3.9 `(400/d)^0.25 ≥ 1.0` with minimum links, and `fs = (5/8)·fy` deflection service stress.
- **Native Live-Formula Excel Export (`.xlsx`)**: One-click export for all 7 modules with zero external libraries. Only blue-shaded input cells hold constants; every calculated cell and status badge is a live Excel formula (including live 25-point strain-compatibility N–M sheets for Column and Wall).
- **HKBD Submission-Grade Calculation Sheets**: Step-by-step symbolic equations and numeric substitutions on screen and in A4 Print/PDF mode, paired with parametric CAD SVG cross-sections and N–M interaction plots.

## Running Locally
```bash
python3 -m http.server 8767
# Open http://localhost:8767
```

## Verification
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs
```
