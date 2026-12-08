import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool, initDb } from "./db.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createProblemRouter } from "./routes/problemRoutes.js";
import { createSubmissionRouter } from "./routes/submissionRoutes.js";
import { createProfileRouter } from "./routes/profileRoutes.js";
import { createAdminRouter } from "./routes/adminRoutes.js";
import { createContestRouter } from "./routes/contestRoutes.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.use("/api/auth", createAuthRouter(pool));
app.use("/api/problems", createProblemRouter(pool));
app.use("/api/submissions", createSubmissionRouter(pool));
app.use("/api/profile", createProfileRouter(pool));
app.use("/api/admin", createAdminRouter(pool));
app.use("/api/contests", createContestRouter(pool));

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Algora backend listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err.message);
    process.exit(1);
  });
