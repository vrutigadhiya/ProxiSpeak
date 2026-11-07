import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Users } from "lucide-react";
import { getUsers } from "./services/users";

import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import VoiceDock from "./components/VoiceDock";

import OfficePage from "./pages/OfficePage";
import PeoplePage from "./pages/PeoplePage";
import SettingsPage from "./pages/SettingsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import AuthPage from "./pages/AuthPage";
import MessagesPage from "./pages/MessagesPage";

import socket from "./services/socket";
import useProximityAudio from "./hooks/useProximityAudio";
import "./App.css";

// Safely read the signed-in user's details.
function getStoredUser() {
  try {
    const user = localStorage.getItem("proxispeak_user");
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

export default function App() {
  // Current signed-in user.
  const [currentUser, setCurrentUser] = useState(getStoredUser);

  // Check whether the user is authenticated.
  const [authenticated, setAuthenticated] = useState(() => {
    return Boolean(
      localStorage.getItem("proxispeak_token") &&
        getStoredUser()
    );
  });

  // Registered team members from the backend.
  const [teamMemberCount, setTeamMemberCount] = useState(0);

  // Application state.
  const [activePage, setActivePage] = useState("Office");

  // Restore the saved theme when the app loads.
  useEffect(() => {
    const savedTheme =
      localStorage.getItem("proxispeak_theme") || "light";

    document.documentElement.dataset.theme = savedTheme;
  }, []);

  const [position, setPosition] = useState({
    x: 48,
    y: 62,
  });

  const [micOn, setMicOn] = useState(false);

  const [connectionStatus, setConnectionStatus] =
    useState("Disconnected");

  // Only users received from Socket.IO are included.
  const [remoteUsers, setRemoteUsers] = useState([]);

  const [zoom, setZoom] = useState(1);
  const [audioRange, setAudioRange] = useState(22);
  const [audioVolume, setAudioVolume] = useState(80);

  const { nearbyCount, audioError, audioState } = useProximityAudio({
    enabled: micOn,
    position,
    remoteUsers,
    range: audioRange,
    volume: audioVolume,
  });

  useEffect(() => {
    if (audioError && micOn) {
      setMicOn(false);
      if (socket.connected) socket.emit("mic-status", false);
    }
  }, [audioError, micOn]);

  // Keep the latest position and microphone state available
  // when the socket connects or reconnects.
  const positionRef = useRef(position);
  const micRef = useRef(micOn);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    micRef.current = micOn;
  }, [micOn]);

  // Fetch the real registered team-member count.
  useEffect(() => {
    if (!authenticated) {
      setTeamMemberCount(0);
      return;
    }

    let cancelled = false;

    async function loadTeamMembers() {
      try {
        const data = await getUsers();

        if (!cancelled) {
          setTeamMemberCount(
            data.count ?? data.users?.length ?? 0
          );
        }
      } catch (error) {
        console.error(
          "Failed to load team members:",
          error.message
        );
      }
    }

    loadTeamMembers();

    return () => {
      cancelled = true;
    };
  }, [authenticated]);

  // Connect to the virtual office only after sign-in.
  useEffect(() => {
    if (!authenticated || !currentUser) {
      socket.disconnect();

      setConnectionStatus("Disconnected");
      setRemoteUsers([]);

      return;
    }

    // Send the signed-in user's name to the backend.
    socket.auth = {
  name: currentUser.name || "Guest",
  token: localStorage.getItem("proxispeak_token"),
};

    // Socket connected successfully.
    const onConnect = () => {
      setConnectionStatus("Connected");

      // Share the current position and microphone status.
      socket.emit("move", positionRef.current);
      socket.emit("mic-status", micRef.current);
    };

    // Socket connection error.
    const onConnectError = (error) => {
      console.error(
        "Socket connection failed:",
        error.message
      );

      setConnectionStatus("Offline");
      setRemoteUsers([]);
    };

    // Socket disconnected.
    const onDisconnect = () => {
      setConnectionStatus("Disconnected");
      setRemoteUsers([]);
    };

    // Receive currently connected office users.
    const onOfficeUsers = (users) => {
      if (!Array.isArray(users)) return;

      setRemoteUsers(
        users
          .filter((user) => user.id !== socket.id)
          .map((user) => ({
            ...user,
            name: user.name || "Guest",
            role: user.role || "Workspace member",
            color: "#b7d9cb",
            online: true,
            micOn: Boolean(user.micOn),
          }))
      );
    };

    // A new teammate joined the office.
    const onUserJoined = (user) => {
      if (!user?.id || user.id === socket.id) {
        return;
      }

      setRemoteUsers((currentUsers) => {
        const existingUser = currentUsers.some(
          (person) => person.id === user.id
        );

        // Update the user if already in the list.
        if (existingUser) {
          return currentUsers.map((person) =>
            person.id === user.id
              ? {
                  ...person,
                  ...user,
                  name: user.name || person.name || "Guest",
                  role:
                    user.role ||
                    person.role ||
                    "Workspace member",
                  color: person.color || "#b7d9cb",
                  online: true,
                  micOn:
                    user.micOn === undefined
                      ? Boolean(person.micOn)
                      : Boolean(user.micOn),
                }
              : person
          );
        }

        // Add the newly connected teammate.
        return [
          ...currentUsers,
          {
            ...user,
            name: user.name || "Guest",
            role: user.role || "Workspace member",
            color: "#b7d9cb",
            online: true,
            micOn: Boolean(user.micOn),
          },
        ];
      });
    };

    // Update a teammate's position.
    const onUserMoved = (data) => {
      if (!data?.id) return;

      setRemoteUsers((currentUsers) =>
        currentUsers.map((person) =>
          person.id === data.id
            ? {
                ...person,
                x: data.x,
                y: data.y,
              }
            : person
        )
      );
    };

    // Remove a teammate when they disconnect.
    const onUserLeft = (data) => {
      if (!data?.id) return;

      setRemoteUsers((currentUsers) =>
        currentUsers.filter(
          (person) => person.id !== data.id
        )
      );
    };

    // Update a teammate's microphone status.
    const onMicStatus = (data) => {
      if (!data?.id) return;

      setRemoteUsers((currentUsers) =>
        currentUsers.map((person) =>
          person.id === data.id
            ? {
                ...person,
                micOn: Boolean(data.micOn),
              }
            : person
        )
      );
    };

    // Register Socket.IO event listeners.
    socket.on("connect", onConnect);
    socket.on("connect_error", onConnectError);
    socket.on("disconnect", onDisconnect);
    socket.on("office-users", onOfficeUsers);
    socket.on("user-joined", onUserJoined);
    socket.on("user-moved", onUserMoved);
    socket.on("user-left", onUserLeft);
    socket.on("user-mic-status", onMicStatus);

    // Connect to the backend.
    socket.connect();

    // Remove listeners when the component unmounts
    // or the authentication state changes.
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
  }, [authenticated, currentUser]);

  // Display connected teammates and the current user.
  // No hardcoded demo teammates are added.
  const people = useMemo(
    () => [
      ...remoteUsers,
      {
        id: "you",
        name: currentUser?.name || "You",
        role: "You · Workspace member",
        x: position.x,
        y: position.y,
        color: "#7660dc",
        online: connectionStatus === "Connected",
        isYou: true,
        micOn,
      },
    ],
    [
      currentUser,
      position,
      remoteUsers,
      micOn,
      connectionStatus,
    ]
  );

  // Move your character with arrow keys or W, A, S, D.
  useEffect(() => {
    function handleKeyDown(event) {
      if (!event || typeof event.key !== "string") {
        return;
      }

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

      // Do not move the character while typing in a form.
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

      setPosition((currentPosition) => {
        const nextPosition = {
          x: Math.max(
            5,
            Math.min(
              95,
              currentPosition.x + keyMap[key][0]
            )
          ),

          y: Math.max(
            12,
            Math.min(
              88,
              currentPosition.y + keyMap[key][1]
            )
          ),
        };

        // Share movement with connected teammates.
        if (socket.connected) {
          socket.emit("move", nextPosition);
        }

        return nextPosition;
      });
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  // Toggle the microphone status.
  const toggleMic = useCallback(() => {
    setMicOn((currentStatus) => {
      const nextStatus = !currentStatus;

      // Share microphone status with the backend.
      if (socket.connected) {
        socket.emit("mic-status", nextStatus);
      }

      return nextStatus;
    });
  }, []);

  // Reset character position and zoom.
  const resetPosition = useCallback(() => {
    const startPosition = {
      x: 48,
      y: 62,
    };

    setPosition(startPosition);

    if (socket.connected) {
      socket.emit("move", startPosition);
    }

    setZoom(1);
  }, []);

  // Log out of the application.
  const handleLogout = useCallback(() => {
    // Disconnect the user from real-time communication.
    socket.disconnect();

    // Remove authentication data.
    localStorage.removeItem("proxispeak_token");
    localStorage.removeItem("proxispeak_user");

    // Clear user and online presence data.
    setRemoteUsers([]);
    setTeamMemberCount(0);
    setCurrentUser(null);

    // Reset authentication and connection state.
    setAuthenticated(false);
    setConnectionStatus("Disconnected");

    // Reset the application UI.
    setActivePage("Office");
    setMicOn(false);
  }, []);

  // Show authentication page before the dashboard.
  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={() => {
          setCurrentUser(getStoredUser());
          setAuthenticated(true);
        }}
      />
    );
  }

  // Current page title.
  const pageTitles = {
    Office: "Virtual Office",
    People: "People",
    Messages: "Messages",
    Settings: "Settings",
    Help: "Help Center",
  };

  const title = pageTitles[activePage] || "Virtual Office";

  return (
    <div className="app-shell">
      {/* Sidebar navigation */}
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
      />

      <main className="main-content">
        {/* Top navigation bar */}
        <Topbar
          title={title}
          status={connectionStatus}
        />

        {/* Virtual office */}
        {activePage === "Office" && (
          <OfficePage
            people={people}
            position={position}
            audioRange={audioRange}
            teamMemberCount={teamMemberCount}
            onZoomIn={() =>
              setZoom((currentZoom) =>
                Math.min(1.2, currentZoom + 0.05)
              )
            }
            onZoomOut={() =>
              setZoom((currentZoom) =>
                Math.max(0.9, currentZoom - 0.05)
              )
            }
            onReset={resetPosition}
            onPersonClick={(person) => {
              console.log(
                "Selected teammate:",
                person.name
              );
            }}
          />
        )}

        {/* People page */}
        {activePage === "People" && (
          <PeoplePage people={people} />
        )}

        {/* Settings page */}
        {activePage === "Settings" && (
          <SettingsPage />
        )}

        {/* Messages page */}
{activePage === "Messages" && <MessagesPage />}

{/* Help page */}
{activePage === "Help" && (
  <PlaceholderPage
    page={activePage}
    onBack={() => setActivePage("Office")}
  />
)}

        {/* Footer */}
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

      {/* Microphone controls */}
      <VoiceDock
        micOn={micOn}
        onToggleMic={toggleMic}
        status={connectionStatus}
        range={audioRange}
        onRangeChange={setAudioRange}
        volume={audioVolume}
        onVolumeChange={setAudioVolume}
        nearbyCount={nearbyCount}
        audioState={audioError || audioState}
      />
    </div>
  );
}