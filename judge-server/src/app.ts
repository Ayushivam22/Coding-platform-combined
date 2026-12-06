import express, { type Application } from "express";
import cors from "cors";
import routes from "./routes/index.js";

const app: Application = express();

const corsOrigin = process.env.CORS_ORIGIN || "*";
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: "5mb" }));

// Register routes (/execute, /health)
app.use("/", routes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "Not Found" });
});

export default app;
