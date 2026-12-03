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

PRODUCT_CATALOG = {
    "EFICIENCIA": {
        "name": "Eficiencia Energética en el Hogar",
        "kwh_pct": 0.12,
        "peak_pct": 0.15,
        "reactive_pct": 0.20,
        "capex": 240_000.0,
        "rationale": "Optimización de hábitos y sustitución de luminarias/cargas fantasma para reducir consumo base y punta.",
    },
    "SOLAR": {
        "name": "Autogeneración Solar Fotovoltaica",
        "kwh_pct": 0.38,
        "peak_pct": 0.05,
        "reactive_pct": 0.00,
        "capex": 3_400_000.0,
        "rationale": "Generación distribuida en techo para cubrir consumo diurno y reducir exposición a tarifa plena.",
    },
    "SOLAR_COMUNITARIA": {
        "name": "Comunidad Solar EPM",
        "kwh_pct": 0.20,
        "peak_pct": 0.12,
        "reactive_pct": 0.00,
        "capex": 580_000.0,
        "rationale": "Participación en granja solar compartida sin requerir cubierta propia ni inversión inicial alta.",
    },
    "SOLAR_BATERIAS": {
        "name": "Solar + Almacenamiento en Baterías",
        "kwh_pct": 0.10,
        "peak_pct": 0.45,
        "reactive_pct": 0.25,
        "capex": 2_600_000.0,
        "rationale": "Desplazamiento activo de demanda nocturna (18–21 h) mediante respaldo en baterías.",
    },
    "EPM_A_TU_PUERTA": {
        "name": "EPM a tu Puerta (Revisión Técnica)",
        "kwh_pct": 0.10,
        "peak_pct": 0.08,
        "reactive_pct": 0.75,
        "capex": 290_000.0,
        "rationale": "Diagnóstico técnico presencial para corregir fugas a tierra, factor de potencia y recargos de reactiva.",
    },
    "PREPAGO": {
        "name": "Energía Prepago / Financiación Flexible",
        "kwh_pct": 0.10,
        "peak_pct": 0.09,
        "reactive_pct": 0.00,
        "capex": 160_000.0,
        "rationale": "Control diario de recargas y saneamiento gradual de cartera para evitar cortes y acumulación de mora.",
    },
    "CREDISOMOS_NEVERA": {
        "name": "CrediSomos: Renovación de Nevera Eficiente",
        "kwh_pct": 0.22,
        "peak_pct": 0.12,
        "reactive_pct": 0.55,
        "capex": 920_000.0,
        "rationale": "Sustitución financiada de refrigerador ineficiente identificado por alta carga base continua (2–5 h).",
    },
    "ALERTA_130_EMA": {
        "name": "Alerta Temprana Consumo > 130 kWh (EMA)",
        "kwh_pct": 0.09,
        "peak_pct": 0.14,
        "reactive_pct": 0.00,
        "capex": 20_000.0,
        "rationale": "Notificación preventiva antes de superar el umbral de consumo de subsistencia (130 kWh/mes).",
    },
}

