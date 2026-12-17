import mongoose from "mongoose";
import { getEnv } from "../config/env.js";

export async function connectDatabase(): Promise<void> {
  const env = getEnv();
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGODB_URI);
  console.log("[db] Connected to MongoDB");
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  console.log("[db] Disconnected from MongoDB");
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
