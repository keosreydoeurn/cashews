import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import { db } from "../db.js";

const router = asyncRouter(Router());
router.post("/newsletter", async (req, res) => {
  const email = String(req.body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  try {
    await db.prepare("INSERT INTO newsletter_subscribers (email) VALUES (?)").run(email);
    res.status(201).json({ message: "You're on the list. Thank you!" });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "This email is already subscribed." });
    throw error;
  }
});

router.post("/contact", async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const subject = String(req.body.subject ?? "").trim();
  const message = String(req.body.message ?? "").trim();
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !subject || subject.length > 150 || message.length < 10 || message.length > 2000) {
    return res.status(400).json({ error: "Enter your name, a valid email, a short subject and a message between 10 and 2,000 characters." });
  }
  await db.prepare("INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)")
    .run(name, email, subject, message);
  res.status(201).json({ message: "Thanks for getting in touch. Our team will follow up soon." });
});

export default router;
