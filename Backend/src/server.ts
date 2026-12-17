import { createServer } from "node:http";
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { getRuntimeConfig } from "./config/runtimeConfig.js";
import { connectDatabase, disconnectDatabase } from "./db/connection.js";
import { attachMediaStreamServer } from "./voice/mediaStream.js";

async function main(): Promise<void> {
  const env = getEnv();
  await connectDatabase();
  const cfg = await getRuntimeConfig();

  const app = createApp();
  const httpServer = createServer(app);
  attachMediaStreamServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`[server] CallScreen Node.js agent listening on port ${env.PORT}`);
    console.log(`[server] Mode: Answer-Only | Max Duration: ${cfg.maxCallDurationSec}s`);
  });

  const shutdown = async () => {
    console.log("[server] Shutting down...");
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
