import { SignJWT, jwtVerify } from "jose";
import { sessionSecret } from "./auth";

/**
 * A short-lived token for one connected app. It lets that app's server ask this
 * site for the signed-in user's saved key, without the key ever reaching the
 * browser. The token is bound to one audience, so it cannot be used elsewhere.
 */

const ISSUER = "trytools";
const AUDIENCE = "campaignlane";
const HOURS = 8;

export async function signAppToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${HOURS}h`)
    .sign(sessionSecret());
}

export async function verifyAppToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    return payload.sub ? String(payload.sub) : null;
  } catch {
    return null;
  }
}
