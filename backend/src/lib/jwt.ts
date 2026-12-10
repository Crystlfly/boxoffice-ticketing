import jwt from "jsonwebtoken";
import { Role } from "../../generated/prisma/enums.js";
import { getJwtSecret } from "../config/env.js";
import { UnauthorizedError } from "../errors/AppError.js";
import type { AuthenticatedUser } from "../types/auth.js";

const JWT_EXPIRES_IN = "7d";

function isAuthenticatedUser(payload: unknown): payload is AuthenticatedUser {
  if (typeof payload !== "object" || payload === null) {
    return false;
  }
  const candidate = payload as Record<string, unknown>;
  return (
    typeof candidate["userId"] === "number" &&
    typeof candidate["email"] === "string" &&
    (candidate["role"] === Role.USER || candidate["role"] === Role.ADMIN)
  );
}

/**
 * Signs an access JWT containing the authenticated user's identity and role.
 */
export function signAccessToken(payload: AuthenticatedUser): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verifies a Bearer JWT and returns its validated user claims.
 */
export function verifyAccessToken(token: string): AuthenticatedUser {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!isAuthenticatedUser(decoded)) {
      throw new UnauthorizedError("Invalid authentication token");
    }
    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired authentication token");
  }
}
