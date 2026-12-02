from dataclasses import dataclass, field


@dataclass(frozen=True)
class IceParameters:
    weights: tuple = (1 / 3, 1 / 3, 1 / 3)
    critical_below: float = 40.0
    regular_below: float = 55.0
    good_below: float = 70.0
    subsistence_kwh: float = 130.0
    baseload_hours: tuple = (2, 3, 4, 5)
    peak_hours: tuple = (18, 19, 20, 21)
    days_per_month: float = 30.4
    mad_to_sigma: float = 1.4826


@dataclass(frozen=True)
class ScorecardParameters:
    base_points: float = 50.0
    base_odds: float = 1.0
    pdo: float = 10.0
    min_score: float = 0.0
    max_score: float = 100.0
    high_risk_prob: float = 0.6
    low_risk_prob: float = 0.3
    probability_floor: float = 1e-300
    probability_ceiling: float = 1 - 1e-16


@dataclass(frozen=True)
class SimulationLimits:
    max_cut: float = 0.5
    max_on_time_bills: int = 6


@dataclass(frozen=True)
class ComponentKeys:
    baseload: str = "baseload_ratio"
    peak: str = "peak_evening_ratio"
    reactive: str = "reactive_to_active"
    above_subsistence: str = "share_kwh_above_130"
    reactive_bill: str = "reactive_bill_share"

    @property
    def physical(self) -> tuple:
        return (self.baseload, self.peak, self.reactive)

    @property
    def tariff(self) -> tuple:
        return (self.above_subsistence, self.reactive_bill)


KEYS = ComponentKeys()

COMPONENT_LABELS = {
    KEYS.baseload: "Consumo de madrugada (carga base)",
    KEYS.peak: "Consumo en hora punta (18–21 h)",
    KEYS.reactive: "Energía reactiva por kWh",
    KEYS.above_subsistence: "Energía por encima de 130 kWh/mes",
    KEYS.reactive_bill: "Cobro de reactiva en la factura",
}

SUBINDEX_LABELS = {"physical": "Físico", "tariff": "Tarifario", "financial": "Financiero"}
