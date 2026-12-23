const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const parseAllowedOrigins = (rawOrigins) => {
  if (!rawOrigins) {
    return ["http://127.0.0.1:5500", "http://localhost:5500"];
  }
  return rawOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  resendApiKey: process.env.RESEND_API_KEY || "",
  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || "",
};

module.exports = env;
