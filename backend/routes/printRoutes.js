const express = require("express");
const {
  createPrint,
  updatePrint,
  deletePrint,
  getPrint,
  getRecentPrints,
  getPrintPreview,
} = require("../controllers/printController");
const { protect, maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/", protect, createPrint);
router.get("/recent", maybeUser, getRecentPrints);
router.get("/:id", maybeUser, getPrint);
router.put("/:id", protect, updatePrint);
router.delete("/:id", protect, deletePrint);
router.get("/:id/preview.png", imageLimit, getPrintPreview);

module.exports = router;
