const env = require("../config/env");
const { isSupabaseConfigured } = require("../config/supabase");
const { sendSuccess } = require("../utils/response");

const getHealth = (req, res) => {
  return sendSuccess(res, 200, "Zain Sons Arms backend is running", {
    status: "ok",
    environment: env.nodeEnv,
    database: isSupabaseConfigured ? "configured" : "not_configured",
    timestamp: new Date().toISOString(),
  });
};

module.exports = {
  getHealth,
};
