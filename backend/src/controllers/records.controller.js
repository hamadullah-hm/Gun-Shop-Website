const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");
const { sanitizeText } = require("../utils/validators");
const { logAdminActivity } = require("../services/activity.service");

const ALLOWED_RECORD_STATUSES = [
  "Available",
  "Out of Stock",
  "Pending Verification",
  "Archived",
];

const listRecords = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();

    const [recordsRes, historyRes, logsRes] = await Promise.all([
      supabaseAdmin
        .from("inventory_records")
        .select("*")
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("record_status_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("activity_logs")
        .select("*")
        .eq("module", "Inventory Records")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (recordsRes.error) {
      return sendError(res, 500, "Failed to load inventory records");
    }

    return sendSuccess(res, 200, "Inventory records loaded", {
      records: recordsRes.data || [],
      statusHistory: historyRes.data || [],
      activityLogs: logsRes.data || [],
    });
  } catch (err) {
    return next(err);
  }
};

const createRecord = async (req, res, next) => {
  try {
    const recordId = sanitizeText(req.body?.recordId, 60);
    const itemName = sanitizeText(req.body?.itemName, 160);
    const serial = sanitizeText(req.body?.serial, 120);
    const category = sanitizeText(req.body?.category, 80);
    const qty = Number.parseInt(req.body?.qty, 10);
    const status = sanitizeText(req.body?.status, 40) || "Available";
    const notes = sanitizeText(req.body?.notes || "", 1000);

    if (
      !recordId ||
      !itemName ||
      !serial ||
      !category ||
      Number.isNaN(qty) ||
      qty < 0 ||
      !ALLOWED_RECORD_STATUSES.includes(status)
    ) {
      return sendError(
        res,
        400,
        "Valid recordId, itemName, serial, category, non-negative qty, and status are required."
      );
    }

    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("inventory_records")
      .insert({
        record_id: recordId,
        item_name: itemName,
        serial,
        category,
        qty,
        status,
        notes,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return sendError(res, 409, `Record ID "${recordId}" already exists.`);
      }
      return sendError(res, 500, "Failed to create inventory record");
    }

    await supabaseAdmin.from("record_status_history").insert({
      record_id: recordId,
      item_name: itemName,
      from_status: null,
      to_status: status,
      changed_by: req.admin.email,
    });

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: `Added record (${recordId})`,
      module: "Inventory Records",
      details: `${itemName} (${category}) • Qty: ${qty}`,
    });

    return sendSuccess(res, 201, "Inventory record created", data);
  } catch (err) {
    return next(err);
  }
};

const updateRecord = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { supabaseAdmin } = requireSupabase();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from("inventory_records")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return sendError(res, 404, "Inventory record not found");
    }

    const recordId = sanitizeText(req.body?.recordId ?? existing.record_id, 60);
    const itemName = sanitizeText(req.body?.itemName ?? existing.item_name, 160);
    const serial = sanitizeText(req.body?.serial ?? existing.serial, 120);
    const category = sanitizeText(req.body?.category ?? existing.category, 80);
    const qty =
      req.body?.qty !== undefined
        ? Number.parseInt(req.body.qty, 10)
        : existing.qty;
    const status = sanitizeText(req.body?.status ?? existing.status, 40);
    const notes = sanitizeText(req.body?.notes ?? existing.notes ?? "", 1000);

    if (
      !recordId ||
      !itemName ||
      !serial ||
      !category ||
      Number.isNaN(qty) ||
      qty < 0 ||
      !ALLOWED_RECORD_STATUSES.includes(status)
    ) {
      return sendError(res, 400, "Invalid inventory record fields.");
    }

    const { data, error } = await supabaseAdmin
      .from("inventory_records")
      .update({
        record_id: recordId,
        item_name: itemName,
        serial,
        category,
        qty,
        status,
        notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return sendError(res, 500, "Failed to update inventory record");
    }

    if (existing.status !== status) {
      await supabaseAdmin.from("record_status_history").insert({
        record_id: recordId,
        item_name: itemName,
        from_status: existing.status,
        to_status: status,
        changed_by: req.admin.email,
      });
    }

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: `Updated metadata (${recordId})`,
      module: "Inventory Records",
      details: `${itemName} • Qty: ${qty} • Status: ${status}`,
    });

    return sendSuccess(res, 200, "Inventory record updated", data);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listRecords,
  createRecord,
  updateRecord,
};
