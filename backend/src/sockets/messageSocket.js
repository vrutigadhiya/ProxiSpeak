const jwt = require("jsonwebtoken");
const User = require("../models/User");

function registerMessageSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error("Authentication required"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const userId = decoded.id || decoded.userId || decoded._id || decoded.sub;
      if (!userId) return next(new Error("Invalid token"));

      const user = await User.findById(userId).select("_id");
      if (!user) return next(new Error("User not found"));

      socket.userId = String(user._id);
      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.join("workspace:group");

    socket.on("typing:start", ({ recipientId } = {}) => {
      if (recipientId) {
        io.to(`user:${recipientId}`).emit("typing:update", {
          userId: socket.userId,
          isTyping: true,
        });
      }
    });

    socket.on("typing:stop", ({ recipientId } = {}) => {
      if (recipientId) {
        io.to(`user:${recipientId}`).emit("typing:update", {
          userId: socket.userId,
          isTyping: false,
        });
      }
    });

    socket.on("group:typing:start", () => {
      socket.to("workspace:group").emit("group:typing:update", {
        userId: socket.userId,
        isTyping: true,
      });
    });

    socket.on("group:typing:stop", () => {
      socket.to("workspace:group").emit("group:typing:update", {
        userId: socket.userId,
        isTyping: false,
      });
    });
  });
}

module.exports = registerMessageSocket;
