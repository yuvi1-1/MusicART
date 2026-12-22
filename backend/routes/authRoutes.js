const express = require("express");
const {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  changePassword,
  downloadData,
  closeAccount,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { authLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/register", authLimit, registerUser);
router.post("/login", authLimit, loginUser);
router.get("/me", protect, getCurrentUser);
router.patch("/me", protect, updateCurrentUser);
router.get("/me/data", protect, downloadData);
router.post("/me/password", authLimit, protect, changePassword);
router.post("/me/delete", authLimit, protect, closeAccount);

module.exports = router;
