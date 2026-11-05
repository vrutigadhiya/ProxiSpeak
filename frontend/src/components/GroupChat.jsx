import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Send, Trash2, Users, X } from "lucide-react";
import socket from "../services/socket";
import "./GroupChat.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://proxispeak-backend-whzr.onrender.com";

const getId = (value) => String(value?._id || value?.id || value || "");
const getInitials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "").join("") || "?";
const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function GroupChat({ compact = false }) {
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("proxispeak_user") || "{}");
    } catch {
      return {};
    }
  })();

  const currentUserId = getId(currentUser);
  const token = localStorage.getItem("proxispeak_token");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const bottomRef = useRef(null);
  const timerRef = useRef(null);

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  useEffect(() => {
    if (!token) {
      setError("Please sign in again to use group chat.");
      setLoading(false);
      return;
    }

    let active = true;

    const loadMessages = async () => {
      try {
        const response = await fetch(`${API_URL}/api/messages/group`, { headers });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load group messages.");
        if (active) setMessages(data.messages || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    const onGroupMessage = (message) => {
      setMessages((current) =>
        current.some((item) => getId(item) === getId(message))
          ? current
          : [...current, message]
      );
    };

    const onGroupMessageUpdated = (updatedMessage) => {
      setMessages((current) =>
        current.map((item) =>
          getId(item) === getId(updatedMessage) ? updatedMessage : item
        )
      );
    };

    const onGroupMessageDeleted = ({ messageId } = {}) => {
      setMessages((current) =>
        current.filter((item) => getId(item) !== String(messageId))
      );
      if (getId(editingId) === String(messageId)) {
        setEditingId("");
        setEditDraft("");
      }
    };

    loadMessages();
    socket.on("group:message:new", onGroupMessage);
    socket.on("group:message:updated", onGroupMessageUpdated);
    socket.on("group:message:deleted", onGroupMessageDeleted);

    return () => {
      active = false;
      socket.off("group:message:new", onGroupMessage);
      socket.off("group:message:updated", onGroupMessageUpdated);
      socket.off("group:message:deleted", onGroupMessageDeleted);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleDraftChange(event) {
    setDraft(event.target.value);
    if (socket.connected) {
      socket.emit("group:typing:start");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => socket.emit("group:typing:stop"), 900);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/messages/group`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not send group message.");

      setMessages((current) =>
        current.some((item) => getId(item) === getId(data.message))
          ? current
          : [...current, data.message]
      );
      setDraft("");
      socket.emit("group:typing:stop");
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function startEditing(message) {
    setError("");
    setEditingId(getId(message));
    setEditDraft(message.text || "");
  }

  function cancelEditing() {
    setEditingId("");
    setEditDraft("");
  }

  async function handleEdit(event, messageId) {
    event.preventDefault();
    const text = editDraft.trim();
    if (!text || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/messages/group/${messageId}`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({ text }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not edit message.");

      setMessages((current) =>
        current.map((item) =>
          getId(item) === messageId ? data.message : item
        )
      );
      cancelEditing();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(messageId) {
    const confirmed = window.confirm("Are you sure you want to delete this message?");
    if (!confirmed || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/messages/group/${messageId}`,
        { method: "DELETE", headers }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete message.");

      setMessages((current) =>
        current.filter((item) => getId(item) !== messageId)
      );
      if (editingId === messageId) cancelEditing();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <section className={`workspace-group-chat ${compact ? "compact" : "full"}`}>
      <header className="group-chat-heading">
        <span className="group-chat-icon"><Users size={19} /></span>
        <div>
          <h2>Workspace Group</h2>
          <p>Everyone in your ProxiSpeak workspace</p>
        </div>
      </header>

      {error && <p className="group-chat-error" role="alert">{error}</p>}

      <div className="group-chat-messages">
        {loading ? (
          <p className="group-chat-empty">Loading group messages...</p>
        ) : messages.length === 0 ? (
          <div className="group-chat-empty-state">
            <Users size={25} />
            <strong>Start the group conversation</strong>
            <span>Send the first message to your workspace.</span>
          </div>
        ) : (
          messages.map((message) => {
            const messageId = getId(message);
            const mine = getId(message.sender) === currentUserId;
            const senderName = message.sender?.name || "Workspace member";
            const isEditing = editingId === messageId;

            return (
              <article
                className={`group-message ${mine ? "mine" : "theirs"}`}
                key={messageId}
              >
                {!mine && (
                  <span className="group-message-avatar">
                    {getInitials(senderName)}
                  </span>
                )}

                <div className="group-message-content">
                  {!mine && <strong>{senderName}</strong>}

                  {isEditing ? (
                    <form
                      className="group-message-edit-form"
                      onSubmit={(event) => handleEdit(event, messageId)}
                    >
                      <textarea
                        value={editDraft}
                        onChange={(event) => setEditDraft(event.target.value)}
                        maxLength={5000}
                        autoFocus
                        aria-label="Edit your message"
                      />
                      <div className="group-message-edit-actions">
                        <button
                          type="submit"
                          disabled={!editDraft.trim() || actionLoading}
                          aria-label="Save edited message"
                          title="Save"
                        >
                          <Check size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={actionLoading}
                          aria-label="Cancel editing"
                          title="Cancel"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="group-message-bubble">{message.text}</div>
                  )}

                  <div className="group-message-meta">
                    <time>{formatTime(message.updatedAt || message.createdAt)}</time>
                    {message.isEdited && <span className="group-message-edited">Edited</span>}
                  </div>

                  {mine && !isEditing && (
                    <div className="group-message-actions">
                      <button
                        type="button"
                        onClick={() => startEditing(message)}
                        aria-label="Edit message"
                        title="Edit message"
                      >
                        <Pencil size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(messageId)}
                        disabled={actionLoading}
                        aria-label="Delete message"
                        title="Delete message"
                      >
                        <Trash2 size={13} />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form className="group-chat-composer" onSubmit={handleSend}>
        <input
          value={draft}
          onChange={handleDraftChange}
          placeholder="Message everyone..."
          maxLength={5000}
          aria-label="Write a group message"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label="Send group message"
        >
          <Send size={17} />
        </button>
      </form>
    </section>
  );
}
