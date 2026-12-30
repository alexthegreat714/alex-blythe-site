# AI Engineering Analysis Against Test Data — Weeks 1–5

Public benchmark reports, experimental reference tables, OpenFOAM / CalculiX input decks, and downloadable scoring archives (`benchmark-data.zip`) for five weekly blinded AI engineering comparisons against peer-reviewed wind-tunnel and laboratory data.

**Web hub:** [https://alex-blythe.com/software/ai-engineering-recap/](https://alex-blythe.com/software/ai-engineering-recap/)

| Week | Benchmark & Reference | Solver | Models | Folder & Archive |
|---|---|---|---|---|
| **Week 1** | Backward-Facing Step ([Driver & Seegmiller, AIAA 1985](https://doi.org/10.2514/3.8890)) | OpenFOAM 10 (`simpleFoam`, k-ω SST) | GPT-6.2 Sol vs. GPT-6.2 Astra | [`week-1-sol-vs-astra/`](./week-1-sol-vs-astra/) · [Web report](https://alex-blythe.com/research/week-1-sol-vs-astra/) |
| **Week 2** | Large-Deflection Cantilever FEA ([Patuelli et al., Aerospace 2024](https://doi.org/10.3390/aerospace11040255)) | CalculiX 2.20 | GPT-6.2 Sol vs. Astra (+ Opus 5.5 modal follow-up) | [`week-2-sol-vs-astra-fea/`](./week-2-sol-vs-astra-fea/) · [Web report](https://alex-blythe.com/research/week-2-sol-vs-astra-fea/) |
| **Week 3** | NASA Wall-Mounted Hump ([Naughton et al., AIAA 2006](https://doi.org/10.2514/1.14192)) | OpenFOAM 10 (`simpleFoam`, k-ω SST) | GPT-6.2 Sol vs. Claude Opus 5.5 | [`week-3-sol-vs-opus-hump/`](./week-3-sol-vs-opus-hump/) · [Web report](https://alex-blythe.com/research/week-3-sol-vs-opus-hump/) |
| **Week 4** | Impulsively Started Cylinder Wake ([Coutanceau & Bouard, JFM 1977](https://doi.org/10.1017/S0022112077000147)) + CHT ([Qu & Mudawar 2002](https://doi.org/10.1016/S0017-9310(01)00337-4)) | OpenFOAM 10 (`pimpleFoam`) | GPT-6.3 Astra vs. Gemini 4 Neon (CHT: Sol vs. Neon) | [`week-4-astra-vs-neon-cylinder/`](./week-4-astra-vs-neon-cylinder/) · [Web report](https://alex-blythe.com/research/week-4-astra-vs-neon-cylinder/) |
| **Week 5** | NACA 4412 Trailing-Edge Separation ([Coles & Wadcock, AIAA 1979](https://doi.org/10.2514/3.61127)) | OpenFOAM 10 (`simpleFoam`, SA & k-ω SST) | Gemini 4 Neon vs. Claude Opus 5.6 | [`week-5-neon-vs-opus-naca4412/`](./week-5-neon-vs-opus-naca4412/) · [Web report](https://alex-blythe.com/research/week-5-neon-vs-opus-naca4412/) |

Each week folder contains a standalone report (`index.html`), summary figures, and a `benchmark-data.zip` archive preserving the available blind prompts, model proposals/hashes, solver dictionaries, CSV/JSON metrics, and scoring scripts.
