const { requireSupabase } = require("../config/supabase");
const { sendError } = require("../utils/response");

const requireAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return sendError(res, 401, "Authorization token required");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendError(res, 401, "Authorization token required");
    }

    const { supabaseAuth } = requireSupabase();
    const { data, error } = await supabaseAuth.auth.getUser(token);

    if (error || !data?.user) {
      return sendError(res, 401, "Invalid or expired session token");
    }

    req.admin = {
      id: data.user.id,
      email: data.user.email || "admin",
    };

    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  requireAdmin,
};
