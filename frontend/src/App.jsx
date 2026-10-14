import { useCallback, useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import VoiceDock from "./components/VoiceDock";
import OfficePage from "./pages/OfficePage";
import PeoplePage from "./pages/PeoplePage";
import SettingsPage from "./pages/SettingsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import socket from "./services/socket";
import "./App.css";

const demoPeople = [
  { id: "alex", name: "Alex Morgan", role: "Product Designer", x: 29, y: 37, color: "#f1c3a5", online: true },
  { id: "sarah", name: "Sarah Chen", role: "Frontend Developer", x: 69, y: 34, color: "#d5c6ff", online: true },
  { id: "david", name: "David Kim", role: "Backend Developer", x: 77, y: 70, color: "#b9d9ff", online: true },
];

export default function App() {
  const [activePage, setActivePage] = useState("Office");
  const [position, setPosition] = useState({ x: 48, y: 62 });
  const [micOn, setMicOn] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("Connecting...");
  const [remoteUsers, setRemoteUsers] = useState([]);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const onConnect = () => setConnectionStatus("Connected");
    const onConnectError = (error) => {
      console.error("Socket connection failed:", error.message);
      setConnectionStatus("Offline");
    };
    const onDisconnect = () => setConnectionStatus("Disconnected");
    const onOfficeUsers = (users) => {
      setRemoteUsers(users.filter((u) => u.id !== socket.id).map((u) => ({...u, name: u.name || "Guest", color: "#b7d9cb", online: true })));
    };
    const onUserJoined = (user) => setRemoteUsers((current) => current.some((u) => u.id === user.id) ? current : [...current, {...user, name: user.name || "Guest", role: "Teammate", color: "#b7d9cb", online: true}]);
    const onUserMoved = (user) => setRemoteUsers((current) => current.map((u) => u.id === user.id ? {...u, x: user.x, y: user.y} : u));
    const onUserLeft = ({ id }) => setRemoteUsers((current) => current.filter((u) => u.id !== id));
    const onMicStatus = ({ id, micOn: status }) => setRemoteUsers((current) => current.map((u) => u.id === id ? {...u, micOn: status} : u));

    socket.on("connect", onConnect);
    socket.on("connect_error", onConnectError);
    socket.on("disconnect", onDisconnect);
    socket.on("office-users", onOfficeUsers);
    socket.on("user-joined", onUserJoined);
    socket.on("user-moved", onUserMoved);
    socket.on("user-left", onUserLeft);
    socket.on("user-mic-status", onMicStatus);
    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("connect_error", onConnectError);
      socket.off("disconnect", onDisconnect);
      socket.off("office-users", onOfficeUsers);
      socket.off("user-joined", onUserJoined);
      socket.off("user-moved", onUserMoved);
      socket.off("user-left", onUserLeft);
      socket.off("user-mic-status", onMicStatus);
      socket.disconnect();
    };
  }, []);

  const people = useMemo(() => [
    ...demoPeople,
    ...remoteUsers,
    { id: "you", name: "Vruti Gadhiya", role: "You · Workspace member", x: position.x, y: position.y, color: "#7660dc", online: true, isYou: true },
  ], [position, remoteUsers]);

  useEffect(() => {
    function handleKeyDown(event) {
      const key = event.key.toLowerCase();
      const keyMap = { arrowup: [0, -2], w: [0, -2], arrowdown: [0, 2], s: [0, 2], arrowleft: [-2, 0], a: [-2, 0], arrowright: [2, 0], d: [2, 0] };
      if (!keyMap[key]) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))) return;
      event.preventDefault();
      setPosition((p) => {
        const next = { x: Math.max(5, Math.min(95, p.x + keyMap[key][0])), y: Math.max(12, Math.min(88, p.y + keyMap[key][1])) };
        if (socket.connected) socket.emit("move", next);
        return next;
      });
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleMic = useCallback(() => {
    setMicOn((current) => {
      const next = !current;
      if (socket.connected) socket.emit("mic-status", next);
      return next;
    });
  }, []);

  const resetPosition = () => {
    const start = { x: 48, y: 62 };
    setPosition(start);
    if (socket.connected) socket.emit("move", start);
    setZoom(1);
  };

  const title = activePage === "Office" ? "Virtual Office" : activePage;
  return <div className="app-shell">
    <Sidebar activePage={activePage} onNavigate={setActivePage} />
    <main className="main-content">
      <Topbar title={title} status={connectionStatus} />
      {activePage === "Office" && <OfficePage people={people} position={position} onZoomIn={() => setZoom((z) => Math.min(1.2, z + .05))} onZoomOut={() => setZoom((z) => Math.max(.9, z - .05))} onReset={resetPosition} onPersonClick={(p) => console.log("Selected teammate:", p.name)} />}
      {activePage === "People" && <PeoplePage people={people} />}
      {activePage === "Settings" && <SettingsPage />}
      {(activePage === "Messages" || activePage === "Help") && <PlaceholderPage page={activePage} onBack={() => setActivePage("Office")} />}
      <footer className="app-footer"><span>© 2026 ProxiSpeak</span><span><i /> Made for better collaboration</span><span className="footer-build"><Users size={13} /> Workspace preview</span></footer>
    </main>
    <VoiceDock micOn={micOn} onToggleMic={toggleMic} status={connectionStatus} />
  </div>;
}
