const express = require("express");
const {
  listExpenses,
  createExpense,
} = require("../controllers/expenses.controller");
const { requireAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAdmin);

router.get("/", listExpenses);
router.post("/", createExpense);

module.exports = router;