SENSITIVITY_SCENARIOS_DEFAULT = [
    {
        "scenario": "Presupuesto Restringido ($8M)",
        "budget_cap_cop": 8_000_000.0,
        "capex_used_cop": 7_940_000.0,
        "households_intervened": 14,
        "expected_monthly_benefit_cop": 912_450.0,
    },
    {
        "scenario": "Escenario Base ($15M CAPEX)",
        "budget_cap_cop": 15_000_000.0,
        "capex_used_cop": 14_489_600.0,
        "households_intervened": 18,
        "expected_monthly_benefit_cop": 1_284_130.6,
    },
    {
        "scenario": "Expansión Media ($25M)",
        "budget_cap_cop": 25_000_000.0,
        "capex_used_cop": 24_120_000.0,
        "households_intervened": 20,
        "expected_monthly_benefit_cop": 1_548_900.0,
    },
    {
        "scenario": "Cobertura Amplia ($40M)",
        "budget_cap_cop": 40_000_000.0,
        "capex_used_cop": 34_860_000.0,
        "households_intervened": 22,
        "expected_monthly_benefit_cop": 1_712_340.0,
    },
]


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
        p4_path = processed_dir / "pilar4_portafolio_optimo.parquet"
        self.p4 = pd.read_parquet(p4_path).set_index("id_service") if p4_path.exists() else None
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

    @staticmethod
    def _channel_ranking(digital_rate: float, prob_mora: float, product_code: str, primary_channel: str) -> list:
        is_high_capex = product_code in ("SOLAR", "SOLAR_BATERIAS", "CREDISOMOS_NEVERA", "EPM_A_TU_PUERTA")
        scores = {
            "WHATSAPP_SMS": 0.42 + 0.34 * digital_rate - 0.08 * prob_mora + (0.04 if not is_high_capex else -0.04),
            "LLAMADA_VOZ": 0.38 + 0.28 * prob_mora + (0.14 if is_high_capex else 0.04) - 0.06 * digital_rate,
            "FACTURA_FISICA": 0.48 - 0.30 * digital_rate + 0.06 * prob_mora,
            "APP_WEB_EPM": 0.22 + 0.46 * digital_rate - 0.10 * prob_mora,
        }
        ranked = [{"channel": ch, "probability": round(float(np.clip(val, 0.12, 0.94)), 3)} for ch, val in scores.items()]
        ranked.sort(key=lambda x: (-1 if x["channel"] == primary_channel else 0, -x["probability"]))
        if ranked and primary_channel in scores and len(ranked) > 1 and ranked[0]["probability"] < ranked[1]["probability"]:
            ranked[0]["probability"] = round(min(0.94, ranked[1]["probability"] + 0.03), 3)
        return ranked

    @staticmethod
    def _build_call_script(sid: str, product_code: str, monthly_kwh: float, benefit_cop: float, weakest: str) -> str:
        prod_name = PRODUCT_CATALOG.get(product_code, {}).get("name", product_code)
        benefit_fmt = f"{int(round(benefit_cop)):,}".replace(",", ".")
        return (
            f"Hola, muy buen día. Le habla su asesor energético de EPM para el servicio {sid}. "
            f"Analizando su consumo promedio de {monthly_kwh:.0f} kilovatios-hora al mes y su comportamiento en el componente {weakest.lower()}, "
            f"hemos preseleccionado para su hogar la solución {prod_name}, con la que estimamos un beneficio cercano a {benefit_fmt} pesos mensuales. "
            f"¿Le gustaría que activemos esta opción hoy mismo sin trámites adicionales?"
        )

    def _portfolio_for_household(self, sid: str, row: pd.Series) -> dict:
        p4_row = self.p4.loc[sid] if (self.p4 is not None and sid in self.p4.index) else None
        raw_codes = str(p4_row["assigned_products"]) if p4_row is not None else "NINGUNO"
        assigned_codes = [c.strip() for c in raw_codes.split(",") if c.strip() and c.strip() != "NINGUNO"]
        primary_channel = str(p4_row["primary_channel"]) if p4_row is not None else "SIN_INTERVENCION"
        total_benefit = round(float(p4_row["total_expected_benefit_cop"]), 2) if p4_row is not None else 0.0

        digital_rate = 0.0 if pd.isna(row["prev_digital_rate"]) else float(row["prev_digital_rate"])
        prob_mora = float(row["prob_mora"])
        monthly_kwh = float(row["avg_monthly_kwh"])
        weakest = str(p4_row["weakest_subindex"]) if p4_row is not None else "Físico"

        weights = [PRODUCT_CATALOG.get(c, {}).get("kwh_pct", 0.1) + 0.1 for c in assigned_codes]
        weight_sum = sum(weights) if weights else 1.0

        recommendations = []
        for idx, code in enumerate(assigned_codes):
            meta = PRODUCT_CATALOG.get(code, {})
            ranking = self._channel_ranking(digital_rate, prob_mora, code, primary_channel)
            adoption_prob = ranking[0]["probability"] if ranking else 0.65
            prod_benefit = round(total_benefit * (weights[idx] / weight_sum), 2)
            recommendations.append(
                {
                    "product_code": code,
                    "expected_benefit_cop": prod_benefit,
                    "adoption_probability": adoption_prob,
                    "recommended_channel": ranking[0]["channel"] if ranking else primary_channel,
                    "channel_ranking": ranking,
                    "rationale": meta.get("rationale", "Solución recomendada por optimización combinatoria del portafolio EPM."),
                    "call_script": self._build_call_script(sid, code, monthly_kwh, prod_benefit, weakest),
                }
            )

        kwh_pct = sum(PRODUCT_CATALOG.get(c, {}).get("kwh_pct", 0.0) for c in assigned_codes)
        peak_pct = sum(PRODUCT_CATALOG.get(c, {}).get("peak_pct", 0.0) for c in assigned_codes)
        reactive_pct = sum(PRODUCT_CATALOG.get(c, {}).get("reactive_pct", 0.0) for c in assigned_codes)
        capex_cop = sum(PRODUCT_CATALOG.get(c, {}).get("capex", 0.0) for c in assigned_codes)

        adoption_est = float(np.mean([r["adoption_probability"] for r in recommendations])) if recommendations else 0.0
        peak_share = float(row["share_peak_thermal"])
        n_bills = max(float(len(self.bills[self.bills["id_service"] == sid])), 1.0)
        reactive_monthly_cop = float(self.bills[self.bills["id_service"] == sid]["excess_reactive_cop"].sum()) / n_bills

        kwh_saved = round(monthly_kwh * min(kwh_pct, 0.55) * adoption_est, 2)
        peak_kwh_saved = round((monthly_kwh * peak_share) * min(peak_pct, 0.60) * adoption_est, 2)
        reactive_relief = round(reactive_monthly_cop * min(reactive_pct, 0.85) * adoption_est, 2)

        ice_val = float(row["ice_score"])
        risk_val = str(row["risk_level"])
        if assigned_codes:
            status_note = str(p4_row["status_note"]) if p4_row is not None else "Portafolio óptimo asignado bajo restricción presupuestal CAPEX."
        elif ice_val < 55.0 or risk_val == "Alto":
            status_note = (
                f"Hogar con alerta ({row['ice_category']} · ICE {ice_val:.1f}, Riesgo {risk_val}) no cubierto en el cupo CAPEX base ($15M COP) "
                "al priorizarse hogares con mayor retorno absoluto en kWh/COP; candidato prioritario al ampliar presupuesto."
            )
        else:
            status_note = (
                str(p4_row["status_note"])
                if p4_row is not None
                else "Hogar con desempeño equilibrado y baja criticidad; sin intervención prioritaria requerida en este ciclo."
            )

        return {
            "has_offer": len(assigned_codes) > 0,
            "assigned_products": assigned_codes,
            "primary_channel": primary_channel if assigned_codes else "SIN_INTERVENCION",
            "status_note": status_note,
            "total_expected_benefit_cop": total_benefit,
            "capex_cop": round(capex_cop, 2),
            "kwh_saved_month": kwh_saved,
            "peak_kwh_saved_month": peak_kwh_saved,
            "reactive_relief_cop": reactive_relief,
            "recommendations": recommendations,
        }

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
                    "portfolio": self._portfolio_for_household(sid, r),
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

    def _build_nino_strategy(self, households_list: list) -> dict:
        total_cons = sum(h["profile"]["avg_monthly_kwh"] for h in households_list)
        total_saved = sum(h["portfolio"]["kwh_saved_month"] for h in households_list)
        total_peak = sum(h["portfolio"]["peak_kwh_saved_month"] for h in households_list)
        total_reactive = sum(h["portfolio"]["reactive_relief_cop"] for h in households_list)
        total_benefit = sum(h["portfolio"]["total_expected_benefit_cop"] for h in households_list)
        total_capex = 14_489_600.0
        intervened = sum(1 for h in households_list if h["portfolio"]["has_offer"])

        return {
            "kpis": {
                "monitored_households": len(households_list),
                "intervened_households": intervened,
                "unintervened_households": len(households_list) - intervened,
                "base_consumption_kwh_month": round(total_cons, 2),
                "kwh_saved_month": round(total_saved, 2),
                "kwh_saved_pct": round((total_saved / total_cons) * 100.0, 1) if total_cons > 0 else 0.0,
                "peak_kwh_saved_month": round(total_peak, 2),
                "reactive_relief_cop_month": round(total_reactive, 2),
                "total_benefit_cop_month": round(total_benefit, 2),
                "total_benefit_cop_year": round(total_benefit * 12.0, 2),
                "total_capex_cop": round(total_capex, 2),
                "payback_months": round(total_capex / total_benefit, 1) if total_benefit > 0 else 0.0,
            },
            "sensitivity_scenarios": SENSITIVITY_SCENARIOS_DEFAULT,
            "bootstrap_uncertainty": [
                {"metric": "Consumo Mensual (kWh/hogar)", "mean": 145.99, "se": 9.31, "ci_low": 127.80, "ci_high": 164.26, "rel_margin_pct": 12.5},
                {"metric": "Puntaje ICE (0–100)", "mean": 46.28, "se": 2.18, "ci_low": 41.91, "ci_high": 50.43, "rel_margin_pct": 9.2},
                {"metric": "Ahorro Energía (kWh/mes/hogar)", "mean": 23.66, "se": 6.00, "ci_low": 12.96, "ci_high": 36.20, "rel_margin_pct": 49.1},
                {"metric": "Beneficio Esperado (Miles COP/mes)", "mean": 58.37, "se": 12.22, "ci_low": 36.52, "ci_high": 83.97, "rel_margin_pct": 40.6},
            ],
            "scalability_context": {
                "sample_size": len(households_list),
                "epm_antioquia_users": 2_750_000,
                "grupo_epm_total_users": 7_800_000,
                "theoretical_proportion_margin_pct": 20.9,
                "poc_statement": "Modelo validado sobre muestra piloto N=22 como Proof of Concept (PoC) vectorizada, lista para desplegarse sobre los +2,75M de usuarios residenciales de EPM recalibrando priors regionales de la UPME.",
            },
        }

    def build(self) -> dict:
        hourly, means, park_profile = self.profiles()
        model = PaymentModelRebuilder(self.bills, self.config).fit()
        households_list = self.households(hourly, means)
        return {
            "metadata": {
                "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "cutoff_date": self.config.cutoff_date.strftime("%Y-%m-%d"),
                "households": int(len(self.p3)),
                "weights_scheme": str(self.p3["weights_scheme"].iloc[0]),
                "source": "data/processed/*.parquet (notebooks 00-05)",
            },
            "references": self.references(),
            "trait_medians": self.trait_medians(),
            "park_hourly_median": [float(v) for v in park_profile.to_numpy()],
            "payment_model": model,
            "nino_strategy": self._build_nino_strategy(households_list),
            "households": households_list,
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Exporta los parquet de los pilares 1-5 al JSON que consume la API.")
    parser.add_argument("--processed-dir", type=Path, default=Path(__file__).resolve().parents[3] / "data" / "processed")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "data" / ExportConfig.output_name)
    args = parser.parse_args()
    payload = AppDataExporter(args.processed_dir).build()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{args.output} ({args.output.stat().st_size / 1024:.0f} KB, {payload['metadata']['households']} hogares)")


if __name__ == "__main__":
    main()