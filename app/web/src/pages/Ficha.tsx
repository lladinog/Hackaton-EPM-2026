import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { ComponentItem, HouseholdDetail, SimulationResult } from "../api/types";
import { useApi } from "../api/useApi";
import BillsTimeline from "../components/BillsTimeline";
import HourlyChart from "../components/HourlyChart";
import PortfolioContactCard from "../components/PortfolioContactCard";
import Simulator from "../components/Simulator";
import { Card, CategoryBadge, ErrorBox, Loading, RiskBadge, ScoreBar } from "../components/ui";
import { num, pct } from "../lib/format";

function SubCard({ title, score, weakest, items }: { title: string; score: number; weakest: boolean; items: ComponentItem[] }) {
  return (
    <div className={`sub-card ${weakest ? "weakest" : ""}`}>
      <div className="sub-head"><h3>{title}</h3><span className="sub-score">{num(score)}</span></div>
      {weakest && <span className="small" style={{ color: "var(--epm-orange)", fontWeight: 800 }}>Subíndice más débil: prioridad de intervención</span>}
      {items.map((c) => (
        <div key={c.key} className="component">
          <strong>{c.label}</strong>
          <ScoreBar value={c.points} label={c.label} />
          <span className="muted">{c.explanation}</span>
        </div>
      ))}
    </div>
  );
}

function PaymentCard({ d, weakest }: { d: HouseholdDetail; weakest: boolean }) {
  const p = d.payment;
  return (
    <div className={`sub-card ${weakest ? "weakest" : ""}`}>
      <div className="sub-head"><h3>Financiero (salud de pago)</h3><span className="sub-score">{num(p.score)}</span></div>
      {weakest && <span className="small" style={{ color: "var(--epm-orange)", fontWeight: 800 }}>Subíndice más débil: prioridad de intervención</span>}
      <div className="component"><strong>Probabilidad de mora de la próxima factura</strong><span style={{ fontSize: "1.4rem", fontWeight: 800 }}>{pct(p.prob_mora)}</span> <RiskBadge value={p.risk_level} /></div>
      <div className="component"><strong>Impulsor principal</strong><span>{p.main_driver}</span></div>
      <div className="component"><strong>Historia</strong><span className="muted">{pct(p.observed_mora_rate)} de sus {p.bills_with_outcome} facturas con desenlace conocido cayeron en mora · {p.open_overdue_bills} vencidas sin pagar al corte · {p.has_late_interest ? "última factura con intereses de mora" : "última factura sin intereses de mora"}{p.prev_digital_rate !== null ? ` · ${pct(p.prev_digital_rate)} pagadas por PSE` : ""}</span></div>
      <span className="small muted">50 puntos = probabilidad de mora del 50 %; cada 10 puntos duplican las odds de pagar a tiempo.</span>
    </div>
  );
}

