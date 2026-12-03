import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../api/useApi";
import { Card, ErrorBox, Kpi, Loading } from "../components/ui";
import { num, pct } from "../lib/format";

const PRODUCT_NAMES: Record<string, string> = {
  EFICIENCIA: "Eficiencia Energética en el Hogar",
  SOLAR: "Autogeneración Solar Fotovoltaica",
  SOLAR_COMUNITARIA: "Comunidad Solar EPM",
  SOLAR_BATERIAS: "Solar + Almacenamiento en Baterías",
  EPM_A_TU_PUERTA: "EPM a tu Puerta · Revisión Técnica",
  PREPAGO: "Energía Prepago / Financiación Flexible",
  CREDISOMOS_NEVERA: "CrediSomos · Renovación de Nevera Eficiente",
  ALERTA_130_EMA: "Alerta Temprana de Consumo > 130 kWh",
};

const CHANNEL_NAMES: Record<string, string> = {
  LLAMADA_VOZ: "Llamada telefónica asistida",
  WHATSAPP_SMS: "WhatsApp / SMS",
  FACTURA_FISICA: "Volante en Factura Física QR",
  APP_WEB_EPM: "Notificación App / Correo EPM",
};

function cop(value: number): string {
  return `$${Math.round(value).toLocaleString("es-CO")}`;
}

function channelName(channel: string): string {
  return CHANNEL_NAMES[channel] ?? channel;
}

