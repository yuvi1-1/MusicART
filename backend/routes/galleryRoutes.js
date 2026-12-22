const express = require("express");
const { getGallery, getGalleryPreview } = require("../controllers/galleryController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/:handle", maybeUser, getGallery);
router.get("/:handle/preview.png", imageLimit, getGalleryPreview);

module.exports = router;
