import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, ErrorBox, Kpi, Loading } from "../components/ui";
import { num } from "../lib/format";

const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];
const SHAPES = ["circle", "square", "triangle"] as const;
const cop = (value: number) => `$${Math.round(value).toLocaleString("es-CO")}`;
const RISK_COUNTS = [
  { label: "Alto", count: 7, color: "var(--status-critical)" },
  { label: "Medio", count: 10, color: "var(--status-regular)" },
  { label: "Bajo", count: 5, color: "var(--status-good)" },
];

const WEIGHT_ROWS = [
  { method: "Iguales (adoptado)", physical: "0,333", tariff: "0,333", financial: "0,333", spearman: "0,765", loo: "Pesos fijos" },
  { method: "PCA", physical: "0,420", tariff: "0,317", financial: "0,264", spearman: "0,816", loo: "Robusto en sensibilidad" },
  { method: "PSO (30 semillas)", physical: "0,459", tariff: "0,338", financial: "0,203", spearman: "0,853", loo: "Desv. máx. 0,075" },
];

const ICE_SENSITIVITY = [
  { scenario: "Pesos PCA", spearman: "0,983", categoryChanges: 1, rankChange: 3 },
  { scenario: "Pesos PSO", spearman: "0,973", categoryChanges: 1, rankChange: 4 },
  { scenario: "Financiero con línea base", spearman: "0,964", categoryChanges: 3, rankChange: 4 },
  { scenario: "Normalización sin H15", spearman: "0,982", categoryChanges: 0, rankChange: 3 },
];

const PORTFOLIO_SCENARIOS = [
  { scenario: "Base multicanal", capexLimit: "$14,5M", capexUsed: 14_489_600, visitLimit: 12, visitsUsed: 3, benefit: 1_284_131, homes: 18, assignments: 29, note: "Referencia" },
  { scenario: "Canal único digital", capexLimit: "$14,5M", capexUsed: 14_458_600, visitLimit: 12, visitsUsed: 2, benefit: 866_880, homes: 19, assignments: 31, note: "Base multicanal: +$417.251 (+48,1 % vs. digital)" },
  { scenario: "Austero", capexLimit: "$8,5M", capexUsed: 8_485_700, visitLimit: 8, visitsUsed: 2, benefit: 1_022_470, homes: 16, assignments: 23, note: "79,6 % del impacto base" },
  { scenario: "Expansivo", capexLimit: "$22,0M", capexUsed: 21_991_100, visitLimit: 16, visitsUsed: 5, benefit: 1_350_464, homes: 16, assignments: 28, note: "+5,2 % con +51,8 % de CAPEX" },
];

