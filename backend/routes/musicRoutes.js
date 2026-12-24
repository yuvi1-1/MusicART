const express = require("express");
const {
  searchAlbums,
  getAlbum,
  getAlbumPrints,
  getAlbumPreview,
  getAlbumStory,
  getAlbumYoutube,
  getArtist,
  getArtistStory,
  getFeatured,
  getSampleFour,
} = require("../controllers/musicController");
const { getListsWithAlbum } = require("../controllers/listController");
const { maybeUser } = require("../middleware/authMiddleware");
const { imageLimit, youtubeLimit } = require("../middleware/limits");

const router = express.Router();

router.get("/search", searchAlbums);
router.get("/albums/:id", getAlbum);
router.get("/albums/:id/prints", maybeUser, getAlbumPrints);
router.get("/albums/:id/story", getAlbumStory);
router.get("/albums/:id/youtube", youtubeLimit, getAlbumYoutube);
router.get("/artists/:id", getArtist);
router.get("/artists/:id/story", getArtistStory);
router.get("/albums/:id/lists", maybeUser, getListsWithAlbum);
router.get("/featured", getFeatured);
router.get("/featured/four.png", imageLimit, getSampleFour);
router.get("/albums/:id/preview.png", imageLimit, getAlbumPreview);

module.exports = router;
