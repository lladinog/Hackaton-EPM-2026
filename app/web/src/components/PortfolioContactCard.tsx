import { useEffect, useState } from "react";
import type { HouseholdPortfolio, PortfolioRecommendation } from "../api/types";
import { num, pct } from "../lib/format";
import { Card } from "./ui";

const PRODUCT_NAMES: Record<string, string> = {
  EFICIENCIA: "Eficiencia Energética en el Hogar",
  SOLAR: "Autogeneración Solar Fotovoltaica",
  SOLAR_COMUNITARIA: "Comunidad Solar EPM",
  SOLAR_BATERIAS: "Solar + Almacenamiento en Baterías",
  EPM_A_TU_PUERTA: "EPM a tu Puerta (Revisión Técnica)",
  PREPAGO: "Energía Prepago / Financiación Flexible",
  CREDISOMOS_NEVERA: "CrediSomos: Renovación de Nevera Eficiente",
  ALERTA_130_EMA: "Alerta Temprana Consumo > 130 kWh (EMA)",
};

const CHANNEL_META: Record<string, { label: string; icon: string; actionLabel: string; hint: string }> = {
  WHATSAPP_SMS: {
    label: "WhatsApp / SMS",
    icon: "💬",
    actionLabel: "Enviar mensaje WhatsApp",
    hint: "Canal asíncrono inmediato con enlace directo de activación",
  },
  LLAMADA_VOZ: {
    label: "Llamada de Voz Asesor",
    icon: "📞",
    actionLabel: "Simular llamada (Voz TTS)",
    hint: "Contacto asistido con guion personalizado de ahorro",
  },
  FACTURA_FISICA: {
    label: "Factura Física + QR",
    icon: "🧾",
    actionLabel: "Generar cupón QR en factura",
    hint: "Alta efectividad en hogares con bajo uso digital",
  },
  APP_WEB_EPM: {
    label: "App / Web EPM",
    icon: "✉️",
    actionLabel: "Notificación Push + Portal",
    hint: "Ideal para usuarios digitales habituales",
  },
};

function cop(v: number): string {
  return `$${Math.round(v).toLocaleString("es-CO")}`;
}

