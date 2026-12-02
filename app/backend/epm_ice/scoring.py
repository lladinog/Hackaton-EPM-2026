from dataclasses import dataclass

import numpy as np

from epm_ice.math_utils import normal_cdf, sigmoid
from epm_ice.parameters import KEYS, IceParameters, ScorecardParameters


@dataclass(frozen=True)
class RobustReference:
    median: float
    spread: float

    def points(self, value: float, lower_is_better: bool = True) -> float:
        z = (value - self.median) / self.spread if self.spread > 0 else 0.0
        return float(100.0 * normal_cdf(-z if lower_is_better else z))


class IceCalculator:
    def __init__(self, references: dict, params: IceParameters = IceParameters()):
        self.references = {key: RobustReference(**value) for key, value in references.items()}
        self.params = params

    def component_points(self, components: dict) -> dict:
        return {key: self.references[key].points(components[key]) for key in KEYS.physical + KEYS.tariff}

    def subindices(self, components: dict, financial: float) -> dict:
        points = self.component_points(components)
        return {
            "physical": float(np.mean([points[k] for k in KEYS.physical])),
            "tariff": float(np.mean([points[k] for k in KEYS.tariff])),
            "financial": float(financial),
            "points": points,
        }

    def ice(self, subindices: dict) -> float:
        values = np.array([subindices["physical"], subindices["tariff"], subindices["financial"]])
        return float(values @ np.array(self.params.weights))

    def category(self, ice: float) -> str:
        p = self.params
        if ice < p.critical_below:
            return "Crítico"
        if ice < p.regular_below:
            return "Regular"
        if ice < p.good_below:
            return "Bueno"
        return "Excelente"


class PaymentHealthScorecard:
    def __init__(self, params: ScorecardParameters = ScorecardParameters()):
        self.params = params
        self.factor = params.pdo / np.log(2)
        self.offset = params.base_points - self.factor * np.log(params.base_odds)

    def raw_score(self, prob: float) -> float:
        p = float(np.clip(prob, self.params.probability_floor, self.params.probability_ceiling))
        return float(self.offset + self.factor * np.log((1 - p) / p))

    def score(self, prob: float) -> float:
        return float(np.clip(self.raw_score(prob), self.params.min_score, self.params.max_score))

    def prob_from_score(self, score: float) -> float:
        return float(1 / (1 + np.exp((score - self.offset) / self.factor)))

    def risk_level(self, prob: float) -> str:
        if prob >= self.params.high_risk_prob:
            return "Alto"
        if prob >= self.params.low_risk_prob:
            return "Medio"
        return "Bajo"


class LogisticPaymentModel:
    def __init__(self, features: list, means: list, scales: list, coefficients: list, intercept: float):
        self.features = list(features)
        self.means = np.asarray(means, dtype=float)
        self.scales = np.asarray(scales, dtype=float)
        self.coefficients = np.asarray(coefficients, dtype=float)
        self.intercept = float(intercept)

    def predict(self, values: dict) -> float:
        x = np.array([values[f] for f in self.features], dtype=float)
        z = (x - self.means) / self.scales
        return float(sigmoid(self.intercept + z @ self.coefficients))
