import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from epm_ice.parameters import SimulationLimits
from epm_ice.repository import default_repository
from epm_ice.service import IceService, Scenario

LIMITS = SimulationLimits()

app = FastAPI(
    title="API ICE y Salud de Pago — Prototipo Hackatón Innóvate EPM 2026",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])


class ScenarioRequest(BaseModel):
    baseload_cut: float = Field(0.0, ge=0.0, le=LIMITS.max_cut)
    peak_cut: float = Field(0.0, ge=0.0, le=LIMITS.max_cut)
    reactive_cut: float = Field(0.0, ge=0.0, le=LIMITS.max_cut)
    on_time_bills: int = Field(0, ge=0, le=LIMITS.max_on_time_bills)


def service() -> IceService:
    if not hasattr(service, "_instance"):
        service._instance = IceService(default_repository())
    return service._instance


def require(service_id: str) -> str:
    key = service_id.upper()
    if not service().repo.exists(key):
        raise HTTPException(status_code=404, detail=f"No existe el hogar {service_id}")
    return key


@app.get("/api/health")
def health() -> dict:
    meta = service().repo.payload["metadata"]
    return {"status": "ok", "generated_at": meta["generated_at"], "households": meta["households"]}


@app.get("/api/park/summary")
def park_summary() -> dict:
    return service().park_summary()


@app.get("/api/households")
def households() -> list:
    return service().ranking()


@app.get("/api/households/{service_id}")
def household(service_id: str) -> dict:
    return service().detail(require(service_id))


@app.get("/api/households/{service_id}/profile")
def household_profile(service_id: str) -> dict:
    return service().hourly_profile(require(service_id))


@app.get("/api/households/{service_id}/bills")
def household_bills(service_id: str) -> dict:
    return service().bills(require(service_id))


@app.post("/api/households/{service_id}/simulate")
def simulate(service_id: str, request: ScenarioRequest) -> dict:
    return service().simulate(require(service_id), Scenario(**request.model_dump()))


@app.get("/api/archetypes")
def archetypes() -> dict:
    return service().archetypes()


@app.get("/api/methodology")
def methodology() -> dict:
    return service().methodology()

@app.get("/api/strategy/nino")
def nino_strategy() -> dict:
    return service().nino_strategy()