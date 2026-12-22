const express = require("express");
const { getDuet, getDuetPreview } = require("../controllers/duetController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/:left/:right", maybeUser, getDuet);
router.get("/:left/:right/preview.png", imageLimit, getDuetPreview);

module.exports = router;
