import type { HouseholdRow } from "../api/types";

export interface RankingFilters {
  category: string;
  risk: string;
  weakest: string;
  archetype: string;
  search: string;
}

export type SortKey = keyof HouseholdRow;

export const EMPTY_FILTERS: RankingFilters = { category: "", risk: "", weakest: "", archetype: "", search: "" };

export function applyFilters(rows: HouseholdRow[], f: RankingFilters): HouseholdRow[] {
  const term = f.search.trim().toUpperCase();
  return rows.filter(
    (r) =>
      (!f.category || r.category === f.category) &&
      (!f.risk || r.risk_level === f.risk) &&
      (!f.weakest || r.weakest_subindex === f.weakest) &&
      (!f.archetype || r.archetype === f.archetype) &&
      (!term || r.id.includes(term)),
  );
}

export function sortRows(rows: HouseholdRow[], key: SortKey, ascending: boolean): HouseholdRow[] {
  const sorted = [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    const cmp = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es");
    return ascending ? cmp : -cmp;
  });
  return sorted;
}

export const uniqueValues = (rows: HouseholdRow[], key: keyof HouseholdRow) =>
  Array.from(new Set(rows.map((r) => String(r[key])))).sort((a, b) => a.localeCompare(b, "es"));
