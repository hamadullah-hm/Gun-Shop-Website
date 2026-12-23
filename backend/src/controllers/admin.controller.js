const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");
const { isValidEmail, isNonEmpty } = require("../utils/validators");
const { logAdminActivity } = require("../services/activity.service");

const loginAdmin = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!isValidEmail(email) || !isNonEmpty(password)) {
      return sendError(res, 400, "Valid email and password are required.");
    }

    const { supabaseAuth } = requireSupabase();
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.session || !data?.user) {
      return sendError(res, 401, "Invalid email or password.");
    }

    await logAdminActivity({
      actorEmail: data.user.email || email,
      action: "Admin signed in",
      module: "Authentication",
    });

    return sendSuccess(res, 200, "Login successful", {
      accessToken: data.session.access_token,
      expiresAt: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getAdminProfile = (req, res) => {
  return sendSuccess(res, 200, "Authenticated administrator", {
    id: req.admin.id,
    email: req.admin.email,
    role: "Administrator",
  });
};

const listActivityLogs = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("activity_logs")
      .select("id, actor_email, action, module, details, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return sendError(res, 500, "Failed to load activity logs");
    }

    return sendSuccess(res, 200, "Activity logs loaded", data || []);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  loginAdmin,
  getAdminProfile,
  listActivityLogs,
};
