const app = require("./src/app");
const env = require("./src/config/env");

const server = app.listen(env.port, () => {
  console.log(
    `Zain Sons Arms backend running in ${env.nodeEnv} mode on http://localhost:${env.port}`
  );
});

const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
