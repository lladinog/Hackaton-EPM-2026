import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import type { HouseholdRow } from "../api/types";
import { useApi } from "../api/useApi";
import { Card, CategoryBadge, ErrorBox, Kpi, Loading, RiskBadge, ScoreBar } from "../components/ui";
import { exportCsv, exportXlsx } from "../lib/export";
import { EMPTY_FILTERS, applyFilters, sortRows, uniqueValues, type RankingFilters, type SortKey } from "../lib/filters";
import { date, int, num, pct } from "../lib/format";

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "rank", label: "Puesto", numeric: true },
  { key: "id", label: "Hogar" },
  { key: "ice", label: "ICE", numeric: true },
  { key: "category", label: "Categoría" },
  { key: "physical", label: "Físico", numeric: true },
  { key: "tariff", label: "Tarifario", numeric: true },
  { key: "financial", label: "Financiero", numeric: true },
  { key: "weakest_subindex", label: "Más débil" },
  { key: "prob_mora", label: "Prob. mora", numeric: true },
  { key: "risk_level", label: "Riesgo" },
  { key: "archetype", label: "Arquetipo" },
];

const STATUS_COLOR: Record<string, string> = {
  Crítico: "var(--status-critical)", Regular: "var(--status-regular)", Bueno: "var(--status-good)", Excelente: "var(--status-excellent)",
  Alto: "var(--status-critical)", Medio: "var(--status-regular)", Bajo: "var(--status-good)",
};

function CountBars({ items, total }: { items: { label: string; count: number }[]; total: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((i) => (
        <div key={i.label}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.88rem" }}>
            <span>{i.label}</span>
            <span>{i.count} hogares</span>
          </div>
          <div className="score-bar"><div className="track" style={{ height: 10 }}><div className="fill" style={{ width: `${(i.count / total) * 100}%`, background: STATUS_COLOR[i.label] }} /></div></div>
        </div>
      ))}
    </div>
  );
}

