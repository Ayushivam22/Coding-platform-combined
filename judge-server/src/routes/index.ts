import { Router } from "express";
import executeRoutes from "./execute.routes.js";
import healthRoutes from "./health.routes.js";

const router = Router();

router.use("/execute", executeRoutes);
router.use("/health", healthRoutes);

export default router;
