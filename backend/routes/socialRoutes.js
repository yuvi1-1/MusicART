const express = require("express");
const { deleteComment, reportComment, getActivity, getUnread, markSeen } = require("../controllers/socialController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.delete("/comments/:id", protect, deleteComment);
router.post("/comments/:id/report", protect, reportComment);
router.get("/activity", protect, getActivity);
router.get("/activity/unread", protect, getUnread);
router.post("/activity/seen", protect, markSeen);

module.exports = router;
