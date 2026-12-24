const express = require("express");
const {
  getSignInOptions,
  signInWithGoogle,
  connectGoogle,
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  getFour,
  updateFour,
  changePassword,
  downloadData,
  closeAccount,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { authLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/register", authLimit, registerUser);
router.post("/login", authLimit, loginUser);
router.get("/options", getSignInOptions);
router.post("/google", authLimit, signInWithGoogle);
router.get("/me", protect, getCurrentUser);
router.patch("/me", protect, updateCurrentUser);
router.get("/me/four", protect, getFour);
router.put("/me/four", protect, updateFour);
router.get("/me/data", protect, downloadData);
router.post("/me/password", authLimit, protect, changePassword);
router.post("/me/google", authLimit, protect, connectGoogle);
router.post("/me/delete", authLimit, protect, closeAccount);

module.exports = router;
