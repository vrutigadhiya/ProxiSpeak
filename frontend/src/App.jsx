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
import useProximityAudio from "./hooks/useProximityAudio";

import socket from "./services/socket";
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

  const canvasRef = useRef(null);
  const [audioRange, setAudioRange] = useState(() => {
    const saved = Number(localStorage.getItem("proxispeak_audio_range"));
    return Number.isFinite(saved) && saved >= 5 && saved <= 25 ? saved : 12;
  });

  const [connectionStatus, setConnectionStatus] =
    useState("Disconnected");

  // Only users received from Socket.IO are included.
  const [remoteUsers, setRemoteUsers] = useState([]);

  const [zoom, setZoom] = useState(1);

  // Keep the latest position and microphone state available
  // when the socket connects or reconnects.
  const positionRef = useRef(position);
  const micRef = useRef(false);

  const {
    micOn,
    toggleMic,
    stopMic,
    audioStatus,
    micError,
    nearbyCount,
    unlockAudio,
    audioUnlocked,
    audioInputDevices,
    audioOutputDevices,
    selectedInputId,
    selectedOutputId,
    volume,
    micLevel,
    setAudioInputDevice,
    setAudioOutputDevice,
    setVolume,
    refreshAudioDevices,
    testMicrophone,
    testSpeaker,
  } = useProximityAudio({
    remoteUsers,
    position,
    range: audioRange,
    canvasRef,
  });

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    micRef.current = micOn;
  }, [micOn]);

  useEffect(() => {
    localStorage.setItem("proxispeak_audio_range", String(audioRange));
  }, [audioRange]);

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
    // Stop the microphone before disconnecting the user.
    stopMic();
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
  }, [stopMic]);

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
            canvasRef={canvasRef}
            audioRange={audioRange}
            micOn={micOn}
            nearbyCount={nearbyCount}
            onMoveTo={(nextPosition) => {
              setPosition(nextPosition);
              if (socket.connected) socket.emit("move", nextPosition);
            }}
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
          <SettingsPage
            audioStatus={audioStatus}
            micOn={micOn}
            micError={micError}
            audioInputDevices={audioInputDevices}
            audioOutputDevices={audioOutputDevices}
            selectedInputId={selectedInputId}
            selectedOutputId={selectedOutputId}
            volume={volume}
            micLevel={micLevel}
            audioRange={audioRange}
            onInputChange={setAudioInputDevice}
            onOutputChange={setAudioOutputDevice}
            onVolumeChange={setVolume}
            onRangeChange={setAudioRange}
            onTestMicrophone={testMicrophone}
            onTestSpeaker={testSpeaker}
            onEnableAudio={unlockAudio}
            onToggleMic={toggleMic}
            onRefreshDevices={refreshAudioDevices}
          />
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
        onEnableAudio={unlockAudio}
        audioEnabled={audioUnlocked}
        audioStatus={audioStatus}
        micError={micError}
        nearbyCount={nearbyCount}
        range={audioRange}
        onRangeChange={setAudioRange}
        status={connectionStatus}
      />
    </div>
  );
}