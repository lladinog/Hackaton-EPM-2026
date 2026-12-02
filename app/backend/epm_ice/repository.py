import json
from functools import lru_cache
from pathlib import Path

DEFAULT_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "app_data.json"


class AppDataRepository:
    def __init__(self, payload: dict):
        self.payload = payload
        self.households = {h["id"]: h for h in payload["households"]}

    @classmethod
    def from_file(cls, path: Path = DEFAULT_DATA_PATH) -> "AppDataRepository":
        return cls(json.loads(Path(path).read_text(encoding="utf-8")))

    def ids(self) -> list:
        return sorted(self.households)

    def get(self, service_id: str) -> dict:
        return self.households[service_id]

    def exists(self, service_id: str) -> bool:
        return service_id in self.households


@lru_cache(maxsize=1)
def default_repository() -> AppDataRepository:
    return AppDataRepository.from_file()
