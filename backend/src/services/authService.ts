import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role, type User } from "../../generated/prisma/client.js";
import { getJwtSecret } from "../config/env.js";
import { ConflictError, UnauthorizedError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";
import type {
  AuthResponse,
  AuthenticatedUser,
  LoginInput,
  PublicUser,
  RegisterInput,
} from "../types/auth.js";

const BCRYPT_SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = "7d";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signAuthToken(user: User): string {
  const payload: AuthenticatedUser = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  const email = normalizeEmail(input.email);
  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role ?? Role.USER,
    },
  });

  return {
    token: signAuthToken(user),
    user: toPublicUser(user),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const isValidPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValidPassword) {
    throw new UnauthorizedError("Invalid email or password");
  }

  return {
    token: signAuthToken(user),
    user: toPublicUser(user),
  };
}
