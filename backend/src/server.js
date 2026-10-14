
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ message: "ProxiSpeak backend is running" });
});

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // Join the shared virtual office
  socket.join("virtual-office");

  // Tell the other users when someone joins
  socket.to("virtual-office").emit("user-joined", {
    id: socket.id,
    x: 50,
    y: 50,
  });

  // Receive and broadcast avatar position updates
  socket.on("move", (position) => {
    if (
      !position ||
      typeof position.x !== "number" ||
      typeof position.y !== "number" ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y)
    ) {
      return;
    }

    const safePosition = {
      x: Math.max(0, Math.min(100, position.x)),
      y: Math.max(0, Math.min(100, position.y)),
    };

    socket.to("virtual-office").emit("user-moved", {
      id: socket.id,
      ...safePosition,
    });
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);

    io.to("virtual-office").emit("user-left", {
      id: socket.id,
    });
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
