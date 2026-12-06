import "dotenv/config";
import app from "./app.js";

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const HOST = process.env.HOST || "127.0.0.1";

const server = app.listen(PORT, HOST, () => {
  console.log(`[Judge Server] Running on http://${HOST}:${PORT}`);
  console.log(`[Judge Server] Endpoints:`);
  console.log(`  - POST http://${HOST}:${PORT}/execute`);
  console.log(`  - GET  http://${HOST}:${PORT}/health`);
});

// Graceful shutdown
const shutdown = () => {
  console.log("[Judge Server] Shutting down...");
  server.close(() => {
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
