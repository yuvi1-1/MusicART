const express = require("express");
const {
  follow,
  unfollow,
  getFollowers,
  getFollowing,
  searchPeople,
  suggestPeople,
} = require("../controllers/peopleController");
const { blockPerson, unblockPerson, getBlocked } = require("../controllers/socialController");
const { protect, maybeUser } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", maybeUser, searchPeople);
router.get("/suggested", protect, suggestPeople);
router.get("/blocked", protect, getBlocked);
router.put("/:handle/block", protect, blockPerson);
router.delete("/:handle/block", protect, unblockPerson);
router.get("/:handle/followers", maybeUser, getFollowers);
router.get("/:handle/following", maybeUser, getFollowing);
router.put("/:handle/follow", protect, follow);
router.delete("/:handle/follow", protect, unfollow);

module.exports = router;
