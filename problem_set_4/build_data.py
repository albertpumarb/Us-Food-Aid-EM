"""Build the data file behind the Problem Set 4 website.

Run from the repository root:

    python problem_set_4/build_data.py

It reads the authors' unmodified data (problem_set_3/data/FAid_Final.dta) and
problem_set_4/country_codes.csv (ISO codes and coordinates for the globe),
re-estimates every number shown on the website and writes docs/data/results.json.
The estimation is a line-by-line Python port of problem_set_3/replicate.R, and the
script stops with an error if the baseline does not match the published
Table 2, column 6 of Nunn and Qian (2014) to five decimals.

Only pandas and numpy are needed.
"""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "problem_set_3" / "data" / "FAid_Final.dta"
OUT = ROOT / "docs" / "data" / "results.json"

MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]


# ----------------------------------------------------------------------------
# 1. Sample and variables (same steps as replicate.R)
# ----------------------------------------------------------------------------
def load_sample():
    d = pd.read_stata(DATA, convert_categoricals=False)
    assert not d.duplicated(["obs", "year"]).any()

    # Last year's US wheat production, built BEFORE dropping pre-1971 years.
    last_year = d[["obs", "year", "US_wheat_production"]].copy()
    last_year["year"] += 1
    last_year = last_year.rename(columns={"US_wheat_production": "lag_wheat"})
    d = d.merge(last_year, on=["obs", "year"], how="left")
    d["lag_wheat"] = d["lag_wheat"] / 1000           # thousand metric tons
    d["instrument"] = d["lag_wheat"] * d["fadum_avg"]
    d["wheat_aid"] = d["wheat_aid"] / 1000           # thousand metric tons
    d = d[(d["year"] >= 1971) & (d["year"] <= 2006)].copy()
    d["ln_rgdpch"] = np.log(d["rgdpch"]) if "ln_rgdpch" not in d else d["ln_rgdpch"]
    d["gdp_avg"] = d.groupby("risocode")["ln_rgdpch"].transform("mean")

    weather = [f"all_{kind}_{m}" for kind in ("Precip", "Temp") for m in MONTHS]
    weather_x = [w + "_x_regularity" for w in weather]
    for w, wx in zip(weather, weather_x):
        d[wx] = d[w] * d["fadum_avg"]
    d["oil_exposure"] = d["oil_price_2011_USD"] * d["fadum_avg"]
    d["income_exposure"] = np.log(d["USA_rgdpch"]) * d["fadum_avg"]
    d["pres_exposure"] = d["US_president_democ"] * d["fadum_avg"]

    country_averages = ["gdp_avg", "real_usmilaid_avg", "real_us_nonfoodaid_ecaid_avg",
                        "recipient_pc_cereals_prod_avg", "cereal_pc_import_quantity_avg"]
    yearly_controls = weather + weather_x + ["oil_exposure", "income_exposure", "pres_exposure"]
    required = yearly_controls + country_averages + ["intra_state", "wheat_aid", "instrument"]
    s = d[d[required].notna().all(axis=1) & (d["risocode"] != "") & (d["wb_region"] != "")]
    s = s.sort_values(["risocode", "year"]).reset_index(drop=True)
    assert len(s) == 4089 and s["risocode"].nunique() == 125
    return s, yearly_controls, country_averages


# ----------------------------------------------------------------------------
# 2. Estimation
# ----------------------------------------------------------------------------
def dummies(series):
    return pd.get_dummies(series, dtype=float).to_numpy()


def design_matrix(s, yearly_controls, country_averages, trend_order=0):
    """Everything that is 'held fixed': fixed effects, controls and (optionally) country trends."""
    country = dummies(s["risocode"])
    year = dummies(s["year"])
    blocks = [country,
              dummies(s["wb_region"].astype(str) + "_" + s["year"].astype(str)),
              s[yearly_controls].to_numpy(float)]
    blocks += [year * s[[c]].to_numpy(float) for c in country_averages]
    time = (s["year"] - 1971).to_numpy(float)[:, None]
    for power in range(1, trend_order + 1):
        blocks.append(country * time ** power)
    X = np.hstack(blocks)
    return X / np.maximum(np.sqrt((X ** 2).sum(axis=0)), 1e-12)


