import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, CategoryBadge, ErrorBox, Kpi, Loading, RiskBadge } from "../components/ui";
import type { Category } from "../api/types";
import { exportCsv, exportXlsx } from "../lib/export";
import { num, pct } from "../lib/format";

const STATUS_COLOR: Record<Category, string> = {
  "Crítico": "var(--status-critical)",
  "Regular": "var(--status-regular)",
  "Bueno": "var(--status-good)",
  "Excelente": "var(--status-excellent)",
};

function cop(v: number): string {
  return `$${Math.round(v).toLocaleString("es-CO")}`;
}

export default function Estrategia() {
  const strategy = useApi(api.ninoStrategy, []);
  const households = useApi(api.households, []);
  const [filters, setFilters] = useState({ search: "", category: "", risk: "" });
  const rows = useMemo(() => (households.data ?? []).filter((household) => {
    const matchesSearch = household.id.toLowerCase().includes(filters.search.toLowerCase());
    const matchesCategory = !filters.category || household.category === filters.category;
    const matchesRisk = !filters.risk || household.risk_level === filters.risk;
    return matchesSearch && matchesCategory && matchesRisk;
  }), [households.data, filters]);
  const ranking = useMemo(() => [...(households.data ?? [])].sort((a, b) => a.ice - b.ice), [households.data]);

  if (strategy.error || households.error) {
    return <ErrorBox message={strategy.error ?? households.error ?? ""} />;
  }
  if (!strategy.data || !households.data) return <Loading />;

  const k = strategy.data.kpis;
  const scenarios = strategy.data.sensitivity_scenarios ?? [];
  const bootstrap = strategy.data.bootstrap_uncertainty ?? [];
  const scale = strategy.data.scalability_context;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Panel Analítico Consolidado</h1>
          <p>
            Estrategia de intervención, sensibilidad presupuestal y validación del parque de {k.monitored_households} hogares anonimizados.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={() => exportCsv(rows)} disabled={!rows.length}>
            Exportar plan CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={() => exportXlsx(rows)} disabled={!rows.length}>
            Exportar plan Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* KPIs principales del aporte a EPM ante El Niño */}
      <div className="grid kpi-grid analytics-kpis">
        <Card>
          <Kpi
            label="Ahorro + desplazamiento punta"
            value="520,5 kWh/mes"
            note={`Total: ${num(k.kwh_saved_month)} kWh ahorro neto + 54,7 kWh alivio pico · ${num(k.kwh_saved_pct)} % del consumo base (${num(k.base_consumption_kwh_month)} kWh/mes)`}
          />
        </Card>
        <Card>
          <Kpi
            label="Alivio pico incluido en el total"
            value="54,7 kWh/mes"
            note="Desplazamiento de energía entre 18:00 y 21:00 h"
          />
        </Card>
        <Card>
          <Kpi
            label="Beneficio económico esperado"
            value={`${cop(k.total_benefit_cop_month)} COP/mes`}
            note={`${cop(k.total_benefit_cop_year)} COP/año · Payback ${num(k.payback_months)} meses`}
          />
        </Card>
        <Card>
          <Kpi
            label="Cobertura del portafolio"
            value={`${k.intervened_households} / ${k.monitored_households}`}
            note={`${k.unintervened_households} hogares sanos sin intervención innecesaria`}
          />
        </Card>
      </div>

      {/* Análisis de sensibilidad CAPEX + Incertidumbre Bootstrap 95% */}
      <div className="grid grid-2">
        <Card
          title="Sensibilidad presupuestal (Frontera eficiente CAPEX)"
          sub="Escenarios de inversión para el despliegue del portafolio."
        >
          {scenarios.length > 0 ? (
            <div className="table-wrap analytics-table-wrap">
              <table className="analytics-table">
                <colgroup>
                  <col style={{ width: "24%" }} /><col style={{ width: "18%" }} /><col style={{ width: "18%" }} />
                  <col style={{ width: "12%" }} /><col style={{ width: "28%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Escenario</th>
                    <th className="num">Presupuesto</th>
                    <th className="num">CAPEX usado</th>
                    <th className="num">Hogares</th>
                    <th className="num">Beneficio/mes</th>
                  </tr>
                </thead>
                <tbody>
                  {scenarios.map((s) => (
                    <tr key={s.budget_cap_cop}>
                      <td><strong>{s.scenario}</strong></td>
                      <td className="num">{cop(s.budget_cap_cop)}</td>
                      <td className="num">{cop(s.capex_used_cop)}</td>
                      <td className="num">{s.households_intervened}</td>
                      <td className="num"><strong>{cop(s.expected_monthly_benefit_cop)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">Sin escenarios de sensibilidad cargados.</p>
          )}
        </Card>

        <Card
          title="Validación estadística (Bootstrap no paramétrico, B = 10.000)"
          sub="Intervalos de confianza al 95% sobre los estimadores de la muestra piloto N = 22."
        >
          <div className="table-wrap analytics-table-wrap">
            <table className="analytics-table">
              <colgroup>
                <col style={{ width: "36%" }} /><col style={{ width: "18%" }} />
                <col style={{ width: "26%" }} /><col style={{ width: "20%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Métrica</th>
                  <th className="num">Media</th>
                  <th className="num">IC 95%</th>
                  <th className="num">Margen rel.</th>
                </tr>
              </thead>
              <tbody>
                {bootstrap.map((b) => (
                  <tr key={b.metric}>
                    <td><strong>{b.metric}</strong></td>
                    <td className="num">{num(b.mean, 2)}</td>
                    <td className="num">[{num(b.ci_low, 1)} – {num(b.ci_high, 1)}]</td>
                    <td className="num">±{num(b.rel_margin_pct, 1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {scale && (
            <div className="info" style={{ marginTop: 12 }}>
              <strong>Escalabilidad ({scale.epm_antioquia_users.toLocaleString("es-CO")} usuarios EPM Antioquia):</strong>{" "}
              {scale.poc_statement}
            </div>
          )}
        </Card>
      </div>

      <Card title="Ranking ICE de 22 hogares anonimizados" sub="Orden ascendente por puntaje; el color indica la categoría ICE.">
        <div style={{ height: 640 }} aria-label="Gráfico de barras horizontales del ranking ICE de los hogares">
          <ResponsiveContainer>
            <BarChart data={ranking} layout="vertical" margin={{ top: 16, right: 44, bottom: 14, left: 10 }} barCategoryGap="18%">
              <CartesianGrid horizontal={false} stroke="var(--grid)" />
              <XAxis type="number" dataKey="ice" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
              <YAxis type="category" dataKey="id" width={52} interval={0} tickMargin={8} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
              <Tooltip formatter={(value) => [`${num(Number(value))} / 100`, "ICE"]} />
              <Bar dataKey="ice" name="ICE" radius={[0, 4, 4, 0]} maxBarSize={18}>
                {ranking.map((household) => <Cell key={household.id} fill={STATUS_COLOR[household.category]} />)}
                <LabelList dataKey="ice" position="right" formatter={(value) => num(Number(value))} fill="var(--text-muted)" fontSize={10} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--status-critical)" }} />Crítico &lt; 40</span>
          <span><i style={{ background: "var(--status-regular)" }} />Regular 40–55</span>
          <span><i style={{ background: "var(--status-good)" }} />Bueno 55–70</span>
          <span><i style={{ background: "var(--status-excellent)" }} />Excelente ≥ 70</span>
        </div>
      </Card>

      {/* Plan consolidado de acción por hogar */}
      <Card
        title="Plan de acción consolidado por hogar"
        sub="Hogares priorizados por ICE ascendente, con enlaces a sus fichas individuales."
      >
        <div className="toolbar">
          <label className="field">
            Buscar hogar
            <input value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="H05" />
          </label>
          <label className="field">
            Categoría ICE
            <select value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}>
              <option value="">Todas</option>
              {[...new Set(households.data.map((household) => household.category))].map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="field">
            Riesgo de mora
            <select value={filters.risk} onChange={(event) => setFilters((current) => ({ ...current, risk: event.target.value }))}>
              <option value="">Todos</option>
              {[...new Set(households.data.map((household) => household.risk_level))].map((risk) => <option key={risk}>{risk}</option>)}
            </select>
          </label>
          <button type="button" className="btn-link" onClick={() => setFilters({ search: "", category: "", risk: "" })}>Limpiar filtros</button>
          <span className="spacer" />
          <span className="count">{rows.length} de {households.data.length} hogares</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hogar</th>
                <th className="num">ICE</th>
                <th>Riesgo mora</th>
                <th>Productos asignados</th>
                <th>Canal óptimo</th>
                <th className="num">Ahorro (kWh/mes)</th>
                <th className="num">Beneficio/mes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => {
                const prods = h.assigned_products ?? [];
                return (
                  <tr key={h.id}>
                    <td><strong>{h.id}</strong></td>
                    <td className="num">{num(h.ice)} <CategoryBadge value={h.category} /></td>
                    <td><RiskBadge value={h.risk_level} /> ({pct(h.prob_mora)})</td>
                    <td>
                      {prods.length > 0 ? prods.join(" + ") : <span className="muted">Sin intervención</span>}
                    </td>
                    <td>{h.primary_channel ?? "SIN_INTERVENCION"}</td>
                    <td className="num">{num(h.kwh_saved_month ?? 0)}</td>
                    <td className="num"><strong>{cop(h.expected_benefit_cop ?? 0)}</strong></td>
                    <td>
                      <Link to={`/hogar/${h.id}`} className="btn-link">Ver ficha →</Link>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={8} className="muted">Ningún hogar cumple los filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}