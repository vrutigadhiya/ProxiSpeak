
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: "http://localhost:5173",
  })
);

app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 5000;
const users = new Map();

app.get("/", (req, res) => {
  res.send("ProxiSpeak backend is running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    message: "ProxiSpeak backend is running",
    status: "OK",
  });
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  const user = {
    id: socket.id,
    name: `Guest ${socket.id.slice(0, 4)}`,
    x: 50,
    y: 50,
    micOn: false,
  };

  users.set(socket.id, user);
  socket.join("virtual-office");

  socket.emit("office-users", Array.from(users.values()));

  socket.to("virtual-office").emit("user-joined", user);

  socket.on("move", (position) => {
    if (
      !position ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y)
    ) {
      return;
    }

    user.x = Math.max(0, Math.min(100, position.x));
    user.y = Math.max(0, Math.min(100, position.y));

    socket.to("virtual-office").emit("user-moved", {
      id: socket.id,
      x: user.x,
      y: user.y,
    });
  });

  socket.on("mic-status", (micOn) => {
    user.micOn = Boolean(micOn);

    socket.to("virtual-office").emit("user-mic-status", {
      id: socket.id,
      micOn: user.micOn,
    });
  });

  socket.on("disconnect", () => {
    users.delete(socket.id);

    socket.to("virtual-office").emit("user-left", socket.id);

    console.log("User disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`ProxiSpeak backend running on port ${PORT}`);
});
