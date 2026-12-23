const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");
const { sanitizeText, isValidEmail } = require("../utils/validators");
const { sendContactNotification } = require("../services/email.service");
const { logAdminActivity } = require("../services/activity.service");

const ALLOWED_MESSAGE_STATUSES = ["unread", "read", "archived"];

const submitContactMessage = async (req, res, next) => {
  try {
    const name = sanitizeText(req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const subject = sanitizeText(req.body?.subject, 200);
    const message = sanitizeText(req.body?.message, 2500);

    if (!name || !isValidEmail(email) || !subject || !message) {
      return sendError(
        res,
        400,
        "Please provide a valid name, email, subject, and message."
      );
    }

    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .insert({
        name,
        email,
        subject,
        message,
        status: "unread",
      })
      .select("id, name, email, subject, status, created_at")
      .single();

    if (error) {
      return sendError(res, 500, "Failed to save contact message");
    }

    // Optional Resend email notification (non-blocking)
    sendContactNotification({ name, email, subject, message });

    return sendSuccess(
      res,
      201,
      "Your message has been received. Our team will get back to you shortly.",
      data
    );
  } catch (err) {
    return next(err);
  }
};

const listContactMessages = async (req, res, next) => {
  try {
    const statusFilter = req.query?.status;
    const { supabaseAdmin } = requireSupabase();

    let query = supabaseAdmin
      .from("contact_messages")
      .select("id, name, email, subject, message, status, created_at")
      .order("created_at", { ascending: false });

    if (statusFilter && ALLOWED_MESSAGE_STATUSES.includes(statusFilter)) {
      query = query.eq("status", statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      return sendError(res, 500, "Failed to load contact messages");
    }

    return sendSuccess(res, 200, "Contact messages loaded", data || []);
  } catch (err) {
    return next(err);
  }
};

const updateContactMessageStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = sanitizeText(req.body?.status, 30).toLowerCase();

    if (!ALLOWED_MESSAGE_STATUSES.includes(status)) {
      return sendError(
        res,
        400,
        "Invalid status. Allowed values: unread, read, archived."
      );
    }

    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .update({ status })
      .eq("id", id)
      .select("id, name, email, subject, status, created_at")
      .single();

    if (error || !data) {
      return sendError(res, 404, "Contact message not found");
    }

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: `Marked message as ${status}`,
      module: "Contact Messages",
      details: `${data.name} (${data.subject})`,
    });

    return sendSuccess(res, 200, "Message status updated", data);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  submitContactMessage,
  listContactMessages,
  updateContactMessageStatus,
};
