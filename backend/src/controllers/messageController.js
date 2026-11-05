const mongoose = require("mongoose");
const Message = require("../models/Message");
const User = require("../models/User");

exports.getContacts = async (req, res, next) => {
  try {
    const contacts = await User.find({ _id: { $ne: req.user._id } })
      .select("_id name email avatarUrl status")
      .sort({ name: 1 });

    res.json({ contacts });
  } catch (error) {
    next(error);
  }
};

exports.getConversation = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    const otherUser = await User.findById(userId).select("_id");
    if (!otherUser) {
      return res.status(404).json({ message: "User was not found." });
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

    const messages = await Message.find({
      $and: [
        { $or: [{ type: "direct" }, { type: { $exists: false } }] },
        {
          $or: [
            { sender: req.user._id, recipient: userId },
            { sender: userId, recipient: req.user._id },
          ],
        },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("sender", "_id name email avatarUrl")
      .populate("recipient", "_id name email avatarUrl");

    res.json({ messages: messages.reverse() });
  } catch (error) {
    next(error);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const recipientId = req.body.recipientId;
    const text = String(req.body.text || "").trim();

    if (!mongoose.isValidObjectId(recipientId)) {
      return res.status(400).json({ message: "A valid recipient is required." });
    }
    if (!text) return res.status(400).json({ message: "Message cannot be empty." });
    if (text.length > 5000) {
      return res.status(400).json({ message: "Message is too long (maximum 5000 characters)." });
    }
    if (String(req.user._id) === String(recipientId)) {
      return res.status(400).json({ message: "You cannot message yourself." });
    }

    const recipient = await User.findById(recipientId).select("_id");
    if (!recipient) return res.status(404).json({ message: "Recipient was not found." });

    const message = await Message.create({
      type: "direct",
      sender: req.user._id,
      recipient: recipientId,
      text,
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "_id name email avatarUrl")
      .populate("recipient", "_id name email avatarUrl");

    const io = req.app.get("io");
    if (io) io.to(`user:${recipientId}`).emit("message:new", populatedMessage);

    res.status(201).json({ message: populatedMessage });
  } catch (error) {
    next(error);
  }
};

// The workspace has one shared group conversation for all registered members.
exports.getGroupMessages = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
    const messages = await Message.find({
      type: "group",
      groupKey: "workspace",
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("sender", "_id name email avatarUrl")
      .lean();

    res.json({ messages: messages.reverse() });
  } catch (error) {
    next(error);
  }
};

exports.sendGroupMessage = async (req, res, next) => {
  try {
    const text = String(req.body.text || "").trim();
    if (!text) return res.status(400).json({ message: "Message cannot be empty." });
    if (text.length > 5000) {
      return res.status(400).json({ message: "Message is too long (maximum 5000 characters)." });
    }

    const message = await Message.create({
      type: "group",
      sender: req.user._id,
      groupKey: "workspace",
      text,
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "_id name email avatarUrl");

    const io = req.app.get("io");
    if (io) io.to("workspace:group").emit("group:message:new", populatedMessage);

    res.status(201).json({ message: populatedMessage });
  } catch (error) {
    next(error);
  }
};


// Edit a workspace group message. Only its original sender can edit it.
exports.editGroupMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const text = String(req.body.text || "").trim();

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({ message: "Invalid message ID." });
    }
    if (!text) {
      return res.status(400).json({ message: "Message cannot be empty." });
    }
    if (text.length > 5000) {
      return res.status(400).json({ message: "Message is too long (maximum 5000 characters)." });
    }

    const message = await Message.findOneAndUpdate(
      {
        _id: messageId,
        type: "group",
        groupKey: "workspace",
        sender: req.user._id,
      },
      {
        $set: { text, isEdited: true, editedAt: new Date() },
      },
      { new: true, runValidators: true }
    ).populate("sender", "_id name email avatarUrl");

    if (!message) {
      return res.status(404).json({
        message: "Message was not found or you do not have permission to edit it.",
      });
    }

    const io = req.app.get("io");
    if (io) io.to("workspace:group").emit("group:message:updated", message);

    res.json({ message });
  } catch (error) {
    next(error);
  }
};

// Delete a workspace group message. Only its original sender can delete it.
exports.deleteGroupMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({ message: "Invalid message ID." });
    }

    const message = await Message.findOneAndDelete({
      _id: messageId,
      type: "group",
      groupKey: "workspace",
      sender: req.user._id,
    });

    if (!message) {
      return res.status(404).json({
        message: "Message was not found or you do not have permission to delete it.",
      });
    }

    const io = req.app.get("io");
    if (io) {
      io.to("workspace:group").emit("group:message:deleted", {
        messageId: String(message._id),
      });
    }

    res.json({ message: "Message deleted successfully.", messageId: String(message._id) });
  } catch (error) {
    next(error);
  }
};
