import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import { db } from "../db.js";
import { requireAuth } from "../auth.js";

const router = asyncRouter(Router());
router.post("/inquiries", requireAuth, async (req, res) => {
  const account = await db.prepare("SELECT name, email FROM users WHERE id = ?").get(req.user.id);
  if (!account) return res.status(404).json({ error: "Account not found." });
  const name = account.name;
  const email = account.email;
  const company = String(req.body.company ?? "").trim();
  const country = String(req.body.country ?? "").trim();
  const quantity = String(req.body.quantity ?? "").trim();
  const message = String(req.body.message ?? "").trim();
  if (!company || !country || !quantity || message.length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Complete all fields and include a valid email and message (at least 10 characters)." });
  }
  await db.prepare("INSERT INTO wholesale_inquiries (name, email, company, country, quantity, message) VALUES (?, ?, ?, ?, ?, ?)")
    .run(name, email, company, country, quantity, message);
  res.status(201).json({ message: "Thanks for your inquiry. Our team will be in touch soon." });
});

export default router;
