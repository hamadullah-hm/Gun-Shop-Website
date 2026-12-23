const { requireSupabase } = require("../config/supabase");

const logAdminActivity = async ({ actorEmail, action, module, details = "" }) => {
  try {
    const { supabaseAdmin } = requireSupabase();
    await supabaseAdmin.from("activity_logs").insert({
      actor_email: actorEmail,
      action,
      module,
      details,
    });
  } catch {
    // Non-blocking audit log write
  }
};

module.exports = {
  logAdminActivity,
};
