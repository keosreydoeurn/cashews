import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import express from "express";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "../db.js";
import { getAuthenticatedUser, requireAdmin, requireAuth } from "../auth.js";

const router = asyncRouter(Router());
const here = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.resolve(here, "..", "..", "data", "uploads");
const expressRawImage = express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" });
const imageBySlug = {
  "kampong-thom-raw-cashews": "/images/cashew-raw-closeup.jpg",
  "honey-roasted-cashews": "/images/cashew-honey.jpg",
  "sea-salt-cashews": "/images/cashew-salted.jpg",
  "creamy-cashew-butter": "/images/cashew-butter.jpg",
  "crunchy-cashew-butter": "/images/cashew-butter-creamy.jpg",
  "cambodian-gift-box": "/images/cashew-box.jpg",
  "chocolate-cashew-butter": "/images/cashew-cacao.jpg",
  "family-snack-box": "/images/cashew-family.jpg"
};
const imageFor = (product) => imageBySlug[product.slug] ?? (
  product.category === "Cashew Butter" ? "/images/cashew-butter.jpg" :
    product.category === "Gift Sets" ? "/images/cashew-gift.jpg" : "/images/cashew-raw-bowl.jpg"
);
const reviewsFor = db.prepare(`
  SELECT r.id, r.rating, r.comment, r.created_at AS createdAt, u.name AS customerName
  FROM product_reviews r JOIN users u ON u.id = r.user_id
  WHERE r.product_id = ? ORDER BY r.created_at DESC
`);
const shape = (row) => row && ({
  ...row,
  image: row.image || imageFor(row),
  images: JSON.parse(row.images ?? "[]"),
  price: Number(row.price),
  rating: Number(row.rating),
  reviewCount: Number(row.reviewCount ?? 0),
  packagePrices: JSON.parse(row.package_prices ?? "{}"),
  discountPrices: JSON.parse(row.discount_prices ?? "{}"),
  stock: Number(row.stock),
  reservedStock: Number(row.reserved_stock ?? 0),
  stockThreshold: Number(row.stock_threshold ?? 10),
  availableStock: Number(row.stock) - Number(row.reserved_stock ?? 0),
  featured: Boolean(row.featured),
  published: Boolean(row.published),
  packageSizes: JSON.parse(row.package_sizes)
});
const selectProducts = `SELECT id, slug, name, category, description, price, image, stock, reserved_stock, rating, package_sizes, package_prices, discount_prices, images, published, stock_threshold, ingredients, nutrition, featured, created_at AS createdAt,
  (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = products.id) AS reviewCount FROM products`;

