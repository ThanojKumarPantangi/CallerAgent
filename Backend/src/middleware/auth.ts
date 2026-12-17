import type { NextFunction, Request, Response } from "express";
import { getEnv } from "../config/env.js";

/**
 * Protects REST management endpoints when API_SECRET_KEY is configured.
 * Accepts either `Authorization: Bearer <key>` or `X-API-Key: <key>`.
 */
export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  const env = getEnv();
  if (!env.API_SECRET_KEY) {
    next();
    return;
  }

  const authHeader = req.header("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKeyHeader = req.header("x-api-key")?.trim() ?? "";

  if (bearerToken === env.API_SECRET_KEY || apiKeyHeader === env.API_SECRET_KEY) {
    next();
    return;
  }

  res.status(401).json({ error: "Unauthorized" });
}
