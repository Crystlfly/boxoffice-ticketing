import type { RequestHandler } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";
import { verifyAccessToken } from "../lib/jwt.js";

export const authenticate: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Authentication token is required");
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new UnauthorizedError("Authentication token is required");
  }

  req.user = verifyAccessToken(token);
  next();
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
