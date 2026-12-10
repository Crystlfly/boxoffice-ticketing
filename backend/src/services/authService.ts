import bcrypt from "bcryptjs";
import { Role, type User } from "../../generated/prisma/client.js";
import { ConflictError, UnauthorizedError } from "../errors/AppError.js";
import { signAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import type {
  AuthResponse,
  LoginInput,
  PublicUser,
  RegisterInput,
} from "../types/auth.js";

const BCRYPT_SALT_ROUNDS = 10;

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

function buildAuthResponse(user: User): AuthResponse {
  return {
    token: signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    }),
    user: toPublicUser(user),
  };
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

  return buildAuthResponse(user);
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

  return buildAuthResponse(user);
}
