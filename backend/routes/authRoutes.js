const express = require("express");
const {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { authLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/register", authLimit, registerUser);
router.post("/login", authLimit, loginUser);
router.get("/me", protect, getCurrentUser);
router.patch("/me", protect, updateCurrentUser);

module.exports = router;
