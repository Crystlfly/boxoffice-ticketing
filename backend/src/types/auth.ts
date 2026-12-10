import type { Role } from "../../generated/prisma/enums.js";

export interface AuthenticatedUser {
  userId: number;
  email: string;
  role: Role;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: Role | undefined;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}
