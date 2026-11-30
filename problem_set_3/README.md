# US Food Aid and Civil Conflict

Problem Set 3 replication of Nunn and Qian (2014), American Economic Review
104(6), 1630–1666. We reproduce Table 2, column 6, and the recipient-group
comparison in Figures 3 and 4. The extension adds country-specific linear and
quadratic trends to both stages of the baseline IV model.

## Folder structure

    problem_set_3/
    ├── README.md        this file
    ├── replicate.R      master script: runs the whole analysis from the raw data
    ├── data/
    │   └── FAid_Final.dta   authors' data, unmodified
    ├── report/
    │   ├── 22580716_25753450_22611693_26748053_PS3.pdf   submitted report
    │   └── 22580716_25753450_22611693_26748053_PS3.tex   its LaTeX source
    └── results/         created by replicate.R (not tracked in git)

## Reproduce the results

Requirements: R (tested with 4.2.2 and 4.6.1). The only package used is
`foreign`, which ships with every standard R installation, so nothing needs to
be installed. From the repository root:

    cd problem_set_3
    Rscript --vanilla replicate.R

The script runs in under a minute. It reads `data/FAid_Final.dta`, builds the
analysis sample (4,089 country-years, 125 countries) and the controls, estimates
all specifications, and stops with an error if the baseline does not match the
published Table 2, column 6 to five decimals. It needs no random seed. It then
writes these files to `results/`:

| Output | Used in the report as | Contents |
| --- | --- | --- |
| `main.tex` | Table 1 | Published vs. replicated OLS, reduced form, first stage and 2SLS (Table 2, column 6) |
| `extension.tex` | Table 2 | Baseline, linear-trend and quadratic-trend 2SLS estimates with first-stage diagnostics |
| `conflict_and_wheat.pdf` | Figure 1 | Two-panel reconstruction of the paper's Figures 3 and 4 |
| `numbers.tex` | Numbers in the text | Every number quoted in the report, as LaTeX macros |
| `estimates.csv` | Appendix A.3 | All estimates, incl. the check without the income control |
| `figure_data.csv`, `session.txt` | Supporting | Plotted data and R session details |

## Build the report

The submitted report is `report/22580716_25753450_22611693_26748053_PS3.pdf`.
To rebuild it, run `replicate.R` first (the report reads its tables, figure and
numbers from `results/`), then compile the source twice from inside `report/`:

    cd report
    pdflatex 22580716_25753450_22611693_26748053_PS3.tex
    pdflatex 22580716_25753450_22611693_26748053_PS3.tex

## Data source

`data/FAid_Final.dta` is the unmodified analysis input from the
[authors' replication package](https://www.aeaweb.org/articles?id=10.1257/aer.104.6.1630),
available under **Additional Materials**. Dataset copyright 2014 American
Economic Association, licensed under
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
The full archive, original Stata code, and original output are available from
the publisher.

## Members

Albert Pumar 25-753-450, Gian-Franco Suter 22-580-716, Gabriel Roshardt 22-611-693, Adam Branny 26-748-053
