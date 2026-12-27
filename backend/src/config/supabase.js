const { createClient } = require("@supabase/supabase-js");
const env = require("./env");

const isValidHttpUrl = (value) => /^https?:\/\/.+/i.test((value || "").trim());

let supabaseAdmin = null;
let supabaseAuth = null;
let isSupabaseConfigured = false;

if (
  isValidHttpUrl(env.supabaseUrl) &&
  env.supabaseAnonKey &&
  env.supabaseServiceRoleKey
) {
  try {
    supabaseAdmin = createClient(
      env.supabaseUrl.trim(),
      env.supabaseServiceRoleKey.trim(),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    supabaseAuth = createClient(
      env.supabaseUrl.trim(),
      env.supabaseAnonKey.trim(),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    isSupabaseConfigured = true;
  } catch {
    isSupabaseConfigured = false;
    supabaseAdmin = null;
    supabaseAuth = null;
  }
}

const requireSupabase = () => {
  if (!isSupabaseConfigured || !supabaseAdmin || !supabaseAuth) {
    const err = new Error(
      "Supabase is not configured. Please set a valid https:// SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
    );
    err.statusCode = 503;
    throw err;
  }
  return { supabaseAdmin, supabaseAuth };
};

const createUserAuthClient = () => {
  requireSupabase();
  return createClient(env.supabaseUrl.trim(), env.supabaseAnonKey.trim(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

module.exports = {
  isSupabaseConfigured,
  requireSupabase,
  createUserAuthClient,
};
