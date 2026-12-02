import { useState } from "react";
import { api } from "../api/client";
import type { HouseholdDetail } from "../api/types";
import { useApi } from "../api/useApi";
import HourlyChart from "../components/HourlyChart";
import { Card, CategoryBadge, ErrorBox, Loading, RiskBadge } from "../components/ui";
import { num, pct } from "../lib/format";

function Column({ d }: { d: HouseholdDetail }) {
  const rows: [string, React.ReactNode][] = [
    ["ICE", <strong>{num(d.ice)}</strong>],
    ["Categoría", <CategoryBadge value={d.category} />],
    ["Puesto", `${d.rank} de ${d.households}`],
    ["Subíndice físico", num(d.subindices.physical)],
    ["Subíndice tarifario", num(d.subindices.tariff)],
    ["Subíndice financiero", num(d.subindices.financial)],
    ["Más débil", d.weakest_subindex],
    ["Probabilidad de mora", pct(d.payment.prob_mora)],
    ["Riesgo", <RiskBadge value={d.payment.risk_level} />],
    ["Impulsor", d.payment.main_driver],
    ["Arquetipo", d.profile.archetype],
    ["Consumo promedio", `${num(d.profile.avg_monthly_kwh)} kWh/mes`],
    ...d.profile.nilm.map((n) => [n.label, `${num(n.kwh)} kWh/mes (${pct(n.share)})`] as [string, string]),
  ];
  return (
    <table>
      <tbody>{rows.map(([k, v]) => <tr key={k}><td className="muted">{k}</td><td>{v}</td></tr>)}</tbody>
    </table>
  );
}

export default function Comparar() {
  const households = useApi(api.households, []);
  const [pair, setPair] = useState<[string, string]>(["", ""]);
  const ids = households.data?.map((h) => h.id).sort() ?? [];
  const a = pair[0] || households.data?.[0]?.id || "";
  const b = pair[1] || households.data?.[households.data.length - 1]?.id || "";
  const da = useApi(() => (a ? api.household(a) : Promise.resolve(null)), [a]);
  const db = useApi(() => (b ? api.household(b) : Promise.resolve(null)), [b]);
  const pa = useApi(() => (a ? api.profile(a) : Promise.resolve(null)), [a]);
  const pb = useApi(() => (b ? api.profile(b) : Promise.resolve(null)), [b]);

  if (households.error) return <ErrorBox message={households.error} />;
  if (!households.data) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Comparar dos hogares</h1>
          <p>Por defecto, el hogar con menor ICE frente al de mayor ICE.</p>
        </div>
        <div className="toolbar" style={{ margin: 0 }}>
          <label className="field">Hogar A<select value={a} onChange={(e) => setPair([e.target.value, b])}>{ids.map((i) => <option key={i}>{i}</option>)}</select></label>
          <label className="field">Hogar B<select value={b} onChange={(e) => setPair([a, e.target.value])}>{ids.map((i) => <option key={i}>{i}</option>)}</select></label>
        </div>
      </div>
      <div className="grid grid-2">
        <Card title={`Hogar ${a}`}>{da.data ? <Column d={da.data} /> : <Loading />}</Card>
        <Card title={`Hogar ${b}`}>{db.data ? <Column d={db.data} /> : <Loading />}</Card>
      </div>
      <Card title="Curvas horarias superpuestas" sub="Consumo promedio por hora de ambos hogares y la mediana del parque.">
        {pa.data && pb.data ? (
          <HourlyChart series={[
            { name: `Hogar ${a}`, values: pa.data.hourly_kwh, color: "var(--series-1)" },
            { name: `Hogar ${b}`, values: pb.data.hourly_kwh, color: "var(--series-2)" },
            { name: "Mediana del parque", values: pa.data.park_median_kwh, color: "var(--reference)", dashed: true },
          ]} />
        ) : <Loading />}
      </Card>
    </>
  );
}
