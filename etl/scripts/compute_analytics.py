"""Spatial analytics engine (DECISIONS.md D-013) -> cartolith.grid_* tables.

Precomputes the statistical layers behind the comprehensive GIS report:

1. Analysis grid  — ~1km hexagons (ST_HexagonGrid, EPSG:3857) over the
   road-network + POI footprint; per-cell features aggregated in SQL
   (mean/max AADT, distinct road sections, density-apportioned population,
   SA2 median income, POI counts per category).
2. Getis-Ord Gi*  — hotspot/coldspot z-scores of existing-competitor
   clustering per vertical (Getis & Ord 1992; Ord & Getis 1995), binary
   k-nearest-neighbour weights including self, ArcGIS-style 90/95/99%
   confidence classes. Cold spots on a high-traffic corridor are the gap.
3. Pearson correlations — full feature correlation matrix with two-tailed
   p-values, plus per-feature point-biserial r against each vertical's
   presence label (the "r values" in the report methodology).
4. SVM suitability — RBF-kernel Support Vector Machine per vertical, trained
   on presence/absence of that vertical's POIs (features: traffic,
   population, income, road density, surrounding commercial activity —
   target category excluded to avoid label leakage). Outputs a calibrated
   probability surface; 5-fold cross-validated ROC-AUC is stored with the
   model so report copy can state performance honestly (D-007 posture).

Heavy statistics run here in ETL — never in the API Lambda (D-013): outputs
are plain PostGIS rows served by the existing tile registry and scoring SQL.

Derived data: the grid is fully rebuilt on every run (no stale rows).
Run after the three loaders:  python scripts/compute_analytics.py
"""

import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy import special, stats
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.neighbors import NearestNeighbors
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402

SCHEMA_FILES = [
    cfg.REPO_ROOT / "db" / "init" / "003_analytics.sql",
    cfg.REPO_ROOT / "db" / "init" / "004_fuel_ev.sql",
]

POI_COLS = [f"n_{c}" for c in cfg.POI_CATEGORIES]  # n_fast_food … n_charging_station

# Feature set for correlations + SVM/OLS (POI counts appended per use)
BASE_FEATURES = ["aadt_mean", "population", "median_income", "road_sections"]
# DC-fast is a subset of n_charging_station (D-018) — kept out of POI_COLS so
# it never leaks into the EV models; reported in correlations and payloads.
EXTRA_COLS = ["n_dc_fast"]


# --------------------------------------------------------------- SQL stages

REBUILD_GRID_SQL = f"""
    INSERT INTO {cfg.T_GRID_CELLS} (cell_id, geom, centroid)
    SELECT DISTINCT ON (h.i, h.j)
           h.i::text || '_' || h.j::text,
           ST_Transform(h.geom, 4326),
           ST_Transform(ST_Centroid(h.geom), 4326)
    FROM (
        SELECT ST_Transform(geom, 3857) AS g FROM {cfg.T_TRAFFIC}
        UNION ALL
        SELECT ST_Transform(geom, 3857) FROM {cfg.T_POIS}
    ) pts
    CROSS JOIN LATERAL ST_HexagonGrid(%(size)s, pts.g) AS h
    WHERE ST_Intersects(h.geom, pts.g)
"""

AGG_TRAFFIC_SQL = f"""
    UPDATE {cfg.T_GRID_CELLS} c
    SET aadt_mean = a.aadt_mean, aadt_max = a.aadt_max,
        road_sections = a.road_sections
    FROM (
        SELECT g.cell_id,
               AVG(t.aadt)::real AS aadt_mean,
               MAX(t.aadt)::real AS aadt_max,
               COUNT(DISTINCT split_part(t.site_id, '_', 1))::int AS road_sections
        FROM {cfg.T_GRID_CELLS} g
        JOIN {cfg.T_TRAFFIC} t ON ST_Contains(g.geom, t.geom)
        GROUP BY g.cell_id
    ) a
    WHERE a.cell_id = c.cell_id
"""

