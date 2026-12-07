import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  getSessionCookieConfig,
  hashPassword,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifyPassword,
  verifySessionToken
} from "@/lib/session";

describe("session signing & password hashing", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("Demo123!");
    expect(hash).not.toBe("Demo123!");
    expect(await verifyPassword("Demo123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPass!", hash)).toBe(false);
  });

  it("creates and verifies signed session tokens", () => {
    const now = 1_700_000_000;
    const token = createSessionToken("user-123", now);
    const verified = verifySessionToken(token, now + 60);

    expect(verified).toEqual({
      uid: "user-123",
      exp: now + SESSION_TTL_SECONDS
    });
  });

  it("rejects expired, tampered, or malformed session tokens", () => {
    const now = 1_700_000_000;
    const token = createSessionToken("user-123", now);

    // Expired
    expect(verifySessionToken(token, now + SESSION_TTL_SECONDS + 1)).toBeNull();

    // Tampered payload
    const [, sig] = token.split(".");
    const fakePayload = Buffer.from(
      JSON.stringify({ uid: "admin-1", exp: now + 999999 }),
      "utf8"
    ).toString("base64url");
    expect(verifySessionToken(`${fakePayload}.${sig}`, now)).toBeNull();

    // Tampered signature
    expect(verifySessionToken(`${token}x`, now)).toBeNull();

    // Missing / malformed
    expect(verifySessionToken(undefined, now)).toBeNull();
    expect(verifySessionToken("invalid", now)).toBeNull();
  });

  it("builds safe HttpOnly cookie config", () => {
    const httpCfg = getSessionCookieConfig(false);
    expect(httpCfg.name).toBe(SESSION_COOKIE_NAME);
    expect(httpCfg.httpOnly).toBe(true);
    expect(httpCfg.sameSite).toBe("lax");
    expect(httpCfg.secure).toBe(false);

    const httpsCfg = getSessionCookieConfig(true);
    expect(httpsCfg.secure).toBe(true);
  });
});
