import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import express from "express";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "../db.js";
import { requireAdmin, requireAuth } from "../auth.js";

const router = asyncRouter(Router());
const here = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.resolve(here, "..", "..", "data", "uploads");
const receiptDirectory = path.resolve(here, "..", "..", "data", "payment-receipts");
const rawImage = express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" });
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
router.use(requireAuth, requireAdmin);

function salesPeriod(period) {
  const options = {
    daily: { format: "%Y-%m-%d", since: "-6 days" },
    weekly: { format: "%Y-%W", since: "-56 days" },
    monthly: { format: "%Y-%m", since: "-11 months" },
    yearly: { format: "%Y", since: "-4 years" }
  };
  return options[period] ?? options.monthly;
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(text.trim()) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function sendCsv(res, filename, columns, rows) {
  const content = [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(`\uFEFF${content}`);
}

router.get("/overview", async (req, res) => {
  const period = String(req.query.period ?? "monthly");
  const { format, since } = salesPeriod(period);
  const stats = await db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'refunded') THEN total ELSE 0 END), 0) AS sales,
      COUNT(*) AS orders,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingOrders,
      SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS completedOrders
    FROM orders
  `).get();
  const customerCount = await db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'").get();
  const productCount = await db.prepare("SELECT COUNT(*) AS count FROM products WHERE published = 1").get();
  const customers = customerCount.count;
  const products = productCount.count;
  const lowStock = await db.prepare(`
    SELECT id, name, stock, reserved_stock AS reservedStock, stock - reserved_stock AS availableStock, stock_threshold AS threshold
    FROM products WHERE published = 1 AND stock - reserved_stock <= stock_threshold
    ORDER BY stock - reserved_stock, name
  `).all();
  const bestSelling = await db.prepare(`
    SELECT oi.product_id AS productId, oi.product_name AS name, SUM(oi.quantity) AS units,
           ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.status NOT IN ('cancelled', 'refunded')
    GROUP BY oi.product_id, oi.product_name ORDER BY units DESC LIMIT 5
  `).all();
  const series = await db.prepare(`
    SELECT strftime(?, created_at) AS bucket,
           ROUND(SUM(total), 2) AS revenue,
           COUNT(*) AS orders
    FROM orders
    WHERE status NOT IN ('cancelled', 'refunded') AND date(created_at) >= date('now', ?)
    GROUP BY bucket ORDER BY bucket
  `).all(format, since);
  res.json({
    sales: Number(stats.sales),
    orders: Number(stats.orders),
    pendingOrders: Number(stats.pendingOrders ?? 0),
    completedOrders: Number(stats.completedOrders ?? 0),
    customers,
    products,
    lowStock,
    bestSelling,
    series,
    period: ["daily", "weekly", "monthly", "yearly"].includes(period) ? period : "monthly"
  });
});

router.get("/customers", async (_req, res) => {
  const customers = await db.prepare(`
    SELECT u.id, u.name, u.email, u.account_status AS status, u.created_at AS createdAt,
           COUNT(DISTINCT o.id) AS orders,
           COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled', 'refunded') THEN o.total ELSE 0 END), 0) AS spent
    FROM users u LEFT JOIN orders o ON o.user_id = u.id
    WHERE u.role = 'customer'
    GROUP BY u.id ORDER BY u.id DESC
  `).all();
  res.json({ customers });
});

router.get("/customers/:id", async (req, res) => {
  const customer = await db.prepare(`
    SELECT id, name, email, account_status AS status, created_at AS createdAt
    FROM users WHERE id = ? AND role = 'customer'
  `).get(req.params.id);
  if (!customer) return res.status(404).json({ error: "Customer not found." });
  const addresses = await db.prepare(`
    SELECT id, recipient, phone, address, city, country, postal_code AS postalCode, is_default AS isDefault
    FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC
  `).all(customer.id);
  const orders = await db.prepare(`
    SELECT id, status, total, created_at AS createdAt
    FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 20
  `).all(customer.id);
  res.json({ customer, addresses, orders });
});

router.patch("/customers/:id/status", async (req, res) => {
  const status = String(req.body.status ?? "");
  if (!["active", "suspended"].includes(status)) return res.status(400).json({ error: "Customer status must be active or suspended." });
  const result = await db.prepare("UPDATE users SET account_status = ? WHERE id = ? AND role = 'customer'").run(status, req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Customer not found." });
  res.json({ id: Number(req.params.id), status });
});

router.get("/categories", async (_req, res) => {
  res.json({ categories: await db.prepare("SELECT id, name, description, active FROM product_categories ORDER BY name").all() });
});

router.post("/categories", async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const description = String(req.body.description ?? "").trim();
  if (!name || name.length > 80 || description.length > 500) return res.status(400).json({ error: "Enter a category name (up to 80 characters) and description (up to 500 characters)." });
  try {
    const result = await db.prepare("INSERT INTO product_categories (name, description) VALUES (?, ?)").run(name, description);
    res.status(201).json({ category: await db.prepare("SELECT id, name, description, active FROM product_categories WHERE id = ?").get(result.lastInsertRowid) });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That category already exists." });
    throw error;
  }
});

router.patch("/categories/:id", async (req, res) => {
  const existing = await db.prepare("SELECT id, name FROM product_categories WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Category not found." });
  const updates = {};
  if (req.body.name !== undefined) {
    updates.name = String(req.body.name).trim();
    if (!updates.name || updates.name.length > 80) return res.status(400).json({ error: "Category name must be between 1 and 80 characters." });
  }
  if (req.body.description !== undefined) {
    updates.description = String(req.body.description).trim();
    if (updates.description.length > 500) return res.status(400).json({ error: "Category description must be no more than 500 characters." });
  }
  if (req.body.active !== undefined) updates.active = req.body.active ? 1 : 0;
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide at least one category field to update." });
  try {
    await db.prepare(`UPDATE product_categories SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE id = @id`)
      .run({ ...updates, id: req.params.id });
    const category = await db.prepare("SELECT id, name, description, active FROM product_categories WHERE id = ?").get(req.params.id);
    if (updates.name) await db.prepare("UPDATE products SET category = ? WHERE category = ?").run(updates.name, existing.name);
    res.json({ category });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That category name already exists." });
    throw error;
  }
});

router.delete("/categories/:id", async (req, res) => {
  const category = await db.prepare("SELECT id, name FROM product_categories WHERE id = ?").get(req.params.id);
  if (!category) return res.status(404).json({ error: "Category not found." });
  await db.prepare("UPDATE product_categories SET active = 0 WHERE id = ?").run(category.id);
  res.json({ archived: true });
});

router.get("/inventory", async (_req, res) => {
  const products = await db.prepare(`
    SELECT id, name, category, stock, reserved_stock AS reservedStock,
           stock - reserved_stock AS availableStock, stock_threshold AS threshold, published
    FROM products ORDER BY name
  `).all();
  const batches = await db.prepare(`
    SELECT b.id, b.product_id AS productId, p.name AS productName, b.batch_code AS batchCode,
           b.expiry_date AS expiryDate, b.quantity, b.remaining_quantity AS remainingQuantity,
           b.reserved_quantity AS reservedQuantity, b.damaged_quantity AS damagedQuantity
    FROM product_batches b JOIN products p ON p.id = b.product_id
    ORDER BY CASE WHEN b.expiry_date IS NULL THEN 1 ELSE 0 END, b.expiry_date, b.id
  `).all();
  res.json({ products, batches });
});

router.get("/inventory/products/:id", async (req, res) => {
  const product = await db.prepare(`
    SELECT id, name, stock, reserved_stock AS reservedStock,
           stock - reserved_stock AS availableStock, stock_threshold AS threshold
    FROM products WHERE id = ?
  `).get(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found." });
  const batches = await db.prepare(`
    SELECT id, batch_code AS batchCode, expiry_date AS expiryDate, quantity,
           remaining_quantity AS remainingQuantity, reserved_quantity AS reservedQuantity,
           damaged_quantity AS damagedQuantity, created_at AS createdAt
    FROM product_batches WHERE product_id = ? ORDER BY created_at DESC
  `).all(product.id);
  const movements = await db.prepare(`
    SELECT id, batch_id AS batchId, movement_type AS type, quantity_delta AS quantityDelta,
           reference_type AS referenceType, reference_id AS referenceId, notes, created_at AS createdAt
    FROM inventory_movements WHERE product_id = ? ORDER BY id DESC LIMIT 100
  `).all(product.id);
  res.json({ product, batches, movements });
});

router.get("/inventory/movements", async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const movements = await db.prepare(`
    SELECT m.id, m.product_id AS productId, p.name AS productName, m.batch_id AS batchId,
           m.movement_type AS type, m.quantity_delta AS quantityDelta,
           m.reference_type AS referenceType, m.reference_id AS referenceId,
           m.notes, m.created_at AS createdAt
    FROM inventory_movements m JOIN products p ON p.id = m.product_id
    ORDER BY m.id DESC LIMIT ?
  `).all(limit);
  res.json({ movements });
});

router.post("/inventory/movements", async (req, res) => {
  const productId = Number(req.body.productId);
  const type = String(req.body.type ?? "");
  const quantity = Number(req.body.quantity);
  const product = await db.prepare("SELECT id, stock, reserved_stock AS reservedStock FROM products WHERE id = ?").get(productId);
  if (!product) return res.status(404).json({ error: "Product not found." });
  if (!["incoming", "adjustment", "damaged", "expired"].includes(type)) return res.status(400).json({ error: "Choose incoming, adjustment, damaged or expired stock." });
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 100000) return res.status(400).json({ error: "Quantity must be a whole number between 1 and 100,000." });
  const notes = String(req.body.notes ?? "").trim().slice(0, 500);
  const batchCode = String(req.body.batchCode ?? "").trim().slice(0, 80);
  const expiryDate = req.body.expiryDate ? String(req.body.expiryDate) : null;
  if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return res.status(400).json({ error: "Expiry date must use YYYY-MM-DD format." });
  if (type === "incoming" && !batchCode) return res.status(400).json({ error: "Enter a batch code for new stock." });
  const result = await db.transaction(async () => {
    let remaining = quantity;
    if (type === "incoming") {
      const batch = await db.prepare(`
        INSERT INTO product_batches (product_id, batch_code, expiry_date, quantity, remaining_quantity)
        VALUES (?, ?, ?, ?, ?)
      `).run(product.id, batchCode, expiryDate, quantity, quantity);
      await db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?").run(quantity, product.id);
      await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes, created_by) VALUES (?, ?, ?, ?, 'manual', ?, ?)")
        .run(product.id, batch.lastInsertRowid, type, quantity, notes, req.user.id);
    } else {
      const requestedDelta = type === "adjustment" && req.body.delta !== undefined ? Number(req.body.delta) : -quantity;
      if (!Number.isInteger(requestedDelta) || requestedDelta === 0 || Math.abs(requestedDelta) > 100000) throw new Error("Adjustment delta must be a non-zero whole number.");
      if (requestedDelta > 0) {
        const code = batchCode || `ADJ-${Date.now()}`;
        const batch = await db.prepare("INSERT INTO product_batches (product_id, batch_code, expiry_date, quantity, remaining_quantity) VALUES (?, ?, ?, ?, ?)")
          .run(product.id, code, expiryDate, requestedDelta, requestedDelta);
        await db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?").run(requestedDelta, product.id);
        await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes, created_by) VALUES (?, ?, 'adjustment', ?, 'manual', ?, ?)")
          .run(product.id, batch.lastInsertRowid, requestedDelta, notes, req.user.id);
      } else {
        remaining = Math.abs(requestedDelta);
        if (remaining > product.stock - product.reservedStock) throw new Error("Adjustment exceeds available stock; reserved units cannot be removed.");
        const batches = await db.prepare(`
          SELECT id, remaining_quantity AS remainingQuantity, reserved_quantity AS reservedQuantity
          FROM product_batches WHERE product_id = ? ${req.body.batchId ? "AND id = ?" : ""}
          ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END, expiry_date, id
        `).all(...(req.body.batchId ? [product.id, Number(req.body.batchId)] : [product.id]));
        for (const batch of batches) {
          if (!remaining) break;
          const removable = batch.remainingQuantity - batch.reservedQuantity;
          const take = Math.min(remaining, removable);
          if (!take) continue;
          await db.prepare("UPDATE product_batches SET remaining_quantity = remaining_quantity - ?, damaged_quantity = damaged_quantity + ? WHERE id = ?")
            .run(take, type === "damaged" ? take : 0, batch.id);
          await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes, created_by) VALUES (?, ?, ?, ?, 'manual', ?, ?)")
            .run(product.id, batch.id, type, -take, notes, req.user.id);
          remaining -= take;
        }
        if (remaining) throw new Error("There is not enough unreserved stock in the selected batch.");
        await db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?").run(Math.abs(requestedDelta), product.id);
      }
    }
    return await db.prepare(`
      SELECT id, name, stock, reserved_stock AS reservedStock,
             stock - reserved_stock AS availableStock, stock_threshold AS threshold
      FROM products WHERE id = ?
    `).get(product.id);
  })();
  try {
    res.status(201).json({ product: await result() });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That batch code already exists for this product." });
    res.status(400).json({ error: error.message });
  }
});

router.get("/payments", async (_req, res) => {
  const payments = await db.prepare(`
    SELECT p.id, p.order_id AS orderId, p.method, p.amount, p.status, p.reference,
           CASE WHEN p.receipt_path = '' THEN 0 ELSE 1 END AS hasReceipt,
           p.notes, p.updated_at AS updatedAt,
           u.name AS customerName, u.email AS customerEmail,
           COALESCE((SELECT SUM(r.amount) FROM refunds r WHERE r.payment_id = p.id), 0) AS refundedAmount
    FROM payments p JOIN orders o ON o.id = p.order_id JOIN users u ON u.id = o.user_id
    ORDER BY p.id DESC
  `).all();
  res.json({ payments });
});

router.get("/payments/:id/events", async (req, res) => {
  const payment = await db.prepare("SELECT id FROM payments WHERE id = ?").get(req.params.id);
  if (!payment) return res.status(404).json({ error: "Payment not found." });
  const events = await db.prepare("SELECT id, status, amount, reference, notes, created_at AS createdAt FROM payment_events WHERE payment_id = ? ORDER BY id DESC").all(payment.id);
  const refunds = await db.prepare("SELECT id, amount, reference, notes, status, created_at AS createdAt FROM refunds WHERE payment_id = ? ORDER BY id DESC").all(payment.id);
  res.json({ events, refunds });
});

router.get("/payments/:id/receipt", async (req, res) => {
  const payment = await db.prepare("SELECT receipt_path AS receiptPath FROM payments WHERE id = ?").get(req.params.id);
  if (!payment) return res.status(404).json({ error: "Payment not found." });
  const filename = path.basename(payment.receiptPath);
  if (!filename || filename !== payment.receiptPath || !/^receipt-[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(filename)) {
    return res.status(404).json({ error: "No payment receipt is available." });
  }
  const absolutePath = path.join(receiptDirectory, filename);
  if (!fs.existsSync(absolutePath)) return res.status(404).json({ error: "The stored payment receipt is missing." });
  res.setHeader("Cache-Control", "private, no-store");
  res.sendFile(absolutePath);
});

router.patch("/payments/:id", async (req, res) => {
  const payment = await db.prepare("SELECT * FROM payments WHERE id = ?").get(req.params.id);
  if (!payment) return res.status(404).json({ error: "Payment not found." });
  const status = req.body.status === undefined ? payment.status : String(req.body.status);
  if (!["unpaid", "paid", "failed"].includes(status)) return res.status(400).json({ error: "Payment status must be unpaid, paid or failed. Record refunds separately." });
  const reference = req.body.reference === undefined ? payment.reference : String(req.body.reference).trim().slice(0, 160);
  const notes = req.body.notes === undefined ? payment.notes : String(req.body.notes).trim().slice(0, 500);
  const update = db.transaction(async () => {
    await db.prepare("UPDATE payments SET status = ?, reference = ?, notes = ?, verified_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(status, reference, notes, status === "paid" ? req.user.id : payment.verified_by, payment.id);
    if (status !== payment.status || reference !== payment.reference || notes !== payment.notes) {
      await db.prepare("INSERT INTO payment_events (payment_id, status, amount, reference, notes, actor_id) VALUES (?, ?, ?, ?, ?, ?)")
        .run(payment.id, status, payment.amount, reference, notes, req.user.id);
    }
  });
  await update();
  res.json({ payment: await db.prepare("SELECT id, order_id AS orderId, method, amount, status, reference, receipt_path AS receiptPath, notes, updated_at AS updatedAt FROM payments WHERE id = ?").get(payment.id) });
});

router.post("/payments/:id/receipt", rawImage, async (req, res) => {
  const payment = await db.prepare("SELECT id FROM payments WHERE id = ?").get(req.params.id);
  if (!payment) return res.status(404).json({ error: "Payment not found." });
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: "Choose an image receipt to upload." });
  const mime = req.headers["content-type"];
  const formats = {
    "image/jpeg": { extension: "jpg", signature: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
    "image/png": { extension: "png", signature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
    "image/webp": { extension: "webp", signature: (buffer) => buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" }
  };
  const format = formats[mime];
  if (!format || !format.signature(req.body)) return res.status(415).json({ error: "Upload a valid JPEG, PNG or WebP receipt." });
  fs.mkdirSync(receiptDirectory, { recursive: true });
  const filename = `receipt-${randomUUID()}.${format.extension}`;
  const absolutePath = path.join(receiptDirectory, filename);
  fs.writeFileSync(absolutePath, req.body, { flag: "wx" });
  try {
    await db.prepare("UPDATE payments SET receipt_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(filename, payment.id);
    await db.prepare("INSERT INTO payment_events (payment_id, status, amount, reference, notes, actor_id) SELECT id, status, amount, reference, 'Receipt uploaded for manual review', ? FROM payments WHERE id = ?")
      .run(req.user.id, payment.id);
    res.status(201).json({ hasReceipt: true });
  } catch (error) {
    fs.unlinkSync(absolutePath);
    throw error;
  }
});

router.post("/payments/:id/refunds", async (req, res) => {
  const payment = await db.prepare("SELECT * FROM payments WHERE id = ?").get(req.params.id);
  if (!payment) return res.status(404).json({ error: "Payment not found." });
  if (payment.status !== "paid") return res.status(409).json({ error: "Only a manually verified payment can be marked for refund." });
  const order = await db.prepare("SELECT status FROM orders WHERE id = ?").get(payment.order_id);
  if (!["delivered", "cancelled"].includes(order.status)) return res.status(409).json({ error: "Complete or cancel the order before recording a refund, so reserved inventory remains correct." });
  const amount = roundMoney(req.body.amount);
  const refundTotal = await db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM refunds WHERE payment_id = ?").get(payment.id);
  const refunded = Number(refundTotal.total);
  const remaining = roundMoney(payment.amount - refunded);
  if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) return res.status(400).json({ error: `Refund amount must be greater than zero and no more than $${remaining.toFixed(2)}.` });
  const reference = String(req.body.reference ?? "").trim().slice(0, 160);
  const notes = String(req.body.notes ?? "").trim().slice(0, 500);
  const recordRefund = db.transaction(async () => {
    await db.prepare("INSERT INTO refunds (payment_id, amount, reference, notes, recorded_by) VALUES (?, ?, ?, ?, ?)")
      .run(payment.id, amount, reference, notes, req.user.id);
    const isFullRefund = amount >= remaining;
    if (isFullRefund) {
      await db.prepare("UPDATE payments SET status = 'refunded', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(payment.id);
      await db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?").run(payment.order_id);
      await db.prepare("INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, 'refunded', ?, ?)")
        .run(payment.order_id, notes || "Full refund recorded manually; provider refund must be completed separately.", req.user.id);
    }
    await db.prepare("INSERT INTO payment_events (payment_id, status, amount, reference, notes, actor_id) VALUES (?, ?, ?, ?, ?, ?)")
      .run(payment.id, isFullRefund ? "refunded" : "partial-refund", amount, reference, notes, req.user.id);
  });
  await recordRefund();
  res.status(201).json({ refundedAmount: roundMoney(refunded + amount), remaining: roundMoney(remaining - amount) });
});

router.get("/shipping/zones", async (_req, res) => {
  const zones = await db.prepare("SELECT id, name, country, active, manual_quote AS manualQuote FROM shipping_zones ORDER BY name").all();
  const methods = await db.prepare("SELECT id, zone_id AS zoneId, name, fee, free_threshold AS freeThreshold, active FROM shipping_methods ORDER BY zone_id, name").all();
  res.json({ zones, methods });
});

router.post("/shipping/zones", async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const country = String(req.body.country ?? "").trim();
  if (!name || name.length > 80 || !country || country.length > 80) return res.status(400).json({ error: "Enter a zone name and country, each no more than 80 characters." });
  try {
    const manualQuote = req.body.manualQuote !== false;
    const active = req.body.active === undefined ? (manualQuote ? 0 : 1) : req.body.active ? 1 : 0;
    const result = await db.prepare("INSERT INTO shipping_zones (name, country, active, manual_quote) VALUES (?, ?, ?, ?)")
      .run(name, country, active, manualQuote ? 1 : 0);
    res.status(201).json({ zone: await db.prepare("SELECT id, name, country, active, manual_quote AS manualQuote FROM shipping_zones WHERE id = ?").get(result.lastInsertRowid) });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That shipping zone already exists." });
    throw error;
  }
});

router.patch("/shipping/zones/:id", async (req, res) => {
  const updates = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim().slice(0, 80);
  if (req.body.country !== undefined) updates.country = String(req.body.country).trim().slice(0, 80);
  if (req.body.active !== undefined) updates.active = req.body.active ? 1 : 0;
  if (req.body.manualQuote !== undefined) updates.manual_quote = req.body.manualQuote ? 1 : 0;
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a shipping-zone field to update." });
  try {
    const result = await db.prepare(`UPDATE shipping_zones SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE id = @id`)
      .run({ ...updates, id: req.params.id });
    if (!result.changes) return res.status(404).json({ error: "Shipping zone not found." });
    res.json({ zone: await db.prepare("SELECT id, name, country, active, manual_quote AS manualQuote FROM shipping_zones WHERE id = ?").get(req.params.id) });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That shipping zone name already exists." });
    throw error;
  }
});

router.post("/shipping/methods", async (req, res) => {
  const zoneId = Number(req.body.zoneId);
  const name = String(req.body.name ?? "").trim();
  const fee = Number(req.body.fee);
  const freeThreshold = req.body.freeThreshold === "" || req.body.freeThreshold === undefined || req.body.freeThreshold === null ? null : Number(req.body.freeThreshold);
  const zone = await db.prepare("SELECT id FROM shipping_zones WHERE id = ?").get(zoneId);
  if (!zone) return res.status(404).json({ error: "Shipping zone not found." });
  if (!name || name.length > 100 || !Number.isFinite(fee) || fee < 0 || (freeThreshold !== null && (!Number.isFinite(freeThreshold) || freeThreshold < 0))) {
    return res.status(400).json({ error: "Enter a method name, non-negative fee and optional non-negative free-shipping threshold." });
  }
  const result = await db.prepare("INSERT INTO shipping_methods (zone_id, name, fee, free_threshold, active) VALUES (?, ?, ?, ?, ?)")
    .run(zoneId, name, fee, freeThreshold, req.body.active === false ? 0 : 1);
  res.status(201).json({ method: await db.prepare("SELECT id, zone_id AS zoneId, name, fee, free_threshold AS freeThreshold, active FROM shipping_methods WHERE id = ?").get(result.lastInsertRowid) });
});

router.patch("/shipping/methods/:id", async (req, res) => {
  const allowed = { name: "name", fee: "fee", freeThreshold: "free_threshold", active: "active" };
  const updates = {};
  for (const [field, column] of Object.entries(allowed)) {
    if (req.body[field] === undefined) continue;
    if (field === "name") updates[column] = String(req.body[field]).trim();
    else if (field === "active") updates[column] = req.body[field] ? 1 : 0;
    else if (field === "freeThreshold" && (req.body[field] === "" || req.body[field] === null)) updates[column] = null;
    else updates[column] = Number(req.body[field]);
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a delivery method field to update." });
  if ("name" in updates && (!updates.name || updates.name.length > 100)) return res.status(400).json({ error: "Method name must be between 1 and 100 characters." });
  if (("fee" in updates && (!Number.isFinite(updates.fee) || updates.fee < 0)) ||
      ("free_threshold" in updates && updates.free_threshold !== null && (!Number.isFinite(updates.free_threshold) || updates.free_threshold < 0))) {
    return res.status(400).json({ error: "Delivery fees and thresholds must be non-negative numbers." });
  }
  const result = await db.prepare(`UPDATE shipping_methods SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE id = @id`)
    .run({ ...updates, id: req.params.id });
  if (!result.changes) return res.status(404).json({ error: "Shipping method not found." });
  res.json({ method: await db.prepare("SELECT id, zone_id AS zoneId, name, fee, free_threshold AS freeThreshold, active FROM shipping_methods WHERE id = ?").get(req.params.id) });
});

router.delete("/shipping/methods/:id", async (req, res) => {
  const result = await db.prepare("UPDATE shipping_methods SET active = 0 WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Shipping method not found." });
  res.json({ archived: true });
});

router.get("/marketing/discount-codes", async (_req, res) => {
  const discountCodes = await db.prepare(`
    SELECT code, discount_type AS type, amount, minimum_subtotal AS minimumSubtotal,
           active, expires_at AS expiresAt, max_redemptions AS maxRedemptions, redemptions
    FROM discount_codes ORDER BY code
  `).all();
  res.json({ discountCodes });
});

router.post("/marketing/discount-codes", async (req, res) => {
  const code = String(req.body.code ?? "").trim().toUpperCase();
  const type = String(req.body.type ?? "");
  const amount = Number(req.body.amount);
  const minimumSubtotal = Number(req.body.minimumSubtotal ?? 0);
  const maxRedemptions = req.body.maxRedemptions === "" || req.body.maxRedemptions === undefined || req.body.maxRedemptions === null ? null : Number(req.body.maxRedemptions);
  if (!/^[A-Z0-9_-]{3,30}$/.test(code) || !["percent", "fixed"].includes(type) || !Number.isFinite(amount) || amount <= 0 ||
      (type === "percent" && amount > 100) || !Number.isFinite(minimumSubtotal) || minimumSubtotal < 0 ||
      (maxRedemptions !== null && (!Number.isInteger(maxRedemptions) || maxRedemptions < 1))) {
    return res.status(400).json({ error: "Enter a 3–30 character code, valid discount type and amount, minimum spend and optional redemption limit." });
  }
  try {
    await db.prepare(`
      INSERT INTO discount_codes (code, discount_type, amount, minimum_subtotal, active, expires_at, max_redemptions)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(code, type, amount, minimumSubtotal, req.body.active === false ? 0 : 1, req.body.expiresAt || null, maxRedemptions);
    res.status(201).json({ code });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "That discount code already exists." });
    throw error;
  }
});

