import { io } from "socket.io-client";

const BACKEND_URL =
  import.meta.env.VITE_API_URL ||
  "https://proxispeak-backend-whzr.onrender.com";

const socket = io(BACKEND_URL, {
  autoConnect: false,
});

const API_URL = `${BACKEND_URL}/api/auth`;

export async function registerUser({ name, email, password }) {
  return sendRequest("/register", { name, email, password });
}

export async function loginUser({ email, password }) {
  return sendRequest("/login", { email, password });
}

async function sendRequest(endpoint, body) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Authentication failed.");
  }

  return data;
}

export default socket;