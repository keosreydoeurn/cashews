import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import bcrypt from "bcryptjs";
import { db } from "../db.js";
import { createToken, requireAuth } from "../auth.js";

const router = asyncRouter(Router());

router.post("/register", async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const password = String(req.body.password ?? "");
  if (name.length < 2 || name.length > 100) return res.status(400).json({ error: "Enter a name between 2 and 100 characters." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8 || password.length > 100) return res.status(400).json({ error: "Password must be at least 8 characters." });
  try {
    const result = await db.prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
      .run(name, email, await bcrypt.hash(password, 12));
    const user = { id: result.lastInsertRowid, name, email, role: "customer" };
    return res.status(201).json({ token: createToken(user), user });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "An account with that email already exists." });
    throw error;
  }
});

router.post("/login", async (req, res) => {
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const password = String(req.body.password ?? "");
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return res.status(401).json({ error: "Email or password is incorrect." });
  if (row.account_status !== "active") return res.status(403).json({ error: "This account is suspended. Contact the KROYA team for help." });
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  res.json({ token: createToken(user), user });
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await db.prepare("SELECT id, name, email, role, created_at AS createdAt FROM users WHERE id = ?").get(req.user.id);
  if (!user) return res.status(404).json({ error: "Account not found." });
  res.json({ user });
});

router.patch("/me", requireAuth, async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const email = String(req.body.email ?? "").trim().toLowerCase();
  if (name.length < 2 || name.length > 100) return res.status(400).json({ error: "Enter a name between 2 and 100 characters." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  try {
    await db.prepare("UPDATE users SET name = ?, email = ? WHERE id = ?").run(name, email, req.user.id);
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "An account with that email already exists." });
    throw error;
  }
  const user = await db.prepare("SELECT id, name, email, role, created_at AS createdAt FROM users WHERE id = ?").get(req.user.id);
  res.json({ user });
});

router.get("/me/addresses", requireAuth, async (req, res) => {
  const addresses = (await db.prepare(`
    SELECT id, recipient, phone, address, city, country, postal_code AS postalCode, is_default AS isDefault
    FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC
  `).all(req.user.id)).map((address) => ({ ...address, isDefault: Boolean(address.isDefault) }));
  res.json({ addresses });
});

router.post("/me/addresses", requireAuth, async (req, res) => {
  const recipient = String(req.body.recipient ?? "").trim();
  const phone = String(req.body.phone ?? "").trim();
  const address = String(req.body.address ?? "").trim();
  const city = String(req.body.city ?? "").trim();
  const country = String(req.body.country ?? "").trim();
  const postalCode = String(req.body.postalCode ?? "").trim();
  const isDefault = Boolean(req.body.isDefault);
  if (!recipient || recipient.length > 100 || !address || address.length > 250 || !city || city.length > 100 || !country || country.length > 100 || phone.length > 40 || postalCode.length > 30) {
    return res.status(400).json({ error: "Enter a recipient, street address, city and country. Keep each field within its stated limit." });
  }
  const add = db.transaction(async () => {
    const makeDefault = isDefault || !await db.prepare("SELECT id FROM addresses WHERE user_id = ?").get(req.user.id);
    if (makeDefault) {
      await db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(req.user.id);
    }
    return await db.prepare(`
      INSERT INTO addresses (user_id, recipient, phone, address, city, country, postal_code, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, recipient, phone, address, city, country, postalCode, makeDefault ? 1 : 0);
  });
  const result = await add();
  const saved = await db.prepare(`
    SELECT id, recipient, phone, address, city, country, postal_code AS postalCode, is_default AS isDefault
    FROM addresses WHERE id = ? AND user_id = ?
  `).get(result.lastInsertRowid, req.user.id);
  res.status(201).json({ address: { ...saved, isDefault: Boolean(saved.isDefault) } });
});

router.patch("/me/addresses/:id", requireAuth, async (req, res) => {
  const existing = await db.prepare("SELECT id FROM addresses WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: "Saved address not found." });
  const allowed = ["recipient", "phone", "address", "city", "country", "postalCode", "isDefault"];
  const values = Object.fromEntries(allowed.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  if ("recipient" in values) values.recipient = String(values.recipient).trim();
  if ("phone" in values) values.phone = String(values.phone).trim();
  if ("address" in values) values.address = String(values.address).trim();
  if ("city" in values) values.city = String(values.city).trim();
  if ("country" in values) values.country = String(values.country).trim();
  if ("postalCode" in values) values.postal_code = String(values.postalCode).trim();
  delete values.postalCode;
  if ("isDefault" in values) values.is_default = values.isDefault ? 1 : 0;
  delete values.isDefault;
  if (["recipient", "address", "city", "country"].some((key) => key in values && !values[key])) {
    return res.status(400).json({ error: "Recipient, street address, city and country cannot be empty." });
  }
  const save = db.transaction(async () => {
    if (values.is_default) await db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(req.user.id);
    const columns = Object.keys(values);
    if (columns.length) {
      await db.prepare(`UPDATE addresses SET ${columns.map((key) => `${key} = @${key}`).join(", ")} WHERE id = @id AND user_id = @userId`)
        .run({ ...values, id: existing.id, userId: req.user.id });
    }
  });
  await save();
  const saved = await db.prepare(`
    SELECT id, recipient, phone, address, city, country, postal_code AS postalCode, is_default AS isDefault
    FROM addresses WHERE id = ? AND user_id = ?
  `).get(existing.id, req.user.id);
  res.json({ address: { ...saved, isDefault: Boolean(saved.isDefault) } });
});

router.delete("/me/addresses/:id", requireAuth, async (req, res) => {
  const existing = await db.prepare("SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: "Saved address not found." });
  const remove = db.transaction(async () => {
    await db.prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?").run(existing.id, req.user.id);
    if (existing.is_default) {
      const next = await db.prepare("SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
      if (next) await db.prepare("UPDATE addresses SET is_default = 1 WHERE id = ?").run(next.id);
    }
  });
  await remove();
  res.status(204).end();
});

export default router;
