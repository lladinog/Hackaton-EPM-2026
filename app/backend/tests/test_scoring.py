import numpy as np
import pytest

from epm_ice.scoring import PaymentHealthScorecard, RobustReference


def test_doubling_odds_adds_pdo():
    card = PaymentHealthScorecard()
    for p in (0.05, 0.2, 0.5, 0.8, 0.95):
        odds = (1 - p) / p
        doubled = 1 / (1 + 2 * odds)
        assert card.raw_score(doubled) - card.raw_score(p) == pytest.approx(card.params.pdo)


def test_round_trip_and_extremes():
    card = PaymentHealthScorecard()
    for p in np.linspace(0.01, 0.99, 25):
        assert card.prob_from_score(card.raw_score(p)) == pytest.approx(p)
    assert card.score(0.0) == card.params.max_score
    assert card.score(1.0) == card.params.min_score
    assert card.score(0.5) == pytest.approx(50.0)


def test_risk_levels():
    card = PaymentHealthScorecard()
    assert card.risk_level(0.65) == "Alto"
    assert card.risk_level(0.45) == "Medio"
    assert card.risk_level(0.10) == "Bajo"


def test_robust_points_direction():
    ref = RobustReference(median=1.0, spread=0.5)
    assert ref.points(1.0) == pytest.approx(50.0)
    assert ref.points(0.5) > 50 > ref.points(1.5)
    assert ref.points(1.5, lower_is_better=False) > 50
