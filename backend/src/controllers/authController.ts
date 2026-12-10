import type { RequestHandler } from "express";
import { z } from "zod";
import { Role } from "../../generated/prisma/enums.js";
import { UnauthorizedError } from "../errors/AppError.js";
import { loginUser, registerUser } from "../services/authService.js";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum([Role.USER, Role.ADMIN]).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const register: RequestHandler = async (req, res) => {
  const input = registerSchema.parse(req.body);
  const result = await registerUser(input);
  res.status(201).json(result);
};

export const login: RequestHandler = async (req, res) => {
  const input = loginSchema.parse(req.body);
  const result = await loginUser(input);
  res.status(200).json(result);
};

export const me: RequestHandler = (req, res) => {
  if (!req.user) {
    throw new UnauthorizedError("Authentication is required");
  }
  res.status(200).json({ user: req.user });
};
