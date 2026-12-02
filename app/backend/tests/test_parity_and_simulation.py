import json
from pathlib import Path

import pytest

from epm_ice import AppDataRepository, IceService
from epm_ice.service import Scenario

REFERENCE = Path(__file__).resolve().parents[1] / "data" / "app_data.json"


@pytest.fixture(scope="module")
def service():
    return IceService(AppDataRepository.from_file(REFERENCE))


def test_ice_parity_with_notebook(service):
    for row in service.ranking():
        h = service.repo.get(row["id"])
        assert row["ice"] == pytest.approx(h["ice_reference"], abs=1e-6)
        assert row["physical"] == pytest.approx(h["subindices_reference"]["physical"], abs=1e-6)
        assert row["tariff"] == pytest.approx(h["subindices_reference"]["tariff"], abs=1e-6)
        assert row["financial"] == pytest.approx(h["subindices_reference"]["financial"], abs=1e-6)
        assert row["rank"] == h["rank_reference"]


def test_payment_model_parity(service):
    for sid in service.repo.ids():
        p = service.repo.get(sid)["payment"]
        prob = service.model.predict({"prev_late_rate": p["prev_late_rate"], "is_cold_start": 0.0, "has_late_interest": p["has_late_interest"]})
        assert prob == pytest.approx(p["prob_mora"], abs=1e-6)


def test_zero_scenario_is_identity(service):
    for sid in service.repo.ids():
        result = service.simulate(sid, Scenario())
        assert result["after"]["ice"] == pytest.approx(result["before"]["ice"], abs=1e-9)
        assert result["kwh_saved_month"] == pytest.approx(0.0, abs=1e-9)


def test_reactive_cut_never_lowers_ice(service):
    for sid in service.repo.ids():
        previous = service.simulate(sid, Scenario())["after"]["ice"]
        for cut in (0.1, 0.2, 0.3, 0.4, 0.5):
            current = service.simulate(sid, Scenario(reactive_cut=cut))["after"]["ice"]
            assert current >= previous - 1e-9
            previous = current


@pytest.mark.parametrize("field", ["baseload_cut", "peak_cut"])
def test_ice_drop_always_carries_notice(service, field):
    for sid in service.repo.ids():
        for cut in (0.1, 0.3, 0.5):
            result = service.simulate(sid, Scenario(**{field: cut}))
            if result["after"]["ice"] < result["before"]["ice"] - 1e-9:
                assert result["notices"]


def test_kwh_saved_non_negative(service):
    for sid in service.repo.ids():
        for cut in (0.1, 0.3, 0.5):
            assert service.simulate(sid, Scenario(baseload_cut=cut, peak_cut=cut))["kwh_saved_month"] >= 0


def test_on_time_bills_never_raise_probability(service):
    for sid in service.repo.ids():
        previous = service.simulate(sid, Scenario())["after"]["prob_mora"]
        for n in range(1, 7):
            current = service.simulate(sid, Scenario(on_time_bills=n))["after"]["prob_mora"]
            assert current <= previous + 1e-12
            previous = current


def test_out_of_range_rejected(service):
    with pytest.raises(ValueError):
        service.simulate("H01", Scenario(baseload_cut=0.8))
    with pytest.raises(ValueError):
        service.simulate("H01", Scenario(on_time_bills=9))
