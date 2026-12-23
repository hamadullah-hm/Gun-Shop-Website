const express = require("express");
const {
  listRecords,
  createRecord,
  updateRecord,
} = require("../controllers/records.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAdmin);

router.get("/", listRecords);
router.post("/", createRecord);
router.patch("/:id", updateRecord);

module.exports = router;