AGG_POIS_SQL = f"""
    UPDATE {cfg.T_GRID_CELLS} c
    SET {", ".join(f"n_{cat} = a.n_{cat}" for cat in cfg.POI_CATEGORIES)},
        n_dc_fast = a.n_dc_fast
    FROM (
        SELECT g.cell_id,
               {", ".join(
                   f"COUNT(*) FILTER (WHERE p.category = '{cat}')::int AS n_{cat}"
                   for cat in cfg.POI_CATEGORIES
               )},
               COUNT(*) FILTER (
                   WHERE p.category = 'charging_station'
                     AND p.subcategory = '{cfg.SUBCAT_DC_FAST}'
               )::int AS n_dc_fast
        FROM {cfg.T_GRID_CELLS} g
        JOIN {cfg.T_POIS} p ON ST_Contains(g.geom, p.geom)
        GROUP BY g.cell_id
    ) a
    WHERE a.cell_id = c.cell_id
"""

# Residents apportioned by density of the SA2 under the cell centroid —
# cheap and adequate at hex scale (full intersection apportionment is the
# per-site scoring query's job, SITE_METRICS_SQL).
AGG_POPULATION_SQL = f"""
    UPDATE {cfg.T_GRID_CELLS} c
    SET population = (p.population / NULLIF(ST_Area(p.geom::geography), 0))
                     * ST_Area(c.geom::geography),
        median_income = p.median_income
    FROM {cfg.T_POPULATION} p
    WHERE ST_Contains(p.geom, c.centroid)
"""

FETCH_CELLS_SQL = f"""
    SELECT cell_id,
           ST_X(ST_Transform(centroid, 3857)) AS x,
           ST_Y(ST_Transform(centroid, 3857)) AS y,
           aadt_mean, population, median_income, road_sections,
           {", ".join(POI_COLS + EXTRA_COLS)}
    FROM {cfg.T_GRID_CELLS}
    ORDER BY cell_id
"""

UPSERT_MODEL_SQL = f"""
    INSERT INTO {cfg.T_ANALYTICS_MODELS} (business, kind, payload, computed_at)
    VALUES (%s, %s, %s, now())
    ON CONFLICT (business, kind)
    DO UPDATE SET payload = EXCLUDED.payload, computed_at = now()
"""


def ensure_schema(conn) -> None:
    for path in SCHEMA_FILES:
        conn.execute(path.read_text())


def rebuild_grid(conn) -> int:
    with conn.cursor() as cur:
        cur.execute(f"TRUNCATE {cfg.T_GRID_ANALYTICS}")
        cur.execute(f"TRUNCATE {cfg.T_GRID_CELLS} CASCADE")
        cur.execute(REBUILD_GRID_SQL, {"size": cfg.ANALYTICS_HEX_SIZE_M})
        n = cur.rowcount
        print(f"  grid: {n} hex cells ({cfg.ANALYTICS_HEX_SIZE_M}m)")
        for label, sql in [
            ("traffic", AGG_TRAFFIC_SQL),
            ("pois", AGG_POIS_SQL),
            ("population", AGG_POPULATION_SQL),
        ]:
            cur.execute(sql)
            print(f"  features: {label} aggregated into {cur.rowcount} cells")
    conn.commit()
    return n


def fetch_cells(conn) -> dict[str, np.ndarray]:
    with conn.cursor() as cur:
        cur.execute(FETCH_CELLS_SQL)
        cols = [d.name for d in cur.description]
        rows = cur.fetchall()
    data = list(zip(*rows))
    out: dict[str, np.ndarray] = {"cell_id": np.array(data[0], dtype=object)}
    for i, col in enumerate(cols[1:], start=1):
        out[col] = np.array(
            [0.0 if v is None else float(v) for v in data[i]], dtype=float
        )
    # remember which incomes were genuinely missing before the fill below
    out["income_missing"] = np.array(
        [v is None for v in data[cols.index("median_income")]], dtype=bool
    )
    return out


# ------------------------------------------------------- statistics (pure)