router.get("/", async (req, res) => {
  const includeUnpublished = req.query.includeUnpublished === "true";
  if (includeUnpublished) {
    const user = await getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in again to continue." });
    if (user.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
  }
  await listProducts(req, res, includeUnpublished);
});

async function listProducts(req, res, includeUnpublished) {
  const { q = "", category = "", sort = "popular", featured } = req.query;
  let rows = (await db.prepare(`${selectProducts} WHERE name LIKE ? AND category LIKE ?${featured === "true" ? " AND featured = 1" : ""}${includeUnpublished ? "" : " AND published = 1"}`)
    .all(`%${String(q).slice(0, 100)}%`, `%${String(category).slice(0, 60)}%`)).map(shape);
  if (sort === "price-asc") rows.sort((a, b) => a.price - b.price);
  else if (sort === "price-desc") rows.sort((a, b) => b.price - a.price);
  else if (sort === "newest") rows.sort((a, b) => b.id - a.id);
  else rows.sort((a, b) => b.rating - a.rating);
  res.json({ products: rows });
}

router.get("/:slug", async (req, res) => {
  const includeUnpublished = req.query.includeUnpublished === "true";
  if (includeUnpublished) {
    const user = await getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in again to continue." });
    if (user.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
  }
  const row = await db.prepare(`${selectProducts} WHERE slug = ?${includeUnpublished ? "" : " AND published = 1"}`).get(req.params.slug);
  const product = shape(row);
  if (!product) return res.status(404).json({ error: "Product not found." });
  res.json({ product });
});

router.get("/:slug/reviews", async (req, res) => {
  const product = await db.prepare("SELECT id FROM products WHERE slug = ?").get(req.params.slug);
  if (!product) return res.status(404).json({ error: "Product not found." });
  const reviews = await reviewsFor.all(product.id);
  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null;
  res.json({ reviews, averageRating, reviewCount: reviews.length });
});

router.post("/:slug/reviews", requireAuth, async (req, res) => {
  const product = await db.prepare("SELECT id FROM products WHERE slug = ?").get(req.params.slug);
  if (!product) return res.status(404).json({ error: "Product not found." });
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Choose a rating from 1 to 5." });
  if (comment.length < 10 || comment.length > 1000) return res.status(400).json({ error: "Review text must be between 10 and 1,000 characters." });
  await db.prepare(`
    INSERT INTO product_reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
    ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = CURRENT_TIMESTAMP
  `).run(product.id, req.user.id, rating, comment);
  const reviews = await reviewsFor.all(product.id);
  const averageRating = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  await db.prepare("UPDATE products SET rating = ? WHERE id = ?").run(averageRating, product.id);
  res.status(201).json({ reviews, averageRating, reviewCount: reviews.length });
});

router.post("/:id/images", requireAuth, requireAdmin, expressRawImage, async (req, res) => {
  const product = await db.prepare("SELECT id, image, images FROM products WHERE id = ?").get(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found." });
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: "Choose an image to upload." });
  const mime = req.headers["content-type"];
  const formats = {
    "image/jpeg": { extension: "jpg", signature: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
    "image/png": { extension: "png", signature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
    "image/webp": { extension: "webp", signature: (buffer) => buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" }
  };
  const format = formats[mime];
  if (!format || !format.signature(req.body)) return res.status(415).json({ error: "Upload a valid JPEG, PNG or WebP image." });
  const images = JSON.parse(product.images ?? "[]");
  if (images.length >= 10) return res.status(400).json({ error: "A product can have up to 10 images." });
  fs.mkdirSync(uploadDirectory, { recursive: true });
  const filename = `${randomUUID()}.${format.extension}`;
  const absolutePath = path.join(uploadDirectory, filename);
  fs.writeFileSync(absolutePath, req.body, { flag: "wx" });
  const imagePath = `/uploads/${filename}`;
  try {
    const updatedImages = [...images, imagePath];
    await db.prepare("UPDATE products SET images = ?, image = ? WHERE id = ?")
      .run(JSON.stringify(updatedImages), images.length ? product.image : imagePath, product.id);
    res.status(201).json({ image: imagePath, images: updatedImages });
  } catch (error) {
    fs.unlinkSync(absolutePath);
    throw error;
  }
});

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  const { name, category, description, ingredients = "", nutrition = "", packageSizes = ["250g"] } = req.body;
  const price = Number(req.body.price);
  const stock = Number(req.body.stock);
  if (!name?.trim() || !category?.trim() || !description?.trim() || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: "Provide a name, category, description, non-negative price and whole-number stock." });
  }
  if (!Array.isArray(packageSizes) || !packageSizes.length || packageSizes.length > 20 || packageSizes.some((size) => typeof size !== "string" || !size.trim() || size.length > 40)) {
    return res.status(400).json({ error: "Provide between 1 and 20 valid package sizes." });
  }
  const slugBase = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slugBase) return res.status(400).json({ error: "Product name must include a letter or number." });
  let slug = slugBase;
  let suffix = 2;
  while (await db.prepare("SELECT id FROM products WHERE slug = ?").get(slug)) slug = `${slugBase}-${suffix++}`;
  const normalizedSizes = [...new Set(packageSizes.map((size) => size.trim()))];
  const packagePrices = req.body.packagePrices && typeof req.body.packagePrices === "object"
    ? req.body.packagePrices
    : Object.fromEntries(normalizedSizes.map((size) => [size, price]));
  for (const size of normalizedSizes) {
    if (!Number.isFinite(Number(packagePrices[size])) || Number(packagePrices[size]) < 0) {
      return res.status(400).json({ error: `Enter a valid price for package size ${size}.` });
    }
  }
  const discountPrices = req.body.discountPrices && typeof req.body.discountPrices === "object" ? req.body.discountPrices : {};
  for (const [size, value] of Object.entries(discountPrices)) {
    if (!normalizedSizes.includes(size) || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) >= Number(packagePrices[size])) {
      return res.status(400).json({ error: `Enter a valid discount price below the regular price for ${size}.` });
    }
  }
  const result = await db.transaction(async () => {
    const inserted = await db.prepare(`
      INSERT INTO products (slug, name, category, description, price, image, stock, package_sizes, package_prices, discount_prices, images, ingredients, nutrition, featured, published, stock_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      slug, name.trim(), category.trim(), description.trim(), price, req.body.image || imageFor({ slug, category }),
      stock, JSON.stringify(normalizedSizes), JSON.stringify(packagePrices), JSON.stringify(discountPrices),
      JSON.stringify(Array.isArray(req.body.images) ? req.body.images : []), ingredients, nutrition,
      req.body.featured ? 1 : 0, req.body.published === false ? 0 : 1,
      Number.isInteger(Number(req.body.stockThreshold)) && Number(req.body.stockThreshold) >= 0 ? Number(req.body.stockThreshold) : 10
    );
    await db.prepare("INSERT OR IGNORE INTO product_categories (name) VALUES (?)").run(category.trim());
    if (stock > 0) {
      const batch = await db.prepare("INSERT INTO product_batches (product_id, batch_code, quantity, remaining_quantity) VALUES (?, ?, ?, ?)")
        .run(inserted.lastInsertRowid, `OPENING-${inserted.lastInsertRowid}`, stock, stock);
      await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes, created_by) VALUES (?, ?, 'opening', ?, 'product', 'Initial product stock', ?)")
        .run(inserted.lastInsertRowid, batch.lastInsertRowid, stock, req.user.id);
    }
    return inserted;
  })();
  const insertedProduct = await db.prepare(`${selectProducts} WHERE id = ?`).get(result.lastInsertRowid);
  res.status(201).json({ product: shape(insertedProduct) });
});

router.patch("/:id", requireAuth, requireAdmin, async (req, res) => {
  const existing = await db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Product not found." });
  if (req.body.stock !== undefined) return res.status(400).json({ error: "Use the inventory adjustment workflow to change stock." });
  const fields = {
    name: "name", category: "category", description: "description", image: "image", price: "price",
    ingredients: "ingredients", nutrition: "nutrition", featured: "featured", published: "published",
    stockThreshold: "stock_threshold"
  };
  const updates = Object.fromEntries(Object.entries(fields)
    .filter(([key]) => req.body[key] !== undefined)
    .map(([key, column]) => [column, req.body[key]]));
  if ("price" in updates && (!Number.isFinite(Number(updates.price)) || Number(updates.price) < 0)) return res.status(400).json({ error: "Price must be a non-negative number." });
  if ("stock_threshold" in updates && (!Number.isInteger(Number(updates.stock_threshold)) || Number(updates.stock_threshold) < 0)) return res.status(400).json({ error: "Low-stock threshold must be a non-negative whole number." });
  for (const field of ["featured", "published"]) {
    if (field in req.body) updates[field] = req.body[field] ? 1 : 0;
  }
  if (req.body.packageSizes !== undefined || req.body.packagePrices !== undefined || req.body.discountPrices !== undefined) {
    const sizes = req.body.packageSizes ?? JSON.parse(existing.package_sizes);
    const prices = req.body.packagePrices ?? JSON.parse(existing.package_prices);
    const discounts = req.body.discountPrices ?? JSON.parse(existing.discount_prices ?? "{}");
    if (!Array.isArray(sizes) || !sizes.length || sizes.length > 20 || sizes.some((size) => typeof size !== "string" || !size.trim())) {
      return res.status(400).json({ error: "Provide between 1 and 20 valid package sizes." });
    }
    const uniqueSizes = [...new Set(sizes.map((size) => size.trim()))];
    for (const size of uniqueSizes) {
      if (!Number.isFinite(Number(prices[size])) || Number(prices[size]) < 0) return res.status(400).json({ error: `Enter a valid price for package size ${size}.` });
    }
    for (const [size, value] of Object.entries(discounts)) {
      if (!uniqueSizes.includes(size) || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) >= Number(prices[size])) {
        return res.status(400).json({ error: `Enter a valid discount price below the regular price for ${size}.` });
      }
    }
    updates.package_sizes = JSON.stringify(uniqueSizes);
    updates.package_prices = JSON.stringify(prices);
    updates.discount_prices = JSON.stringify(discounts);
  }
  if (req.body.images !== undefined) {
    if (!Array.isArray(req.body.images) || req.body.images.length > 10 || req.body.images.some((image) => typeof image !== "string" || image.length > 500)) {
      return res.status(400).json({ error: "Provide no more than 10 valid image paths." });
    }
    updates.images = JSON.stringify(req.body.images);
    if (req.body.images[0]) updates.image = req.body.images[0];
  }
  const columns = Object.keys(updates);
  if (columns.length) await db.prepare(`UPDATE products SET ${columns.map((key) => `${key} = @${key}`).join(", ")} WHERE id = @id`).run({ ...updates, id: existing.id });
  if (updates.category) await db.prepare("INSERT OR IGNORE INTO product_categories (name) VALUES (?)").run(updates.category);
  res.json({ product: shape(await db.prepare(`${selectProducts} WHERE id = ?`).get(existing.id)) });
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  const result = await db.prepare("UPDATE products SET published = 0 WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Product not found." });
  res.json({ archived: true });
});

export default router;
