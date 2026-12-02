import { Link } from "react-router-dom";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, ErrorBox, Loading } from "../components/ui";
import { num, pct } from "../lib/format";

const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];
const SHAPES = ["circle", "square", "triangle"] as const;

export default function Perfiles() {
  const { data, error } = useApi(api.archetypes, []);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const colorOf = (label: string) => COLORS[data.archetypes.findIndex((a) => a.label === label)];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Perfiles de consumo</h1>
          <p>Arquetipos encontrados por el pilar 1 (clustering guiado por indicadores físicos y desagregación NILM).</p>
        </div>
      </div>

      <div className="grid grid-3">
        {data.archetypes.map((a, i) => (
          <Card key={a.label}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: COLORS[i], display: "inline-block" }} />
              <h2>{a.label}</h2>
            </div>
            <p className="sub">{a.households} hogares · ICE promedio {num(a.ice_mean)} · {num(a.avg_monthly_kwh)} kWh/mes</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {Object.entries(a.nilm_share).map(([k, v]) => (
                <div key={k}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", fontWeight: 700 }}><span>{data.nilm_labels[k]}</span><span>{pct(v)}</span></div>
                  <div className="score-bar"><div className="track"><div className="fill" style={{ width: `${v * 100}%`, background: COLORS[i] }} /></div></div>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              Madrugada/promedio {num(a.traits.baseload_ratio, 2)} · punta/promedio {num(a.traits.peak_evening_ratio, 2)} · reactiva/activa {num(a.traits.reactive_to_active, 2)}
            </p>
            <p className="small">
              {a.members.map((m, j) => (
                <span key={m}><Link to={`/hogar/${m}`}>{m}</Link>{j < a.members.length - 1 ? ", " : ""}</span>
              ))}
            </p>
          </Card>
        ))}
      </div>

      <Card title="Mapa de hogares por perfil" sub="Cada punto es un hogar ubicado en las dos componentes principales de sus indicadores físicos. Hogares cercanos consumen de forma parecida. Los atípicos llevan borde negro.">
        <div style={{ height: 380 }}>
          <ResponsiveContainer>
            <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid stroke="var(--grid)" />
              <XAxis type="number" dataKey="pca_1" name="Componente 1" tick={{ fontSize: 11, fill: "var(--text-muted)" }} label={{ value: "Componente principal 1", position: "insideBottom", offset: -4, fontSize: 11 }} />
              <YAxis type="number" dataKey="pca_2" name="Componente 2" tick={{ fontSize: 11, fill: "var(--text-muted)" }} label={{ value: "Componente principal 2", angle: -90, position: "insideLeft", offset: 12, fontSize: 11 }} />
              <ZAxis range={[90, 90]} />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ payload }) => {
                const p = payload?.[0]?.payload;
                return p ? <div className="card" style={{ padding: 10 }}><strong>{p.id}</strong><br />{p.archetype}<br />ICE {num(p.ice)}{p.is_outlier ? " · atípico" : ""}</div> : null;
              }} />
              {data.archetypes.map((a, i) => (
                <Scatter key={a.label} name={a.label} data={data.points.filter((p) => p.archetype === a.label)} fill={colorOf(a.label)} shape={SHAPES[i]}
                  stroke="#fff" strokeWidth={2} isAnimationActive={false} />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <div className="legend">
          {data.archetypes.map((a, i) => <span key={a.label}><i style={{ background: COLORS[i] }} />{a.label} ({a.households})</span>)}
        </div>
      </Card>
    </>
  );
}
