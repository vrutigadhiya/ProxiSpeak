import {
  Bell,
  LockKeyhole,
  Palette,
  Volume2,
  UserRound,
  Check,
  Moon,
  Sun,
} from "lucide-react";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("proxispeak_user") || "{}"
      );
    } catch {
      return {};
    }
  });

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
      return {
        messages: true,
        teammates: true,
        updates: false,
      };
    }
  });

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("proxispeak_theme") === "dark"
  );

  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode
      ? "dark"
      : "light";

    localStorage.setItem(
      "proxispeak_theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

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
      "Profile saved locally. Server-side profile updates are not connected yet."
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

  const settings = [
    {
      icon: Bell,
      title: "Notifications",
      description: "Choose your notification preferences.",
    },
    {
      icon: Volume2,
      title: "Audio preferences",
      description:
        "Microphone and speaker controls will be configured here.",
    },
    {
      icon: Palette,
      title: "Appearance",
      description: "Choose the look of your workspace.",
    },
    {
      icon: LockKeyhole,
      title: "Privacy & security",
      description:
        "Manage account security and session settings.",
    },
  ];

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

        <p>Make your virtual workspace feel like yours.</p>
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
              setEditingProfile((current) => !current);
            }}
          >
            {editingProfile ? "Cancel" : "Edit profile"}
          </button>
        </article>

        {editingProfile && (
          <form
            className="settings-form"
            onSubmit={saveProfile}
          >
            <label>
              Display name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={80}
                placeholder="Your name"
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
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
            <p>Choose your notification preferences.</p>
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
              Real microphone and speaker configuration is not
              implemented yet.
            </p>
          </div>

          <span className="settings-coming-soon">
            Coming soon
          </span>
        </article>

        {/* Appearance */}
        <article className="setting-row">
          <div className="setting-icon">
            {darkMode ? (
              <Moon size={20} />
            ) : (
              <Sun size={20} />
            )}
          </div>

          <div className="setting-copy">
            <h3>Appearance</h3>
            <p>
              Current theme: {darkMode ? "Dark" : "Light"}.
            </p>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={() => setDarkMode((current) => !current)}
          >
            Switch to {darkMode ? "light" : "dark"} theme
          </button>
        </article>

        {/* Security */}
        <article className="setting-row">
          <div className="setting-icon">
            <LockKeyhole size={20} />
          </div>

          <div className="setting-copy">
            <h3>Privacy & security</h3>
            <p>
              Password changes and active-session management
              are not connected yet.
            </p>
          </div>

          <span className="settings-coming-soon">
            Coming soon
          </span>
        </article>
      </div>
    </div>
  );
}