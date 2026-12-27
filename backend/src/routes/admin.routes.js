const express = require("express");
const {
  loginAdmin,
  getAdminProfile,
  changeAdminEmail,
  changeAdminPassword,
  listActivityLogs,
} = require("../controllers/admin.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

// Admin sign-in (no public registration)
router.post("/login", loginAdmin);

// Protected admin profile, security settings & activity logs
router.get("/me", requireAdmin, getAdminProfile);
router.patch("/email", requireAdmin, changeAdminEmail);
router.patch("/password", requireAdmin, changeAdminPassword);
router.get("/activity", requireAdmin, listActivityLogs);

module.exports = router;
