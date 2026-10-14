import {
  AudioLines, Building2, CircleHelp, MessageCircle, Settings, Users
} from "lucide-react";

const items = [
  { id: "Office", label: "Virtual Office", icon: Building2 },
  { id: "People", label: "People", icon: Users },
  { id: "Messages", label: "Messages", icon: MessageCircle },
  { id: "Settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ activePage, onNavigate }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#" onClick={(e) => { e.preventDefault(); onNavigate("Office"); }}>
        <span className="brand-mark"><AudioLines size={23} /></span>
        <span>Proxi<span className="brand-light">Speak</span></span>
      </a>

      <div className="workspace-switcher">
        <div className="workspace-icon">D</div>
        <div className="workspace-copy"><strong>Design Studio</strong><small>Free workspace</small></div>
        <span className="chevron">⌄</span>
      </div>

      <div className="nav-label">WORKSPACE</div>
      <nav className="nav-menu" aria-label="Main navigation">
        {items.map(({ id, label, icon: Icon }) => (
          <button key={id} className={`nav-item ${activePage === id ? "active" : ""}`}
            onClick={() => onNavigate(id)}>
            <Icon size={18} strokeWidth={1.9} />
            <span>{label}</span>
            {id === "Messages" && <span className="nav-badge">3</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-spacer" />
      <div className="sidebar-tip">
        <div className="tip-icon"><CircleHelp size={19} /></div>
        <strong>Need a hand?</strong>
        <p>Learn how to get the most out of your virtual office.</p>
        <button onClick={() => onNavigate("Help")}>Visit help center <span>↗</span></button>
      </div>
      <div className="profile-row">
        <div className="profile-avatar">V</div>
        <div className="profile-copy"><strong>Vruti</strong><small>My workspace</small></div>
        <span className="profile-dots">•••</span>
      </div>
    </aside>
  );
}
