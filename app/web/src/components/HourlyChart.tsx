import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { num } from "../lib/format";

export interface HourlySeries {
  name: string;
  values: number[];
  color: string;
  dashed?: boolean;
}

export default function HourlyChart({ series, height = 260 }: { series: HourlySeries[]; height?: number }) {
  const data = Array.from({ length: 24 }, (_, h) => {
    const row: Record<string, number> = { hour: h };
    series.forEach((s) => (row[s.name] = s.values[h]));
    return row;
  });
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -10 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <ReferenceArea x1={2} x2={5} fill="var(--epm-mint)" fillOpacity={0.9} label={{ value: "Madrugada", position: "insideTop", fontSize: 11, fill: "var(--text-muted)" }} />
          <ReferenceArea x1={18} x2={21} fill="#fff6ec" fillOpacity={0.9} label={{ value: "Punta", position: "insideTop", fontSize: 11, fill: "var(--text-muted)" }} />
          <XAxis dataKey="hour" type="number" domain={[0, 23]} ticks={[0, 3, 6, 9, 12, 15, 18, 21, 23]} tickFormatter={(h) => `${h} h`} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
          <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickFormatter={(v) => num(v, 2)} label={{ value: "kWh por hora", angle: -90, position: "insideLeft", offset: 20, fontSize: 11, fill: "var(--text-muted)" }} />
          <Tooltip formatter={(v, n) => [`${num(Number(v), 3)} kWh`, n]} labelFormatter={(h) => `${h}:00 – ${h}:59`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Line key={s.name} type="monotone" dataKey={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "5 4" : undefined} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
