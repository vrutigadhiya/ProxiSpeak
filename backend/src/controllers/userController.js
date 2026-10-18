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

const getUsers = asyncHandler(async (req, res) => {
  ensureDatabase();
  const users = await User.find().sort({ createdAt: -1 });
  res.status(200).json({ count: users.length, users });
});

const createUser = asyncHandler(async (req, res) => {
  ensureDatabase();
  const { name, email, avatarUrl } = req.body;

  if (typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Name and email are required" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) return res.status(409).json({ message: "Email already exists" });

  const user = await User.create({
    name: name.trim(), email: normalizedEmail, avatarUrl: avatarUrl || ""
  });
  return res.status(201).json({ message: "User created successfully", user });
});

const getUserById = asyncHandler(async (req, res) => {
  ensureDatabase();
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.status(200).json({ user });
});

const updateUser = asyncHandler(async (req, res) => {
  ensureDatabase();
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const allowedFields = ["name", "email", "avatarUrl", "status"];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  if (updates.email) updates.email = String(updates.email).trim().toLowerCase();

  const user = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true, runValidators: true
  });
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.status(200).json({ message: "User updated successfully", user });
});

const deleteUser = asyncHandler(async (req, res) => {
  ensureDatabase();
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.status(200).json({ message: "User deleted successfully" });
});

module.exports = { getUsers, createUser, getUserById, updateUser, deleteUser };
