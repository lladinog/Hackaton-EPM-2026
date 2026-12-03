from dataclasses import dataclass

import numpy as np

from epm_ice.parameters import (
    COMPONENT_LABELS,
    KEYS,
    SUBINDEX_LABELS,
    IceParameters,
    ScorecardParameters,
    SimulationLimits,
)
from epm_ice.repository import AppDataRepository
from epm_ice.scoring import IceCalculator, LogisticPaymentModel, PaymentHealthScorecard

TRAIT_LABELS = {
    "baseload_ratio": "Madrugada (2–5 h) / promedio",
    "morning_ratio": "Mañana / promedio",
    "midday_ratio": "Mediodía / promedio",
    "peak_evening_ratio": "Punta (18–21 h) / promedio",
    "weekend_to_weekday": "Fin de semana / entre semana",
    "load_factor": "Factor de carga",
    "reactive_to_active": "Reactiva / activa",
    "mean_power_factor": "Factor de potencia",
    "solar_injec_ratio": "Inyección solar / consumo",
}

NILM_LABELS = {
    "baseload_refrig": "Carga base y refrigeración",
    "peak_thermal": "Punta térmica (ducha, plancha, cocina)",
    "lighting_other": "Iluminación y otros",
}


@dataclass(frozen=True)
class Scenario:
    baseload_cut: float = 0.0
    peak_cut: float = 0.0
    reactive_cut: float = 0.0
    on_time_bills: int = 0