export default function Panorama() {
  const summary = useApi(api.summary, []);
  const archetypes = useApi(api.archetypes, []);
  const strategy = useApi(api.ninoStrategy, []);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!location.hash) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash]);

  if (summary.error || archetypes.error || strategy.error) {
    return <ErrorBox message={summary.error ?? archetypes.error ?? strategy.error ?? ""} />;
  }
  if (!summary.data || !archetypes.data || !strategy.data) return <Loading />;

  const s = summary.data;
  const profiles = archetypes.data;
  const kpis = strategy.data.kpis;
  const histogram = s.histogram
    .filter((item) => item.from >= 10 && item.to <= 80)
    .map((item) => ({ ...item, mid: item.from + 2.5 }));
  const nilmKeys = Object.keys(profiles.nilm_labels);
  const nilmChartData = profiles.archetypes.map((archetype) => ({
    label: archetype.label.includes("Carga Base Alta")
      ? "Base alta"
      : archetype.label.includes("Sobrecarga Nocturna")
        ? "Punta 18–21 h"
        : "Atípicos",
    ...archetype.nilm_share,
  }));
  const bootstrap = strategy.data.bootstrap_uncertainty;
  const goToPillar = (id: string) => navigate({ pathname: "/", hash: `#${id}` });

  return (
    <>
      <section className="slide-block">
        <div className="prose">
          <span className="badge good">Plataforma para hogares AMI · Medellín y Antioquia</span>
          <h1 style={{ fontSize: "clamp(1.75rem, 2.8vw, 2.4rem)", marginTop: 16 }}>
            Plataforma de Analítica Prescriptiva y Gestión de Demanda Residencial
          </h1>
          <p>
            Pipeline reproducible de 5 pilares sobre 249.450 lecturas AMI horarias, 318 facturas registradas (300 con desenlace conocido al corte del 14/09/2026) y 22 hogares anonimizados para focalizar eficiencia energética y prevención de mora.
          </p>
          <p className="small muted">Corte de datos: 14/09/2026 · Muestra piloto: 22 hogares anonimizados</p>
          <div className="info">
            NILM + Riesgo de Mora + ICE + Búsqueda Tabú + Resiliencia El Niño: diagnóstico, priorización y asignación operativa sobre evidencia horaria y financiera.
          </div>
          <div className="grid kpi-grid">
            <Kpi label="Lecturas AMI" value="249.450" note="Mediciones horarias" />
            <Kpi label="ICE medio" value="46,3 / 100" note="22 hogares anonimizados" />
            <Kpi label="Ahorro + desplazamiento punta" value="520,5 kWh/mes" note="Total: 465,8 kWh ahorro neto + 54,7 kWh alivio pico" />
            <Kpi label="Beneficio esperado" value="$1.284.131 COP/mes" note="Plan multicanal base" />
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            <a className="btn btn-primary" href="/#pilar-1" onClick={(event) => { event.preventDefault(); goToPillar("pilar-1"); }}>Ver pilares técnicos</a>
            <Link className="btn btn-secondary" to="/portafolio">Ver Portafolio EPM</Link>
            <Link className="btn btn-secondary" to="/analitica">Abrir Panel Analítico</Link>
          </div>
        </div>
      </section>

      <section className="slide-block" id="pilar-1">
        <div className="page-head">
          <div>
            <h1>Pilar 1 · HDBSCAN + GMM + Programación Cuadrática SLSQP</h1>
            <p>HDBSCAN aísla firmas atípicas; GMM selecciona arquetipos por BIC. SLSQP (programación cuadrática restringida) estima la desagregación de usos finales.</p>
          </div>
        </div>
        <div className="grid grid-3">
          <Card title="Carga Base Alta / Ineficiencia Inductiva">
            <Kpi label="59 % del parque" value="13 hogares" note="Peso inductivo medio 0,405 · carga base media 49 % del consumo · hasta 137 kWh/mes" />
          </Card>
          <Card title="Sobrecarga Nocturna en Punta · 18–21 h">
            <Kpi label="27 % del parque" value="6 hogares" note="Ratio de punta medio 1,424 · mayor carga térmica concentrada en la noche" />
          </Card>
          <Card title="Atípicos Estructurales · HDBSCAN">
            <Kpi label="14 % del parque" value="3 hogares" note="Inyección solar máxima 0,567 · factor de potencia extremo (0,753 en H02)" />
          </Card>
        </div>
        <div className="info">
          En el clúster de carga base, H19 alcanza 136,8 kWh/mes solo en carga base. Los atípicos incluyen a H15, único hogar prosumidor solar, junto con perfiles de reactiva extrema.
        </div>
        <div className="grid grid-2">
          <Card title="Dispersión PCA de arquetipos" sub="Cada punto representa un hogar en las dos componentes principales de sus indicadores físicos.">
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <ScatterChart margin={{ top: 22, right: 28, bottom: 26, left: 24 }}>
                  <CartesianGrid stroke="var(--grid)" />
                  <XAxis type="number" dataKey="pca_1" name="Componente 1" tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis type="number" dataKey="pca_2" name="Componente 2" tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <ZAxis range={[90, 90]} />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ payload }) => {
                    const point = payload?.[0]?.payload;
                    return point ? <div className="card" style={{ padding: 10 }}><strong>{point.id}</strong><br />{point.archetype}<br />ICE {num(point.ice)}{point.is_outlier ? " · atípico" : ""}</div> : null;
                  }} />
                  {profiles.archetypes.map((archetype, index) => (
                    <Scatter
                      key={archetype.label}
                      name={archetype.label}
                      data={profiles.points.filter((point) => point.archetype === archetype.label)}
                      fill={COLORS[index % COLORS.length]}
                      shape={SHAPES[index % SHAPES.length]}
                      stroke="#fff"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  ))}
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <div className="legend">
              {profiles.archetypes.map((archetype, index) => (
                <span key={archetype.label}><i style={{ background: COLORS[index % COLORS.length] }} />{archetype.label} ({archetype.households})</span>
              ))}
            </div>
          </Card>
          <Card title="Composición desagregada por arquetipo · SLSQP" sub="Programación cuadrática restringida: participación estimada de carga base, punta térmica e iluminación/otros.">
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={nilmChartData} margin={{ top: 16, right: 24, bottom: 54, left: 12 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="label" angle={-15} textAnchor="end" height={64} interval={0} tickMargin={12} tick={{ fontSize: 10, fill: "var(--text-muted)" }} />
                  <YAxis tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} width={48} tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <Tooltip formatter={(value) => [`${num(Number(value) * 100)}%`, "Participación"]} />
                  {nilmKeys.map((key, index) => (
                    <Bar key={key} dataKey={key} name={profiles.nilm_labels[key]} stackId="share" fill={COLORS[index % COLORS.length]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="legend">
              {nilmKeys.map((key, index) => (
                <span key={key}><i style={{ background: COLORS[index % COLORS.length] }} />{profiles.nilm_labels[key]}</span>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section className="slide-block" id="pilar-2">
        <div className="page-head">
          <div>
            <h1>Pilar 2 · Salud de Pago y Riesgo de Mora</h1>
            <p>Modelo supervisado con partición temporal estricta y scorecard interpretable.</p>
          </div>
        </div>
        <div className="grid grid-4">
          <Kpi label="Facturas con desenlace" value="300" note="Muestra supervisada" />
          <Kpi label="Tasa base" value="52,3 %" note="Clases balanceadas" />
          <Kpi label="Modelo" value="Logística L2" note="C = 100 · sin fuga temporal" />
          <Kpi label="Scorecard" value="Base 50" note="PDO = 10: cada 10 puntos duplican la probabilidad de pago a tiempo" />
        </div>
        <div className="grid grid-2">
          <Card title="Validación del modelo de mora" sub="Regresión logística: historia de pago + intereses de mora, evaluada en el conjunto temporal de prueba.">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Métrica de prueba</th><th className="num">Resultado</th></tr></thead>
                <tbody>
                  <tr><td>AUC</td><td className="num"><strong>0,733</strong></td></tr>
                  <tr><td>IC 95 % del AUC</td><td className="num">[0,629–0,820]</td></tr>
                  <tr><td>Gini</td><td className="num">0,466</td></tr>
                  <tr><td>KS</td><td className="num">0,462</td></tr>
                  <tr><td>AUC al excluir H15</td><td className="num">0,734</td></tr>
                </tbody>
              </table>
            </div>
            <div className="info" style={{ marginTop: 12 }}>La prueba sin H15 cambia el AUC de 0,733 a 0,734: el resultado no depende de ese hogar atípico.</div>
          </Card>
          <Card title="Distribución del riesgo por hogar" sub="Clasificación de 22 hogares anonimizados según el riesgo estimado de mora.">
            <div style={{ height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={RISK_COUNTS} layout="vertical" margin={{ top: 16, right: 36, bottom: 14, left: 12 }}>
                  <CartesianGrid horizontal={false} stroke="var(--grid)" />
                  <XAxis type="number" domain={[0, 12]} allowDecimals={false} tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis type="category" dataKey="label" width={76} tickMargin={10} tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                  <Tooltip formatter={(value) => [`${value} hogares`, "Riesgo"]} />
                  <Bar dataKey="count" name="Hogares" radius={[0, 4, 4, 0]} barSize={28}>
                    {RISK_COUNTS.map((risk) => <Cell key={risk.label} fill={risk.color} />)}
                    <LabelList dataKey="count" position="right" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="legend">
              {RISK_COUNTS.map((risk) => <span key={risk.label}><i style={{ background: risk.color }} />{risk.label}: {risk.count}</span>)}
            </div>
          </Card>
        </div>
        <div className="info">
          Los impulsores con mayor señal son el historial de pagos previos y los intereses de mora. La partición cronológica evita que información futura se filtre al entrenamiento.
        </div>
      </section>

      <section className="slide-block" id="pilar-3">
        <div className="page-head">
          <div>
            <h1>Pilar 3 · Índice de Comportamiento Energético ICE 0–100</h1>
            <p>Normalización robusta por mediana/MAD para comparar dimensiones físicas, tarifarias y financieras sin que los extremos dominen el puntaje.</p>
          </div>
        </div>
        <div className="grid grid-2">
          <Card title="Distribución del ICE" sub="Media: 46,3 puntos · 22 hogares anonimizados.">
            <div style={{ height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={histogram} margin={{ top: 18, right: 26, bottom: 22, left: 12 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="mid" type="number" domain={[10, 80]} ticks={[10, 20, 30, 40, 50, 60, 70, 80]} tickMargin={12} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis allowDecimals={false} width={44} tickMargin={10} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <Tooltip formatter={(value) => [`${value} hogares`, "Hogares"]} labelFormatter={(mid) => `ICE ${Number(mid) - 2.5}–${Number(mid) + 2.5}`} />
                  {[s.cuts.critical_below, s.cuts.regular_below, s.cuts.good_below].map((cut) => (
                    <ReferenceLine key={cut} x={cut} stroke="var(--reference)" strokeDasharray="4 3" />
                  ))}
                  <Bar dataKey="count" fill="var(--epm-green)" radius={[4, 4, 0, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Distribución por categoría" sub="Pesos iguales · normalización mediana/MAD.">
            <div className="grid grid-4">
              <Kpi label="Críticos" value="6" note="ICE < 40" />
              <Kpi label="Regulares" value="10" note="ICE 40–55" />
              <Kpi label="Buenos" value="6" note="ICE 55–70" />
              <Kpi label="Excelentes" value="0" note="ICE ≥ 70" />
            </div>
          </Card>
        </div>
        <div className="grid grid-2">
          <Card title="Selección de pesos · validación dejando un hogar fuera (LOO)" sub="Spearman A vs. B junto a los pesos físicos, tarifarios y financieros.">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Método</th><th className="num">Físico</th><th className="num">Tarifario</th><th className="num">Financiero</th><th className="num">Spearman</th><th>Resultado al dejar un hogar fuera (LOO)</th></tr></thead>
                <tbody>
                  {WEIGHT_ROWS.map((row) => (
                    <tr key={row.method}>
                      <td><strong>{row.method}</strong></td><td className="num">{row.physical}</td><td className="num">{row.tariff}</td>
                      <td className="num">{row.financial}</td><td className="num">{row.spearman}</td><td>{row.loo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="notice" style={{ marginTop: 12 }}>
              PSO eleva Spearman a 0,853, pero reduce el peso financiero a 0,203 y falla estabilidad al dejar un hogar fuera (LOO): desviación máxima 0,075 &gt; 0,05. Se adoptan pesos iguales (1/3 por dimensión).
            </div>
          </Card>
          <Card title="Sensibilidad del ICE · cuatro escenarios" sub="Spearman ≥ 0,964 frente al ICE oficial; máximo 4 puestos de cambio.">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Escenario</th><th className="num">Spearman</th><th className="num">Cambios categoría</th><th className="num">Máx. puestos</th></tr></thead>
                <tbody>
                  {ICE_SENSITIVITY.map((row) => (
                    <tr key={row.scenario}><td>{row.scenario}</td><td className="num">{row.spearman}</td><td className="num">{row.categoryChanges}</td><td className="num">{row.rankChange}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </section>

      <section className="slide-block" id="pilar-4">
        <div className="page-head">
          <div>
            <h1>Pilar 4 · Optimización combinatoria NP-completa por Búsqueda Tabú</h1>
            <p>La asignación conjunta de productos, hogares y canales se resuelve bajo restricciones de CAPEX y cuadrillas.</p>
          </div>
        </div>
        <div className="formula">
          176 combinaciones teóricas → 103 viables · 8 soluciones EPM + CREDISOMOS_NEVERA (Financiación Credisomos Nevera) + ALERTA_130_EMA (Alerta Preventiva 130 kWh)
        </div>
        <div className="grid grid-3">
          <Card><Kpi label="Asignaciones comerciales" value="29" note="Distribuidas en 18 hogares" /></Card>
          <Card><Kpi label="Adopción media esperada" value="79,97 %" note="Plan base multicanal personalizado" /></Card>
          <Card><Kpi label="Payback simple" value="11,3 meses" note="CAPEX base: $14,5M COP" /></Card>
        </div>
        <Card title="Sensibilidad operativa del portafolio" sub="Cuatro escenarios del notebook 04. El tope de visitas es capacidad disponible; se muestran también las visitas efectivamente usadas.">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Escenario</th><th className="num">CAPEX máx. / usado</th><th className="num">Visitas usadas / cupo</th>
                  <th className="num">Beneficio COP/mes</th><th className="num">Hogares</th><th className="num">Asignaciones</th><th>Lectura</th>
                </tr>
              </thead>
              <tbody>
                {PORTFOLIO_SCENARIOS.map((row) => (
                  <tr key={row.scenario}>
                    <td><strong>{row.scenario}</strong></td>
                    <td className="num">{row.capexLimit} / {cop(row.capexUsed)}</td>
                    <td className="num">{row.visitsUsed} / {row.visitLimit}</td>
                    <td className="num"><strong>{cop(row.benefit)}</strong></td>
                    <td className="num">{row.homes}</td><td className="num">{row.assignments}</td><td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="info">
          Con el mismo CAPEX, el canal personalizado aporta +$417.251 COP/mes (+48,1 %) frente al canal único digital. El escenario expansivo invierte +51,8 % para ganar solo +5,2 %; se usan 2–5 visitas de los cupos disponibles.
        </div>
        <div><Link className="btn btn-primary" to="/portafolio">Abrir asignación comercial</Link></div>
      </section>

      <section className="slide-block" id="pilar-5">
        <div className="page-head">
          <div>
            <h1>Pilar 5 · Impacto El Niño, validación Bootstrap y escalabilidad</h1>
            <p>Impacto agregado del plan y límites explícitos de inferencia para la muestra piloto.</p>
          </div>
        </div>
        <div className="grid grid-3">
          <Card><Kpi label="Ahorro + desplazamiento punta" value="520,5 kWh/mes" note="Total: 465,8 kWh ahorro neto + 54,7 kWh alivio pico" /></Card>
          <Card><Kpi label="Beneficio esperado" value={`${cop(kpis.total_benefit_cop_month)} COP/mes`} note="Plan base consolidado" /></Card>
          <Card><Kpi label="Bootstrap no paramétrico" value="B = 10.000" note="Intervalos de confianza al 95 % · 22 hogares anonimizados" /></Card>
        </div>
        <Card title="Indicadores de incertidumbre muestral" sub="Remuestreo no paramétrico de 22 hogares anonimizados; intervalos de confianza al 95 %.">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Métrica</th><th className="num">Media</th><th className="num">IC 95 %</th><th className="num">Margen relativo</th></tr></thead>
              <tbody>
                {bootstrap.map((item) => (
                  <tr key={item.metric}><td>{item.metric}</td><td className="num">{num(item.mean, 2)}</td><td className="num">[{num(item.ci_low, 1)}–{num(item.ci_high, 1)}]</td><td className="num">±{num(item.rel_margin_pct, 1)} %</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="notice">
          Con una muestra de 22 hogares anonimizados, estos resultados no generalizan estadísticamente todo el universo EPM. La arquitectura (SLAP + Visitor + Parquet) y la Búsqueda Tabú vectorizada sí están preparadas para escalar a millones de medidores AMI.
        </div>
        <div><Link className="btn btn-primary" to="/analitica">Consultar Panel Analítico</Link></div>
      </section>
    </>
  );
}
