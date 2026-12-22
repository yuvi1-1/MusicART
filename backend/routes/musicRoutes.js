const express = require("express");
const {
  searchAlbums,
  getAlbum,
  getAlbumPrints,
  getAlbumPreview,
} = require("../controllers/musicController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/search", searchAlbums);
router.get("/albums/:id", getAlbum);
router.get("/albums/:id/prints", maybeUser, getAlbumPrints);
router.get("/albums/:id/preview.png", imageLimit, getAlbumPreview);

module.exports = router;