def knn_indices(x: np.ndarray, y: np.ndarray, k: int) -> np.ndarray:
    """Row i = indices of cell i and its k nearest neighbours (self first)."""
    coords = np.column_stack([x, y])
    nn = NearestNeighbors(n_neighbors=min(k + 1, len(coords)))
    nn.fit(coords)
    return nn.kneighbors(coords, return_distance=False)


def getis_ord_gstar(values: np.ndarray, neighbors: np.ndarray) -> np.ndarray:
    """Getis-Ord Gi* z-scores (Getis & Ord 1992; Ord & Getis 1995).

    Binary weights over each cell's KNN set including itself (the * variant):

        Gi* = (Σ_{j∈N(i)} x_j  −  x̄·w) / (S · sqrt((n·w − w²) / (n − 1)))

    where w = |N(i)| = k+1, and x̄, S are the global mean and population
    standard deviation. Under the null the statistic is ~N(0,1).
    """
    n = values.size
    w = neighbors.shape[1]
    xbar = values.mean()
    s = math.sqrt(max((values**2).mean() - xbar**2, 0.0))
    if s == 0.0 or n <= 1:
        return np.zeros(n)
    local_sum = values[neighbors].sum(axis=1)
    denom = s * math.sqrt((n * w - w**2) / (n - 1))
    return (local_sum - xbar * w) / denom


def gstar_p_values(z: np.ndarray) -> np.ndarray:
    """Two-tailed p under N(0,1): p = erfc(|z| / √2).

    Floored at 1e-30: precision below that is statistically meaningless and
    underflows the REAL column.
    """
    return np.maximum(special.erfc(np.abs(z) / math.sqrt(2.0)), 1e-30)


def hotspot_classes(z: np.ndarray) -> list[str]:
    b90, b95, b99 = cfg.ANALYTICS_Z_BREAKS
    out = []
    for zi in z:
        a = abs(zi)
        if a < b90:
            out.append("not-significant")
            continue
        conf = "99" if a >= b99 else "95" if a >= b95 else "90"
        out.append(f"{'hot' if zi > 0 else 'cold'}-{conf}")
    return out


def feature_matrix(cells: dict[str, np.ndarray], target_col: str) -> tuple[np.ndarray, list[str]]:
    """SVM/correlation features for one vertical.

    Skewed magnitudes (traffic, population, POI activity) are log1p'd;
    missing incomes filled with the observed median. `other_poi_activity`
    sums every POI category EXCEPT the target's, so the label never leaks
    into its own features.
    """
    income = cells["median_income"].copy()
    missing = cells["income_missing"]
    observed = income[~missing]
    income[missing] = np.median(observed) if observed.size else 0.0
    other_poi = sum(
        (cells[c] for c in POI_COLS if c != target_col),
        np.zeros_like(cells[target_col]),
    )
    X = np.column_stack([
        np.log1p(cells["aadt_mean"]),
        np.log1p(np.maximum(cells["population"], 0)),
        income,
        cells["road_sections"],
        np.log1p(other_poi),
    ])
    names = ["log_aadt_mean", "log_population", "median_income",
             "road_sections", "log_other_poi_activity"]
    return X, names


