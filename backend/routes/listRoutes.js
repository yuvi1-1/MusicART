const express = require("express");
const {
  createList, getList, updateList, deleteList, addAlbum, removeAlbum, getMyLists, getRecentLists, getListPreview,
} = require("../controllers/listController");
const { protect, maybeUser } = require("../middleware/authMiddleware");
const { imageLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/", protect, createList);
router.get("/mine", protect, getMyLists);
router.get("/recent", maybeUser, getRecentLists);
router.get("/:id", maybeUser, getList);
router.patch("/:id", protect, updateList);
router.delete("/:id", protect, deleteList);
router.put("/:id/albums/:albumId", protect, addAlbum);
router.delete("/:id/albums/:albumId", protect, removeAlbum);
router.get("/:id/preview.png", imageLimit, getListPreview);

module.exports = router;
