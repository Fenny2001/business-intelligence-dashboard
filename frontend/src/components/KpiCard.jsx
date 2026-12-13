export default function KpiCard({ label, value, sublabel, accent }) {
  return (
    <article className="kpi-card" style={{ "--accent": accent }}>
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}</p>
      {sublabel ? <p className="kpi-sublabel">{sublabel}</p> : null}
    </article>
  );
}
