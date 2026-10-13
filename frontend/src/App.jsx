
import { useEffect, useState } from "react";
import {
  AudioLines,
  Bell,
  ChevronDown,
  CircleHelp,
  Headphones,
  LayoutGrid,
  Mic,
  MicOff,
  Monitor,
  Settings,
  Users,
  Wifi,
} from "lucide-react";
import "./App.css";

const initialPeople = [
  { id: 1, name: "Alex Morgan", role: "Product Designer", x: 28, y: 34, color: "#f4b183" },
  { id: 2, name: "Sarah Chen", role: "Frontend Developer", x: 67, y: 35, color: "#c4b5fd" },
  { id: 3, name: "David Kim", role: "Backend Developer", x: 76, y: 70, color: "#93c5fd" },
];

function App() {
  const [position, setPosition] = useState({ x: 48, y: 62 });
  const [micOn, setMicOn] = useState(false);
  const [activeTab, setActiveTab] = useState("Office");

  useEffect(() => {
    function handleKeyDown(event) {
      const key = event.key.toLowerCase();
      const keys = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"];

      if (!keys.includes(key)) return;
      event.preventDefault();

      setPosition((current) => {
        const step = 2;
        let { x, y } = current;

        if (key === "arrowup" || key === "w") y -= step;
        if (key === "arrowdown" || key === "s") y += step;
        if (key === "arrowleft" || key === "a") x -= step;
        if (key === "arrowright" || key === "d") x += step;

        return {
          x: Math.max(5, Math.min(95, x)),
          y: Math.max(12, Math.min(88, y)),
        };
      });
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo"><AudioLines size={23} /></div>
          <span>ProxiSpeak</span>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="nav-menu">
          <button
            className={`nav-item ${activeTab === "Office" ? "active" : ""}`}
            onClick={() => setActiveTab("Office")}
          >
            <LayoutGrid size={19} /> Virtual Office
          </button>
          <button
            className={`nav-item ${activeTab === "People" ? "active" : ""}`}
            onClick={() => setActiveTab("People")}
          >
            <Users size={19} /> People
            <span className="nav-count">4</span>
          </button>
          <button
            className={`nav-item ${activeTab === "Settings" ? "active" : ""}`}
            onClick={() => setActiveTab("Settings")}
          >
            <Settings size={19} /> Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <CircleHelp size={20} />
            <div>
              <strong>Need some help?</strong>
              <p>Learn how your virtual office works.</p>
            </div>
          </div>

          <div className="profile">
            <div className="profile-avatar">V</div>
            <div className="profile-details">
              <strong>You</strong>
              <span>My workspace</span>
            </div>
            <ChevronDown size={17} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">WORKSPACE / GENERAL</div>
            <h1>{activeTab === "Office" ? "Virtual Office" : activeTab}</h1>
          </div>
          <div className="topbar-actions">
            <div className="connection-status"><span /> Local preview</div>
            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="top-profile">V</div>
          </div>
        </header>

        {activeTab === "Office" ? (
          <>
            <section className="welcome-row">
              <div>
                <h2>Your space to connect.</h2>
                <p>Move around the office and get closer to start a conversation.</p>
              </div>
              <div className="people-online">
                <div className="mini-avatars">
                  <span>A</span><span>S</span><span>D</span>
                </div>
                <span><strong>4</strong> people in office</span>
              </div>
            </section>

            <section className="office-card">
              <div className="office-toolbar">
                <div>
                  <span className="live-dot" /> <strong>Design Studio</strong>
                  <span className="toolbar-subtitle">Main floor</span>
                </div>
                <div className="map-legend">
                  <span><i className="legend-green" /> Available</span>
                  <span><i className="legend-purple" /> You</span>
                </div>
              </div>

              <div className="office-floor">
                <div className="room-label room-meeting">MEETING ROOM</div>
                <div className="meeting-room">
                  <div className="meeting-table" />
                  <div className="meeting-chair chair-one" />
                  <div className="meeting-chair chair-two" />
                  <div className="meeting-chair chair-three" />
                  <div className="meeting-chair chair-four" />
                </div>

                <div className="room-label room-focus">FOCUS AREA</div>
                <div className="desk desk-one"><span /><span /></div>
                <div className="desk desk-two"><span /><span /></div>
                <div className="desk desk-three"><span /><span /></div>
                <div className="plant plant-one">✳</div>
                <div className="plant plant-two">✳</div>

                {initialPeople.map((person) => (
                  <div
                    key={person.id}
                    className="person-marker"
                    style={{ left: `${person.x}%`, top: `${person.y}%` }}
                  >
                    <div className="person-avatar" style={{ background: person.color }}>
                      {person.name.split(" ").map((part) => part[0]).join("")}
                    </div>
                    <div className="person-label">{person.name.split(" ")[0]}</div>
                  </div>
                ))}

                <div
                  className="person-marker current-person"
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                >
                  <div className="you-pulse" />
                  <div className="person-avatar you-avatar">V</div>
                  <div className="person-label">You</div>
                </div>

                <div className="floor-caption">Drag-free movement · Use WASD or arrow keys</div>
              </div>

              <div className="office-footer">
                <div className="movement-hint">
                  <Monitor size={17} />
                  <span>Use your keyboard to move around</span>
                </div>
                <div className="movement-keys">
                  <span>W</span><span>A</span><span>S</span><span>D</span>
                </div>
              </div>
            </section>

            <section className="bottom-grid">
              <div className="info-card">
                <div className="info-icon purple-icon"><AudioLines size={20} /></div>
                <div>
                  <h3>Proximity audio</h3>
                  <p>Voice volume will adjust automatically based on distance.</p>
                  <span className="coming-soon">NEXT FEATURE</span>
                </div>
              </div>
              <div className="info-card">
                <div className="info-icon green-icon"><Users size={20} /></div>
                <div>
                  <h3>Team presence</h3>
                  <p>See who's around and where your teammates are working.</p>
                  <span className="coming-soon">LOCAL PREVIEW</span>
                </div>
              </div>
            </section>
          </>
        ) : (
          <section className="placeholder-page">
            <div className="info-icon purple-icon"><Settings size={24} /></div>
            <h2>{activeTab}</h2>
            <p>This section will be implemented in a later phase.</p>
            <button className="primary-button" onClick={() => setActiveTab("Office")}>
              Return to office
            </button>
          </section>
        )}
      </main>

      <div className="audio-dock">
        <div className="dock-status">
          <span className="dock-indicator" />
          <div><strong>Voice controls</strong><small>{micOn ? "Microphone enabled locally" : "Microphone is off"}</small></div>
        </div>
        <button
          className={`mic-button ${micOn ? "mic-active" : ""}`}
          onClick={() => setMicOn((value) => !value)}
        >
          {micOn ? <Mic size={18} /> : <MicOff size={18} />}
          {micOn ? "Mic on" : "Enable mic"}
        </button>
        <button className="headphone-button" aria-label="Audio settings" title="Audio settings">
          <Headphones size={19} />
        </button>
        <div className="dock-network"><Wifi size={16} /> Local preview</div>
      </div>
    </div>
  );
}

export default App;
