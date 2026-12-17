import { Router } from "express";
import { isDatabaseConnected } from "../db/connection.js";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const dbOk = isDatabaseConnected();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? "ok" : "degraded",
    database: dbOk ? "connected" : "disconnected",
    mode: "answer-only",
  });
});
