
import {
  Bell,
  Volume2,
  UserRound,
  Check,
  Moon,
  Sun,
  Mic,
  Headphones,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Trash2,
  AudioLines,
  LockKeyhole,
  Smartphone,
  Monitor,
  Info,
} from "lucide-react";
import { useEffect, useState } from "react";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("proxispeak_user") || "{}");
  } catch {
    return {};
  }
}

function getDeviceInfo() {
  const ua = navigator.userAgent;

  let browser = "Unknown browser";
  if (ua.includes("Edg/")) browser = "Microsoft Edge";
  else if (ua.includes("Chrome/")) browser = "Google Chrome";
  else if (ua.includes("Firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";

  const device = /Android|iPhone|iPad|Mobile/i.test(ua)
    ? "Mobile device"
    : "Desktop device";

  return { browser, device };
}

export default function SettingsPage({
  audioDevices = { inputs: [], outputs: [] },
  selectedInputDevice = "",
  selectedOutputDevice = "",
  outputVolume = 1,
  deviceMessage = "",
  onInputDeviceChange,
  onOutputDeviceChange,
  onOutputVolumeChange,
  onRefreshAudioDevices,
  onTestMicrophone,
  onTestSpeaker,
  audioRange = 12,
  onAudioRangeChange,
  micOn = false,
  audioStatus = "Audio is ready",
  onLogout,
}) {
  const [user, setUser] = useState(getStoredUser);
  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");

  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("proxispeak_notifications") ||
          '{"messages":true,"teammates":true,"updates":false}'
      );
    } catch {
      return { messages: true, teammates: true, updates: false };
    }
  });

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("proxispeak_theme") === "dark"
  );

  const [notice, setNotice] = useState("");
  const [permissionStatus, setPermissionStatus] = useState("Checking...");
  const [deviceInfo] = useState(getDeviceInfo);

  const tokenExists = Boolean(
    localStorage.getItem("proxispeak_token")
  );

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem(
      "proxispeak_theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

  useEffect(() => {
    let active = true;

    async function checkMicrophonePermission() {
      try {
        if (!navigator.permissions?.query) {
          setPermissionStatus("Check browser site permissions");
          return;
        }

        const result = await navigator.permissions.query({
          name: "microphone",
        });

        if (active) {
          setPermissionStatus(
            result.state.charAt(0).toUpperCase() +
              result.state.slice(1)
          );
        }

        result.onchange = () => {
          if (active) {
            setPermissionStatus(
              result.state.charAt(0).toUpperCase() +
                result.state.slice(1)
            );
          }
        };
      } catch {
        if (active) {
          setPermissionStatus("Not available in this browser");
        }
      }
    }

    checkMicrophonePermission();

    return () => {
      active = false;
    };
  }, []);

  function saveProfile(event) {
    event.preventDefault();

    const updatedUser = {
      ...user,
      name: name.trim(),
      email: email.trim(),
    };

    localStorage.setItem(
      "proxispeak_user",
      JSON.stringify(updatedUser)
    );

    setUser(updatedUser);
    setEditingProfile(false);

    setNotice(
      "Profile details saved locally. Your server account was not changed."
    );
  }

  function updateNotification(key) {
    setNotifications((current) => {
      const updated = {
        ...current,
        [key]: !current[key],
      };

      localStorage.setItem(
        "proxispeak_notifications",
        JSON.stringify(updated)
      );

      return updated;
    });
  }

  function clearLocalPreferences() {
    const confirmed = window.confirm(
      "Reset saved audio and notification preferences on this device?"
    );

    if (!confirmed) return;

    [
      "proxispeak_audio_input",
      "proxispeak_audio_output",
      "proxispeak_audio_volume",
      "proxispeak_audio_range",
      "proxispeak_notifications",
    ].forEach((key) => localStorage.removeItem(key));

    setNotifications({
      messages: true,
      teammates: true,
      updates: false,
    });

    setNotice(
      "Local preferences reset. Your account and sign-in session remain unchanged."
    );

    onRefreshAudioDevices?.();
    window.location.reload();
  }

  function handleLogout() {
    const confirmed = window.confirm(
      "Are you sure you want to sign out of this device?"
    );

    if (confirmed) {
      onLogout?.();
    }
  }

  return (
    <div className="page-content secondary-page settings-page">
      <section className="page-intro">
        <div className="eyebrow">
          <span className="eyebrow-line" />
          PREFERENCES
        </div>

        <h1>
          Settings & <span>preferences.</span>
        </h1>

        <p>
          Manage your profile, notifications, audio devices and
          account privacy.
        </p>
      </section>

      {notice && (
        <div className="settings-notice" role="status">
          <Check size={17} />
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      <div className="settings-list">
        {/* Profile */}
        <article className="setting-row">
          <div className="setting-icon">
            <UserRound size={20} />
          </div>

          <div className="setting-copy">
            <h3>Profile</h3>
            <p>Manage your name and workspace identity.</p>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setName(user.name || "");
              setEmail(user.email || "");
              setEditingProfile((value) => !value);
            }}
          >
            {editingProfile ? "Cancel" : "Edit profile"}
          </button>
        </article>

        {editingProfile && (
          <form className="settings-form" onSubmit={saveProfile}>
            <label>
              Display name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={80}
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>

            <button className="primary-button" type="submit">
              Save profile
            </button>
          </form>
        )}

        {/* Notifications */}
        <article className="setting-row">
          <div className="setting-icon">
            <Bell size={20} />
          </div>

          <div className="setting-copy">
            <h3>Notifications</h3>
            <p>Choose which workspace updates you want to receive.</p>
          </div>
        </article>

        <div className="settings-options">
          {[
            {
              key: "messages",
              title: "Message notifications",
              description: "Notifications for new messages.",
            },
            {
              key: "teammates",
              title: "Teammate activity",
              description: "Updates when teammates join the office.",
            },
            {
              key: "updates",
              title: "Product updates",
              description: "Announcements and feature updates.",
            },
          ].map((item) => (
            <label className="settings-toggle" key={item.key}>
              <span>
                <strong>{item.title}</strong>
                <small>{item.description}</small>
              </span>

              <input
                type="checkbox"
                checked={Boolean(notifications[item.key])}
                onChange={() => updateNotification(item.key)}
              />
            </label>
          ))}
        </div>

        {/* Audio */}
        <article className="setting-row">
          <div className="setting-icon">
            <Volume2 size={20} />
          </div>

          <div className="setting-copy">
            <h3>Audio preferences</h3>
            <p>
              Configure microphone, speaker, volume and voice range.
            </p>
          </div>

          <span
            className={`settings-state ${
              micOn ? "is-active" : ""
            }`}
          >
            {micOn ? "Microphone on" : "Microphone off"}
          </span>
        </article>

        <section className="settings-panel audio-settings-panel">
          <div className="settings-field">
            <label htmlFor="audio-input-device">
              <Mic size={16} /> Microphone input
            </label>

            <select
              id="audio-input-device"
              value={selectedInputDevice}
              onChange={(event) =>
                onInputDeviceChange?.(event.target.value)
              }
            >
              <option value="">System default microphone</option>

              {audioDevices.inputs.map((device, index) => (
                <option
                  key={device.deviceId || index}
                  value={device.deviceId}
                >
                  {device.label || `Microphone ${index + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="settings-field">
            <label htmlFor="audio-output-device">
              <Headphones size={16} /> Speaker output
            </label>

            <select
              id="audio-output-device"
              value={selectedOutputDevice}
              onChange={(event) =>
                onOutputDeviceChange?.(event.target.value)
              }
            >
              <option value="">System default speaker</option>

              {audioDevices.outputs.map((device, index) => (
                <option
                  key={device.deviceId || index}
                  value={device.deviceId}
                >
                  {device.label || `Speaker ${index + 1}`}
                </option>
              ))}
            </select>

            <small>
              Separate speaker selection depends on browser support.
              Phones may use the system audio route.
            </small>
          </div>

          <div className="settings-field">
            <label htmlFor="audio-volume">
              Speaker volume{" "}
              <strong>{Math.round(outputVolume * 100)}%</strong>
            </label>

            <input
              id="audio-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={outputVolume}
              onChange={(event) =>
                onOutputVolumeChange?.(event.target.value)
              }
            />
          </div>

          <div className="settings-field">
            <label htmlFor="audio-range">
              Proximity voice range <strong>{audioRange}%</strong>
            </label>

            <input
              id="audio-range"
              type="range"
              min="5"
              max="25"
              step="1"
              value={audioRange}
              onChange={(event) =>
                onAudioRangeChange?.(Number(event.target.value))
              }
            />
          </div>

          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onRefreshAudioDevices}
            >
              <RefreshCw size={15} /> Refresh devices
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={onTestMicrophone}
            >
              <Mic size={15} /> Test microphone
            </button>

            <button
              type="button"
              className="primary-button"
              onClick={onTestSpeaker}
            >
              <AudioLines size={15} /> Test speaker
            </button>
          </div>

          <p className="settings-device-message" role="status">
            {deviceMessage || audioStatus}
          </p>

          <p className="settings-help-note">
            On mobile, tap Enable audio in the voice dock after
            opening the office. Keep teammates within voice range.
          </p>
        </section>

        {/* Appearance */}
        <article className="setting-row">
          <div className="setting-icon">
            {darkMode ? <Moon size={20} /> : <Sun size={20} />}
          </div>

          <div className="setting-copy">
            <h3>Appearance</h3>
            <p>Current theme: {darkMode ? "Dark" : "Light"}.</p>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={() => setDarkMode((value) => !value)}
          >
            Switch to {darkMode ? "light" : "dark"} theme
          </button>
        </article>

        {/* Privacy and security */}
        <article className="setting-row">
          <div className="setting-icon">
            <ShieldCheck size={20} />
          </div>

          <div className="setting-copy">
            <h3>Privacy & security</h3>
            <p>
              Check your device session, microphone permission and
              saved app data.
            </p>
          </div>

          <span
            className={`settings-state ${
              tokenExists ? "is-active" : ""
            }`}
          >
            {tokenExists ? "Signed in" : "Signed out"}
          </span>
        </article>

        <section className="settings-panel security-panel">
          <div className="security-info">
            <LockKeyhole size={19} />

            <div>
              <strong>Account session</strong>
              <p>{user.email || "Workspace account"}</p>
              <small>
                {tokenExists
                  ? "An authentication token is stored in this browser."
                  : "No authentication token was found in this browser."}
              </small>
            </div>
          </div>

          <div className="security-info">
            <Smartphone size={19} />

            <div>
              <strong>Current device</strong>
              <p>{deviceInfo.device}</p>
              <small>Browser: {deviceInfo.browser}</small>
            </div>
          </div>

          <div className="security-info">
            <Mic size={19} />

            <div>
              <strong>Microphone privacy</strong>
              <p>
                Microphone status:{" "}
                {micOn ? "Currently enabled" : "Currently muted"}
              </p>
              <small>
                Browser permission: {permissionStatus}. You can
                revoke microphone access in your browser's site
                settings.
              </small>
            </div>
          </div>

          <div className="security-info">
            <Info size={19} />

            <div>
              <strong>Your local data</strong>
              <p>Preferences are saved in this browser.</p>
              <small>
                Resetting preferences does not delete your account
                or server-side messages.
              </small>
            </div>
          </div>

          <div className="security-info">
            <Trash2 size={19} />

            <div>
              <strong>Reset preferences</strong>
              <p>
                Clear saved audio-device, volume, range and
                notification preferences.
              </p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={clearLocalPreferences}
            >
              Reset
            </button>
          </div>

          <div className="security-actions">
            <button
              type="button"
              className="danger-button"
              onClick={handleLogout}
            >
              <LogOut size={16} /> Sign out of this device
            </button>
          </div>

          <p className="settings-help-note">
            Signing out removes this device's stored login through
            the app's logout handler. Password changes, account
            deletion and remote session revocation require backend
            support and are not available here.
          </p>
        </section>
      </div>
    </div>
  );
}
