import { clerkMiddleware } from "@clerk/express";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { getEnv } from "./config/env.js";
import { callsRouter } from "./routes/calls.js";
import { contactsRouter } from "./routes/contacts.js";
import { healthRouter } from "./routes/health.js";
import { settingsRouter } from "./routes/settings.js";
import { exotelWebhooksRouter } from "./webhooks/exotel/exotelWebhooks.js";
import { plivoWebhooksRouter } from "./webhooks/plivo/plivoWebhooks.js";
import { webhooksRouter } from "./webhooks/twilio/twilioWebhooks.js";
import { vobizWebhooksRouter } from "./webhooks/vobiz/vobizWebhooks.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors());

  // Twilio sends application/x-www-form-urlencoded webhooks
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  app.use(
    "/api/",
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use("/", healthRouter);
  app.use("/webhooks/plivo", plivoWebhooksRouter);
  app.use("/webhooks/exotel", exotelWebhooksRouter);
  app.use("/webhooks/vobiz", vobizWebhooksRouter);
  app.use("/webhooks", webhooksRouter);

  // Clerk JWT verification for all dashboard API routes
  const env = getEnv();
  app.use(
    "/api/v1",
    clerkMiddleware({
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      secretKey: env.CLERK_SECRET_KEY,
      clockSkewInMs: 60_000,
    })
  );
  app.use("/api/v1/calls", callsRouter);
  app.use("/api/v1/contacts", contactsRouter);
  app.use("/api/v1/settings", settingsRouter);

  return app;
}
