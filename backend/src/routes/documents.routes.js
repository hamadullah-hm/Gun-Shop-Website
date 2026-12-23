const express = require("express");
const {
  listDocuments,
  createDocument,
} = require("../controllers/documents.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAdmin);

router.get("/", listDocuments);
router.post("/", createDocument);

module.exports = router;
