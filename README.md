# CoP Concrete 1987 (SLS) — HKBD Structural Concrete Designer

A zero-build, offline-capable, bilingual (English / 繁體中文) structural reinforced concrete design suite complying with the **Hong Kong Buildings Department Code of Practice for the Structural Use of Concrete 1987 (HKBD CoP Concrete 1987)** using **Working Stress / Load-Factor (SLS) Design** (unfactored working loads `1.0·Gk + 1.0·Qk`, CP 114 heritage).

## 7 Integrated Design Modules (100% SLS Working Loads)
1. **RC Beam (`Cl. 3.1.3`, `Tables 3.1–3.3`, `Cl. 3.28`)** — Rectangular & Flanged T/L-beams, Load-Factor flexure (`Mr,c = 0.25·pcb·b·d²`, Elastic `m = 15` reference), working shear (`v ≤ 4·pv`, whole-shear link rule when `v > pv`), **Cl. 3.28 Torsion** (`vt` vs `pt`, `v + vt ≤ 3.5·pv`), `Table 3.3` `L/h` deflection, and `Table 3.1` `pba` anchorage (`+40%` deformed T460).
2. **RC Solid Slab (`Tables 3.1–3.3` & `Table 3.15`)** — Unfactored working UDL `w = 1.0·Gk + 1.0·Qk`, all 9 two-way edge restraint cases (`Table 3.15`) plus one-way simple, continuous, and cantilever slabs, working shear `v ≤ pv`, and `Table 3.3` `lx/h` deflection (`35/40`, `30/35/12`).
3. **RC Column (`Cl. 3.3`, `Tables 3.1–3.2` & `Table 3.9`)** — Short concentric working capacity `P0 = pcc·(Ac−Asc) + psc·Asc`, exact `Table 3.9` Long Column reduction `Cr`, dual 25-point Working-Load N–M interaction envelopes (`x-x` & `y-y`), biaxial interaction, working shear (`v ≤ pv / 4·pv`), and detailing (`0.8%–6.0%`).
4. **RC Structural Wall (`Tables 3.1–3.2` & `Table 3.9`)** — `Table 3.9` `Cr` slenderness reduction, in-plane & out-of-plane Working-Load N–M envelopes, working horizontal shear (`v ≤ pv / 4·pv`), and vertical/horizontal steel detailing (`0.40%` vert, `0.25%` T460 / `0.30%` R250 horiz).
5. **Flat Slab Punching Shear (`Cl. 3.7.6` & `Table 3.1`)** — Interior, edge & corner columns (rectangular or circular), **`h/2` critical perimeter**, face shear `v0 ≤ 4·pv`, perimeter shear `v1 ≤ pv` (or up to `2·pv` with whole-shear links), and `0.5h` outer rings.
6. **Pad Footing (100% SLS Working Loads)** — Concentric & eccentric column placement (`γc = 24.0 kN/m³`, `γs = 19.0 kN/m³`), 4-corner working soil bearing & kern uplift check, 4-face Load-Factor flexure, 1.0d one-way shear (`≤ pv`), clipped `h/2` punching shear (`≤ pv`, face `≤ 4·pv`), and `Table 3.1` `pba` anchorage.
7. **RC Staircase (100% SLS Working Loads)** — Unfactored sloped working dead & live load on plan (`1.0·Gk + 1.0·Qk`, `γc = 24.0 kN/m³`), 3-segment static equilibrium, Load-Factor flexure, waist shear `v ≤ pv`, and `Table 3.3` `Leff/hw` deflection (`30`/`35` + `15%` flight bonus).

## Key Capabilities
- **Authentic HKBD CoP Concrete 1987 (SLS) Provisions**: Concrete `C20–C45` (`Table 3.1` `pcc, pcb, pv, pt, pba, pbl`), Steel `T460` (`pst=230, psv=175, psc=175`) & `R250` (`pst=140, psv=140, psc=135`), `Cl. 3.1.6` `+25%` Wind Stress Increase (steel capped at `250 MPa`), `Table 3.3` `L/h`, and `Table 3.9` `Cr`.
- **Native Live-Formula Excel Export (`.xlsx`)**: One-click export for all 7 modules with zero external libraries. Only blue-shaded input cells hold constants; every calculated cell and status badge is a live Excel formula (including dual live 25-point Working-Load N–M sheets for Column and Wall).
- **HKBD Submission-Grade Calculation Sheets**: Step-by-step symbolic equations and numeric substitutions on screen and in A4 Print/PDF mode, paired with parametric CAD SVG cross-sections and Working-Load N–M interaction plots.

## Running Locally
```bash
python3 -m http.server 8767
# Open http://localhost:8767
```

## Verification
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs
```