export default function Ficha() {
  const { id } = useParams();
  const navigate = useNavigate();
  const households = useApi(api.households, []);
  const selected = (id ?? households.data?.[0]?.id ?? "").toUpperCase();
  const detail = useApi(() => (selected ? api.household(selected) : Promise.resolve(null)), [selected]);
  const profile = useApi(() => (selected ? api.profile(selected) : Promise.resolve(null)), [selected]);
  const bills = useApi(() => (selected ? api.bills(selected) : Promise.resolve(null)), [selected]);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);

  if (households.error || detail.error) return <ErrorBox message={households.error ?? detail.error ?? ""} />;
  if (!households.data || !detail.data) return <Loading />;
  const d = detail.data;
  const physical = d.components.filter((c) => c.subindex === "Físico");
  const tariff = d.components.filter((c) => c.subindex === "Tarifario");
  const changed = simulation && simulation.id === d.id && simulation.kwh_saved_month > 0.01;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ficha del hogar {d.id}</h1>
          <p>Por qué tiene este puntaje y qué mejoras lo moverían.</p>
        </div>
        <label className="field">Cambiar de hogar
          <select value={d.id} onChange={(e) => navigate(`/hogar/${e.target.value}`)}>
            {households.data.map((h) => <option key={h.id} value={h.id}>{h.id} · ICE {num(h.ice)} · {h.category}</option>)}
          </select>
        </label>
      </div>

      <div className="grid grid-main">
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card>
            <div className="hero">
              <div>
                <div className="muted small">Índice de Comportamiento Energético</div>
                <div className="hero-score">{num(d.ice)}<span className="muted" style={{ fontSize: "1.2rem" }}> / 100</span></div>
              </div>
              <div className="hero-meta">
                <CategoryBadge value={d.category} />
                <span>Puesto <strong>{d.rank}</strong> de {d.households} (1 = mejor)</span>
                <span>Subíndice más débil: <strong>{d.weakest_subindex}</strong></span>
              </div>
              <div className="hero-meta">
                <span className="muted small">Arquetipo de consumo (pilar 1)</span>
                <strong>{d.profile.archetype}</strong>
                <span className="small muted">Confianza del agrupamiento {pct(d.profile.confidence, 1)}{d.profile.is_outlier ? " · hogar atípico" : ""}</span>
              </div>
            </div>
          </Card>

          <Card title="Subíndices del ICE" sub="Cada componente se compara con la mediana de los 22 hogares: 50 puntos = hogar típico. El ICE es el promedio de los tres subíndices.">
            <div className="grid grid-3">
              <SubCard title="Físico" score={d.subindices.physical} weakest={d.weakest_subindex === "Físico"} items={physical} />
              <SubCard title="Tarifario" score={d.subindices.tariff} weakest={d.weakest_subindex === "Tarifario"} items={tariff} />
              <PaymentCard d={d} weakest={d.weakest_subindex === "Financiero"} />
            </div>
          </Card>

          <PortfolioContactCard householdId={d.id} portfolio={d.portfolio} />

          <Card title="Curva horaria de consumo" sub="Consumo promedio por hora del día frente a la mediana del parque. Las franjas marcan la madrugada (carga base) y la hora punta.">
            {profile.data ? (
              <HourlyChart
                series={[
                  { name: `Hogar ${d.id}`, values: profile.data.hourly_kwh, color: "var(--series-1)" },
                  { name: "Mediana del parque", values: profile.data.park_median_kwh, color: "var(--reference)", dashed: true },
                  ...(changed ? [{ name: "Escenario simulado", values: simulation!.simulated_hourly_kwh, color: "var(--series-2)" }] : []),
                ]}
              />
            ) : <Loading />}
          </Card>

          <Card title="En qué usa la energía (desagregación NILM, pilar 1)" sub={`Consumo promedio de ${num(d.profile.avg_monthly_kwh)} kWh/mes repartido por señales del medidor. Son señales, no mediciones por aparato.`}>
            <div className="grid grid-2">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {d.profile.nilm.map((n, i) => (
                  <div key={n.key}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.88rem" }}><span>{n.label}</span><span>{num(n.kwh)} kWh/mes · {pct(n.share)}</span></div>
                    <div className="score-bar"><div className="track" style={{ height: 10 }}><div className="fill" style={{ width: `${n.share * 100}%`, background: `var(--series-${i + 1})` }} /></div></div>
                  </div>
                ))}
              </div>
              <table>
                <thead><tr><th>Rasgo del perfil</th><th className="num">Hogar</th><th className="num">Mediana</th></tr></thead>
                <tbody>
                  {d.profile.traits.map((t) => (
                    <tr key={t.key}><td>{t.label}</td><td className="num"><strong>{num(t.value, 2)}</strong></td><td className="num muted">{num(t.median, 2)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Historial de facturas y mora" sub="Cada cuadro es una factura, de la más antigua a la más reciente.">
            {bills.data ? <BillsTimeline bills={bills.data.bills} /> : <Loading />}
          </Card>
        </div>

        <div style={{ position: "sticky", top: 16 }}>
          <Simulator id={d.id} onResult={setSimulation} />
        </div>
      </div>
    </>
  );
}