const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String, required: true, trim: true, minlength: 2, maxlength: 60
  },
  email: {
    type: String, required: true, unique: true, lowercase: true, trim: true,
    match: /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/
  },
  avatarUrl: { type: String, default: "" },
  status: { type: String, enum: ["active", "away", "offline"], default: "offline" }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