class IceService:
    def __init__(
        self,
        repository: AppDataRepository,
        params: IceParameters = IceParameters(),
        scorecard_params: ScorecardParameters = ScorecardParameters(),
        limits: SimulationLimits = SimulationLimits(),
    ):
        self.repo = repository
        self.params = params
        self.limits = limits
        self.calculator = IceCalculator(repository.payload["references"], params)
        self.scorecard = PaymentHealthScorecard(scorecard_params)
        model = repository.payload["payment_model"]
        self.model = LogisticPaymentModel(model["features"], model["means"], model["scales"], model["coefficients"], model["intercept"])
        self._baseline = {sid: self._evaluate(self.repo.get(sid)["components"], self.repo.get(sid)["payment"]["score"]) for sid in self.repo.ids()}

    def _evaluate(self, components: dict, financial: float) -> dict:
        subs = self.calculator.subindices(components, financial)
        ice = self.calculator.ice(subs)
        return {"subindices": subs, "ice": ice, "category": self.calculator.category(ice)}

    def _rank(self, service_id: str, ice: float) -> int:
        others = [v["ice"] for sid, v in self._baseline.items() if sid != service_id]
        return 1 + int(sum(o > ice for o in others))

    @staticmethod
    def _weakest(subs: dict) -> str:
        key = min(("physical", "tariff", "financial"), key=lambda k: subs[k])
        return SUBINDEX_LABELS[key]

    def ranking(self) -> list:
        rows = []
        for sid in self.repo.ids():
            h = self.repo.get(sid)
            base = self._baseline[sid]
            subs = base["subindices"]
            rows.append(
                {
                    "id": sid,
                    "ice": base["ice"],
                    "category": base["category"],
                    "rank": self._rank(sid, base["ice"]),
                    "physical": subs["physical"],
                    "tariff": subs["tariff"],
                    "financial": subs["financial"],
                    "weakest_subindex": self._weakest(subs),
                    "prob_mora": h["payment"]["prob_mora"],
                    "risk_level": h["payment"]["risk_level"],
                    "main_driver": h["payment"]["main_driver"],
                    "archetype": h["profile"]["archetype"],
                    "avg_monthly_kwh": h["profile"]["avg_monthly_kwh"],
                    "observed_mora_rate": h["payment"]["observed_mora_rate"],
                    "assigned_products": h.get("portfolio", {}).get("assigned_products", []),
                    "primary_channel": h.get("portfolio", {}).get("primary_channel", "SIN_INTERVENCION"),
                    "expected_benefit_cop": h.get("portfolio", {}).get("total_expected_benefit_cop", 0.0),
                    "kwh_saved_month": h.get("portfolio", {}).get("kwh_saved_month", 0.0),
                    "peak_kwh_saved_month": h.get("portfolio", {}).get("peak_kwh_saved_month", 0.0),
                    "capex_cop": h.get("portfolio", {}).get("capex_cop", 0.0),
                }
            )
        return sorted(rows, key=lambda r: r["ice"])

    def park_summary(self) -> dict:
        rows = self.ranking()
        ice = np.array([r["ice"] for r in rows])
        edges = list(range(0, 105, 5))
        counts, _ = np.histogram(ice, bins=edges)
        order_cat = ["Crítico", "Regular", "Bueno", "Excelente"]
        order_risk = ["Alto", "Medio", "Bajo"]
        return {
            "households": len(rows),
            "ice_mean": float(ice.mean()),
            "ice_median": float(np.median(ice)),
            "ice_min": float(ice.min()),
            "ice_max": float(ice.max()),
            "avg_monthly_kwh": float(np.mean([r["avg_monthly_kwh"] for r in rows])),
            "above_subsistence_households": int(sum(r["avg_monthly_kwh"] > self.params.subsistence_kwh for r in rows)),
            "by_category": [{"label": c, "count": int(sum(r["category"] == c for r in rows))} for c in order_cat],
            "by_risk": [{"label": c, "count": int(sum(r["risk_level"] == c for r in rows))} for c in order_risk],
            "histogram": [{"from": edges[i], "to": edges[i + 1], "count": int(counts[i])} for i in range(len(counts))],
            "cuts": self._cuts(),
            "cutoff_date": self.repo.payload["metadata"]["cutoff_date"],
        }

    def _cuts(self) -> dict:
        p = self.params
        return {"critical_below": p.critical_below, "regular_below": p.regular_below, "good_below": p.good_below}

    def _component_explanation(self, key: str, value: float, points: float) -> str:
        median = self.calculator.references[key].median
        if median > 0:
            diff = (value - median) / median * 100
            relation = f"{abs(diff):.0f} % {'por encima' if diff > 0 else 'por debajo'} de la mediana del parque"
        else:
            relation = "por encima de la mediana del parque (0)" if value > 0 else "igual a la mediana del parque (0)"
        if points >= 60:
            verdict = "Mejor que el hogar típico"
        elif points >= 40:
            verdict = "Similar al hogar típico"
        else:
            verdict = "Peor que el hogar típico"
        return f"{verdict}: {relation}."

    def _components(self, components: dict, points: dict) -> list:
        items = []
        for key in KEYS.physical + KEYS.tariff:
            items.append(
                {
                    "key": key,
                    "label": COMPONENT_LABELS[key],
                    "subindex": "Físico" if key in KEYS.physical else "Tarifario",
                    "value": components[key],
                    "median": self.calculator.references[key].median,
                    "points": points[key],
                    "explanation": self._component_explanation(key, components[key], points[key]),
                }
            )
        return items

    def detail(self, service_id: str) -> dict:
        h = self.repo.get(service_id)
        base = self._baseline[service_id]
        subs = base["subindices"]
        medians = self.repo.payload["trait_medians"]
        profile = h["profile"]
        return {
            "id": service_id,
            "ice": base["ice"],
            "category": base["category"],
            "rank": self._rank(service_id, base["ice"]),
            "households": len(self._baseline),
            "subindices": {k: subs[k] for k in ("physical", "tariff", "financial")},
            "weakest_subindex": self._weakest(subs),
            "components": self._components(h["components"], subs["points"]),
            "payment": h["payment"],
            "profile": {
                "archetype": profile["archetype"],
                "confidence": profile["confidence"],
                "is_outlier": profile["is_outlier"],
                "avg_monthly_kwh": profile["avg_monthly_kwh"],
                "nilm": [
                    {"key": k, "label": NILM_LABELS[k], "kwh": profile["nilm_kwh"][k], "share": profile["nilm_share"][k]}
                    for k in NILM_LABELS
                ],
                "traits": [
                    {"key": k, "label": TRAIT_LABELS[k], "value": profile["traits"][k], "median": medians[k]}
                    for k in TRAIT_LABELS
                ],
            },
            "portfolio": h.get(
                "portfolio",
                {
                    "has_offer": False,
                    "assigned_products": [],
                    "primary_channel": "SIN_INTERVENCION",
                    "status_note": "Sin información de portafolio disponible.",
                    "total_expected_benefit_cop": 0.0,
                    "capex_cop": 0.0,
                    "kwh_saved_month": 0.0,
                    "peak_kwh_saved_month": 0.0,
                    "reactive_relief_cop": 0.0,
                    "recommendations": [],
                },
            ),
        }

    def hourly_profile(self, service_id: str) -> dict:
        h = self.repo.get(service_id)
        return {
            "id": service_id,
            "hourly_kwh": h["hourly_kwh"],
            "park_median_kwh": self.repo.payload["park_hourly_median"],
            "baseload_hours": list(self.params.baseload_hours),
            "peak_hours": list(self.params.peak_hours),
        }

    def bills(self, service_id: str) -> dict:
        return {"id": service_id, "cutoff_date": self.repo.payload["metadata"]["cutoff_date"], "bills": self.repo.get(service_id)["bills"]}

    def _ratio(self, profile: np.ndarray, hours: tuple) -> float:
        return float(profile[list(hours)].mean() / profile.mean())

    def _share_above(self, bills: list, factor: float) -> float:
        shares = []
        for b in bills:
            kwh = b["billed_kwh"] * factor
            if b["billed_kwh"] > 0:
                shares.append(max(0.0, kwh - self.params.subsistence_kwh) / kwh)
        return float(np.mean(shares)) if shares else 0.0

    def _simulated_components(self, h: dict, s: Scenario) -> tuple:
        profile = np.asarray(h["hourly_kwh"], dtype=float)
        base_level = profile[list(self.params.baseload_hours)].mean()
        new_profile = np.clip(profile - s.baseload_cut * base_level, 0.0, None)
        peak_idx = list(self.params.peak_hours)
        new_profile[peak_idx] = new_profile[peak_idx] * (1 - s.peak_cut)
        factor = float(new_profile.mean() / profile.mean())
        c = dict(h["components"])
        c[KEYS.baseload] = c[KEYS.baseload] * self._ratio(new_profile, self.params.baseload_hours) / self._ratio(profile, self.params.baseload_hours)
        c[KEYS.peak] = c[KEYS.peak] * self._ratio(new_profile, self.params.peak_hours) / self._ratio(profile, self.params.peak_hours)
        c[KEYS.reactive] = c[KEYS.reactive] * (1 - s.reactive_cut)
        c[KEYS.reactive_bill] = c[KEYS.reactive_bill] * (1 - s.reactive_cut)
        current_share = self._share_above(h["bills"], 1.0)
        if current_share > 0:
            c[KEYS.above_subsistence] = c[KEYS.above_subsistence] * self._share_above(h["bills"], factor) / current_share
        kwh_saved = h["mean_hourly_kwh"] * (1 - factor) * 24 * self.params.days_per_month
        return c, factor, kwh_saved, new_profile

    def _simulated_payment(self, h: dict, s: Scenario) -> float:
        p = h["payment"]
        if s.on_time_bills == 0:
            return p["prob_mora"]
        rate = p["history_late"] / (p["history_bills"] + s.on_time_bills)
        return self.model.predict({"prev_late_rate": rate, "is_cold_start": 0.0, "has_late_interest": 0.0})

    def validate(self, s: Scenario) -> None:
        for name in ("baseload_cut", "peak_cut", "reactive_cut"):
            value = getattr(s, name)
            if not 0.0 <= value <= self.limits.max_cut:
                raise ValueError(f"{name} debe estar entre 0 y {self.limits.max_cut}")
        if not 0 <= s.on_time_bills <= self.limits.max_on_time_bills:
            raise ValueError(f"on_time_bills debe estar entre 0 y {self.limits.max_on_time_bills}")

    def simulate(self, service_id: str, scenario: Scenario) -> dict:
        self.validate(scenario)
        h = self.repo.get(service_id)
        base = self._baseline[service_id]
        components, factor, kwh_saved, new_profile = self._simulated_components(h, scenario)
        prob = self._simulated_payment(h, scenario)
        financial = self.scorecard.score(prob) if scenario.on_time_bills else h["payment"]["score"]
        after = self._evaluate(components, financial)
        return {
            "id": service_id,
            "scenario": scenario.__dict__,
            "before": self._snapshot(service_id, base, h["payment"]["prob_mora"], h["payment"]["risk_level"]),
            "after": self._snapshot(service_id, after, prob, self.scorecard.risk_level(prob)),
            "kwh_saved_month": float(kwh_saved),
            "consumption_change_pct": float((factor - 1) * 100),
            "simulated_hourly_kwh": [float(v) for v in new_profile],
            "components_after": self._components(components, after["subindices"]["points"]),
            "notices": self._notices(base, after),
        }

    @staticmethod
    def _notices(before: dict, after: dict) -> list:
        notices = []
        if after["ice"] < before["ice"] - 1e-9:
            notices.append(
                "El ICE baja con este escenario porque el subíndice físico mide la forma del consumo: al recortar una franja "
                "baja el promedio diario y las otras franjas pesan relativamente más. El ahorro en kWh sigue siendo real."
            )
        for key, label in (("physical", "físico"), ("tariff", "tarifario")):
            if after["subindices"][key] < before["subindices"][key] - 1e-9 and after["ice"] >= before["ice"] - 1e-9:
                notices.append(f"El subíndice {label} baja un poco: el recorte cambia la forma relativa del consumo.")
        return notices

    def _snapshot(self, service_id: str, evaluation: dict, prob: float, risk: str) -> dict:
        subs = evaluation["subindices"]
        return {
            "ice": evaluation["ice"],
            "category": evaluation["category"],
            "rank": self._rank(service_id, evaluation["ice"]),
            "physical": subs["physical"],
            "tariff": subs["tariff"],
            "financial": subs["financial"],
            "prob_mora": prob,
            "risk_level": risk,
        }

    def archetypes(self) -> dict:
        groups = {}
        for sid in self.repo.ids():
            prof = self.repo.get(sid)["profile"]
            groups.setdefault(prof["archetype"], []).append((sid, prof))
        summary = []
        for label, members in sorted(groups.items(), key=lambda kv: -len(kv[1])):
            profs = [p for _, p in members]
            summary.append(
                {
                    "label": label,
                    "households": len(members),
                    "members": [sid for sid, _ in members],
                    "traits": {k: float(np.mean([p["traits"][k] for p in profs])) for k in TRAIT_LABELS},
                    "nilm_share": {k: float(np.mean([p["nilm_share"][k] for p in profs])) for k in NILM_LABELS},
                    "avg_monthly_kwh": float(np.mean([p["avg_monthly_kwh"] for p in profs])),
                    "ice_mean": float(np.mean([self._baseline[sid]["ice"] for sid, _ in members])),
                }
            )
        points = [
            {
                "id": sid,
                "archetype": self.repo.get(sid)["profile"]["archetype"],
                "pca_1": self.repo.get(sid)["profile"]["pca"][0],
                "pca_2": self.repo.get(sid)["profile"]["pca"][1],
                "is_outlier": self.repo.get(sid)["profile"]["is_outlier"],
                "ice": self._baseline[sid]["ice"],
            }
            for sid in self.repo.ids()
        ]
        return {"archetypes": summary, "points": points, "trait_labels": TRAIT_LABELS, "nilm_labels": NILM_LABELS}

    def methodology(self) -> dict:
        model = self.repo.payload["payment_model"]
        sp = self.scorecard.params
        return {
            "weights": {"physical": self.params.weights[0], "tariff": self.params.weights[1], "financial": self.params.weights[2]},
            "weights_scheme": self.repo.payload["metadata"]["weights_scheme"],
            "cuts": self._cuts(),
            "references": self.repo.payload["references"],
            "component_labels": COMPONENT_LABELS,
            "scorecard": {"base_points": sp.base_points, "base_odds": sp.base_odds, "pdo": sp.pdo,
                          "factor": self.scorecard.factor, "offset": self.scorecard.offset,
                          "high_risk_prob": sp.high_risk_prob, "low_risk_prob": sp.low_risk_prob},
            "payment_model": {"features": model["features"], "coefficients": model["coefficients"], "c_value": model["c_value"], "bills_used": model["bills_used"]},
            "simulation_limits": {"max_cut": self.limits.max_cut, "max_on_time_bills": self.limits.max_on_time_bills},
            "metadata": self.repo.payload["metadata"],
        }
    
    def nino_strategy(self) -> dict:
            return self.repo.payload.get("nino_strategy", {})