import argparse
import json
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from epm_ice.parameters import KEYS, IceParameters


@dataclass(frozen=True)
class ExportConfig:
    cutoff_date: pd.Timestamp = pd.Timestamp("2026-09-14")
    model_features: tuple = ("prev_late_rate", "is_cold_start", "has_late_interest")
    model_c: float = 100.0
    parity_tolerance: float = 1e-6
    output_name: str = "app_data.json"


class PaymentModelRebuilder:
    def __init__(self, bills: pd.DataFrame, config: ExportConfig):
        self.bills = bills.sort_values(["id_service", "date"]).reset_index(drop=True)
        self.config = config

    def labeled(self) -> pd.DataFrame:
        df = self.bills.copy()
        paid = df["date_payment"].notna()
        expired = df["date_expiration"] < self.config.cutoff_date
        df["outcome_known"] = paid | expired
        df["is_mora"] = np.where(paid, df["days_to_pay"] > 0, expired).astype(int)
        return df

    @staticmethod
    def _known_late(prev: pd.DataFrame, as_of: pd.Timestamp) -> pd.Series:
        expired = prev["date_expiration"] < as_of
        unpaid_at = prev["date_payment"].isna() | (prev["date_payment"] > as_of)
        paid_late = prev["date_payment"].notna() & (prev["date_payment"] <= as_of) & (prev["days_to_pay"] > 0)
        return (expired & unpaid_at) | paid_late

    def design(self, labeled: pd.DataFrame) -> pd.DataFrame:
        records = []
        for _, group in labeled.groupby("id_service"):
            group = group.reset_index(drop=True)
            for position, row in group.iterrows():
                prev = group.iloc[:position]
                late = self._known_late(prev, row["date"])
                records.append(
                    {
                        "prev_late_rate": late.mean() if len(prev) else np.nan,
                        "is_cold_start": float(len(prev) == 0),
                        "has_late_interest": float(row["late_interest_cop"] > 0),
                        "is_mora": row["is_mora"],
                        "outcome_known": row["outcome_known"],
                    }
                )
        design = pd.DataFrame(records)
        return design[design["outcome_known"]].reset_index(drop=True)

    def fit(self) -> dict:
        design = self.design(self.labeled())
        features = list(self.config.model_features)
        fill_rate = design["is_mora"].mean()
        x = design[features].copy()
        x["prev_late_rate"] = x["prev_late_rate"].fillna(fill_rate)
        scaler = StandardScaler().fit(x)
        model = LogisticRegression(C=self.config.model_c, max_iter=1000).fit(scaler.transform(x), design["is_mora"])
        return {
            "features": features,
            "means": scaler.mean_.tolist(),
            "scales": scaler.scale_.tolist(),
            "coefficients": model.coef_[0].tolist(),
            "intercept": float(model.intercept_[0]),
            "fill_rate": float(fill_rate),
            "bills_used": int(len(design)),
            "c_value": self.config.model_c,
        }


