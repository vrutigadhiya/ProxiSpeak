import { ArrowUpRight } from "lucide-react";

export default function StatCard({ icon: Icon, label, value, detail, tone = "purple" }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={19} /></div>
      <div className="stat-content"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
      <ArrowUpRight className="stat-arrow" size={16} />
    </article>
  );
}
