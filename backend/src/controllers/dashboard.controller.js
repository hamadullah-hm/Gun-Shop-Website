const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const isValidDateStr = (val) => /^\d{4}-\d{2}-\d{2}$/.test(val || "");

const calcComparison = (current, previous) => {
  const delta = Number((current - previous).toFixed(2));
  let percentChange = null;
  if (previous > 0) {
    percentChange = Number((((current - previous) / previous) * 100).toFixed(1));
  }
  return {
    current,
    previous,
    delta,
    percentChange,
  };
};

const inDateRange = (rawDate, startIsoDate, endIsoDate) => {
  if (!rawDate) return false;
  const datePart = String(rawDate).slice(0, 10);
  return datePart >= startIsoDate && datePart <= endIsoDate;
};

const getMonthBounds = (year, monthIndexZeroBased) => {
  const start = new Date(Date.UTC(year, monthIndexZeroBased, 1));
  const end = new Date(Date.UTC(year, monthIndexZeroBased + 1, 0));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    label: start.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
};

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
    const now = new Date();
    const rawMonth = req.query?.month
      ? Number.parseInt(req.query.month, 10)
      : now.getUTCMonth() + 1;
    const rawYear = req.query?.year
      ? Number.parseInt(req.query.year, 10)
      : now.getUTCFullYear();
    const yearlyYear = req.query?.yearlyYear
      ? Number.parseInt(req.query.yearlyYear, 10)
      : rawYear;
    const rawStart = (req.query?.startDate || "").trim();
    const rawEnd = (req.query?.endDate || "").trim();

    if (
      Number.isNaN(rawMonth) ||
      rawMonth < 1 ||
      rawMonth > 12 ||
      Number.isNaN(rawYear) ||
      rawYear < 2000 ||
      rawYear > 2100 ||
      Number.isNaN(yearlyYear) ||
      yearlyYear < 2000 ||
      yearlyYear > 2100
    ) {
      return sendError(res, 400, "Invalid month or year filter.");
    }

    const isCustomRange = Boolean(rawStart || rawEnd);
    if (isCustomRange) {
      if (!isValidDateStr(rawStart) || !isValidDateStr(rawEnd)) {
        return sendError(
          res,
          400,
          "Both startDate and endDate must be valid YYYY-MM-DD dates."
        );
      }
      if (rawStart > rawEnd) {
        return sendError(res, 400, "startDate cannot be after endDate.");
      }
    }

    const selectedBounds = getMonthBounds(rawYear, rawMonth - 1);
    const periodStart = isCustomRange ? rawStart : selectedBounds.startDate;
    const periodEnd = isCustomRange ? rawEnd : selectedBounds.endDate;
    const monthLabel = isCustomRange
      ? `${periodStart} to ${periodEnd}`
      : selectedBounds.label;

    // Previous month for month-to-month comparison
    const prevDate = new Date(Date.UTC(rawYear, rawMonth - 2, 1));
    const prevBounds = getMonthBounds(
      prevDate.getUTCFullYear(),
      prevDate.getUTCMonth()
    );

    const { supabaseAdmin } = requireSupabase();

    const [messagesRes, recordsRes, expensesRes, docsRes, activityRes] =
      await Promise.all([
        supabaseAdmin.from("contact_messages").select("status, created_at"),
        supabaseAdmin
          .from("inventory_records")
          .select("status, qty, created_at, updated_at"),
        supabaseAdmin
          .from("expenses")
          .select("category, amount, expense_date, description, created_at")
          .order("expense_date", { ascending: false }),
        supabaseAdmin
          .from("compliance_documents")
          .select("document_status, uploaded_at"),
        supabaseAdmin
          .from("activity_logs")
          .select("id, actor_email, action, module, details, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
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
    const activityLogs = activityRes.data || [];

    // Period-filtered datasets
    const periodMessages = messages.filter((m) =>
      inDateRange(m.created_at, periodStart, periodEnd)
    );
    const periodRecordsAdded = records.filter((r) =>
      inDateRange(r.created_at, periodStart, periodEnd)
    );
    const periodRecordsUpdated = records.filter(
      (r) =>
        r.updated_at &&
        r.updated_at !== r.created_at &&
        inDateRange(r.updated_at, periodStart, periodEnd)
    );
    const periodExpenses = expenses.filter((e) =>
      inDateRange(e.expense_date || e.created_at, periodStart, periodEnd)
    );
    const periodDocs = documents.filter((d) =>
      inDateRange(d.uploaded_at, periodStart, periodEnd)
    );

    // Previous month datasets (always based on selected month - 1)
    const prevMessages = messages.filter((m) =>
      inDateRange(m.created_at, prevBounds.startDate, prevBounds.endDate)
    );
    const prevRecords = records.filter((r) =>
      inDateRange(r.created_at, prevBounds.startDate, prevBounds.endDate)
    );
    const prevExpenses = expenses.filter((e) =>
      inDateRange(
        e.expense_date || e.created_at,
        prevBounds.startDate,
        prevBounds.endDate
      )
    );

    // Current selected month datasets (for comparison even when custom range is active)
    const curMonthMessages = isCustomRange
      ? messages.filter((m) =>
          inDateRange(
            m.created_at,
            selectedBounds.startDate,
            selectedBounds.endDate
          )
        )
      : periodMessages;
    const curMonthRecords = isCustomRange
      ? records.filter((r) =>
          inDateRange(
            r.created_at,
            selectedBounds.startDate,
            selectedBounds.endDate
          )
        )
      : periodRecordsAdded;
    const curMonthExpenses = isCustomRange
      ? expenses.filter((e) =>
          inDateRange(
            e.expense_date || e.created_at,
            selectedBounds.startDate,
            selectedBounds.endDate
          )
        )
      : periodExpenses;

    const sumAmounts = (arr) =>
      arr.reduce((s, item) => s + Number(item.amount || 0), 0);

    // Expense category breakdown for selected period
    const categoryMap = new Map();
    periodExpenses.forEach((exp) => {
      const cat = exp.category || "Other";
      const prev = categoryMap.get(cat) || { category: cat, total: 0, count: 0 };
      prev.total += Number(exp.amount || 0);
      prev.count += 1;
      categoryMap.set(cat, prev);
    });
    const categoryBreakdown = Array.from(categoryMap.values()).sort(
      (a, b) => b.total - a.total
    );

    // Yearly overview (12 months for yearlyYear)
    const yearlyMonths = MONTH_NAMES.map((label, idx) => {
      const prefix = `${yearlyYear}-${String(idx + 1).padStart(2, "0")}`;
      const mExp = expenses.filter((e) =>
        String(e.expense_date || e.created_at || "").startsWith(prefix)
      );
      const mMsg = messages.filter((m) =>
        String(m.created_at || "").startsWith(prefix)
      );
      const mRec = records.filter((r) =>
        String(r.created_at || "").startsWith(prefix)
      );
      return {
        monthLabel: label,
        expensesTotal: sumAmounts(mExp),
        messagesCount: mMsg.length,
        recordsCount: mRec.length,
      };
    });

    const yearlyTotals = yearlyMonths.reduce(
      (acc, m) => ({
        expensesTotal: acc.expensesTotal + m.expensesTotal,
        messagesCount: acc.messagesCount + m.messagesCount,
        recordsCount: acc.recordsCount + m.recordsCount,
      }),
      { expensesTotal: 0, messagesCount: 0, recordsCount: 0 }
    );

    const periodExpenseTotal = sumAmounts(periodExpenses);

    return sendSuccess(res, 200, "Reports loaded", {
      monthLabel,
      period: {
        month: rawMonth,
        year: rawYear,
        startDate: periodStart,
        endDate: periodEnd,
        isCustomRange,
        previousMonthLabel: prevBounds.label,
        generatedAt: new Date().toISOString(),
      },
      comparison: {
        expenses: calcComparison(
          sumAmounts(curMonthExpenses),
          sumAmounts(prevExpenses)
        ),
        messages: calcComparison(curMonthMessages.length, prevMessages.length),
        records: calcComparison(curMonthRecords.length, prevRecords.length),
      },
      inquiries: {
        total: messages.length,
        unread: messages.filter((m) => m.status === "unread").length,
        read: messages.filter((m) => m.status === "read").length,
        archived: messages.filter((m) => m.status === "archived").length,
        thisMonth: periodMessages.length,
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
        archived: records.filter((r) => r.status === "Archived").length,
        thisMonth: periodRecordsAdded.length,
        updatedInPeriod: periodRecordsUpdated.length,
      },
      expenses: {
        count: expenses.length,
        totalAmount: sumAmounts(expenses),
        thisMonthCount: periodExpenses.length,
        thisMonthAmount: periodExpenseTotal,
        categoryBreakdown,
        items: periodExpenses.map((e) => ({
          category: e.category,
          expenseDate: e.expense_date,
          description: e.description,
          amount: Number(e.amount || 0),
        })),
      },
      documents: {
        total: documents.length,
        active: documents.filter((d) => d.document_status === "Active").length,
        thisMonth: periodDocs.length,
      },
      yearly: {
        year: yearlyYear,
        months: yearlyMonths,
        totals: yearlyTotals,
      },
      activityLogs,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getOverview,
  getReports,
};
