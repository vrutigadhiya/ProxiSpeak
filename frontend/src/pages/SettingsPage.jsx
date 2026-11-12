import {
  Bell, LockKeyhole, Palette, Volume2, UserRound, Check,
  Moon, Sun, Mic, Headphones, ShieldCheck, LogOut, RefreshCw,
  Trash2, AudioLines,
} from "lucide-react";
import { useEffect, useState } from "react";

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
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("proxispeak_user") || "{}"); }
    catch { return {}; }
  });
  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("proxispeak_notifications") ||
        '{"messages":true,"teammates":true,"updates":false}');
    } catch { return { messages: true, teammates: true, updates: false }; }
  });
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("proxispeak_theme") === "dark"
  );
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem("proxispeak_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  function saveProfile(event) {
    event.preventDefault();
    const updatedUser = { ...user, name: name.trim(), email: email.trim() };
    localStorage.setItem("proxispeak_user", JSON.stringify(updatedUser));
    setUser(updatedUser);
    setEditingProfile(false);
    setNotice("Profile details saved on this device. This does not update your server account.");
  }

  function updateNotification(key) {
    setNotifications((current) => {
      const updated = { ...current, [key]: !current[key] };
      localStorage.setItem("proxispeak_notifications", JSON.stringify(updated));
      return updated;
    });
  }

  function clearLocalPreferences() {
    if (!window.confirm("Reset saved audio and notification preferences on this device?")) return;
    ["proxispeak_audio_input", "proxispeak_audio_output", "proxispeak_audio_volume",
      "proxispeak_audio_range", "proxispeak_notifications"].forEach((key) => localStorage.removeItem(key));
    setNotifications({ messages: true, teammates: true, updates: false });
    setNotice("Local audio and notification preferences were reset. Your account was not deleted.");
    onRefreshAudioDevices?.();
  }

  const tokenExists = Boolean(localStorage.getItem("proxispeak_token"));

  return (
    <div className="page-content secondary-page settings-page">
      <section className="page-intro">
        <div className="eyebrow"><span className="eyebrow-line" /> PREFERENCES</div>
        <h1>Settings & <span>preferences.</span></h1>
        <p>Manage your profile, notifications, audio devices and account privacy.</p>
      </section>

      {notice && <div className="settings-notice" role="status">
        <Check size={17} /><span>{notice}</span>
        <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button>
      </div>}

      <div className="settings-list">
        <article className="setting-row">
          <div className="setting-icon"><UserRound size={20} /></div>
          <div className="setting-copy"><h3>Profile</h3><p>Manage your name and workspace identity.</p></div>
          <button className="secondary-button" type="button" onClick={() => {
            setName(user.name || ""); setEmail(user.email || ""); setEditingProfile((v) => !v);
          }}>{editingProfile ? "Cancel" : "Edit profile"}</button>
        </article>
        {editingProfile && <form className="settings-form" onSubmit={saveProfile}>
          <label>Display name<input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} /></label>
          <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="primary-button" type="submit">Save profile</button>
        </form>}

        <article className="setting-row">
          <div className="setting-icon"><Bell size={20} /></div>
          <div className="setting-copy"><h3>Notifications</h3><p>Choose which workspace updates you want to receive.</p></div>
        </article>
        <div className="settings-options">
          {[
            { key: "messages", title: "Message notifications", description: "Notifications for new messages." },
            { key: "teammates", title: "Teammate activity", description: "Updates when teammates join the office." },
            { key: "updates", title: "Product updates", description: "Announcements and feature updates." },
          ].map((item) => <label className="settings-toggle" key={item.key}>
            <span><strong>{item.title}</strong><small>{item.description}</small></span>
            <input type="checkbox" checked={Boolean(notifications[item.key])}
              onChange={() => updateNotification(item.key)} />
          </label>)}
        </div>

        <article className="setting-row">
          <div className="setting-icon"><Volume2 size={20} /></div>
          <div className="setting-copy"><h3>Audio preferences</h3><p>Choose your microphone and speaker, test devices and adjust voice range.</p></div>
          <span className={`settings-state ${micOn ? "is-active" : ""}`}>{micOn ? "Microphone on" : "Microphone off"}</span>
        </article>
        <section className="settings-panel audio-settings-panel">
          <div className="settings-field">
            <label htmlFor="audio-input-device"><Mic size={16} /> Microphone input</label>
            <select id="audio-input-device" value={selectedInputDevice}
              onChange={(e) => onInputDeviceChange?.(e.target.value)}>
              <option value="">System default microphone</option>
              {audioDevices.inputs.map((device, index) =>
                <option key={device.deviceId || index} value={device.deviceId}>
                  {device.label || `Microphone ${index + 1}`}
                </option>)}
            </select>
            <small>On phones, choose the built-in microphone or connected headset.</small>
          </div>
          <div className="settings-field">
            <label htmlFor="audio-output-device"><Headphones size={16} /> Speaker output</label>
            <select id="audio-output-device" value={selectedOutputDevice}
              onChange={(e) => onOutputDeviceChange?.(e.target.value)}>
              <option value="">System default speaker</option>
              {audioDevices.outputs.map((device, index) =>
                <option key={device.deviceId || index} value={device.deviceId}>
                  {device.label || `Speaker ${index + 1}`}
                </option>)}
            </select>
            <small>Separate speaker selection depends on browser support. Mobile browsers may use the system audio route.</small>
          </div>
          <div className="settings-field">
            <label htmlFor="audio-volume">Speaker volume <strong>{Math.round(outputVolume * 100)}%</strong></label>
            <input id="audio-volume" type="range" min="0" max="1" step="0.05"
              value={outputVolume} onChange={(e) => onOutputVolumeChange?.(e.target.value)} />
          </div>
          <div className="settings-field">
            <label htmlFor="audio-range">Proximity voice range <strong>{audioRange}%</strong></label>
            <input id="audio-range" type="range" min="5" max="25" step="1"
              value={audioRange} onChange={(e) => onAudioRangeChange?.(Number(e.target.value))} />
            <small>Only teammates inside this range are connected to proximity voice.</small>
          </div>
          <div className="settings-actions">
            <button type="button" className="secondary-button" onClick={onRefreshAudioDevices}><RefreshCw size={15} /> Refresh devices</button>
            <button type="button" className="secondary-button" onClick={onTestMicrophone}><Mic size={15} /> Test microphone</button>
            <button type="button" className="primary-button" onClick={onTestSpeaker}><AudioLines size={15} /> Test speaker</button>
          </div>
          <p className="settings-device-message" role="status">{deviceMessage || audioStatus}</p>
          <p className="settings-help-note">For phone testing, keep this page open in the browser, tap Enable audio once, allow microphone access, and keep the two avatars within range. Use headphones to reduce echo.</p>
        </section>

        <article className="setting-row">
          <div className="setting-icon">{darkMode ? <Moon size={20} /> : <Sun size={20} />}</div>
          <div className="setting-copy"><h3>Appearance</h3><p>Current theme: {darkMode ? "Dark" : "Light"}.</p></div>
          <button className="secondary-button" type="button" onClick={() => setDarkMode((v) => !v)}>
            Switch to {darkMode ? "light" : "dark"} theme
          </button>
        </article>

        <article className="setting-row">
          <div className="setting-icon"><ShieldCheck size={20} /></div>
          <div className="setting-copy"><h3>Privacy & security</h3><p>Review this device's sign-in and locally stored preferences.</p></div>
          <span className={`settings-state ${tokenExists ? "is-active" : ""}`}>{tokenExists ? "Signed in" : "Signed out"}</span>
        </article>
        <section className="settings-panel security-panel">
          <div className="security-info">
            <ShieldCheck size={19} />
            <div><strong>Account session</strong><p>{user.email || "Signed-in workspace account"} · This browser/device</p>
              <small>Your sign-in token is stored in this browser's local storage. Signing out removes it from this device.</small></div>
          </div>
          <div className="security-info">
            <LockKeyhole size={19} />
            <div><strong>Microphone privacy</strong><p>{micOn ? "Your microphone is currently enabled." : "Your microphone is currently muted."}</p>
              <small>Use the microphone control in the voice dock to mute immediately. Browser permissions can also be revoked in site settings.</small></div>
          </div>
          <div className="security-info">
            <Trash2 size={19} />
            <div><strong>Local preferences</strong><p>Reset saved audio-device, volume, range and notification preferences.</p></div>
            <button type="button" className="secondary-button" onClick={clearLocalPreferences}>Reset preferences</button>
          </div>
          <div className="security-actions">
            <button type="button" className="danger-button" onClick={onLogout}><LogOut size={16} /> Sign out of this device</button>
          </div>
          <p className="settings-help-note">Password changes, account deletion and signing out other devices are not available in the current backend. This page does not claim to revoke server-side sessions.</p>
        </section>
      </div>
    </div>
  );
}
