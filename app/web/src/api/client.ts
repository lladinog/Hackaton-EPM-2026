import type {
  ArchetypesResponse, Bill, HouseholdDetail, HouseholdRow, HourlyProfile, Methodology, ParkSummary, Scenario, SimulationResult,NinoStrategyResponse,
} from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, init);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail ? String(body.detail) : `Error ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  summary: () => request<ParkSummary>("/api/park/summary"),
  households: () => request<HouseholdRow[]>("/api/households"),
  household: (id: string) => request<HouseholdDetail>(`/api/households/${id}`),
  profile: (id: string) => request<HourlyProfile>(`/api/households/${id}/profile`),
  bills: (id: string) => request<{ id: string; cutoff_date: string; bills: Bill[] }>(`/api/households/${id}/bills`),
  simulate: (id: string, scenario: Scenario) =>
    request<SimulationResult>(`/api/households/${id}/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(scenario),
    }),
  archetypes: () => request<ArchetypesResponse>("/api/archetypes"),
  methodology: () => request<Methodology>("/api/methodology"),
  ninoStrategy: () => request<NinoStrategyResponse>("/api/strategy/nino"),
};
