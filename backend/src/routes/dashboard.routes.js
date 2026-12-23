const express = require("express");
const {
  getOverview,
  getReports,
} = require("../controllers/dashboard.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAdmin);

router.get("/overview", getOverview);
router.get("/reports", getReports);

module.exports = router;