router.patch("/marketing/discount-codes/:code", async (req, res) => {
  const existing = await db.prepare("SELECT code FROM discount_codes WHERE code = ? COLLATE NOCASE").get(req.params.code);
  if (!existing) return res.status(404).json({ error: "Discount code not found." });
  const allowed = { type: "discount_type", amount: "amount", minimumSubtotal: "minimum_subtotal", active: "active", expiresAt: "expires_at", maxRedemptions: "max_redemptions" };
  const updates = {};
  for (const [field, column] of Object.entries(allowed)) {
    if (req.body[field] === undefined) continue;
    if (field === "type") updates[column] = String(req.body[field]);
    else if (field === "active") updates[column] = req.body[field] ? 1 : 0;
    else if ((field === "expiresAt" || field === "maxRedemptions") && (req.body[field] === "" || req.body[field] === null)) updates[column] = null;
    else updates[column] = Number(req.body[field]);
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a discount-code field to update." });
  if ("discount_type" in updates && !["percent", "fixed"].includes(updates.discount_type)) return res.status(400).json({ error: "Discount type must be percent or fixed." });
  if ("amount" in updates && (!Number.isFinite(updates.amount) || updates.amount <= 0 || (updates.discount_type === "percent" && updates.amount > 100))) return res.status(400).json({ error: "Discount amount must be positive and percentage discounts cannot exceed 100%." });
  if ("minimum_subtotal" in updates && (!Number.isFinite(updates.minimum_subtotal) || updates.minimum_subtotal < 0)) return res.status(400).json({ error: "Minimum spend must be a non-negative number." });
  if ("max_redemptions" in updates && updates.max_redemptions !== null && (!Number.isInteger(updates.max_redemptions) || updates.max_redemptions < 1)) return res.status(400).json({ error: "Redemption limit must be a positive whole number." });
  await db.prepare(`UPDATE discount_codes SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE code = @code COLLATE NOCASE`)
    .run({ ...updates, code: existing.code });
  res.json({ updated: true });
});

router.get("/marketing/campaigns", async (_req, res) => {
  res.json({ campaigns: await db.prepare("SELECT id, name, description, starts_at AS startsAt, ends_at AS endsAt, active, created_at AS createdAt FROM marketing_campaigns ORDER BY id DESC").all() });
});

router.post("/marketing/campaigns", async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  if (!name || name.length > 120) return res.status(400).json({ error: "Campaign name must be between 1 and 120 characters." });
  const result = await db.prepare("INSERT INTO marketing_campaigns (name, description, starts_at, ends_at, active) VALUES (?, ?, ?, ?, ?)")
    .run(name, String(req.body.description ?? "").trim().slice(0, 1000), req.body.startsAt || null, req.body.endsAt || null, req.body.active === false ? 0 : 1);
  res.status(201).json({ id: result.lastInsertRowid });
});