class AppDataExporter:
    def __init__(self, processed_dir: Path, config: ExportConfig = ExportConfig(), params: IceParameters = IceParameters()):
        self.dir = processed_dir
        self.config = config
        self.params = params
        self.p1 = pd.read_parquet(processed_dir / "pilar1_nilm_clusters.parquet")
        self.p2 = pd.read_parquet(processed_dir / "pilar2_riesgo_mora.parquet")
        self.p3 = pd.read_parquet(processed_dir / "pilar3_ice_scores.parquet")
        self.bills = pd.read_parquet(processed_dir / "facturas_clean.parquet")
        self.consumos = pd.read_parquet(processed_dir / "consumos_clean.parquet", columns=["id_service", "hour", "cons"])

    def references(self) -> dict:
        refs = {}
        for key in KEYS.physical + KEYS.tariff:
            values = self.p3[key]
            median = float(values.median())
            refs[key] = {"median": median, "spread": float(self.params.mad_to_sigma * (values - median).abs().median())}
        return refs

    def profiles(self) -> tuple:
        hourly = self.consumos.groupby(["id_service", "hour"])["cons"].mean().unstack("hour").reindex(columns=range(24))
        means = self.consumos.groupby("id_service")["cons"].mean()
        return hourly, means, hourly.median(axis=0)

    def bill_records(self, service_id: str) -> list:
        rows = self.bills[self.bills["id_service"] == service_id].sort_values("date")
        records = []
        for _, r in rows.iterrows():
            paid = pd.notna(r["date_payment"])
            expired = r["date_expiration"] < self.config.cutoff_date
            if paid and r["days_to_pay"] > 0:
                status = "Tarde"
            elif paid:
                status = "A tiempo"
            elif expired:
                status = "Vencida sin pagar"
            else:
                status = "Por vencer"
            records.append(
                {
                    "issue_date": r["date"].strftime("%Y-%m-%d"),
                    "due_date": r["date_expiration"].strftime("%Y-%m-%d"),
                    "payment_date": r["date_payment"].strftime("%Y-%m-%d") if paid else None,
                    "status": status,
                    "days_late": int(r["days_to_pay"]) if paid else int((self.config.cutoff_date - r["date_expiration"]).days) if expired else None,
                    "payment_value": float(r["payment_value"]),
                    "billed_kwh": float(r["billed_kwh"]),
                    "energy_charge_cop": float(r["energy_charge_cop"]),
                    "excess_reactive_cop": float(r["excess_reactive_cop"]),
                    "late_interest_cop": float(r["late_interest_cop"]),
                    "paid_via_digital": bool(r["paid_via_digital"]),
                }
            )
        return records

    def households(self, hourly: pd.DataFrame, means: pd.Series) -> list:
        merged = self.p3.merge(self.p2, on="id_service").merge(self.p1, on="id_service", suffixes=("", "_p1"))
        bill_counts = self.bills.groupby("id_service").size()
        records = []
        for _, r in merged.sort_values("id_service").iterrows():
            sid = r["id_service"]
            n_bills = int(bill_counts.loc[sid])
            records.append(
                {
                    "id": sid,
                    "components": {key: float(r[key]) for key in KEYS.physical + KEYS.tariff},
                    "subindices_reference": {"physical": float(r["sub_fisico"]), "tariff": float(r["sub_tarifario"]), "financial": float(r["sub_financiero"])},
                    "ice_reference": float(r["ice_score"]),
                    "rank_reference": int(r["ice_rank"]),
                    "payment": {
                        "prob_mora": float(r["prob_mora"]),
                        "score": float(r["payment_health_score"]),
                        "percentile": float(r["payment_health_percentile"]),
                        "risk_level": r["risk_level"],
                        "main_driver": r["main_risk_driver"],
                        "observed_mora_rate": float(r["observed_mora_rate"]),
                        "bills_with_outcome": int(r["bills_with_outcome"]),
                        "prev_late_rate": float(r["prev_late_rate"]),
                        "has_late_interest": float(r["has_late_interest"]),
                        "open_overdue_bills": int(r["open_overdue_bills"]),
                        "prev_digital_rate": None if pd.isna(r["prev_digital_rate"]) else float(r["prev_digital_rate"]),
                        "history_bills": n_bills,
                        "history_late": float(r["prev_late_rate"] * n_bills),
                    },
                    "profile": {
                        "archetype": r["archetype_label"],
                        "cluster_id": int(r["cluster_id"]),
                        "confidence": float(r["cluster_confidence"]),
                        "is_outlier": bool(r["is_structural_outlier"]),
                        "pca": [float(r["pca_1"]), float(r["pca_2"])],
                        "traits": {k: float(r[k if k in r.index else f"{k}_p1"]) for k in [
                            "baseload_ratio", "morning_ratio", "midday_ratio", "peak_evening_ratio", "weekend_to_weekday",
                            "load_factor", "reactive_to_active", "mean_power_factor", "solar_injec_ratio"]},
                        "avg_monthly_kwh": float(r["avg_monthly_kwh"]),
                        "nilm_kwh": {"baseload_refrig": float(r["kwh_baseload_refrig"]), "peak_thermal": float(r["kwh_peak_thermal"]), "lighting_other": float(r["kwh_lighting_other"])},
                        "nilm_share": {"baseload_refrig": float(r["share_baseload_refrig"]), "peak_thermal": float(r["share_peak_thermal"]), "lighting_other": float(r["share_lighting_other"])},
                    },
                    "hourly_kwh": [float(v) for v in hourly.loc[sid].to_numpy()],
                    "mean_hourly_kwh": float(means.loc[sid]),
                    "bills": self.bill_records(sid),
                }
            )
        return records

    def trait_medians(self) -> dict:
        cols = ["baseload_ratio", "morning_ratio", "midday_ratio", "peak_evening_ratio", "weekend_to_weekday",
                "load_factor", "reactive_to_active", "mean_power_factor", "solar_injec_ratio"]
        return {c: float(self.p1[c].median()) for c in cols}

    def build(self) -> dict:
        hourly, means, park_profile = self.profiles()
        model = PaymentModelRebuilder(self.bills, self.config).fit()
        return {
            "metadata": {
                "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "cutoff_date": self.config.cutoff_date.strftime("%Y-%m-%d"),
                "households": int(len(self.p3)),
                "weights_scheme": str(self.p3["weights_scheme"].iloc[0]),
                "source": "data/processed/*.parquet (notebooks 00-03)",
            },
            "references": self.references(),
            "trait_medians": self.trait_medians(),
            "park_hourly_median": [float(v) for v in park_profile.to_numpy()],
            "payment_model": model,
            "households": self.households(hourly, means),
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Exporta los parquet de los pilares 1-3 al JSON que consume la API.")
    parser.add_argument("--processed-dir", type=Path, default=Path(__file__).resolve().parents[3] / "data" / "processed")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "data" / ExportConfig.output_name)
    args = parser.parse_args()
    payload = AppDataExporter(args.processed_dir).build()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{args.output} ({args.output.stat().st_size / 1024:.0f} KB, {payload['metadata']['households']} hogares)")


if __name__ == "__main__":
    main()