export default function Panorama() {
  const summary = useApi(api.summary, []);
  const households = useApi(api.households, []);
  const [filters, setFilters] = useState<RankingFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "ice", asc: true });
  const navigate = useNavigate();

  const rows = useMemo(() => sortRows(applyFilters(households.data ?? [], filters), sort.key, sort.asc), [households.data, filters, sort]);
  const options = (key: keyof HouseholdRow) => uniqueValues(households.data ?? [], key);

  if (summary.error || households.error) return <ErrorBox message={summary.error ?? households.error ?? ""} />;
  if (!summary.data || !households.data) return <Loading />;
  const s = summary.data;
  const critical = s.by_category.find((c) => c.label === "Crítico")?.count ?? 0;
  const highRisk = s.by_risk.find((c) => c.label === "Alto")?.count ?? 0;
  const histogram = s.histogram.filter((h) => h.from >= 10 && h.to <= 80).map((h) => ({ ...h, mid: h.from + 2.5, label: `${h.from}–${h.to}` }));

  const setFilter = (key: keyof RankingFilters, value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const toggleSort = (key: SortKey) => setSort((cur) => ({ key, asc: cur.key === key ? !cur.asc : true }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Panorama del parque</h1>
          <p>Prioriza a qué hogares atender primero. Datos con corte al {date(s.cutoff_date)}.</p>
        </div>
      </div>

      <div className="grid grid-4">
        <Kpi label="ICE promedio" value={num(s.ice_mean)} note={`De ${num(s.ice_min)} a ${num(s.ice_max)} sobre 100 · ${s.households} hogares`} />
        <Kpi label="Hogares en estado crítico" value={int(critical)} note={`ICE menor que ${s.cuts.critical_below}`} />
        <Kpi label="Hogares con riesgo alto de mora" value={int(highRisk)} note="Probabilidad de mora de la próxima factura ≥ 60 %" />
        <Kpi label="Consumo promedio" value={`${num(s.avg_monthly_kwh, 0)} kWh/mes`} note={`${s.above_subsistence_households} hogares superan los 130 kWh/mes subsidiados`} />
      </div>

      <div className="grid grid-3">
        <Card title="Distribución del ICE" sub="Número de hogares por rango de puntaje. Las líneas marcan los cortes de categoría.">
          <div style={{ height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={histogram} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="mid" type="number" domain={[10, 80]} ticks={[10, 20, 30, 40, 50, 60, 70, 80]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <Tooltip formatter={(v) => [`${v} hogares`, "Hogares"]} labelFormatter={(m) => `ICE ${Number(m) - 2.5}–${Number(m) + 2.5}`} cursor={{ fill: "var(--epm-mint)" }} />
                {[s.cuts.critical_below, s.cuts.regular_below, s.cuts.good_below].map((c) => (
                  <ReferenceLine key={c} x={c} stroke="var(--reference)" strokeDasharray="4 3" />
                ))}
                <Bar dataKey="count" fill="var(--epm-green)" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Hogares por categoría ICE" sub={`Crítico < ${s.cuts.critical_below} · Regular < ${s.cuts.regular_below} · Bueno < ${s.cuts.good_below} · Excelente ≥ ${s.cuts.good_below}`}>
          <CountBars items={s.by_category} total={s.households} />
        </Card>
        <Card title="Hogares por riesgo de mora" sub="Alto ≥ 60 % · Medio 30–60 % · Bajo < 30 % de probabilidad de mora">
          <CountBars items={s.by_risk} total={s.households} />
        </Card>
      </div>

      <Card title="Ranking de prioridad" sub="Ordenado por ICE de menor a mayor: arriba los hogares que más necesitan intervención. Haz clic en un hogar para ver su ficha.">
        <div className="toolbar">
          <label className="field">Buscar hogar<input value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="H05" /></label>
          <label className="field">Categoría ICE<select value={filters.category} onChange={(e) => setFilter("category", e.target.value)}><option value="">Todas</option>{options("category").map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="field">Riesgo de mora<select value={filters.risk} onChange={(e) => setFilter("risk", e.target.value)}><option value="">Todos</option>{options("risk_level").map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="field">Subíndice más débil<select value={filters.weakest} onChange={(e) => setFilter("weakest", e.target.value)}><option value="">Todos</option>{options("weakest_subindex").map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="field">Arquetipo<select value={filters.archetype} onChange={(e) => setFilter("archetype", e.target.value)}><option value="">Todos</option>{options("archetype").map((o) => <option key={o}>{o}</option>)}</select></label>
          <button className="btn-link" onClick={() => setFilters(EMPTY_FILTERS)}>Limpiar filtros</button>
          <span className="spacer" />
          <span className="count">{rows.length} de {households.data.length} hogares</span>
          <button className="btn btn-secondary" onClick={() => exportCsv(rows)} disabled={!rows.length}>Exportar CSV</button>
          <button className="btn btn-primary" onClick={() => exportXlsx(rows)} disabled={!rows.length}>Exportar Excel</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.key} className={c.numeric ? "num" : ""} aria-sort={sort.key === c.key ? (sort.asc ? "ascending" : "descending") : "none"}>
                    <button onClick={() => toggleSort(c.key)}>{c.label}{sort.key === c.key ? (sort.asc ? " ▲" : " ▼") : ""}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="clickable" tabIndex={0} onClick={() => navigate(`/hogar/${r.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`/hogar/${r.id}`)}>
                  <td className="num">{r.rank}</td>
                  <td><strong>{r.id}</strong></td>
                  <td className="num"><strong>{num(r.ice)}</strong></td>
                  <td><CategoryBadge value={r.category} /></td>
                  <td><ScoreBar value={r.physical} label="Físico" /></td>
                  <td><ScoreBar value={r.tariff} label="Tarifario" /></td>
                  <td><ScoreBar value={r.financial} label="Financiero" /></td>
                  <td>{r.weakest_subindex}</td>
                  <td className="num">{pct(r.prob_mora)}</td>
                  <td><RiskBadge value={r.risk_level} /></td>
                  <td className="small">{r.archetype}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={COLUMNS.length} className="muted">Ningún hogar cumple los filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
