import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, ErrorBox, Loading } from "../components/ui";
import { date, num } from "../lib/format";

export default function Metodologia() {
  const { data, error } = useApi(api.methodology, []);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const w = data.weights;
  const sc = data.scorecard;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Metodología</h1>
          <p>Cómo se calculan los puntajes que ve en esta herramienta. Datos con corte al {date(data.metadata.cutoff_date)}.</p>
        </div>
      </div>
      <div className="grid grid-2 prose">
        <Card title="Índice de Comportamiento Energético (ICE)">
          <p>El ICE va de 0 a 100 y promedia tres subíndices con pesos iguales ({num(w.physical * 100, 0)} % cada uno):</p>
          <ul>
            <li><strong>Físico:</strong> consumo de madrugada, consumo en hora punta y energía reactiva por kWh.</li>
            <li><strong>Tarifario:</strong> energía por encima de 130 kWh/mes (sin subsidio) y cobro de reactiva en la factura.</li>
            <li><strong>Financiero:</strong> puntaje de salud de pago.</li>
          </ul>
          <p>Cada componente se compara con el parque: z = (valor − mediana) / (1,4826 × MAD) y puntos = 100 × Φ(−z). Así, <strong>50 puntos es el hogar típico</strong> y los casos extremos no deforman la escala.</p>
          <div className="formula">ICE = {num(w.physical, 3)} × Físico + {num(w.tariff, 3)} × Tarifario + {num(w.financial, 3)} × Financiero</div>
          <p><strong>Categorías:</strong> Crítico &lt; {data.cuts.critical_below}, Regular &lt; {data.cuts.regular_below}, Bueno &lt; {data.cuts.good_below}, Excelente ≥ {data.cuts.good_below} (provisionales).</p>
          <p><strong>Por qué pesos iguales:</strong> las tres dimensiones son los tres objetivos del reto. Se compararon con PCA y con optimización por enjambre de partículas (PSO); el PSO mejoraba la estabilidad solo quitándole peso al subíndice financiero y sus pesos cambiaban al quitar un hogar, así que no se adoptó.</p>
        </Card>
        <Card title="Salud de pago (riesgo de mora)">
          <p>Una factura cae en mora si no se pagó antes de su vencimiento. Una regresión logística estima la probabilidad de que la <strong>próxima factura</strong> del hogar caiga en mora con la historia de pago y la presencia de intereses de mora ({data.payment_model.bills_used} facturas, C = {num(data.payment_model.c_value, 0)}).</p>
          <p>La probabilidad se convierte en puntaje con una scorecard:</p>
          <div className="formula">Puntaje = {num(sc.offset, 1)} + {num(sc.factor, 3)} × ln((1 − p) / p)</div>
          <p>{num(sc.base_points, 0)} puntos equivalen a una probabilidad del 50 % y cada {num(sc.pdo, 0)} puntos duplican las odds de pagar a tiempo. Riesgo <strong>alto</strong> si p ≥ {num(sc.high_risk_prob * 100, 0)} %, <strong>bajo</strong> si p &lt; {num(sc.low_risk_prob * 100, 0)} %.</p>
          <p><strong>Hallazgo:</strong> la historia de pago es la mejor señal; un promedio simple de mora previa predice igual de bien que el modelo (AUC 0,78 frente a 0,73 en prueba). Se mantuvo el modelo elegido en validación porque capta señales recientes y explica el impulsor de cada hogar.</p>
        </Card>
        <Card title="Perfiles de consumo (pilar 1)">
          <p>Los hogares se agrupan con indicadores físicos (carga de madrugada, punta, mediodía, factor de carga, reactiva, inyección solar) en tres arquetipos. La desagregación NILM reparte el consumo mensual en carga base y refrigeración, punta térmica e iluminación y otros. Son <strong>señales</strong> del medidor general, no mediciones por aparato.</p>
        </Card>
        <Card title="Simulador y limitaciones">
          <p>El simulador cambia un solo hogar y deja fijo el resto del parque. Recortes de hasta {num(data.simulation_limits.max_cut * 100, 0)} % y hasta {data.simulation_limits.max_on_time_bills} facturas a tiempo.</p>
          <ul>
            <li>El subíndice físico mide la <strong>forma</strong> del consumo; recortar una franja puede hacer que otra pese relativamente más.</li>
            <li>Son 22 hogares: los resultados ordenan el riesgo más que dar probabilidades exactas.</li>
            <li>Datos anonimizados; prototipo académico, no es un sistema oficial de EPM.</li>
          </ul>
          <p className="small muted">Datos generados el {data.metadata.generated_at.slice(0, 10)} desde los notebooks 00–03.</p>
        </Card>
      </div>
    </>
  );
}
