const express = require("express");
const router = express.Router();

const messageAuth = require("../middleware/messageAuth");
const {
  getContacts,
  getConversation,
  sendMessage,
} = require("../controllers/messageController");

router.use(messageAuth);

router.get("/contacts", getContacts);
router.get("/conversation/:userId", getConversation);
router.post("/", sendMessage);

module.exports = router;
