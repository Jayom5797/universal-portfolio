"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface Point { label: string; value: number }

export function DataChart({ type, points, unit, title }: { type: "bar" | "line" | "pie"; points: Point[]; unit: string; title: string }) {
  if (!points.length) return null;
  const fmt = (v: unknown) => `${v}${unit ? ` ${unit}` : ""}`;
  const tip = { contentStyle: { background: "var(--pf-card)", border: "1px solid var(--pf-border)", color: "var(--pf-fg)", borderRadius: 8 }, formatter: fmt };
  const axis = { stroke: "var(--pf-muted)", fontSize: 12, tickLine: false };
  return (
    <figure className="pf-card p-4">
      {title ? <figcaption className="pf-h3 mb-3">{title}</figcaption> : null}
      <div style={{ width: "100%", height: 280 }} role="img" aria-label={`${title || "Chart"}: ${points.map((p) => `${p.label} ${fmt(p.value)}`).join(", ")}`}>
        <ResponsiveContainer>
          {type === "line" ? (
            <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--pf-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" {...axis} /><YAxis {...axis} width={40} />
              <Tooltip {...tip} />
              <Line type="monotone" dataKey="value" stroke="var(--pf-accent)" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          ) : type === "pie" ? (
            <PieChart>
              <Tooltip {...tip} />
              <Pie data={points} dataKey="value" nameKey="label" outerRadius="80%" label={(e: { name?: string }) => e.name ?? ""}>
                {points.map((_, i) => <Cell key={i} fill="var(--pf-accent)" fillOpacity={1 - (i % 6) * 0.13} stroke="var(--pf-bg)" />)}
              </Pie>
            </PieChart>
          ) : (
            <BarChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--pf-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" {...axis} /><YAxis {...axis} width={40} />
              <Tooltip {...tip} cursor={{ fill: "var(--pf-chip-bg)" }} />
              <Bar dataKey="value" fill="var(--pf-accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