def svm_suitability(
    X: np.ndarray, y: np.ndarray, feature_names: list[str]
) -> tuple[np.ndarray, dict]:
    """RBF-SVM presence model -> calibrated P(presence) for every cell.

    Trains on all positives + a seeded random negative sample (class balance
    and the O(n²) kernel both want this); predicts on the full grid. 5-fold
    cross-validated ROC-AUC and per-feature point-biserial r are returned for
    the model registry so the report can print them.
    """
    rng = np.random.default_rng(cfg.ANALYTICS_SVM_SEED)
    pos = np.flatnonzero(y)
    neg = np.flatnonzero(~y)
    n_neg = min(neg.size, cfg.ANALYTICS_SVM_NEG_RATIO * pos.size)
    idx = np.concatenate([pos, rng.choice(neg, size=n_neg, replace=False)])

    # Sigmoid (Platt) calibration over the margin distances gives honest
    # probabilities; ensemble=False keeps a single final SVM.
    svc = SVC(kernel="rbf", C=1.0, gamma="scale", class_weight="balanced",
              random_state=cfg.ANALYTICS_SVM_SEED)
    pipe = make_pipeline(
        StandardScaler(),
        CalibratedClassifierCV(svc, method="sigmoid", ensemble=False),
    )
    folds = StratifiedKFold(cfg.ANALYTICS_SVM_CV_FOLDS, shuffle=True,
                            random_state=cfg.ANALYTICS_SVM_SEED)
    auc = cross_val_score(pipe, X[idx], y[idx], cv=folds, scoring="roc_auc")
    pipe.fit(X[idx], y[idx])
    prob = pipe.predict_proba(X)[:, 1]

    correlations = {
        name: {
            "r": round(float(stats.pearsonr(X[:, i], y.astype(float))[0]), 4),
            "p": float(stats.pearsonr(X[:, i], y.astype(float))[1]),
        }
        for i, name in enumerate(feature_names)
    }
    meta = {
        "model": "svm-rbf",
        "cv_auc_mean": round(float(auc.mean()), 4),
        "cv_auc_std": round(float(auc.std()), 4),
        "cv_folds": cfg.ANALYTICS_SVM_CV_FOLDS,
        "n_cells": int(y.size),
        "n_positive": int(pos.size),
        "n_train": int(idx.size),
        "features": feature_names,
        "feature_target_correlations": correlations,
    }
    return prob, meta


def ols_regression(
    X: np.ndarray, y: np.ndarray, feature_names: list[str]
) -> tuple[np.ndarray, dict]:
    """Ordinary Least Squares with full inference — the classic multivariate
    "use the other variables to determine the fourth" analysis.

    Fits log1p(target count) on the same leakage-guarded features as the SVM
    and reports, per coefficient: estimate, standard error, t statistic,
    two-tailed p (Student's t, n−k dof), and the standardised beta (coef ×
    σx/σy) so the report can rank drivers on a common scale. R²/adjusted R²
    describe fit. Aggregate-level (1 km cells), stated honestly in copy.
    """
    n = y.size
    Xc = np.column_stack([np.ones(n), X])
    k = Xc.shape[1]
    dof = n - k
    beta, *_ = np.linalg.lstsq(Xc, y, rcond=None)
    resid = y - Xc @ beta
    rss = float(resid @ resid)
    tss = float(((y - y.mean()) ** 2).sum())
    r2 = 1.0 - rss / tss if tss > 0 else 0.0
    adj_r2 = 1.0 - (1.0 - r2) * (n - 1) / dof
    sigma2 = rss / dof
    cov = sigma2 * np.linalg.inv(Xc.T @ Xc)
    se = np.sqrt(np.diag(cov))
    t = np.divide(beta, se, out=np.zeros_like(beta), where=se > 0)
    p = 2.0 * stats.t.sf(np.abs(t), dof)
    sy = float(y.std())
    coefficients = []
    for i, name in enumerate(["intercept"] + feature_names):
        std_beta = (
            float(beta[i]) * float(Xc[:, i].std()) / sy
            if i > 0 and sy > 0 else None
        )
        coefficients.append({
            "name": name,
            "coef": round(float(beta[i]), 6),
            "se": round(float(se[i]), 6),
            "t": round(float(t[i]), 3),
            "p": float(p[i]),
            "std_beta": round(std_beta, 4) if std_beta is not None else None,
        })
    # Per-cell demand gap = predicted − actual (−resid): positive where the
    # demand fundamentals predict more sites than exist. Persisted per cell
    # and painted as the "Demand gap" regression surface.
    gap = -resid
    meta = {
        "model": "ols",
        "target": "log1p(competitor count per cell)",
        "n": int(n),
        "r2": round(r2, 4),
        "adj_r2": round(adj_r2, 4),
        "gap_p95": round(float(np.percentile(gap, 95)), 4),
        "coefficients": coefficients,
    }
    return gap, meta


