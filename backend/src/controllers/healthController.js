const mongoose = require("mongoose");

function getHealth(req, res) {
  res.status(200).json({
    message: "ProxiSpeak backend is running",
    status: "OK",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
  });
}

module.exports = { getHealth };
