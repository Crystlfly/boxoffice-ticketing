import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Role } from "../../generated/prisma/enums.js";
import { getJwtSecret } from "../config/env.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";
import type { AuthenticatedUser } from "../types/auth.js";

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

export const authenticate: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Authentication token is required");
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new UnauthorizedError("Authentication token is required");
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!isAuthenticatedUser(decoded)) {
      throw new UnauthorizedError("Invalid authentication token");
    }
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired authentication token");
  }
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    throw new UnauthorizedError("Authentication is required");
  }
  if (req.user.role !== Role.ADMIN) {
    throw new ForbiddenError("Admin access required");
  }
  next();
};
