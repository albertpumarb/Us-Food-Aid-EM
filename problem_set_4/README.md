# Problem Set 4: interactive website

A website that explains Nunn and Qian (2014), "US Food Aid and Civil Conflict",
to a general audience. It reuses the Problem Set 3 replication: the same data,
the same main estimate (Table 2, column 6) and the same country-trends extension.

**Live site:** https://albertpumarb.github.io/Us-Food-Aid-EM/ (served from the `ps4-website` branch, see below)

## What is where

    docs/                     the website (this folder is what GitHub Pages serves)
    ├── index.html            all text and page structure
    ├── css/style.css         colours, fonts, layout
    ├── js/app.js             the globe, charts, table, calculator and quizzes
    ├── data/results.json     every number on the site (written by build_data.py)
    ├── data/world-110m.json  country shapes for the globe (Natural Earth, via world-atlas)
    └── vendor/               D3 and topojson-client, copied in so the site has no external scripts
    problem_set_4/
    ├── build_data.py         computes results.json from the authors' data
    ├── country_codes.csv     ISO codes and coordinates used to place countries on the globe
    └── README.md             this file

## How the numbers get onto the site

`build_data.py` is a Python port of `problem_set_3/replicate.R`. It reads
`problem_set_3/data/FAid_Final.dta`, re-estimates OLS, first stage, reduced form
and 2SLS for the baseline model and for the two country-trend extensions, and
writes `docs/data/results.json`. It stops with an error unless the baseline
matches the published Table 2, column 6 to five decimals. No number in a chart
or in the results table is typed by hand.

To rebuild the data file (needs Python 3 with pandas and numpy), from the repository root:

    pip install pandas numpy
    python problem_set_4/build_data.py

## Look at the site on your own computer

The page loads its data files, so it needs a small local server. From the repository root:

    python -m http.server 8000 -d docs

Then open http://localhost:8000 in a browser.

## Edit the site

- Text, headlines, summary box, exam questions: `docs/index.html`
- Colours and fonts: the variables at the top of `docs/css/style.css`
- Chart behaviour: `docs/js/app.js` (one clearly marked block per chart)

Commit and push to the `ps4-website` branch; GitHub Pages rebuilds the public site from that branch within a minute or two. Pushing to `main` does not change the site.

## How GitHub Pages is set up

Settings → Pages → "Build and deployment": Source = "Deploy from a branch",
Branch = `ps4-website`, folder = `/docs`. This is already switched on.
Test the public link in a private browser window.

## How the site is organised

One HTML file with five pages that the menu switches between (the address ends in
`#overview`, `#puzzle`, `#lottery`, `#result` or `#caveats`). `#exam` jumps to the exam
questions at the bottom of the result page. On the first visit in a browser session, a short
opening plays (loading, "Tap to enter", then the globe draws itself); with reduced
motion switched on it fades straight to the page, and later visits in the same session skip it.

| Page | Content |
| --- | --- |
| Overview | Globe with year slider, summary box "The paper in 60 seconds", abstract (plain language and original) |
| 1 The puzzle | Simulator with made-up data: why a simple comparison of aid and conflict misleads |
| 2 The harvest lottery | Raw-data chart (the paper's Figures 3 and 4); sliders change the recipient threshold and the years |
| 3 The result | Estimate chart with model and confidence-level toggles, results table, aid calculator; directly below them the three exam-style questions, progressively harder, with hints and solutions |
| 4 How sure? | Four caveats, including our country-trends extension |

Colours (set once at the top of `docs/css/style.css`): background `#0B0F14`,
text `#F4FFF6`, accent lime `#C0FF3E`, blue `#4361EE`.

## Problem Set 4 requirements

| Requirement | Where on the site |
| --- | --- |
| Summary box, question and takeaways in plain language | Overview, "The paper in 60 seconds" |
| Intuitive headline for every section | every page |
| At least one table | "The exact numbers" on page 3 (published vs. replicated vs. extension) |
| At least one chart with dynamic functionality | Two main visualizations: the harvest lottery chart (page 2; threshold and year range change the sample) and the estimate chart with the results table (page 3; model version and confidence level). Supporting: globe (year slider), aid calculator, Step 1 simulator |
| Three exam-style questions below the charts | bottom of page 3, directly below the estimate chart, results table and calculator |

## Sources and credits

- Nunn, N., & Qian, N. (2014). US Food Aid and Civil Conflict. *American Economic Review*, 104(6), 1630–1666. Data: authors' replication package, CC BY 4.0.
- Christian, P., & Barrett, C. B. (2017). Revisiting the Effect of Food Aid on Conflict. World Bank Policy Research Working Paper 8171.
- D3 (ISC licence), topojson-client (ISC), world-atlas / Natural Earth (public domain).
- Fonts: Fraunces, Inter, JetBrains Mono, STIX Two Text (SIL Open Font License), loaded from Google Fonts.

*Use of AI tools.* The website code was written with AI assistance (Claude), as the course encourages for Problem Set 4.