def estimate(s, W):
    """OLS, reduced form, first stage and 2SLS after partialling out W.

    Standard errors are clustered by country. Like Stata, OLS-type regressions get a
    small-sample correction and 2SLS (ivreg2) does not.
    """
    n, g = len(s), s["risocode"].nunique()
    # Rank-revealing QR, as in R's qr(): W contains collinear columns by construction.
    q, r = np.linalg.qr(W)
    rank = int((np.abs(np.diag(r)) > 1e-8).sum())
    if rank < W.shape[1]:
        rank = int(np.linalg.matrix_rank(W, tol=1e-8))
    V = s[["intra_state", "wheat_aid", "instrument"]].to_numpy(float)
    resid = V - W @ np.linalg.lstsq(W, V, rcond=None)[0]
    y, x, z = resid.T
    df = n - rank - 1
    correction = (g / (g - 1)) * ((n - 1) / df)
    clusters = pd.factorize(s["risocode"])[0]

    def fit(outcome, regressor, instrument=None, adjustment=correction):
        instrument = regressor if instrument is None else instrument
        denominator = (instrument * regressor).sum()
        beta = (instrument * outcome).sum() / denominator
        score = instrument * (outcome - regressor * beta)
        cluster_sums = np.bincount(clusters, weights=score)
        se = math.sqrt(adjustment * (cluster_sums ** 2).sum()) / abs(denominator)
        return beta, se

    fits = {"ols": fit(y, x), "reduced_form": fit(y, z),
            "first_stage": fit(x, z), "iv": fit(y, x, z, 1.0)}
    return {name: {"beta": b, "se": se} for name, (b, se) in fits.items()} | {
        "first_stage_F": (fits["first_stage"][0] / fits["first_stage"][1]) ** 2,
        "n": n, "countries": g, "rank": rank}


def normal_p(t):
    return math.erfc(abs(t) / math.sqrt(2))


# ----------------------------------------------------------------------------
# 3. Run everything and write the JSON file
# ----------------------------------------------------------------------------
def main():
    s, yearly_controls, country_averages = load_sample()
    specs = {
        "baseline": estimate(s, design_matrix(s, yearly_controls, country_averages, 0)),
        "linear_trends": estimate(s, design_matrix(s, yearly_controls, country_averages, 1)),
        "quadratic_trends": estimate(s, design_matrix(s, yearly_controls, country_averages, 2)),
    }
    for spec in specs.values():
        spec["iv"]["p"] = normal_p(spec["iv"]["beta"] / spec["iv"]["se"])

    # Published Table 2, column 6. The paper reports the reduced form x1,000,
    # i.e. per million tons of US wheat instead of per thousand tons.
    published = {"ols": (-0.00005, 0.00017), "reduced_form": (0.00909, 0.00322),
                 "first_stage": (0.00358, 0.00103), "iv": (0.00254, 0.00088)}
    base = specs["baseline"]
    scale = {"ols": 1, "reduced_form": 1000, "first_stage": 1, "iv": 1}
    for name, (b, se) in published.items():
        got = (round(base[name]["beta"] * scale[name], 5), round(base[name]["se"] * scale[name], 5))
        assert got == (b, se), (name, got, (b, se))
    print("Baseline matches published Table 2, column 6.")

    # ISO numeric codes and map coordinates, used to place countries on the globe.
    codes = pd.read_csv(Path(__file__).with_name("country_codes.csv"), dtype={"iso_numeric": str})
    codes = codes.set_index("iso3")
    countries = []
    for iso, c in s.groupby("risocode"):
        countries.append({
            "iso": iso, "id": codes.loc[iso, "iso_numeric"],
            "lat": float(codes.loc[iso, "lat"]), "lng": float(codes.loc[iso, "lng"]), "name": c["recipient_country"].iloc[0], "region": c["wb_region"].iloc[0],
            "regularity": round(float(c["fadum_avg"].iloc[0]), 4),
            "years": c["year"].astype(int).tolist(),
            "conflict": c["intra_state"].astype(int).tolist(),
            "aid": [round(float(v), 3) for v in c["wheat_aid"]],   # thousand tons
        })
    harvest = s.groupby("year")["lag_wheat"].first()
    out = {
        "specs": specs,
        "published": {k: {"beta": b, "se": se} for k, (b, se) in published.items()},
        "published_F": 12.10,
        "sample": {"n": len(s), "countries": int(s["risocode"].nunique()),
                   "mean_conflict": float(s["intra_state"].mean()),
                   "mean_aid": float(s["wheat_aid"].mean()),
                   "median_regularity": float(s.groupby("risocode")["fadum_avg"].first().median())},
        "harvest_prev_year": {int(y): round(float(v) / 1000, 3) for y, v in harvest.items()},  # million tons
        "countries": countries,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, separators=(",", ":")))
    print(f"Wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")
    for name, spec in specs.items():
        print(name, {k: (round(v["beta"], 5), round(v["se"], 5)) for k, v in spec.items() if isinstance(v, dict)},
              "F", round(spec["first_stage_F"], 2), "p", round(spec["iv"]["p"], 3))


if __name__ == "__main__":
    main()
