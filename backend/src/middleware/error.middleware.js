const env = require("../config/env");
const { sendError } = require("../utils/response");

const notFoundHandler = (req, res) => {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isProduction = env.nodeEnv === "production";

  if (!isProduction) {
    console.error(`[Error] ${err.message}`);
  }

  const message =
    statusCode >= 500 && isProduction
      ? "Internal server error"
      : err.message || "Internal server error";

  return sendError(res, statusCode, message);
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