router.patch("/marketing/campaigns/:id", async (req, res) => {
  const allowed = { name: "name", description: "description", startsAt: "starts_at", endsAt: "ends_at", active: "active" };
  const updates = {};
  for (const [field, column] of Object.entries(allowed)) {
    if (req.body[field] === undefined) continue;
    if (field === "active") updates[column] = req.body[field] ? 1 : 0;
    else updates[column] = req.body[field] === "" ? null : String(req.body[field]).trim();
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a campaign field to update." });
  if ("name" in updates && (!updates.name || updates.name.length > 120)) return res.status(400).json({ error: "Campaign name must be between 1 and 120 characters." });
  const result = await db.prepare(`UPDATE marketing_campaigns SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE id = @id`)
    .run({ ...updates, id: req.params.id });
  if (!result.changes) return res.status(404).json({ error: "Campaign not found." });
  res.json({ updated: true });
});

router.delete("/marketing/campaigns/:id", async (req, res) => {
  const result = await db.prepare("UPDATE marketing_campaigns SET active = 0 WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Campaign not found." });
  res.json({ archived: true });
});

router.get("/marketing/banners", async (_req, res) => {
  res.json({ banners: await db.prepare("SELECT id, title, subtitle, image_path AS imagePath, link_url AS linkUrl, sort_order AS sortOrder, active FROM homepage_banners ORDER BY sort_order, id").all() });
});

