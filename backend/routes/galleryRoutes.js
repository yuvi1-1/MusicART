const express = require("express");
const { getGallery, getGalleryPreview, getYear, getYearPreview } = require("../controllers/galleryController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/:handle", maybeUser, getGallery);
router.get("/:handle/preview.png", imageLimit, getGalleryPreview);
router.get("/:handle/years/:year", maybeUser, getYear);
router.get("/:handle/years/:year/preview.png", imageLimit, getYearPreview);

module.exports = router;
