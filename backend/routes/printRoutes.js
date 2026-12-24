const express = require("express");
const {
  createPrint,
  updatePrint,
  deletePrint,
  getPrint,
  getRecentPrints,
  getFollowedPrints,
  getPrintPreview,
} = require("../controllers/printController");
const { like, unlike, getComments, addComment } = require("../controllers/socialController");
const { protect, maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/", protect, createPrint);
router.get("/recent", maybeUser, getRecentPrints);
router.get("/following", protect, getFollowedPrints);
router.get("/:id", maybeUser, getPrint);
router.put("/:id", protect, updatePrint);
router.delete("/:id", protect, deletePrint);
router.put("/:id/like", protect, like);
router.delete("/:id/like", protect, unlike);
router.get("/:id/comments", maybeUser, getComments);
router.post("/:id/comments", protect, addComment);
router.get("/:id/preview.png", imageLimit, getPrintPreview);

module.exports = router;
