import type { ReactNode } from "react";
import type { Category, RiskLevel } from "../api/types";
import { num } from "../lib/format";

const CATEGORY_CLASS: Record<Category, string> = { Crítico: "critical", Regular: "regular", Bueno: "good", Excelente: "excellent" };
const RISK_CLASS: Record<RiskLevel, string> = { Alto: "alto", Medio: "medio", Bajo: "bajo" };

export const CategoryBadge = ({ value }: { value: Category }) => <span className={`badge ${CATEGORY_CLASS[value]}`}>{value}</span>;

export const RiskBadge = ({ value }: { value: RiskLevel }) => <span className={`badge ${RISK_CLASS[value]}`}>Riesgo {value.toLowerCase()}</span>;

export const ScoreBar = ({ value, label }: { value: number; label?: string }) => (
  <div className="score-bar" aria-label={label ? `${label}: ${num(value)} de 100` : undefined}>
    <div className="track"><div className="fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    <span>{num(value)}</span>
  </div>
);

export const Card = ({ title, sub, children, className = "" }: { title?: string; sub?: string; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {title && <h2>{title}</h2>}
    {sub && <p className="sub">{sub}</p>}
    {children}
  </section>
);

export const Kpi = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="card kpi">
    <span className="kpi-label">{label}</span>
    <span className="kpi-value">{value}</span>
    {note && <span className="kpi-note">{note}</span>}
  </div>
);

export const Loading = () => <p className="muted">Cargando…</p>;
export const ErrorBox = ({ message }: { message: string }) => <div className="error" role="alert">No se pudieron cargar los datos: {message}</div>;