router.post("/marketing/banners", async (req, res) => {
  const title = String(req.body.title ?? "").trim();
  if (!title || title.length > 160) return res.status(400).json({ error: "Banner title must be between 1 and 160 characters." });
  const result = await db.prepare(`
    INSERT INTO homepage_banners (title, subtitle, image_path, link_url, sort_order, active)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(title, String(req.body.subtitle ?? "").trim().slice(0, 300), String(req.body.imagePath ?? "").trim().slice(0, 300),
    String(req.body.linkUrl ?? "").trim().slice(0, 300), Number.isInteger(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : 0,
    req.body.active === false ? 0 : 1);
  res.status(201).json({ id: result.lastInsertRowid });
});

router.patch("/marketing/banners/:id", async (req, res) => {
  const allowed = { title: "title", subtitle: "subtitle", imagePath: "image_path", linkUrl: "link_url", sortOrder: "sort_order", active: "active" };
  const updates = {};
  for (const [field, column] of Object.entries(allowed)) {
    if (req.body[field] === undefined) continue;
    if (field === "active") updates[column] = req.body[field] ? 1 : 0;
    else if (field === "sortOrder") updates[column] = Number(req.body[field]);
    else updates[column] = String(req.body[field]).trim();
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a banner field to update." });
  if (("title" in updates && (!updates.title || updates.title.length > 160)) ||
      ("sort_order" in updates && !Number.isInteger(updates.sort_order))) return res.status(400).json({ error: "Provide a valid banner title and sort order." });
  const result = await db.prepare(`UPDATE homepage_banners SET ${Object.keys(updates).map((field) => `${field} = @${field}`).join(", ")} WHERE id = @id`)
    .run({ ...updates, id: req.params.id });
  if (!result.changes) return res.status(404).json({ error: "Banner not found." });
  res.json({ updated: true });
});

router.delete("/marketing/banners/:id", async (req, res) => {
  const result = await db.prepare("UPDATE homepage_banners SET active = 0 WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Banner not found." });
  res.json({ archived: true });
});

router.get("/reports", async (req, res) => {
  const { since } = salesPeriod(String(req.query.period ?? "monthly"));
  const sales = await db.prepare(`
    SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
    FROM orders WHERE status NOT IN ('cancelled', 'refunded') AND date(created_at) >= date('now', ?)
  `).get(since);
  const inventory = await db.prepare(`
    SELECT COUNT(*) AS products, COALESCE(SUM(stock), 0) AS units,
           SUM(CASE WHEN stock - reserved_stock <= stock_threshold THEN 1 ELSE 0 END) AS lowStock
    FROM products WHERE published = 1
  `).get();
  const payments = await db.prepare(`
    SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
    FROM payments GROUP BY status ORDER BY status
  `).all();
  const topProducts = await db.prepare(`
    SELECT oi.product_name AS name, SUM(oi.quantity) AS units, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.status NOT IN ('cancelled', 'refunded') AND date(o.created_at) >= date('now', ?)
    GROUP BY oi.product_name ORDER BY units DESC LIMIT 10
  `).all(since);
  res.json({ sales: { orders: Number(sales.orders), revenue: Number(sales.revenue) }, inventory, payments, topProducts });
});

router.get("/reports/export", async (req, res) => {
  const type = String(req.query.type ?? "");
  const exports = {
    orders: {
      filename: "kroya-orders.csv",
      columns: ["id", "createdAt", "status", "customerName", "customerEmail", "subtotal", "shipping", "total", "paymentMethod", "paymentStatus", "trackingNumber"],
      rows: async () => await db.prepare(`
        SELECT o.id, o.created_at AS createdAt, o.status, u.name AS customerName, u.email AS customerEmail,
               o.subtotal, o.shipping, o.total, o.payment_method AS paymentMethod, p.status AS paymentStatus,
               o.tracking_number AS trackingNumber
        FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN payments p ON p.order_id = o.id ORDER BY o.id DESC
      `).all()
    },
    sales: {
      filename: "kroya-sales.csv",
      columns: ["period", "orders", "revenue"],
      rows: async () => await db.prepare(`
        SELECT strftime('%Y-%m', created_at) AS period, COUNT(*) AS orders, ROUND(SUM(total), 2) AS revenue
        FROM orders WHERE status NOT IN ('cancelled', 'refunded')
        GROUP BY period ORDER BY period DESC
      `).all()
    },
    products: {
      filename: "kroya-products.csv",
      columns: ["id", "name", "category", "price", "stock", "reservedStock", "availableStock", "published"],
      rows: async () => await db.prepare(`
        SELECT id, name, category, price, stock, reserved_stock AS reservedStock,
               stock - reserved_stock AS availableStock, published FROM products ORDER BY name
      `).all()
    },
    inventory: {
      filename: "kroya-inventory.csv",
      columns: ["productName", "batchCode", "expiryDate", "quantity", "remainingQuantity", "reservedQuantity", "damagedQuantity"],
      rows: async () => await db.prepare(`
        SELECT p.name AS productName, b.batch_code AS batchCode, b.expiry_date AS expiryDate,
               b.quantity, b.remaining_quantity AS remainingQuantity, b.reserved_quantity AS reservedQuantity,
               b.damaged_quantity AS damagedQuantity
        FROM product_batches b JOIN products p ON p.id = b.product_id ORDER BY p.name, b.expiry_date
      `).all()
    },
    customers: {
      filename: "kroya-customers.csv",
      columns: ["id", "name", "email", "status", "orders", "spent", "createdAt"],
      rows: async () => await db.prepare(`
        SELECT u.id, u.name, u.email, u.account_status AS status, COUNT(DISTINCT o.id) AS orders,
               COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled', 'refunded') THEN o.total ELSE 0 END), 0) AS spent,
               u.created_at AS createdAt FROM users u LEFT JOIN orders o ON o.user_id = u.id
        WHERE u.role = 'customer' GROUP BY u.id ORDER BY u.id DESC
      `).all()
    },
    payments: {
      filename: "kroya-payments.csv",
      columns: ["id", "orderId", "customerName", "method", "amount", "status", "reference", "updatedAt"],
      rows: async () => await db.prepare(`
        SELECT p.id, p.order_id AS orderId, u.name AS customerName, p.method, p.amount, p.status,
               p.reference, p.updated_at AS updatedAt FROM payments p
        JOIN orders o ON o.id = p.order_id JOIN users u ON u.id = o.user_id ORDER BY p.id DESC
      `).all()
    }
  };
  const entry = exports[type];
  if (!entry) return res.status(400).json({ error: "Choose an export type: orders, sales, products, inventory, customers or payments." });
  sendCsv(res, entry.filename, entry.columns, await entry.rows());
});

router.get("/inquiries", async (_req, res) => {
  res.json({ inquiries: await db.prepare("SELECT id, name, email, company, country, quantity, message, created_at AS createdAt FROM wholesale_inquiries ORDER BY id DESC").all() });
});

router.get("/subscribers", async (_req, res) => {
  res.json({ subscribers: await db.prepare("SELECT email, created_at AS createdAt FROM newsletter_subscribers ORDER BY id DESC").all() });
});

router.delete("/subscribers/:email", async (req, res) => {
  const result = await db.prepare("DELETE FROM newsletter_subscribers WHERE email = ?").run(decodeURIComponent(req.params.email));
  if (!result.changes) return res.status(404).json({ error: "Subscriber not found." });
  res.status(204).end();
});

router.get("/contact-messages", async (_req, res) => {
  res.json({
    messages: await db.prepare("SELECT id, name, email, subject, message, created_at AS createdAt FROM contact_messages ORDER BY id DESC").all()
  });
});

export default router;
