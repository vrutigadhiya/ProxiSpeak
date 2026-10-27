import {
  AudioLines,
  Building2,
  CircleHelp,
  MessageCircle,
  Settings,
  Users,
  LogOut,
} from "lucide-react";

const items = [
  { id: "Office", label: "Virtual Office", icon: Building2 },
  { id: "People", label: "People", icon: Users },
  { id: "Messages", label: "Messages", icon: MessageCircle },
  { id: "Settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  activePage,
  onNavigate,
  onLogout,
}) {
  return (
    <aside className="sidebar">
      {/* Brand */}
      <a
        className="brand"
        href="#"
        onClick={(event) => {
          event.preventDefault();
          onNavigate("Office");
        }}
      >
        <span className="brand-mark">
          <AudioLines size={23} />
        </span>

        <span>
          Proxi<span className="brand-light">Speak</span>
        </span>
      </a>

      {/* Workspace */}
      <div className="workspace-switcher">
        <div className="workspace-icon">D</div>

        <div className="workspace-copy">
          <strong>Design Studio</strong>
          <small>Free workspace</small>
        </div>

        <span className="chevron">⌄</span>
      </div>

      {/* Navigation */}
      <div className="nav-label">WORKSPACE</div>

      <nav className="nav-menu" aria-label="Main navigation">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${
              activePage === id ? "active" : ""
            }`}
            onClick={() => onNavigate(id)}
          >
            <Icon size={18} strokeWidth={1.9} />

            <span>{label}</span>

            {id === "Messages" && (
              <span className="nav-badge">3</span>
            )}
          </button>
        ))}
      </nav>

      {/* Flexible space */}
      <div className="sidebar-spacer" />

      {/* Help section */}
      <div className="sidebar-tip">
        <div className="tip-icon">
          <CircleHelp size={19} />
        </div>

        <strong>Need a hand?</strong>

        <p>
          Learn how to get the most out of your virtual office.
        </p>

        <button
          type="button"
          onClick={() => onNavigate("Help")}
        >
          Visit help center <span>↗</span>
        </button>
      </div>

      {/* Logout and footer */}
      <div className="sidebar-bottom">
        <button
          type="button"
          className="sidebar-logout"
          onClick={onLogout}
        >
          <LogOut size={18} />
          <span>Log out</span>
        </button>

        <div className="sidebar-footer">
          <span>© 2026 ProxiSpeak</span>
          <span>Made for better collaboration</span>
        </div>
      </div>
    </aside>
  );
}