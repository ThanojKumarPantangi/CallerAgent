import { getAuth, verifyToken } from "@clerk/express";
import type { NextFunction, Request, Response } from "express";
import { getEnv } from "../config/env.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

/**
 * Verifies the Clerk session JWT and attaches `req.userId`.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = getAuth(req);
  if (auth.userId) {
    req.userId = auth.userId;
    next();
    return;
  }

  const authHeader = req.header("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (token) {
    try {
      const env = getEnv();
      const payload = await verifyToken(token, {
        secretKey: env.CLERK_SECRET_KEY,
        clockSkewInMs: 60_000,
      });
      if (payload.sub) {
        req.userId = payload.sub;
        next();
        return;
      }
    } catch (err) {
      console.error(`[auth] verifyToken failed on ${req.method} ${req.originalUrl}:`, err);
    }
  } else {
    console.warn(`[auth] Missing Bearer token on ${req.method} ${req.originalUrl}`);
  }

  res.status(401).json({ error: "Unauthorized" });
}
