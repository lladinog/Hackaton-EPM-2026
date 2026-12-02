from fastapi.testclient import TestClient

from api.index import app

client = TestClient(app)


def test_get_routes():
    for route in ["/api/health", "/api/park/summary", "/api/households", "/api/households/H01",
                  "/api/households/h01/profile", "/api/households/H01/bills", "/api/archetypes", "/api/methodology"]:
        response = client.get(route)
        assert response.status_code == 200, route


def test_households_sorted_by_ice():
    rows = client.get("/api/households").json()
    assert len(rows) == 22
    assert [r["ice"] for r in rows] == sorted(r["ice"] for r in rows)


def test_profile_has_24_hours():
    body = client.get("/api/households/H05/profile").json()
    assert len(body["hourly_kwh"]) == 24 and len(body["park_median_kwh"]) == 24


def test_unknown_household_404():
    assert client.get("/api/households/H99").status_code == 404
    assert client.post("/api/households/H99/simulate", json={}).status_code == 404


def test_simulation_validation():
    assert client.post("/api/households/H01/simulate", json={"baseload_cut": 0.9}).status_code == 422
    body = client.post("/api/households/H01/simulate", json={"baseload_cut": 0.2, "on_time_bills": 2}).json()
    assert {"before", "after", "kwh_saved_month"} <= set(body)
