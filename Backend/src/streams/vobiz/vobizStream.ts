import { createPlivoLikeStreamServer } from "../plivo/plivoStream.js";

/**
 * Vobiz Bidirectional WebSocket Stream Server (/ws/vobiz-stream).
 */
export function createVobizStreamServer() {
  return createPlivoLikeStreamServer("vobiz");
}
