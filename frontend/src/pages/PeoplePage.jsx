import { Search, UserPlus, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";

export default function PeoplePage({ people }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => people.filter(p => p.name.toLowerCase().includes(query.toLowerCase())), [people, query]);
  return <div className="page-content secondary-page">
    <section className="page-intro"><div className="eyebrow"><span className="eyebrow-line" /> YOUR TEAM</div><h1>People <span>directory.</span></h1><p>Find your teammates and see who's around to connect.</p></section>
    <div className="directory-toolbar"><label className="directory-search"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search people..." /></label><button className="secondary-button"><SlidersHorizontal size={16} /> Filters</button><button className="primary-button"><UserPlus size={16} /> Invite people</button></div>
    <div className="people-grid">{filtered.map((p) => <article className="person-card" key={p.id}><div className="person-card-top"><div className="large-person" style={{background:p.color || "#d9c7ff"}}>{p.name.split(" ").map(x=>x[0]).join("")}</div><span className={`online-pill ${p.online === false ? "offline" : ""}`}><i />{p.online === false ? "Away" : "Online"}</span></div><h3>{p.name}</h3><p>{p.isYou ? "Your profile" : p.role || "Team member"}</p><div className="person-card-bottom"><span>Design Studio</span><button aria-label={`View ${p.name}`}>View profile ↗</button></div></article>)}</div>
    {filtered.length === 0 && <div className="empty-state">No teammates match “{query}”. Try another name.</div>}
  </div>;
}
