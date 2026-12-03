import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, CategoryBadge, ErrorBox, Kpi, Loading, RiskBadge } from "../components/ui";
import { exportCsv, exportXlsx } from "../lib/export";
import { num, pct } from "../lib/format";

function cop(v: number): string {
  return `$${Math.round(v).toLocaleString("es-CO")}`;
}

export default function Estrategia() {
  const strategy = useApi(api.ninoStrategy, []);
  const households = useApi(api.households, []);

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
          <h1>Estrategia ante El Niño y Escalabilidad (Pilar 5)</h1>
          <p>
            Aporte cuantificado del parque piloto ({k.monitored_households} hogares) a la resiliencia del sistema eléctrico y análisis de incertidumbre estadística.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={() => exportCsv(households.data!)}>
            Exportar plan CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={() => exportXlsx(households.data!)}>
            Exportar plan Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* KPIs principales del aporte a EPM ante El Niño */}
      <div className="grid grid-4">
        <Card>
          <Kpi
            label="Ahorro mensual proyectado"
            value={`${num(k.kwh_saved_month)} kWh`}
            note={`${num(k.kwh_saved_pct)}% del consumo base (${num(k.base_consumption_kwh_month)} kWh/mes)`}
          />
        </Card>
        <Card>
          <Kpi
            label="Desplazamiento en hora punta"
            value={`${num(k.peak_kwh_saved_month)} kWh/mes`}
            note="Alivio directo entre 18:00 y 21:00 h (menor despacho térmico)"
          />
        </Card>
        <Card>
          <Kpi
            label="Beneficio económico esperado"
            value={`${cop(k.total_benefit_cop_month)}/mes`}
            note={`${cop(k.total_benefit_cop_year)}/año · Payback ${num(k.payback_months)} meses`}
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
          sub="Simulación de escenarios de inversión para el despliegue del portafolio."
        >
          {scenarios.length > 0 ? (
            <div className="table-wrap">
              <table>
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
          <div className="table-wrap">
            <table>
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

      {/* Plan consolidado de acción por hogar */}
      <Card
        title="Plan de acción consolidado por hogar"
        sub="Ordenado por prioridad de intervención (ICE ascendente). Haz clic en cualquier hogar para abrir su ficha y simular el contacto."
      >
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
              {households.data.map((h) => {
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
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}