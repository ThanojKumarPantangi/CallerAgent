import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, maskSecret } from "../src/utils/crypto.js";

describe("crypto", () => {
  it("encrypts and decrypts secrets with AES-256-GCM", () => {
    const secret = "sk-test-1234567890abcdef";
    const encrypted = encryptSecret(secret);

    expect(encrypted).toMatch(/^enc:v1:/);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it("handles empty values and masking safely", () => {
    expect(encryptSecret("")).toBe("");
    expect(decryptSecret("")).toBe("");
    expect(maskSecret("sk-test-1234567890abcdef")).toBe("••••cdef");
    expect(maskSecret("")).toBe("");
  });
});
