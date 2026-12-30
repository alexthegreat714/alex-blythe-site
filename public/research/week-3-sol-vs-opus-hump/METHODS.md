# Week 3 experimental method

## Experiment

Greenblatt, Paschal, Yao, Harris, Schaeffler and Washburn measured flow over a wall-mounted hump in the NASA Langley wind tunnel. We selected the baseline with flow control off. The hump accelerates the boundary layer over the crest and drives separation on the descent. We used center-span static pressure from this experiment and the companion oil-film measurements of wall friction. Centerline particle-image velocimetry gave reattachment at 1.10 ± 0.005 chord. The separate off-center oil-film estimate was 1.11 ± 0.003 chord. [Peer-reviewed experiment](https://doi.org/10.2514/1.13817) · [Peer-reviewed friction measurements](https://doi.org/10.2514/1.14192) · [Experimental precursor, Table 2](https://ntrs.nasa.gov/api/citations/20040084074/downloads/20040084074.pdf)

We downloaded the baseline validation tables and the original workshop tables independently. The scorer requires exact numerical agreement for every coordinate, pressure, friction value and friction uncertainty. All 126 pressure rows and 135 friction rows matched. The position-dependent friction bands are those in the archive. A count inside those bands describes these spatial samples. It does not establish a probability of model accuracy. [Validation archive](https://tmbwg.github.io/turbmodels/nasahump_val.html) · [Original workshop data](https://tmbwg.github.io/turbmodels/Other_exp_Data/CFDVAL2004/case3expdata.html)

## Operator design

Fresh Sol 6.2 and Opus 5.5 sessions received the same input-only brief. Both used high reasoning effort. Sol ran in a non-forked model session instructed to use no tools. Opus ran with its tools disabled. Its final call received its original proposal and trial feedback. Neither operator received the paper identity, reference values, other operator's design, or experimental scores. The coordination process had access to the references. Prior exposure in pretraining cannot be excluded.

Each operator selected a structured grid, saw common-control and own-trial CFD diagnostics, then chose one final grid before scoring. The runner fixed the geometry, turbulence closure, wall treatment, discretization, extraction, CPU limit, and maximum iterations. Operators could choose grid aspect distribution, the number of cells in each of seven horizontal strips and the first cell height. This tests a bounded mesh design decision. Neither model authored its own solver or had free choice of topology. [Shared brief](brief.txt) · [Protocol](protocol.json)

| Grid | Cells across seven strips, inlet to outlet | First full cell height / chord |
|---|---|---:|
| Shared control | 28, 24, 30, 26, 36, 24, 24 | 0.000100 |
| Sol trial | 31, 20, 24, 19, 43, 21, 34 | 0.000035 |
| Sol selected | 29, 19, 22, 19, 43, 24, 36 | 0.000048 |
| Opus trial | 24, 24, 30, 28, 40, 26, 20 | 0.000040 |
| Opus selected | 23, 23, 30, 26, 42, 24, 24 | 0.000040 |

Strip boundaries in chord lengths are −2.14, 0, 0.4, 0.65, 0.8, 1.2, 1.6 and 4. The two operators independently selected 192 × 64 cells. Sol increased first-cell height after its trial produced maximum y+ of 0.73, then increased resolution downstream. Opus retained the first height that produced maximum y+ of 0.83 and reduced spacing jumps at 0.8 and 1.6 chord. Independent verification increased each direction by 1.5 and reduced the first height by 1.5. A separate crossover swapped wall spacings between final horizontal allocations at the original cell count. Changing the first height also changes the vertical growth ratio. [Sol's decision](sol_final.json) · [Opus's decision](opus_final.json) · [Crossover protocol](crossover_protocol.txt)

## Flow model and scoring

The Foundation OpenFOAM 10 simpleFoam runner used steady incompressible SST with a smooth, low-Reynolds-number floor, slip roof and no flow-control plenum. The fixed chord was 0.42 m, reference speed 34.6 m/s and workshop Reynolds number 936,000. The journal reports 929,000. The highest-resolution published no-plenum mesh supplied the floor and contoured roof coordinates. Each design discretizes those boundaries by linear segments. The inlet at −2.14 chord uses the measured velocity profile, linear interpolation from zero at the wall, and a constant continuation above the highest measurement. Inlet turbulence values of k = 0.05 m²/s² and omega = 100 s⁻¹ were assumptions. The 2-D approximation, inlet assumptions, closure and finite solver time are shared sources of error. [Geometry and grid documentation](https://tmbwg.github.io/turbmodels/nasahump_grids.html)

The pressure coefficient uses the outermost inlet cell as the upstream static pressure datum and the fixed reference dynamic pressure. The friction coefficient uses the negative OpenFOAM wall-shear vector projected onto the local downstream tangent. Linear interpolation aligns predictions with the archived coordinates. The primary statistic is pointwise mean absolute pressure-coefficient error. Friction MAE, friction hits inside uncertainty, and downstream negative-to-positive shear crossings are secondary. No offsets were fitted. Multiple downstream crossings make a unique reattachment score unresolved. Published coordinates and all CFD interpolants and signed deltas are preserved. [Scorer](score.py) · [Station deltas](station_deltas.csv)

## Run limits and commissioning

Each model had one CPU per solver process, 25 minutes cumulative solver wall time and a 75-minute elapsed allowance. Each main solve had a 350-second cap and a 1,200-iteration ceiling. Containers had networking disabled. Predictions use the last fully written 100-iteration checkpoint. Refined meshes reached fewer iterations under that cap, so we also compare all four grids at their latest common checkpoint. All scored cases triggered the OpenFOAM high-aspect-ratio check. The raw logs record aspect ratio, cell volume, skewness and non-orthogonality.

The original uniform axial start yielded unphysical fields in commissioning on the control and first Sol trial. Before design feedback and scoring, the coordinator initialized velocity along the curved passage, tightened the pressure solve and lowered relaxation for every production case. Both discarded attempts remain in the raw evidence. The conservative time accounting charges both startup attempts to both models. The crossover received the same remaining allowance per operator. [Commissioning amendment](protocol_amendment.json) · [Pinned solver and case generator](run.py)

Downstream experimental responses stayed outside the operator prompts and solver mounts. The coordinator hashed the CFD predictions, inputs, decisions and solver logs before running the scorer. Full solver cases are in D:/Aero/week3_hump_mesh. [Prediction and log hashes](seal.json) · [CFD field extracts](evidence) · [All checkpoint scores](scores.json)
