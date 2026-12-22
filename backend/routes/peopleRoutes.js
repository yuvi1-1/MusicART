const express = require("express");
const {
  follow,
  unfollow,
  getFollowers,
  getFollowing,
  searchPeople,
  suggestPeople,
} = require("../controllers/peopleController");
const { protect, maybeUser } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", maybeUser, searchPeople);
router.get("/suggested", protect, suggestPeople);
router.get("/:handle/followers", maybeUser, getFollowers);
router.get("/:handle/following", maybeUser, getFollowing);
router.put("/:handle/follow", protect, follow);
router.delete("/:handle/follow", protect, unfollow);

module.exports = router;