export default function Portafolio() {
  const households = useApi(api.households, []);
  const [selectedId, setSelectedId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [feedback, setFeedback] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  const selected = selectedId || households.data?.[0]?.id || "";
  const detail = useApi(() => (selected ? api.household(selected) : Promise.resolve(null)), [selected]);
  const portfolio = detail.data?.portfolio;
  const assignedProducts = portfolio?.assigned_products.length
    ? portfolio.assigned_products
    : portfolio?.recommendations.map((item) => item.product_code) ?? [];
  const recommendation = portfolio?.recommendations.find((item) => item.product_code === assignedProducts[0]) ?? portfolio?.recommendations[0];
  const script = recommendation?.call_script ??
    `Hola, le llamamos de EPM para compartir información sobre su consumo mensual de ${num(detail.data?.profile.avg_monthly_kwh ?? 0)} kilovatios hora y las alternativas disponibles para su hogar. ¿Desea conocer los detalles de la oferta?`;

  useEffect(() => {
    setFeedback("");
    setEmail("");
    setPhone("");
    setSpeaking(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, [selected]);

  useEffect(() => () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  if (households.error || detail.error) return <ErrorBox message={households.error ?? detail.error ?? ""} />;
  if (!households.data || !detail.data || detail.data.id !== selected) return <Loading />;

  const prepareWhatsApp = () => {
    if (!phone.trim()) {
      setFeedback("Ingresa el teléfono móvil del cliente para preparar la oferta por WhatsApp.");
      return;
    }
    setFeedback(`Oferta preparada para compartir por WhatsApp con ${phone.trim()}. El envío requiere la conexión con el canal de mensajería.`);
  };

  const prepareEmail = () => {
    if (!emailRef.current?.reportValidity()) return;
    setFeedback(`Cupón QR preparado para enviar a ${email.trim()}. El envío requiere la conexión con el servicio de correo.`);
  };

  const playScript = () => {
    if (!("speechSynthesis" in window)) {
      setFeedback("Este navegador no dispone de reproducción de voz; el guion está disponible para lectura.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find((voice) => voice.lang.toLowerCase().includes("es-co")) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith("es"));
    if (spanishVoice) utterance.voice = spanishVoice;
    utterance.lang = "es-CO";
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setFeedback("No fue posible reproducir el guion en este navegador.");
    };
    window.speechSynthesis.speak(utterance);
  };

  const stopScript = () => {
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Portafolio EPM · Asignación comercial</h1>
          <p>Consulta la recomendación de Búsqueda Tabú y prepara el contacto con cada hogar priorizado.</p>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
          <label className="field">
            Seleccionar hogar
            <select value={selected} onChange={(event) => setSelectedId(event.target.value)}>
              {households.data.map((household) => (
                <option key={household.id} value={household.id}>
                  {household.id} · ICE {num(household.ice)} · {household.risk_level}
                </option>
              ))}
            </select>
          </label>
          <Link className="btn btn-secondary" style={{ whiteSpace: "nowrap" }} to={`/hogar/${detail.data.id}`}>
            Ver diagnóstico físico y facturas →
          </Link>
        </div>
      </div>

      <div className="grid grid-3">
        <Card><Kpi label={`ICE · Hogar ${detail.data.id}`} value={`${num(detail.data.ice)} / 100`} note={detail.data.category} /></Card>
        <Card><Kpi label="Riesgo de mora" value={`${detail.data.payment.risk_level} · ${pct(detail.data.payment.prob_mora)}`} note="Probabilidad estimada para la próxima factura" /></Card>
        <Card><Kpi label="Consumo mensual" value={`${num(detail.data.profile.avg_monthly_kwh)} kWh`} note="Promedio mensual del hogar" /></Card>
      </div>

      <Card
        title="Producto óptimo asignado"
        sub="Recomendación de la Búsqueda Tabú considerando señales del hogar, beneficios esperados y presupuesto CAPEX."
      >
        {portfolio && assignedProducts.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="grid grid-3">
              {assignedProducts.map((productCode) => {
                const item = portfolio.recommendations.find((candidate) => candidate.product_code === productCode);
                return (
                  <div key={productCode} className="sub-card">
                    <div className="sub-head">
                      <h3>{PRODUCT_NAMES[productCode] ?? productCode}</h3>
                      {item && <span className="badge good">Adopción {pct(item.adoption_probability)}</span>}
                    </div>
                    <p>{item?.rationale ?? portfolio.status_note}</p>
                    <div className="small muted">
                      Beneficio esperado: <strong>{item ? `${cop(item.expected_benefit_cop)}/mes` : "Sin desglose individual"}</strong>
                      {" · "}CAPEX hogar: <strong>{cop(portfolio.capex_cop)}</strong>
                    </div>
                    {item && <div className="small muted" style={{ marginTop: 6 }}>Canal: {channelName(item.recommended_channel)}</div>}
                  </div>
                );
              })}
            </div>
            <div className="grid grid-2">
              <Card><Kpi label="Ahorro energético" value={`${num(portfolio.kwh_saved_month)} kWh/mes`} note={`${num(portfolio.peak_kwh_saved_month)} kWh/mes en hora punta`} /></Card>
              <Card><Kpi label="Beneficio total esperado" value={`${cop(portfolio.total_expected_benefit_cop)}/mes`} note={channelName(portfolio.primary_channel)} /></Card>
            </div>
          </div>
        ) : (
          <div className="notice">
            <strong>Sin producto asignado para este hogar.</strong>{" "}
            {portfolio?.status_note ?? "No hay una recomendación comercial disponible para este hogar."}
          </div>
        )}
      </Card>

      <Card title="Preparar contacto con el cliente" sub="Completa los datos de contacto y selecciona el canal para preparar la oferta.">
        <div className="grid grid-2">
          <label className="field">
            Correo electrónico del cliente
            <input
              ref={emailRef}
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="cliente@correo.com"
            />
          </label>
          <label className="field">
            Teléfono móvil
            <input
              type="tel"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+57 300 000 0000"
            />
          </label>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <button type="button" className="btn btn-primary" onClick={prepareWhatsApp}>Enviar oferta por WhatsApp</button>
          <button type="button" className="btn btn-secondary" onClick={prepareEmail}>Enviar cupón QR por correo</button>
        </div>
        <p className="small muted">La oferta queda preparada en pantalla; el envío requiere conectar los canales de mensajería y correo.</p>
        {feedback && <div className="info" role="status" aria-live="polite">{feedback}</div>}
      </Card>

      <Card title="Voz asistida para el asesor" sub="Guion personalizado en español para presentar la recomendación al hogar.">
        <div className="info" style={{ marginBottom: 12 }}>{script}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={playScript} disabled={speaking}>▶ Reproducir guion</button>
          <button type="button" className="btn btn-secondary" onClick={stopScript} disabled={!speaking}>Detener</button>
          <span className="small muted">{speaking ? "Reproduciendo guion en español…" : "Listo para reproducción"}</span>
        </div>
      </Card>
    </>
  );
}
