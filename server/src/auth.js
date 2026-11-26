import jwt from "jsonwebtoken";
import { db } from "./db.js";
import "dotenv/config";

const secret = process.env.JWT_SECRET;
if (!secret || secret === "replace-this-with-a-long-random-secret") {
  if (process.env.NODE_ENV === "production") throw new Error("Set a unique JWT_SECRET before running in production.");
}

export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name, email: user.email }, secret ?? "development-only-secret", { expiresIn: "7d" });
}

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Please sign in to continue." });
  let claims;
  try {
    claims = jwt.verify(token, secret ?? "development-only-secret");
  } catch {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  const account = db.prepare("SELECT role, account_status AS status FROM users WHERE id = ?").get(claims.id);
  if (!account || account.status !== "active") return res.status(401).json({ error: "This account is unavailable. Contact the KROYA team for help." });
  req.user = { ...claims, role: account.role };
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
  next();
}
