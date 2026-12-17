import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { callsRouter } from "./routes/calls.js";
import { contactsRouter } from "./routes/contacts.js";
import { healthRouter } from "./routes/health.js";
import { settingsRouter } from "./routes/settings.js";
import { webhooksRouter } from "./routes/webhooks.js";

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
  app.use("/webhooks", webhooksRouter);
  app.use("/api/v1/calls", callsRouter);
  app.use("/api/v1/contacts", contactsRouter);
  app.use("/api/v1/settings", settingsRouter);

  return app;
}
