import { Router } from "express";
import { db } from "../db.js";

const router = Router();
router.post("/inquiries", (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const company = String(req.body.company ?? "").trim();
  const country = String(req.body.country ?? "").trim();
  const quantity = String(req.body.quantity ?? "").trim();
  const message = String(req.body.message ?? "").trim();
  if (!name || !company || !country || !quantity || message.length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Complete all fields and include a valid email and message (at least 10 characters)." });
  }
  db.prepare("INSERT INTO wholesale_inquiries (name, email, company, country, quantity, message) VALUES (?, ?, ?, ?, ?, ?)")
    .run(name, email, company, country, quantity, message);
  res.status(201).json({ message: "Thanks for your inquiry. Our team will be in touch soon." });
});

export default router;
