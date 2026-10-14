import { AudioLines, CalendarDays, Users, Zap } from "lucide-react";
import OfficeCanvas from "../components/OfficeCanvas";
import StatCard from "../components/StatCard";

export default function OfficePage({ people, position, onZoomIn, onZoomOut, onReset, onPersonClick }) {
  const onlineCount = people.filter((p) => p.online !== false).length;
  return (
    <div className="page-content">
      <section className="welcome-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR WORKSPACE</div><h1>Your space to <span>connect.</span></h1><p>A little closer, a little more connected. Welcome to your virtual office.</p></div>
        <div className="welcome-actions"><button className="secondary-button"><CalendarDays size={16} /> Schedule a meetup</button><button className="primary-button"><Users size={16} /> Invite teammates <span>↗</span></button></div>
      </section>
      <div className="stats-grid">
        <StatCard icon={Users} label="Team members" value="12" detail="Across your workspace" tone="purple" />
        <StatCard icon={Zap} label="Online right now" value={String(onlineCount).padStart(2, "0")} detail="Ready to collaborate" tone="green" />
        <StatCard icon={AudioLines} label="Active conversations" value="03" detail="In different spaces" tone="orange" />
      </div>
      <OfficeCanvas people={people} position={position} onZoomIn={onZoomIn} onZoomOut={onZoomOut} onReset={onReset} onPersonClick={onPersonClick} />
      <div className="below-grid">
        <section className="tip-card"><div className="tip-art"><AudioLines size={25} /></div><div><span className="card-kicker">A LITTLE TIP</span><h3>Conversations happen naturally.</h3><p>Move closer to a teammate to start a spontaneous conversation. Proximity audio is coming soon.</p></div><span className="tip-spark">✦</span></section>
        <section className="activity-card"><div className="section-heading"><div><span className="card-kicker">WORKSPACE PULSE</span><h3>Who's around</h3></div><button className="text-button">View all <span>→</span></button></div><div className="activity-list">{people.slice(0, 3).map((p) => <div className="activity-person" key={p.id}><div className="mini-person" style={{ background: p.color || "#d9c7ff" }}>{p.name.split(" ").map(x => x[0]).join("")}</div><div className="activity-copy"><strong>{p.name}</strong><small>{p.isYou ? "You · In the office" : p.role || "Team member"}</small></div><span className={`online-pill ${p.online === false ? "offline" : ""}`}><i />{p.online === false ? "Away" : "Online"}</span></div>)}</div></section>
      </div>
    </div>
  );
}
