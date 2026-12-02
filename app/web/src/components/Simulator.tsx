import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Scenario, SimulationResult } from "../api/types";
import { num, pct, signed } from "../lib/format";
import { CategoryBadge, RiskBadge } from "./ui";

const ZERO: Scenario = { baseload_cut: 0, peak_cut: 0, reactive_cut: 0, on_time_bills: 0 };

function Slider({ label, hint, value, max, step, format, onChange }: { label: string; hint: string; value: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="slider">
      <span className="slider-head"><span>{label}</span><span>{format(value)}</span></span>
      <input type="range" min={0} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="small muted">{hint}</span>
    </label>
  );
}

function Delta({ before, after, digits = 1, invert = false }: { before: number; after: number; digits?: number; invert?: boolean }) {
  const d = after - before;
  if (Math.abs(d) < 10 ** -digits / 2) return <span className="muted">=</span>;
  const good = invert ? d < 0 : d > 0;
  return <span className={good ? "delta-up" : "delta-down"}>{signed(d, digits)}</span>;
}

export default function Simulator({ id, onResult }: { id: string; onResult: (r: SimulationResult | null) => void }) {
  const [scenario, setScenario] = useState<Scenario>(ZERO);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setScenario(ZERO);
  }, [id]);

  useEffect(() => {
    const t = setTimeout(() => {
      api.simulate(id, scenario).then((r) => { setResult(r); setError(null); onResult(r); }).catch((e: Error) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [id, scenario]);

  const set = (key: keyof Scenario) => (v: number) => setScenario((s) => ({ ...s, [key]: v }));
  const isZero = JSON.stringify(scenario) === JSON.stringify(ZERO);
  const b = result?.before;
  const a = result?.after;

  return (
    <section className="card" aria-label="Simulador de escenarios">
      <h2>Simulador de mejoras</h2>
      <p className="sub">Prueba qué pasaría si el hogar mejora. El resto del parque queda fijo.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Slider label="Bajar la carga base" hint="Cambiar la nevera o desconectar aparatos en espera" value={scenario.baseload_cut} max={0.5} step={0.05} format={(v) => `−${pct(v)}`} onChange={set("baseload_cut")} />
        <Slider label="Bajar el consumo en punta" hint="Mover o reducir uso entre 18 y 21 h" value={scenario.peak_cut} max={0.5} step={0.05} format={(v) => `−${pct(v)}`} onChange={set("peak_cut")} />
        <Slider label="Corregir la reactiva" hint="Revisar motores o la instalación" value={scenario.reactive_cut} max={0.5} step={0.05} format={(v) => `−${pct(v)}`} onChange={set("reactive_cut")} />
        <Slider label="Pagar a tiempo las próximas facturas" hint="Facturas pagadas antes del vencimiento" value={scenario.on_time_bills} max={6} step={1} format={(v) => `${v} facturas`} onChange={set("on_time_bills")} />
        {!isZero && <button className="btn-link" onClick={() => setScenario(ZERO)}>Volver al estado actual</button>}
      </div>
      {error && <div className="error" style={{ marginTop: 12 }}>{error}</div>}
      {b && a && (
        <div style={{ marginTop: 16 }}>
          <div className="compare-row head"><span /><span>Hoy</span><span>Escenario</span><span>Cambio</span></div>
          <div className="compare-row"><strong>ICE</strong><span>{num(b.ice)}</span><strong>{num(a.ice)}</strong><Delta before={b.ice} after={a.ice} /></div>
          <div className="compare-row"><span>Categoría</span><CategoryBadge value={b.category} /><CategoryBadge value={a.category} /><span /></div>
          <div className="compare-row"><span>Puesto (de 22)</span><span>{b.rank}</span><span>{a.rank}</span><Delta before={b.rank} after={a.rank} digits={0} invert /></div>
          <div className="compare-row"><span>Físico</span><span>{num(b.physical)}</span><span>{num(a.physical)}</span><Delta before={b.physical} after={a.physical} /></div>
          <div className="compare-row"><span>Tarifario</span><span>{num(b.tariff)}</span><span>{num(a.tariff)}</span><Delta before={b.tariff} after={a.tariff} /></div>
          <div className="compare-row"><span>Financiero</span><span>{num(b.financial)}</span><span>{num(a.financial)}</span><Delta before={b.financial} after={a.financial} /></div>
          <div className="compare-row"><span>Prob. de mora</span><span>{pct(b.prob_mora)}</span><span>{pct(a.prob_mora)}</span><Delta before={b.prob_mora * 100} after={a.prob_mora * 100} digits={0} invert /></div>
          <div className="compare-row"><span>Riesgo</span><RiskBadge value={b.risk_level} /><RiskBadge value={a.risk_level} /><span /></div>
          <div className="info" style={{ marginTop: 12 }}>
            Ahorro estimado: <strong>{num(result.kwh_saved_month)} kWh/mes</strong> ({num(Math.abs(result.consumption_change_pct))} % menos consumo).
          </div>
          {result.notices.map((n) => <div key={n} className="notice" style={{ marginTop: 8 }}>{n}</div>)}
          <p className="small muted">Estimación ilustrativa del efecto en el índice; no garantiza ahorros reales.</p>
        </div>
      )}
    </section>
  );
}
