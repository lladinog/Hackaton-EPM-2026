import type { Bill } from "../api/types";
import { cop, date, int } from "../lib/format";

const CLASS: Record<Bill["status"], string> = { "A tiempo": "ok", Tarde: "late", "Vencida sin pagar": "overdue", "Por vencer": "pending" };
const SHORT: Record<Bill["status"], string> = { "A tiempo": "✓", Tarde: "T", "Vencida sin pagar": "!", "Por vencer": "…" };

export default function BillsTimeline({ bills }: { bills: Bill[] }) {
  const count = (s: Bill["status"]) => bills.filter((b) => b.status === s).length;
  return (
    <div>
      <div className="timeline" role="list" aria-label="Facturas en orden cronológico">
        {bills.map((b) => {
          const detail = b.status === "Tarde" ? `${b.days_late} días tarde` : b.status === "Vencida sin pagar" ? `${b.days_late} días vencida` : b.status;
          return (
            <div key={b.issue_date} role="listitem" className={`bill-dot ${CLASS[b.status]}`} title={`Emitida ${date(b.issue_date)} · vence ${date(b.due_date)} · ${detail} · ${cop(b.payment_value)}`}>
              {SHORT[b.status]}
            </div>
          );
        })}
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--status-good)" }} />✓ A tiempo ({count("A tiempo")})</span>
        <span><i style={{ background: "var(--status-regular)" }} />T Tarde ({count("Tarde")})</span>
        <span><i style={{ background: "var(--status-critical)" }} />! Vencida sin pagar ({count("Vencida sin pagar")})</span>
        <span><i style={{ background: "#fff", border: "1.5px dashed var(--reference)" }} />… Por vencer ({count("Por vencer")})</span>
      </div>
      <p className="small muted">{int(bills.length)} facturas válidas (sin canceladas). Pasa el cursor sobre cada una para ver fechas, días y valor.</p>
    </div>
  );
}
