const express = require("express");
const {
  searchAlbums,
  getAlbum,
  getAlbumPrints,
  getAlbumPreview,
  getAlbumStory,
  getArtist,
  getArtistStory,
  getFeatured,
} = require("../controllers/musicController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/search", searchAlbums);
router.get("/albums/:id", getAlbum);
router.get("/albums/:id/prints", maybeUser, getAlbumPrints);
router.get("/albums/:id/story", getAlbumStory);
router.get("/artists/:id", getArtist);
router.get("/artists/:id/story", getArtistStory);
router.get("/featured", getFeatured);
router.get("/albums/:id/preview.png", imageLimit, getAlbumPreview);

module.exports = router;
