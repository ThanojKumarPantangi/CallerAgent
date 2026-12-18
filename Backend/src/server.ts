import { createServer } from "node:http";
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./db/connection.js";
import { startStaleCallsJob } from "./jobs/staleCallsJob.js";
import { createExotelStreamServer } from "./streams/exotel/exotelStream.js";
import { createPlivoStreamServer } from "./streams/plivo/plivoStream.js";
import { createTwilioMediaStreamServer } from "./streams/twilio/twilioStream.js";
import { createVobizStreamServer } from "./streams/vobiz/vobizStream.js";

async function main(): Promise<void> {
  const env = getEnv();
  await connectDatabase();

  const app = createApp();
  const httpServer = createServer(app);

  const twilioWss = createTwilioMediaStreamServer();
  const exotelWss = createExotelStreamServer();
  const plivoWss = createPlivoStreamServer();
  const vobizWss = createVobizStreamServer();

  httpServer.on("upgrade", (req, socket, head) => {
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    console.log(`[server] WS upgrade request: ${pathname}`);
    if (pathname === "/ws/media-stream") {
      twilioWss.handleUpgrade(req, socket, head, (ws) => {
        twilioWss.emit("connection", ws, req);
      });
    } else if (pathname === "/ws/exotel-stream") {
      exotelWss.handleUpgrade(req, socket, head, (ws) => {
        exotelWss.emit("connection", ws, req);
      });
    } else if (pathname === "/ws/plivo-stream") {
      plivoWss.handleUpgrade(req, socket, head, (ws) => {
        plivoWss.emit("connection", ws, req);
      });
    } else if (pathname === "/ws/vobiz-stream") {
      vobizWss.handleUpgrade(req, socket, head, (ws) => {
        vobizWss.emit("connection", ws, req);
      });
    } else {
      console.warn(`[server] Rejected WS upgrade for unknown path: ${pathname}`);
      socket.destroy();
    }
  });

  const stopStaleCallsJob = startStaleCallsJob();

  httpServer.listen(env.PORT, () => {
    console.log(`[server] CallScreen multi-tenant agent listening on port ${env.PORT}`);
  });

  const shutdown = async () => {
    console.log("[server] Shutting down...");
    stopStaleCallsJob();
    httpServer.close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("[server] Fatal startup error:", err);
  process.exit(1);
});
