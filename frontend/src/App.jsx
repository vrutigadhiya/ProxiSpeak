
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";

import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import VoiceDock from "./components/VoiceDock";

import OfficePage from "./pages/OfficePage";
import PeoplePage from "./pages/PeoplePage";
import SettingsPage from "./pages/SettingsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import AuthPage from "./pages/AuthPage";

import socket from "./services/socket";
import "./App.css";

const demoPeople = [
  {
    id: "alex",
    name: "Alex Morgan",
    role: "Product Designer",
    x: 29,
    y: 37,
    color: "#f1c3a5",
    online: true,
  },
  {
    id: "sarah",
    name: "Sarah Chen",
    role: "Frontend Developer",
    x: 69,
    y: 34,
    color: "#d5c6ff",
    online: true,
  },
  {
    id: "david",
    name: "David Kim",
    role: "Backend Developer",
    x: 77,
    y: 70,
    color: "#b9d9ff",
    online: true,
  },
];

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [activePage, setActivePage] = useState("Office");
  const [position, setPosition] = useState({ x: 48, y: 62 });
  const [micOn, setMicOn] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState("Connecting...");
  const [remoteUsers, setRemoteUsers] = useState([]);
  const [zoom, setZoom] = useState(1);

  // Socket.IO connection and office events
  useEffect(() => {
    const onConnect = () => {
      setConnectionStatus("Connected");
    };

    const onConnectError = (error) => {
      console.error("Socket connection failed:", error.message);
      setConnectionStatus("Offline");
    };

    const onDisconnect = () => {
      setConnectionStatus("Disconnected");
    };

    const onOfficeUsers = (users) => {
      if (!Array.isArray(users)) return;

      setRemoteUsers(
        users
          .filter((user) => user.id !== socket.id)
          .map((user) => ({
            ...user,
            name: user.name || "Guest",
            color: "#b7d9cb",
            online: true,
          }))
      );
    };

    const onUserJoined = (user) => {
      if (!user?.id || user.id === socket.id) return;

      setRemoteUsers((current) =>
        current.some((person) => person.id === user.id)
          ? current
          : [
              ...current,
              {
                ...user,
                name: user.name || "Guest",
                role: user.role || "Teammate",
                color: "#b7d9cb",
                online: true,
              },
            ]
      );
    };

    const onUserMoved = (user) => {
      if (!user?.id) return;

      setRemoteUsers((current) =>
        current.map((person) =>
          person.id === user.id
            ? { ...person, x: user.x, y: user.y }
            : person
        )
      );
    };

    const onUserLeft = (data) => {
      if (!data?.id) return;

      setRemoteUsers((current) =>
        current.filter((person) => person.id !== data.id)
      );
    };

    const onMicStatus = (data) => {
      if (!data?.id) return;

      setRemoteUsers((current) =>
        current.map((person) =>
          person.id === data.id
            ? { ...person, micOn: data.micOn }
            : person
        )
      );
    };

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

  // Combine demo users, remote users, and the current user
  const people = useMemo(
    () => [
      ...demoPeople,
      ...remoteUsers,
      {
        id: "you",
        name: "Vruti Gadhiya",
        role: "You · Workspace member",
        x: position.x,
        y: position.y,
        color: "#7660dc",
        online: true,
        isYou: true,
        micOn,
      },
    ],
    [position, remoteUsers, micOn]
  );

  // Keyboard movement: arrow keys or W, A, S, D
  useEffect(() => {
    function handleKeyDown(event) {
      // Prevent errors if an unexpected event is received.
      if (!event || typeof event.key !== "string") return;

      const key = event.key.toLowerCase();

      const keyMap = {
        arrowup: [0, -2],
        w: [0, -2],
        arrowdown: [0, 2],
        s: [0, 2],
        arrowleft: [-2, 0],
        a: [-2, 0],
        arrowright: [2, 0],
        d: [2, 0],
      };

      if (!keyMap[key]) return;

      // Don't move the character while typing in a form.
      if (
        event.target instanceof HTMLElement &&
        (
          event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(
            event.target.tagName
          )
        )
      ) {
        return;
      }

      event.preventDefault();

      setPosition((current) => {
        const next = {
          x: Math.max(
            5,
            Math.min(95, current.x + keyMap[key][0])
          ),
          y: Math.max(
            12,
            Math.min(88, current.y + keyMap[key][1])
          ),
        };

        if (socket.connected) {
          socket.emit("move", next);
        }

        return next;
      });
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Microphone toggle
  const toggleMic = useCallback(() => {
    setMicOn((current) => {
      const next = !current;

      if (socket.connected) {
        socket.emit("mic-status", next);
      }

      return next;
    });
  }, []);

  // Reset character position and zoom
  const resetPosition = useCallback(() => {
    const start = { x: 48, y: 62 };

    setPosition(start);

    if (socket.connected) {
      socket.emit("move", start);
    }

    setZoom(1);
  }, []);

  // Show authentication page before the dashboard.
  // The API must be connected in AuthPage.jsx for real login.
  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={() => setAuthenticated(true)}
      />
    );
  }

  const title =
    activePage === "Office" ? "Virtual Office" : activePage;

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <main className="main-content">
        <Topbar
          title={title}
          status={connectionStatus}
        />

        {activePage === "Office" && (
          <OfficePage
            people={people}
            position={position}
            onZoomIn={() =>
              setZoom((current) =>
                Math.min(1.2, current + 0.05)
              )
            }
            onZoomOut={() =>
              setZoom((current) =>
                Math.max(0.9, current - 0.05)
              )
            }
            onReset={resetPosition}
            onPersonClick={(person) =>
              console.log("Selected teammate:", person.name)
            }
          />
        )}

        {activePage === "People" && (
          <PeoplePage people={people} />
        )}

        {activePage === "Settings" && <SettingsPage />}

        {(activePage === "Messages" ||
          activePage === "Help") && (
          <PlaceholderPage
            page={activePage}
            onBack={() => setActivePage("Office")}
          />
        )}

        <footer className="app-footer">
          <span>© 2026 ProxiSpeak</span>

          <span>
            <i />
            Made for better collaboration
          </span>

          <span className="footer-build">
            <Users size={13} />
            Workspace preview
          </span>
        </footer>
      </main>

      <VoiceDock
        micOn={micOn}
        onToggleMic={toggleMic}
        status={connectionStatus}
      />
    </div>
  );
}
