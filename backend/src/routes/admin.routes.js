const express = require("express");
const {
  loginAdmin,
  getAdminProfile,
  listActivityLogs,
} = require("../controllers/admin.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

// Admin sign-in (no public registration)
router.post("/login", loginAdmin);

// Protected admin profile & activity logs
router.get("/me", requireAdmin, getAdminProfile);
router.get("/activity", requireAdmin, listActivityLogs);

module.exports = router;
