# Week 4 · Impulsively started cylinder · Alex Blythe · 12 December 2026

## What changed
R13 is **not** the R12 steady, finite-cylinder comparison at 2.4% confinement. It uses Figure 4 of [Coutanceau & Bouard, JFM 79, Part 2 (1977), pp. 257–272](https://doi.org/10.1017/S0022112077000147), p. 260. Re = 40; D / tank diameter = 0.07. Time t* = Ut/D. Axial velocities in the cylinder frame are divided by translation speed U. A symmetric planar channel replaces the circular tank and omits cylinder ends. This cannot isolate the cause of the older 3D discrepancy.

## Mesh and solver
Two retained blind choices (GPT-6.3 Astra High / Gemini 4 Neon High), no new model calls. The same 96 × 96 upper-half mesh topology is used for both. Angular cells from downstream over 0–20–60–120–180°: 16/24/30/26 vs 18/26/28/24. To radius 3 D: 54 vs 58 layers with last/first widths 16 vs 25. Remaining layers to a rectangular boundary use ratio 13. Domain ±15 D, half-height 7.143 D. Initial uniform relative flow, stationary no-slip cylinder starting at t*=0, translating channel wall, uniform inlet and fixed outlet pressure. Ideal impulsive start, no fitted ramp or time shift.

OpenFOAM Foundation 10, pimpleFoam, laminar incompressible, backward, linearUpwind, 1 outer, 2 pressure correctors, 1 nonorthogonal correction. Primary Δt*=0.005, saved every 0.05 through 24; comparison 0.01. Separate 0.0025 check through last observation only. Local CPU. No new model or cloud charge measured. Primary wall clocks 229 / 241 s running concurrently. Both meshes passed checkMesh. All transient runs ended normally, saved fields finite, maximum normalized net boundary imbalance below 4e-12 at saved times. Peak Courant values Astra / Neon: 1.354 / 1.899 coarse time, 0.677 / 0.950 primary, 0.339 / 0.475 supplemental. These checks do not demonstrate time-step or grid independence.

## Readout and scoring
82 hand-read, identifiable marker centers from six series, not raw laboratory data. Omitted illegible or severely overlapping points. See profiles.csv for unrounded measurements, plot pixels and CFD. In the 1512 × 2268 raster x/D = 0.5 + (px − 417.5 − 0.002(py − 906))/160.45 and u/U = (906.2 + 0.002(px − 418) − py)/782.5. Figure abscissa starts at the rear surface **at x/D = 0.5**: the plotted coordinate is center-based. The rear-based numerical check grid specified in PLAN.md is shifted by +0.5 to compare in the same frame. No fitted offsets. Use the first angular cell beside symmetry and linear interpolation between actual axial cell centroid coordinates; u=0 on the rear surface. At each time find the first negative-to-positive zero and subtract 0.5 D for length, also on the sparse experimental series. Thus experimental lengths are estimates, not separately tabulated laboratory readings.

| t* | n | Lab L/D ≈ | Astra L/D | Neon L/D | Astra RMS/U | Neon RMS/U |
|---:|---:|---:|---:|---:|---:|---:|
|2.7|14|0.99|1.044|1.048|0.0440|0.0464|
|3.7|14|1.35|1.352|1.356|0.0220|0.0237|
|5.3|13|1.68|1.717|1.720|0.0137|0.0152|
|7.0|13|1.89|1.953|1.955|0.0126|0.0135|
|8.7|14|1.96|2.058|2.059|0.0206|0.0213|
|10.5|14|1.95|2.089|2.090|0.0204|0.0209|

Equal marker weights across times. RMS errors 0.02473 / 0.02610 U; signed CFD − experiment means −0.01541 / −0.01633 U. RMS between predictions 0.00157 U. RMS error at negative lab velocities 0.00954 / 0.00989 U vs 0.03444 / 0.03639 U at positive velocities. A ±2 pixel readout perturbation in each direction gives a combined RMS sensitivity scale ≈0.0062 U using worst local x shift plus y shift. Not experimental uncertainty or a confidence interval.

## Sensitivity and limits
From t*=0.5, compare profiles every 0.05 over 50 points at 0.1 to 5.0 D from the rear. Peak profile RMS change for 0.01 → 0.005: 0.00714 / 0.00698 U; 0.005 → 0.0025: 0.00604 / 0.00625 U. Both exceed the 0.005 U screen. Peak wake length changes were under 0.006 D, within the 0.01 D screen. Across measured stations only, supplemental RMS errors fell to 0.02216 / 0.02333 U. No change to primary scoring. No winner or demonstrated spatial convergence. Investigate start-up temporal resolution before attributing remaining differences to confinement.

Primary L/D at 20 → 24: 2.1470 → 2.1586 and 2.1480 → 2.1596. Same-domain simpleFoam controls at 2,000 iterations: 2.1723 / 2.1732. No lab scores beyond 10.5. The movie advances in presentation time between measurements and holds each observation. Streamlines are contours of vertically integrated instantaneous axial velocity on a resampled mirrored plane, not particle tracks. The gold wake marker uses native CFD samples, not the rendered image.
