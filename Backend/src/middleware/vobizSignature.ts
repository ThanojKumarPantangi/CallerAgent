import { createPlivoLikeSignatureMiddleware } from "./plivoSignature.js";

export const validateVobizSignature = createPlivoLikeSignatureMiddleware("vobiz");
