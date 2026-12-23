const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");
const { sanitizeText } = require("../utils/validators");
const { logAdminActivity } = require("../services/activity.service");

const listExpenses = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("expenses")
      .select("*")
      .order("expense_date", { ascending: false });

    if (error) {
      return sendError(res, 500, "Failed to load expenses");
    }

    return sendSuccess(res, 200, "Expenses loaded", data || []);
  } catch (err) {
    return next(err);
  }
};

const createExpense = async (req, res, next) => {
  try {
    const category = sanitizeText(req.body?.category, 80);
    const expenseDate = sanitizeText(req.body?.expenseDate, 20);
    const description = sanitizeText(req.body?.description, 300);
    const amount = Number(req.body?.amount);

    if (
      !category ||
      !expenseDate ||
      !description ||
      Number.isNaN(amount) ||
      amount < 0
    ) {
      return sendError(
        res,
        400,
        "Valid category, date, description, and non-negative amount are required."
      );
    }

    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("expenses")
      .insert({
        category,
        expense_date: expenseDate,
        description,
        amount,
        created_by: req.admin.email,
      })
      .select("*")
      .single();

    if (error) {
      return sendError(res, 500, "Failed to save expense");
    }

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: "Added business expense",
      module: "Expenses",
      details: `${category}: ${description} (${amount})`,
    });

    return sendSuccess(res, 201, "Expense recorded", data);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listExpenses,
  createExpense,
};
