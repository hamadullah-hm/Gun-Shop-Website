const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");

const getOverview = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();

    const [
      totalMessagesRes,
      unreadMessagesRes,
      inventoryRes,
      expensesRes,
      recentActivityRes,
    ] = await Promise.all([
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "unread"),
      supabaseAdmin
        .from("inventory_records")
        .select("id, record_id, item_name, category, qty, status"),
      supabaseAdmin.from("expenses").select("amount"),
      supabaseAdmin
        .from("activity_logs")
        .select("id, actor_email, action, module, details, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (
      totalMessagesRes.error ||
      unreadMessagesRes.error ||
      inventoryRes.error ||
      expensesRes.error
    ) {
      return sendError(res, 500, "Failed to load dashboard overview");
    }

    const records = inventoryRes.data || [];
    const lowStockItems = records.filter(
      (r) => r.qty > 0 && r.qty <= 3 && r.status !== "Archived"
    );
    const outOfStockItems = records.filter(
      (r) => (r.qty === 0 || r.status === "Out of Stock") && r.status !== "Archived"
    );

    const totalExpenseAmount = (expensesRes.data || []).reduce(
      (sum, row) => sum + Number(row.amount || 0),
      0
    );

    return sendSuccess(res, 200, "Dashboard overview loaded", {
      totalMessages: totalMessagesRes.count || 0,
      unreadMessages: unreadMessagesRes.count || 0,
      inventoryRecords: records.length,
      recordedExpensesCount: (expensesRes.data || []).length,
      recordedExpensesTotal: totalExpenseAmount,
      lowStockItems,
      outOfStockItems,
      recentActivity: recentActivityRes.data || [],
    });
  } catch (err) {
    return next(err);
  }
};

const getReports = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();

    const now = new Date();
    const monthStartIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    ).toISOString();
    const monthLabel = now.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });

    const [messagesRes, recordsRes, expensesRes, docsRes] = await Promise.all([
      supabaseAdmin.from("contact_messages").select("status, created_at"),
      supabaseAdmin.from("inventory_records").select("status, qty, created_at"),
      supabaseAdmin
        .from("expenses")
        .select("category, amount, expense_date, created_at"),
      supabaseAdmin
        .from("compliance_documents")
        .select("document_status, uploaded_at"),
    ]);

    if (
      messagesRes.error ||
      recordsRes.error ||
      expensesRes.error ||
      docsRes.error
    ) {
      return sendError(res, 500, "Failed to generate database reports");
    }

    const messages = messagesRes.data || [];
    const records = recordsRes.data || [];
    const expenses = expensesRes.data || [];
    const documents = docsRes.data || [];

    const currentMonthPrefix = monthStartIso.slice(0, 7); // YYYY-MM

    const monthlyMessages = messages.filter((m) =>
      (m.created_at || "").startsWith(currentMonthPrefix)
    );
    const monthlyRecords = records.filter((r) =>
      (r.created_at || "").startsWith(currentMonthPrefix)
    );
    const monthlyExpenses = expenses.filter((e) =>
      (e.expense_date || e.created_at || "").startsWith(currentMonthPrefix)
    );
    const monthlyDocs = documents.filter((d) =>
      (d.uploaded_at || "").startsWith(currentMonthPrefix)
    );

    return sendSuccess(res, 200, "Reports loaded", {
      monthLabel,
      inquiries: {
        total: messages.length,
        unread: messages.filter((m) => m.status === "unread").length,
        read: messages.filter((m) => m.status === "read").length,
        archived: messages.filter((m) => m.status === "archived").length,
        thisMonth: monthlyMessages.length,
      },
      inventory: {
        total: records.length,
        available: records.filter((r) => r.status === "Available").length,
        lowStock: records.filter(
          (r) => r.qty > 0 && r.qty <= 3 && r.status !== "Archived"
        ).length,
        outOfStock: records.filter(
          (r) =>
            (r.qty === 0 || r.status === "Out of Stock") &&
            r.status !== "Archived"
        ).length,
        pendingVerification: records.filter(
          (r) => r.status === "Pending Verification"
        ).length,
        thisMonth: monthlyRecords.length,
      },
      expenses: {
        count: expenses.length,
        totalAmount: expenses.reduce((s, e) => s + Number(e.amount || 0), 0),
        thisMonthCount: monthlyExpenses.length,
        thisMonthAmount: monthlyExpenses.reduce(
          (s, e) => s + Number(e.amount || 0),
          0
        ),
      },
      documents: {
        total: documents.length,
        active: documents.filter((d) => d.document_status === "Active").length,
        thisMonth: monthlyDocs.length,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getOverview,
  getReports,
};
