const mongoose = require("mongoose");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");

function ensureDatabase() {
  if (mongoose.connection.readyState !== 1) {
    const error = new Error("MongoDB is not connected");
    error.statusCode = 503;
    throw error;
  }
}

// Return only fields safe to expose to authenticated workspace members.
function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const getUsers = asyncHandler(async (req, res) => {
  ensureDatabase();
  const users = await User.find().sort({ createdAt: -1 });
  return res.status(200).json({
    count: users.length,
    users: users.map(safeUser),
  });
});

const getUserById = asyncHandler(async (req, res) => {
  ensureDatabase();

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.status(200).json({ user: safeUser(user) });
});

const updateUser = asyncHandler(async (req, res) => {
  ensureDatabase();

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  // Users may edit only their own profile.
  if (req.params.id !== String(req.userId)) {
    return res.status(403).json({ message: "You can only update your own profile." });
  }

  const allowedFields = ["name", "email", "avatarUrl", "status"];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (typeof updates.name === "string") {
    updates.name = updates.name.trim();
  }
  if (typeof updates.email === "string") {
    updates.email = updates.email.trim().toLowerCase();
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "No valid profile fields were provided." });
  }

  const user = await User.findByIdAndUpdate(req.userId, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.status(200).json({
    message: "User updated successfully",
    user: safeUser(user),
  });
});

const deleteUser = asyncHandler(async (req, res) => {
  ensureDatabase();

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  // Users may delete only their own account.
  if (req.params.id !== String(req.userId)) {
    return res.status(403).json({ message: "You can only delete your own account." });
  }

  const user = await User.findByIdAndDelete(req.userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.status(200).json({ message: "Account deleted successfully" });
});

module.exports = { getUsers, getUserById, updateUser, deleteUser };
