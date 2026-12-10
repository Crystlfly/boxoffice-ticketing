import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { authenticate, requireAdmin } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

interface JwtPayload {
  userId: number;
  email: string;
  role: "USER" | "ADMIN";
}

function getJwtSecret(): string {
  return process.env["JWT_SECRET"] ?? "test-jwt-secret";
}

describe("Auth API integration tests", () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("POST /api/auth/register", () => {
    it("registers a new user with default USER role and returns a JWT", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Alice User",
        email: "alice@example.com",
        password: "password123",
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf("string");
      expect(res.body.user).toMatchObject({
        name: "Alice User",
        email: "alice@example.com",
        role: "USER",
      });
      expect(res.body.user.id).toBeTypeOf("number");
      expect(res.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, getJwtSecret()) as JwtPayload;
      expect(decoded.userId).toBe(res.body.user.id);
      expect(decoded.email).toBe("alice@example.com");
      expect(decoded.role).toBe("USER");

      const dbUser = await prisma.user.findUnique({
        where: { email: "alice@example.com" },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser?.passwordHash).not.toBe("password123");
    });

    it("registers an ADMIN user when role ADMIN is explicitly provided", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Admin User",
        email: "admin@example.com",
        password: "adminpassword123",
        role: "ADMIN",
      });

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({
        name: "Admin User",
        email: "admin@example.com",
        role: "ADMIN",
      });

      const decoded = jwt.verify(res.body.token, getJwtSecret()) as JwtPayload;
      expect(decoded.role).toBe("ADMIN");
    });

    it("rejects duplicate email registration with 409", async () => {
      await request(app).post("/api/auth/register").send({
        name: "First User",
        email: "duplicate@example.com",
        password: "password123",
      });

      const res = await request(app).post("/api/auth/register").send({
        name: "Second User",
        email: "DUPLICATE@example.com",
        password: "password456",
      });

      expect(res.status).toBe(409);
      expect(res.body.message).toBeTypeOf("string");
    });

    it("rejects invalid payloads with 400 validation errors", async () => {
      const invalidPayloads = [
        { name: "", email: "valid@example.com", password: "password123" },
        { name: "Valid Name", email: "not-an-email", password: "password123" },
        { name: "Valid Name", email: "valid@example.com", password: "123" },
        {
          name: "Valid Name",
          email: "valid@example.com",
          password: "password123",
          role: "SUPERADMIN",
        },
        {},
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app).post("/api/auth/register").send(payload);
        expect(res.status).toBe(400);
        expect(res.body.message).toBeTypeOf("string");
      }
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send({
        name: "Login User",
        email: "login@example.com",
        password: "secretPassword1",
      });
    });

    it("logs in with valid credentials (case-insensitive email) and returns a valid JWT", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "LOGIN@example.com",
        password: "secretPassword1",
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf("string");
      expect(res.body.user).toMatchObject({
        name: "Login User",
        email: "login@example.com",
        role: "USER",
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, getJwtSecret()) as JwtPayload;
      expect(decoded.userId).toBe(res.body.user.id);
      expect(decoded.email).toBe("login@example.com");
      expect(decoded.role).toBe("USER");
    });

    it("rejects wrong password with 401", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "login@example.com",
        password: "wrongPassword",
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBeTypeOf("string");
      expect(res.body.token).toBeUndefined();
    });

    it("rejects non-existent email with 401", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "nobody@example.com",
        password: "secretPassword1",
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBeTypeOf("string");
    });

    it("rejects malformed login body with 400", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "bad-email",
        password: "",
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBeTypeOf("string");
    });
  });

  describe("Auth middleware (JWT verification & admin role guard)", () => {
    const guardTestApp = express();
    guardTestApp.get("/protected", authenticate, (req, res) => {
      res.json({ user: req.user });
    });
    guardTestApp.get("/admin-only", authenticate, requireAdmin, (req, res) => {
      res.json({ ok: true, user: req.user });
    });
    guardTestApp.use(errorHandler);

    it("rejects requests without a Bearer token or with an invalid token", async () => {
      const missingRes = await request(guardTestApp).get("/protected");
      expect(missingRes.status).toBe(401);

      const badRes = await request(guardTestApp)
        .get("/protected")
        .set("Authorization", "Bearer invalid.jwt.token");
      expect(badRes.status).toBe(401);
    });

    it("allows USER on authenticated routes and rejects USER on admin-only routes with 403", async () => {
      const registerRes = await request(app).post("/api/auth/register").send({
        name: "Regular User",
        email: "regular@example.com",
        password: "password123",
      });
      const userToken = registerRes.body.token as string;

      const protectedRes = await request(guardTestApp)
        .get("/protected")
        .set("Authorization", `Bearer ${userToken}`);
      expect(protectedRes.status).toBe(200);
      expect(protectedRes.body.user).toMatchObject({
        email: "regular@example.com",
        role: "USER",
      });

      const adminRes = await request(guardTestApp)
        .get("/admin-only")
        .set("Authorization", `Bearer ${userToken}`);
      expect(adminRes.status).toBe(403);
    });

    it("allows ADMIN on admin-only routes", async () => {
      const registerRes = await request(app).post("/api/auth/register").send({
        name: "Admin User",
        email: "admin-guard@example.com",
        password: "password123",
        role: "ADMIN",
      });
      const adminToken = registerRes.body.token as string;

      const adminRes = await request(guardTestApp)
        .get("/admin-only")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.ok).toBe(true);
    });

    it("returns current user on GET /api/auth/me when authenticated", async () => {
      const unauthRes = await request(app).get("/api/auth/me");
      expect(unauthRes.status).toBe(401);

      const registerRes = await request(app).post("/api/auth/register").send({
        name: "Me User",
        email: "me@example.com",
        password: "password123",
      });

      const meRes = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${registerRes.body.token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        userId: registerRes.body.user.id,
        email: "me@example.com",
        role: "USER",
      });
    });
  });
});