def correlation_matrix(cells: dict[str, np.ndarray]) -> dict:
    """Pearson r + two-tailed p for every feature pair, across all cells."""
    variables = BASE_FEATURES + POI_COLS + EXTRA_COLS
    pairs = []
    for i, a in enumerate(variables):
        for b in variables[i + 1:]:
            r, p = stats.pearsonr(cells[a], cells[b])
            pairs.append({"a": a, "b": b, "r": round(float(r), 4), "p": float(p)})
    return {"n_cells": int(cells["cell_id"].size),
            "variables": variables, "pairs": pairs}


# ---------------------------------------------------------------- pipeline

def write_business(conn, business: str, cell_ids: np.ndarray,
                   z: np.ndarray, p: np.ndarray, classes: list[str],
                   suitability: np.ndarray, ols_gap: np.ndarray) -> None:
    with conn.cursor() as cur:
        with cur.copy(
            f"COPY {cfg.T_GRID_ANALYTICS} "
            "(cell_id, business, gi_z, gi_p, hotspot_class, suitability, ols_gap) "
            "FROM STDIN"
        ) as copy:
            for i in range(cell_ids.size):
                copy.write_row((
                    cell_ids[i], business, float(z[i]), float(p[i]),
                    classes[i], float(suitability[i]), float(ols_gap[i]),
                ))
    conn.commit()


def main() -> None:
    with connect() as conn:
        print("schema…")
        ensure_schema(conn)
        conn.commit()

        print("analysis grid…")
        rebuild_grid(conn)

        cells = fetch_cells(conn)
        n = cells["cell_id"].size
        print(f"loaded {n} cells for statistics")

        neighbors = knn_indices(cells["x"], cells["y"], cfg.ANALYTICS_KNN_K)

        for business, category in cfg.VERTICAL_CATEGORY.items():
            target_col = f"n_{category}"
            counts = cells[target_col]

            z = getis_ord_gstar(counts, neighbors)
            p = gstar_p_values(z)
            classes = hotspot_classes(z)
            n_hot = sum(c.startswith("hot") for c in classes)
            n_cold = sum(c.startswith("cold") for c in classes)

            X, names = feature_matrix(cells, target_col)
            y = counts > 0
            prob, svm_meta = svm_suitability(X, y, names)
            ols_gap, ols_meta = ols_regression(X, np.log1p(counts), names)

            write_business(conn, business, cells["cell_id"], z, p, classes, prob, ols_gap)
            hotspot_meta = {
                "statistic": "getis-ord-gi-star",
                "target": category,
                "weights": f"knn-{cfg.ANALYTICS_KNN_K}-binary-incl-self",
                "n_cells": int(n), "n_hot": n_hot, "n_cold": n_cold,
            }
            with conn.cursor() as cur:
                cur.execute(UPSERT_MODEL_SQL,
                            (business, "hotspot", json.dumps(hotspot_meta)))
                cur.execute(UPSERT_MODEL_SQL,
                            (business, "svm", json.dumps(svm_meta)))
                cur.execute(UPSERT_MODEL_SQL,
                            (business, "ols", json.dumps(ols_meta)))
            conn.commit()
            print(
                f"  {business:<11} Gi*: {n_hot} hot / {n_cold} cold cells · "
                f"SVM AUC {svm_meta['cv_auc_mean']:.3f}"
                f"±{svm_meta['cv_auc_std']:.3f} "
                f"({svm_meta['n_positive']} positives) · "
                f"OLS R²={ols_meta['r2']:.3f}"
            )

        corr = correlation_matrix(cells)
        with conn.cursor() as cur:
            cur.execute(UPSERT_MODEL_SQL, ("_all", "correlation", json.dumps(corr)))
        conn.commit()
        strongest = max(corr["pairs"], key=lambda pr: abs(pr["r"]))
        print(
            f"correlation matrix: {len(corr['pairs'])} pairs · strongest "
            f"{strongest['a']}~{strongest['b']} r={strongest['r']}"
        )
    print("done")


if __name__ == "__main__":
    main()
