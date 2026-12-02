const LOCALE = "es-CO";

export const num = (value: number, digits = 1) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export const int = (value: number) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }).format(value);

export const pct = (fraction: number, digits = 0) =>
  `${new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(fraction * 100)} %`;

export const cop = (value: number) =>
  new Intl.NumberFormat(LOCALE, { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);

export const date = (iso: string | null) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

export const signed = (value: number, digits = 1) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${num(Math.abs(value), digits)}`;
