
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

    socket.emit(
      "office-users",
      Array.from(onlineUsers.values())
    );

    socket.to("virtual-office").emit("user-joined", user);

    // Synchronize user movement.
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

    // Synchronize microphone status.
    socket.on("mic-status", (micOn) => {
      user.micOn = Boolean(micOn);

      socket.to("virtual-office").emit("user-mic-status", {
        id: socket.id,
        micOn: user.micOn,
      });
    });

    // Check that the target is connected to the virtual office.
    const getValidTarget = (targetId) => {
      if (
        typeof targetId !== "string" ||
        !socket.rooms.has("virtual-office")
      ) {
        return null;
      }

      const targetSocket = io.sockets.sockets.get(targetId);

      if (
        !targetSocket ||
        !targetSocket.rooms.has("virtual-office")
      ) {
        return null;
      }

      return targetSocket;
    };

    // Relay WebRTC offers.
    socket.on("voice:offer", ({ to, offer } = {}) => {
      if (!offer || offer.type !== "offer") return;

      const targetSocket = getValidTarget(to);

      if (!targetSocket) return;

      targetSocket.emit("voice:offer", {
        from: socket.id,
        offer,
      });
    });

    // Relay WebRTC answers.
    socket.on("voice:answer", ({ to, answer } = {}) => {
      if (!answer || answer.type !== "answer") return;

      const targetSocket = getValidTarget(to);

      if (!targetSocket) return;

      targetSocket.emit("voice:answer", {
        from: socket.id,
        answer,
      });
    });

    // Relay ICE candidates.
    socket.on("voice:ice", ({ to, candidate } = {}) => {
      if (!candidate) return;

      const targetSocket = getValidTarget(to);

      if (!targetSocket) return;

      targetSocket.emit("voice:ice", {
        from: socket.id,
        candidate,
      });
    });

    // Remove disconnected users.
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
