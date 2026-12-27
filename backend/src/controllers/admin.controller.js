const {
  requireSupabase,
  createUserAuthClient,
} = require("../config/supabase");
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

const changeAdminEmail = async (req, res, next) => {
  try {
    const newEmail =
      typeof req.body?.newEmail === "string"
        ? req.body.newEmail.trim().toLowerCase()
        : "";
    const currentPassword =
      typeof req.body?.currentPassword === "string"
        ? req.body.currentPassword
        : "";

    if (!isValidEmail(newEmail)) {
      return sendError(res, 400, "Please enter a valid new email address.");
    }

    if (!isNonEmpty(currentPassword)) {
      return sendError(res, 400, "Current password is required.");
    }

    if (newEmail === req.admin.email.toLowerCase()) {
      return sendError(
        res,
        400,
        "New email must be different from your current email."
      );
    }

    const userClient = createUserAuthClient();
    const { data: reauthData, error: reauthError } =
      await userClient.auth.signInWithPassword({
        email: req.admin.email,
        password: currentPassword,
      });

    if (reauthError || !reauthData?.session) {
      return sendError(res, 401, "Current password verification failed.");
    }

    const { data: updateData, error: updateError } =
      await userClient.auth.updateUser({
        email: newEmail,
      });

    if (updateError) {
      return sendError(
        res,
        400,
        updateError.message || "Failed to update email address."
      );
    }

    const updatedUser = updateData?.user || {};
    const confirmationRequired =
      (updatedUser.email || "").toLowerCase() !== newEmail;

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: confirmationRequired
        ? "Requested admin email change"
        : "Updated admin email",
      module: "Security Settings",
      details: confirmationRequired
        ? `Pending confirmation for ${newEmail}`
        : `Changed to ${newEmail}`,
    });

    return sendSuccess(
      res,
      200,
      confirmationRequired
        ? "Confirmation email sent. Please confirm the link in your inbox, then refresh your session."
        : "Admin email updated successfully.",
      {
        email: updatedUser.email || req.admin.email,
        pendingEmail: updatedUser.new_email || (confirmationRequired ? newEmail : null),
        confirmationRequired,
      }
    );
  } catch (err) {
    return next(err);
  }
};

const changeAdminPassword = async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === "string"
        ? req.body.currentPassword
        : "";
    const newPassword =
      typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    const confirmPassword =
      typeof req.body?.confirmPassword === "string"
        ? req.body.confirmPassword
        : "";

    if (
      !isNonEmpty(currentPassword) ||
      !isNonEmpty(newPassword) ||
      !isNonEmpty(confirmPassword)
    ) {
      return sendError(res, 400, "All password fields are required.");
    }

    if (newPassword.length < 8) {
      return sendError(
        res,
        400,
        "New password must be at least 8 characters long."
      );
    }

    if (newPassword !== confirmPassword) {
      return sendError(res, 400, "New password and confirmation do not match.");
    }

    if (newPassword === currentPassword) {
      return sendError(
        res,
        400,
        "New password must be different from your current password."
      );
    }

    const userClient = createUserAuthClient();
    const { data: reauthData, error: reauthError } =
      await userClient.auth.signInWithPassword({
        email: req.admin.email,
        password: currentPassword,
      });

    if (reauthError || !reauthData?.session) {
      return sendError(res, 401, "Current password is incorrect.");
    }

    const { error: updateError } = await userClient.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return sendError(
        res,
        400,
        updateError.message || "Failed to update password."
      );
    }

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: "Updated admin password",
      module: "Security Settings",
    });

    return sendSuccess(
      res,
      200,
      "Password updated successfully.",
      {
        accessToken: reauthData.session.access_token,
      }
    );
  } catch (err) {
    return next(err);
  }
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
  changeAdminEmail,
  changeAdminPassword,
  listActivityLogs,
};
