const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const PRODUCTION_ORIGINS = ["https://gun-shop-website-rouge.vercel.app"];
const LOCAL_DEV_ORIGINS = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://localhost:3000",
];

const isLocalOrigin = (origin) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

const parseAllowedOrigins = (rawOrigins, nodeEnv) => {
  const isProduction = nodeEnv === "production";
  const parsed = (rawOrigins || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter((origin) => origin && origin !== "*");

  const combined = new Set([...PRODUCTION_ORIGINS, ...parsed]);

  if (!isProduction) {
    LOCAL_DEV_ORIGINS.forEach((origin) => combined.add(origin));
    return Array.from(combined);
  }

  return Array.from(combined).filter((origin) => !isLocalOrigin(origin));
};

const nodeEnv = process.env.NODE_ENV || "development";

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS, nodeEnv),
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  resendApiKey: process.env.RESEND_API_KEY || "",
  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || "",
};

module.exports = env;
