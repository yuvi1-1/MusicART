const express = require("express");
const {
  createClub,
  getMyClubs,
  getClub,
  getInvite,
  joinClub,
  startRound,
  cancelRound,
  removeMember,
} = require("../controllers/clubController");
const { protect, maybeUser } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", protect, getMyClubs);
router.post("/", protect, createClub);
router.get("/join/:code", maybeUser, getInvite);
router.post("/join/:code", protect, joinClub);
router.get("/:id", protect, getClub);
router.post("/:id/rounds", protect, startRound);
router.delete("/:id/rounds/current", protect, cancelRound);
router.delete("/:id/members/:userId", protect, removeMember);

module.exports = router;
