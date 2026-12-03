import type { HouseholdRow } from "../api/types";

export interface ExportColumn {
  header: string;
  value: (row: HouseholdRow) => string | number;
  format?: string;
}

export const EXPORT_COLUMNS: ExportColumn[] = [
  { header: "Hogar", value: (r) => r.id },
  { header: "Puesto ICE", value: (r) => r.rank },
  { header: "ICE (0-100)", value: (r) => round(r.ice), format: "0.0" },
  { header: "Categoría ICE", value: (r) => r.category },
  { header: "Subíndice físico", value: (r) => round(r.physical), format: "0.0" },
  { header: "Subíndice tarifario", value: (r) => round(r.tariff), format: "0.0" },
  { header: "Subíndice financiero", value: (r) => round(r.financial), format: "0.0" },
  { header: "Subíndice más débil", value: (r) => r.weakest_subindex },
  { header: "Probabilidad de mora", value: (r) => round(r.prob_mora, 3), format: "0.0%" },
  { header: "Riesgo de mora", value: (r) => r.risk_level },
  { header: "Impulsor del riesgo", value: (r) => r.main_driver },
  { header: "Arquetipo de consumo", value: (r) => r.archetype },
  { header: "Consumo promedio (kWh/mes)", value: (r) => round(r.avg_monthly_kwh), format: "0.0" },
  { header: "Productos recomendados", value: (r) => (r.assigned_products?.length ? r.assigned_products.join(" + ") : "SIN_INTERVENCION") },
{ header: "Canal óptimo de contacto", value: (r) => r.primary_channel ?? "SIN_INTERVENCION" },
{ header: "Ahorro estimado (kWh/mes)", value: (r) => round(r.kwh_saved_month ?? 0), format: "0.0" },
{ header: "Beneficio esperado (COP/mes)", value: (r) => Math.round(r.expected_benefit_cop ?? 0), format: "#,##0" },
];

function round(value: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function fileStamp(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function csvCell(value: string | number): string {
  const text = typeof value === "number" ? String(value).replace(".", ",") : value;
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: HouseholdRow[]): string {
  const header = EXPORT_COLUMNS.map((c) => csvCell(c.header)).join(";");
  const body = rows.map((r) => EXPORT_COLUMNS.map((c) => csvCell(c.value(r))).join(";"));
  return "﻿" + [header, ...body].join("\r\n");
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCsv(rows: HouseholdRow[]) {
  download(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }), `hogares_priorizados_${fileStamp()}.csv`);
}

export async function exportXlsx(rows: HouseholdRow[]) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const data = [
    EXPORT_COLUMNS.map((c) => ({ value: c.header, fontWeight: "bold" as const })),
    ...rows.map((r) =>
      EXPORT_COLUMNS.map((c) => {
        const value = c.value(r);
        return typeof value === "number" ? { value, type: Number, format: c.format } : { value, type: String };
      }),
    ),
  ];
  await writeExcelFile(data as never, { columns: EXPORT_COLUMNS.map(() => ({ width: 20 })) } as never).toFile(`hogares_priorizados_${fileStamp()}.xlsx`);
}
