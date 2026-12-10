export function getJwtSecret(): string {
  const secret = process.env["JWT_SECRET"];
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return secret;
}

export function getDatabaseUrl(): string {
  return process.env["DATABASE_URL"] ?? "file:./dev.db";
}

export function getPort(): number {
  const raw = process.env["PORT"];
  const parsed = raw ? Number(raw) : 4000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4000;
}
