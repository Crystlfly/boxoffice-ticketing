import type { RequestHandler } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";
import { verifyAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Authentication token is required");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Authentication token is required");
    }

    const payload = verifyAccessToken(token);

    const existingUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, role: true },
    });

    if (!existingUser) {
      throw new UnauthorizedError(
        "Session user no longer exists; please log in again",
      );
    }

    req.user = {
      userId: existingUser.id,
      email: existingUser.email,
      role: existingUser.role,
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError("Invalid or expired authentication token"));
  }
};

/**
 * Builds an authorization middleware that restricts access to specific roles.
 */
export function requireRole(...allowedRoles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError("Authentication is required");
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError("Insufficient permissions");
    }
    next();
  };
}

export const requireAdmin: RequestHandler = requireRole(Role.ADMIN);