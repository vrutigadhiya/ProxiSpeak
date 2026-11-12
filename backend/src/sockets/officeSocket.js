
function registerOfficeSocket(io) {
  const onlineUsers = new Map();

  io.on("connection", (socket) => {
    const displayName =
      typeof socket.handshake.auth?.name === "string"
        ? socket.handshake.auth.name.trim().slice(0, 60)
        : "";

    const user = {
      id: socket.id,
      name: displayName || `Guest ${socket.id.slice(0, 4)}`,
      role: "Workspace member",
      x: 48,
      y: 62,
      micOn: false,
    };

    console.log(`${user.name} connected:`, socket.id);

    onlineUsers.set(socket.id, user);
    socket.join("virtual-office");

    socket.emit("office-users", Array.from(onlineUsers.values()));
    socket.to("virtual-office").emit("user-joined", user);

    socket.on("move", (position) => {
      if (
        !position ||
        !Number.isFinite(position.x) ||
        !Number.isFinite(position.y)
      ) return;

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

    // Relay WebRTC offers.
    socket.on("voice:offer", ({ to, offer } = {}) => {
      if (typeof to !== "string" || !offer) return;

      const targetSocket = io.sockets.sockets.get(to);

      if (!targetSocket || !targetSocket.rooms.has("virtual-office")) {
        return;
      }

      io.to(to).emit("voice:offer", {
        from: socket.id,
        offer,
      });
    });

    // Relay WebRTC answers.
    socket.on("voice:answer", ({ to, answer } = {}) => {
      if (typeof to !== "string" || !answer) return;

      const targetSocket = io.sockets.sockets.get(to);

      if (!targetSocket || !targetSocket.rooms.has("virtual-office")) {
        return;
      }

      io.to(to).emit("voice:answer", {
        from: socket.id,
        answer,
      });
    });

    // Relay ICE candidates.
    socket.on("voice:ice", ({ to, candidate } = {}) => {
      if (typeof to !== "string" || !candidate) return;

      const targetSocket = io.sockets.sockets.get(to);

      if (!targetSocket || !targetSocket.rooms.has("virtual-office")) {
        return;
      }

      io.to(to).emit("voice:ice", {
        from: socket.id,
        candidate,
      });
    });

    socket.on("disconnect", () => {
      onlineUsers.delete(socket.id);

      socket.to("virtual-office").emit("user-left", {
        id: socket.id,
      });

      console.log(`${user.name} disconnected:`, socket.id);
    });
  });
}

module.exports = registerOfficeSocket;
