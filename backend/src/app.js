const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const env = require("./config/env");

const healthRoutes = require("./routes/health.routes");
const contactRoutes = require("./routes/contact.routes");
const adminRoutes = require("./routes/admin.routes");
const recordsRoutes = require("./routes/records.routes");
const expensesRoutes = require("./routes/expenses.routes");
const documentsRoutes = require("./routes/documents.routes");
const dashboardRoutes = require("./routes/dashboard.routes");

const {
  notFoundHandler,
  errorHandler,
} = require("./middleware/error.middleware");

const app = express();

// Security headers
app.use(helmet());

// Restricted CORS
app.use(
  cors({
    origin: (origin, callback) => {
      const allowLocalFile =
        env.nodeEnv === "development" && origin === "null";
      if (!origin || allowLocalFile || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsError = new Error("Origin not allowed by CORS policy");
      corsError.statusCode = 403;
      return callback(corsError);
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// Body parsing with conservative size limit
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// Root status route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Zain Sons Arms API is live",
    health: "/api/health",
  });
});

// API Routes
app.use("/api/health", healthRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/records", recordsRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/documents", documentsRoutes);
app.use("/api/dashboard", dashboardRoutes);

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
