
const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");

const {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/userController");

const router = express.Router();

// Require a valid JWT for every user endpoint.
router.use(authenticateToken);

router.get("/", getUsers);
router.get("/:id", getUserById);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);

// Registration is handled by /api/auth/register.
module.exports = router;
