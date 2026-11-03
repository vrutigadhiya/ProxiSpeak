import { useEffect, useMemo, useRef, useState } from "react";
import socket from "../services/socket";
import { Search, Send, MessageCircle, Circle, ArrowLeft } from "lucide-react";
import "./MessagesPage.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function getId(value) {
  return String(value?._id || value?.id || value || "");
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "?";
}

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MessagesPage() {
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("proxispeak_user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const token = localStorage.getItem("proxispeak_token");
  const currentUserId = getId(currentUser);
  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  useEffect(() => {
    if (!token) {
      setError("Please sign in again to use messages.");
      setLoadingContacts(false);
      return;
    }

    let active = true;

    async function loadContacts() {
      try {
        const response = await fetch(`${API_URL}/api/messages/contacts`, {
          headers: authHeaders,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load teammates.");
        if (active) setContacts(data.contacts || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingContacts(false);
      }
    }

    loadContacts();

    socketRef.current = socket;

const handleNewMessage = (message) => {
  // Keep your existing message:new handling logic here.
};

const handleTypingUpdate = (data) => {
  // Keep your existing typing:update handling logic here.
};

socket.on("message:new", handleNewMessage);
socket.on("typing:update", handleTypingUpdate);

return () => {
  socket.off("message:new", handleNewMessage);
  socket.off("typing:update", handleTypingUpdate);
  socketRef.current = null;
};

    socketRef.current = socket;

    socket.on("connect_error", (err) => {
      setError(`Live messaging connection failed: ${err.message}`);
    });

    socket.on("message:new", (message) => {
      const senderId = getId(message.sender);
      const recipientId = getId(message.recipient);
      const selectedId = getId(selected);

      if (
        selectedId &&
        ((senderId === selectedId && recipientId === currentUserId) ||
          (senderId === currentUserId && recipientId === selectedId))
      ) {
        setMessages((current) => {
          if (current.some((item) => getId(item) === getId(message))) return current;
          return [...current, message];
        });
      }
    });

    socket.on("typing:update", ({ userId, isTyping }) => {
      if (getId(selected) === String(userId)) setTyping(Boolean(isTyping));
    });

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
    // Socket lifetime is tied to the signed-in account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, currentUserId]);

  useEffect(() => {
    if (!selected || !token) {
      setMessages([]);
      return;
    }

    let active = true;
    setLoadingMessages(true);
    setError("");

    fetch(`${API_URL}/api/messages/conversation/${getId(selected)}`, {
      headers: authHeaders,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load conversation.");
        return data;
      })
      .then((data) => {
        if (active) setMessages(data.messages || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const filteredContacts = contacts.filter((contact) =>
    `${contact.name || ""} ${contact.email || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function handleDraftChange(event) {
    const value = event.target.value;
    setDraft(value);

    if (!selected || !socketRef.current) return;

    socketRef.current.emit("typing:start", { recipientId: getId(selected) });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit("typing:stop", { recipientId: getId(selected) });
    }, 900);
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected) return;

    setDraft("");
    socketRef.current?.emit("typing:stop", { recipientId: getId(selected) });

    try {
      const response = await fetch(`${API_URL}/api/messages`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ recipientId: getId(selected), text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Message could not be sent.");
      setMessages((current) => [...current, data.message]);
      setError("");
    } catch (err) {
      setDraft(text);
      setError(err.message);
    }
  }

  return (
    <main className="messages-page">
      <header className="messages-heading">
        <div>
          <span className="messages-eyebrow">WORKSPACE</span>
          <h1>Messages<span>.</span></h1>
          <p>Have a conversation with your teammates.</p>
        </div>
      </header>

      {error && <div className="messages-error" role="alert">{error}</div>}

      <section className={`messages-layout ${selected ? "has-selection" : ""}`}>
        <aside className="messages-contacts">
          <div className="messages-panel-title">
            <div>
              <h2>Conversations</h2>
              <span>{contacts.length} teammates</span>
            </div>
            <MessageCircle size={20} />
          </div>

          <label className="messages-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search teammates..."
              aria-label="Search teammates"
            />
          </label>

          <div className="messages-contact-list">
            {loadingContacts ? (
              <p className="messages-empty">Loading teammates...</p>
            ) : filteredContacts.length === 0 ? (
              <p className="messages-empty">No teammates found.</p>
            ) : (
              filteredContacts.map((contact) => (
                <button
                  type="button"
                  key={getId(contact)}
                  className={`messages-contact ${getId(selected) === getId(contact) ? "active" : ""}`}
                  onClick={() => {
                    setSelected(contact);
                    setTyping(false);
                  }}
                >
                  <span className="messages-avatar">
                    {contact.avatarUrl ? (
                      <img src={contact.avatarUrl} alt="" />
                    ) : (
                      getInitials(contact.name)
                    )}
                    <i className={contact.status === "active" ? "online" : ""} />
                  </span>
                  <span className="messages-contact-copy">
                    <strong>{contact.name || "Workspace member"}</strong>
                    <small>{contact.email || "ProxiSpeak teammate"}</small>
                  </span>
                  <Circle size={8} className={contact.status === "active" ? "contact-online" : "contact-offline"} />
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="messages-chat">
          {selected ? (
            <>
              <div className="messages-chat-header">
                <button
                  type="button"
                  className="messages-back"
                  onClick={() => setSelected(null)}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={19} />
                </button>
                <span className="messages-avatar large">
                  {selected.avatarUrl ? <img src={selected.avatarUrl} alt="" /> : getInitials(selected.name)}
                  <i className={selected.status === "active" ? "online" : ""} />
                </span>
                <div>
                  <h2>{selected.name || "Workspace member"}</h2>
                  <p>{selected.status === "active" ? "Active now" : "Workspace teammate"}</p>
                </div>
              </div>

              <div className="messages-thread">
                {loadingMessages ? (
                  <p className="messages-empty">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="messages-welcome">
                    <span><MessageCircle size={25} /></span>
                    <h3>Start a conversation</h3>
                    <p>Send a message to {selected.name || "your teammate"}.</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const mine = getId(message.sender) === currentUserId;
                    return (
                      <div className={`message-line ${mine ? "mine" : "theirs"}`} key={getId(message) || `${message.createdAt}-${message.text}`}>
                        {!mine && <span className="message-mini-avatar">{getInitials(message.sender?.name)}</span>}
                        <div className="message-bubble-wrap">
                          <div className="message-bubble">{message.text}</div>
                          <time>{formatTime(message.createdAt)}</time>
                        </div>
                      </div>
                    );
                  })
                )}
                {typing && <div className="messages-typing">{selected.name} is typing…</div>}
                <div ref={bottomRef} />
              </div>

              <form className="messages-composer" onSubmit={handleSend}>
                <input
                  value={draft}
                  onChange={handleDraftChange}
                  placeholder={`Message ${selected.name || "teammate"}...`}
                  maxLength={5000}
                  aria-label="Write a message"
                />
                <button type="submit" disabled={!draft.trim()} aria-label="Send message">
                  <Send size={18} />
                </button>
              </form>
            </>
          ) : (
            <div className="messages-placeholder">
              <span><MessageCircle size={32} /></span>
              <h2>Your conversations, all in one place.</h2>
              <p>Select a teammate from the list to start messaging.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
