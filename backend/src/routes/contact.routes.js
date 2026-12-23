const express = require("express");
const {
  submitContactMessage,
  listContactMessages,
  updateContactMessageStatus,
} = require("../controllers/contact.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

// Public contact form submission
router.post("/", submitContactMessage);

// Admin-only contact message management
router.get("/", requireAdmin, listContactMessages);
router.patch("/:id/status", requireAdmin, updateContactMessageStatus);

module.exports = router;