export default function PortfolioContactCard({
  householdId,
  portfolio,
}: {
  householdId: string;
  portfolio?: HouseholdPortfolio;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeChannel, setActiveChannel] = useState<string | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
    setActiveChannel(null);
    setCallOpen(false);
    setFeedback(null);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [householdId]);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  if (!portfolio) return null;

 if (!portfolio.has_offer || portfolio.recommendations.length === 0) {
  const isPrioritizedOut = portfolio.status_note.includes("cupo CAPEX");
  return (
    <Card
      title="Portafolio Óptimo y Estrategia de Contacto (Pilar 4)"
      sub="Asignación combinatoria sujeta a presupuesto CAPEX y propensión de aceptación por canal."
    >
      <div className={isPrioritizedOut ? "notice" : "info"}>
        <strong>{isPrioritizedOut ? "Fuera de cupo CAPEX base: " : "Sin intervención prioritaria requerida: "}</strong>
        {portfolio.status_note}
      </div>
    </Card>
  );
}

  const recs = portfolio.recommendations;
  const current: PortfolioRecommendation = recs[Math.min(selectedIdx, recs.length - 1)];
  const channels = current.channel_ranking ?? [];
  const chosenChannel = activeChannel ?? channels[0]?.channel ?? current.recommended_channel;

  const speakScript = (text: string) => {
    if (!("speechSynthesis" in window)) {
      setFeedback("Tu navegador no soporta síntesis de voz; puedes leer el guion en pantalla.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const esVoice =
      voices.find((v) => v.lang.toLowerCase().includes("es-co")) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("es"));
    if (esVoice) utterance.voice = esVoice;
    utterance.lang = "es-CO";
    utterance.rate = 1.02;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeech = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const handleChannelClick = (channelCode: string) => {
    setActiveChannel(channelCode);
    if (channelCode === "LLAMADA_VOZ") {
      setCallOpen(true);
      setFeedback(null);
      speakScript(current.call_script);
    } else {
      stopSpeech();
      setCallOpen(false);
      const meta = CHANNEL_META[channelCode]?.label ?? channelCode;
      setFeedback(`Campaña preparada por ${meta} para el hogar ${householdId} (${PRODUCT_NAMES[current.product_code] ?? current.product_code}).`);
    }
  };

  return (
    <Card
      title="Portafolio Óptimo y Estrategia de Contacto (Pilar 4)"
      sub="Productos asignados por Búsqueda Tabú + propensión multicanal estimada según historial digital, mora y carga térmica."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Resumen de impacto esperado del portafolio del hogar */}
        <div className="grid grid-3">
          <div className="sub-card">
            <span className="kpi-label">Beneficio bruto esperado</span>
            <strong style={{ fontSize: "1.35rem", color: "var(--epm-green)" }}>
              {cop(portfolio.total_expected_benefit_cop)} / mes
            </strong>
            <span className="small muted">CAPEX asignado: {cop(portfolio.capex_cop)}</span>
          </div>
          <div className="sub-card">
            <span className="kpi-label">Ahorro energético estimado</span>
            <strong style={{ fontSize: "1.35rem" }}>{num(portfolio.kwh_saved_month)} kWh / mes</strong>
            <span className="small muted">En hora punta: {num(portfolio.peak_kwh_saved_month)} kWh/mes</span>
          </div>
          <div className="sub-card">
            <span className="kpi-label">Canal óptimo principal</span>
            <strong style={{ fontSize: "1.1rem" }}>
              {CHANNEL_META[portfolio.primary_channel]?.icon}{" "}
              {CHANNEL_META[portfolio.primary_channel]?.label ?? portfolio.primary_channel}
            </strong>
            <span className="small muted">{recs.length} {recs.length === 1 ? "producto asignado" : "productos asignados"}</span>
          </div>
        </div>

        {/* Selector de producto asignado si hay más de uno */}
        {recs.length > 1 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {recs.map((r, idx) => (
              <button
                key={r.product_code}
                type="button"
                className={idx === selectedIdx ? "btn btn-primary" : "btn btn-secondary"}
                onClick={() => {
                  setSelectedIdx(idx);
                  setActiveChannel(null);
                  setFeedback(null);
                  stopSpeech();
                }}
              >
                {idx + 1}. {PRODUCT_NAMES[r.product_code] ?? r.product_code}
              </button>
            ))}
          </div>
        )}

        {/* Detalle del producto seleccionado */}
        <div className="sub-card weakest">
          <div className="sub-head">
            <h3>{PRODUCT_NAMES[current.product_code] ?? current.product_code}</h3>
            <span className="badge good">Prob. adopción: {pct(current.adoption_probability)}</span>
          </div>
          <p style={{ margin: "4px 0" }}>{current.rationale}</p>
          <div className="small muted">
            Beneficio esperado del producto: <strong>{cop(current.expected_benefit_cop)} / mes</strong> · Código técnico: <code>{current.product_code}</code>
          </div>
        </div>

        {/* Botones de canales ordenados por probabilidad de éxito */}
        <div>
          <h3 style={{ marginBottom: 6 }}>Canales de contacto ordenados por probabilidad de respuesta</h3>
          <p className="small muted" style={{ marginTop: 0, marginBottom: 10 }}>
            Haz clic en el canal óptimo (o en <strong>Llamada de Voz</strong> para probar el simulador telefónico con voz).
          </p>
          <div className="grid grid-2">
            {channels.map((ch, idx) => {
              const meta = CHANNEL_META[ch.channel] ?? {
                label: ch.channel,
                icon: "📲",
                actionLabel: `Contactar vía ${ch.channel}`,
                hint: "",
              };
              const isBest = idx === 0;
              const isSelected = chosenChannel === ch.channel;
              return (
                <div
                  key={ch.channel}
                  className="sub-card"
                  style={{
                    borderColor: isSelected ? "var(--epm-green)" : undefined,
                    background: isBest ? "var(--epm-mint)" : "#fff",
                  }}
                >
                  <div className="sub-head">
                    <strong>
                      #{idx + 1} {meta.icon} {meta.label}
                    </strong>
                    <span style={{ fontWeight: 800, color: isBest ? "var(--epm-green)" : "var(--text)" }}>
                      {pct(ch.probability)}
                    </span>
                  </div>
                  <div className="score-bar">
                    <div className="track">
                      <div className="fill" style={{ width: `${Math.min(100, ch.probability * 100)}%` }} />
                    </div>
                  </div>
                  <span className="small muted">{meta.hint}</span>
                  <div style={{ marginTop: 4 }}>
                    <button
                      type="button"
                      className={ch.channel === "LLAMADA_VOZ" || isBest ? "btn btn-primary" : "btn btn-secondary"}
                      style={{ padding: "6px 14px", fontSize: "0.82rem" }}
                      onClick={() => handleChannelClick(ch.channel)}
                    >
                      {meta.actionLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {feedback && <div className="info">{feedback}</div>}

        {/* Simulador Visual de Llamada Telefónica con Voz TTS */}
        {callOpen && (
          <div
            style={{
              background: "#132a1e",
              color: "#fff",
              borderRadius: 16,
              padding: 20,
              border: "2px solid var(--epm-green-medium)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ fontSize: "0.78rem", opacity: 0.85, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Simulador de Llamada Saliente · Asesor Virtual EPM
                </div>
                <div style={{ fontSize: "1.15rem", fontWeight: 800 }}>
                  Hogar {householdId} · {speaking ? "🔊 Hablando en vivo..." : "⏸️ En espera"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: "6px 14px", fontSize: "0.82rem" }}
                  onClick={() => speakScript(current.call_script)}
                >
                  ▶ Reproducir guion
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: "6px 14px", fontSize: "0.82rem", background: "var(--epm-red)" }}
                  onClick={() => {
                    stopSpeech();
                    setCallOpen(false);
                  }}
                >
                  Colgar
                </button>
              </div>
            </div>
            <div
              style={{
                background: "rgba(255,255,255,0.09)",
                padding: 14,
                borderRadius: 10,
                fontSize: "0.92rem",
                lineHeight: 1.5,
              }}
            >
              “{current.call_script}”
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}