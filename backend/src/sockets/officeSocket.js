function registerOfficeSocket(io) {
  const onlineUsers = new Map();

  io.on("connection", socket => {
    console.log("User connected:", socket.id);
    const user = {
      id: socket.id, name: `Guest ${socket.id.slice(0, 4)}`,
      x: 50, y: 50, micOn: false
    };

    onlineUsers.set(socket.id, user);
    socket.join("virtual-office");
    socket.emit("office-users", Array.from(onlineUsers.values()));
    socket.to("virtual-office").emit("user-joined", user);

    socket.on("move", position => {
      if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
      user.x = Math.max(0, Math.min(100, position.x));
      user.y = Math.max(0, Math.min(100, position.y));
      socket.to("virtual-office").emit("user-moved", {
        id: socket.id, x: user.x, y: user.y
      });
    });

    socket.on("mic-status", micOn => {
      user.micOn = Boolean(micOn);
      socket.to("virtual-office").emit("user-mic-status", {
        id: socket.id, micOn: user.micOn
      });
    });

    socket.on("disconnect", () => {
      onlineUsers.delete(socket.id);
      socket.to("virtual-office").emit("user-left", { id: socket.id });
      console.log("User disconnected:", socket.id);
    });
  });
}

module.exports = registerOfficeSocket;
