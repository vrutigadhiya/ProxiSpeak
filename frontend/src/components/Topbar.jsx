import { Bell, Search, ChevronDown, Command } from "lucide-react";

export default function Topbar({ title, status }) {
  return (
    <header className="topbar">
      <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{title}</strong></div>
      <div className="topbar-right">
        <div className="search-box"><Search size={16} /><span>Search anything...</span><kbd><Command size={11} /> K</kbd></div>
        <div className={`connection-pill ${status === "Connected" ? "is-connected" : ""}`}>
          <span className="status-dot" /> {status}
        </div>
        <button className="notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
        <button className="top-user" aria-label="Open profile">V<ChevronDown size={13} /></button>
      </div>
    </header>
  );
}
