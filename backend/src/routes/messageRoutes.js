
const express = require("express");
const router = express.Router();

const messageAuth = require("../middleware/messageAuth");

const {
  getContacts,
  getConversation,
  sendMessage,
  getGroupMessages,
  sendGroupMessage,
  editGroupMessage,
  deleteGroupMessage,
} = require("../controllers/messageController");

router.use(messageAuth);

// Individual messages
router.get("/contacts", getContacts);
router.get("/conversation/:userId", getConversation);
router.post("/", sendMessage);

// Workspace group chat
router.get("/group", getGroupMessages);
router.post("/group", sendGroupMessage);
router.put("/group/:messageId", editGroupMessage);
router.delete("/group/:messageId", deleteGroupMessage);

module.exports = router;
