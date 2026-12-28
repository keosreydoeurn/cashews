import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import "dotenv/config";

const here = path.dirname(fileURLToPath(import.meta.url));
const databasePath = path.resolve(here, "..", process.env.DATABASE_PATH ?? "./data/kroya.sqlite");
const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
if (Boolean(tursoUrl) !== Boolean(tursoToken)) {
  throw new Error("Set both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, or neither to use local SQLite.");
}
if (!tursoUrl) fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const client = createClient(tursoUrl
  ? { url: tursoUrl, authToken: tursoToken }
  : { url: pathToFileURL(databasePath).href });
const transactionContext = new AsyncLocalStorage();

function currentExecutor() {
  return transactionContext.getStore() ?? client;
}

async function execute(sql, args = undefined) {
  return currentExecutor().execute(args === undefined ? sql : { sql, args });
}

async function exec(sql) {
  const statements = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
  if (!statements.length) return;
  await client.batch(statements, "write");
}

function prepare(sql) {
  const normalizeArgs = (args) => args.length === 1 && args[0] && !Array.isArray(args[0]) && typeof args[0] === "object" ? args[0] : args;
  return {
    get: async (...args) => (await execute(sql, normalizeArgs(args))).rows[0],
    all: async (...args) => (await execute(sql, normalizeArgs(args))).rows,
    run: async (...args) => {
      const result = await execute(sql, normalizeArgs(args));
      return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid ?? 0) };
    }
  };
}

function transaction(callback) {
  return async (...args) => {
    const tx = await client.transaction("write");
    try {
      const result = await transactionContext.run(tx, () => callback(...args));
      await tx.commit();
      return result;
    } catch (error) {
      await tx.rollback();
      throw error;
    }
  };
}

export const db = {
  execute,
  exec,
  prepare,
  transaction,
  async close() { client.close(); }
};

if (!tursoUrl) await execute("PRAGMA foreign_keys = ON");

await db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    image TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    rating REAL NOT NULL DEFAULT 4.8,
    package_sizes TEXT NOT NULL DEFAULT '[]',
    package_prices TEXT NOT NULL DEFAULT '{}',
    ingredients TEXT NOT NULL DEFAULT '',
    nutrition TEXT NOT NULL DEFAULT '',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'pending',
    subtotal REAL NOT NULL,
    shipping REAL NOT NULL,
    total REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    payment_method TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    package_size TEXT
  );
  CREATE TABLE IF NOT EXISTS wholesale_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    company TEXT NOT NULL,
    country TEXT NOT NULL,
    quantity TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    postal_code TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS discount_codes (
    code TEXT PRIMARY KEY COLLATE NOCASE,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    amount REAL NOT NULL CHECK (amount > 0),
    minimum_subtotal REAL NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT,
    max_redemptions INTEGER,
    redemptions INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS product_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS product_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS product_batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    batch_code TEXT NOT NULL,
    expiry_date TEXT,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    remaining_quantity INTEGER NOT NULL CHECK (remaining_quantity >= 0),
    reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    damaged_quantity INTEGER NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, batch_code)
  );
  CREATE TABLE IF NOT EXISTS inventory_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    batch_id INTEGER REFERENCES product_batches(id),
    movement_type TEXT NOT NULL,
    quantity_delta INTEGER NOT NULL,
    reference_type TEXT NOT NULL DEFAULT '',
    reference_id INTEGER,
    notes TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS order_inventory_reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    batch_id INTEGER NOT NULL REFERENCES product_batches(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'reserved',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(order_id, batch_id)
  );
  CREATE TABLE IF NOT EXISTS order_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    changed_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    method TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    status TEXT NOT NULL DEFAULT 'unpaid',
    reference TEXT NOT NULL DEFAULT '',
    receipt_path TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    verified_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS payment_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_id INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    amount REAL NOT NULL,
    reference TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    actor_id INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS refunds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_id INTEGER NOT NULL REFERENCES payments(id),
    amount REAL NOT NULL CHECK (amount > 0),
    reference TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'recorded',
    recorded_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS shipping_zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    country TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    manual_quote INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS shipping_methods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES shipping_zones(id),
    name TEXT NOT NULL,
    fee REAL NOT NULL CHECK (fee >= 0),
    free_threshold REAL,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS marketing_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    starts_at TEXT,
    ends_at TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS homepage_banners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    image_path TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
  CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
  CREATE INDEX IF NOT EXISTS idx_inventory_movements_product_id ON inventory_movements(product_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_batches_expiry ON product_batches(expiry_date);
`);

const ensureColumn = async (table, column, definition) => {
  const columns = await db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((item) => item.name === column)) {
    try {
      await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    } catch (error) {
      if (!String(error.message).toLowerCase().includes("duplicate column name")) throw error;
    }
  }
};
await ensureColumn("products", "package_prices", "TEXT NOT NULL DEFAULT '{}'");
await ensureColumn("products", "discount_prices", "TEXT NOT NULL DEFAULT '{}'");
await ensureColumn("products", "images", "TEXT NOT NULL DEFAULT '[]'");
await ensureColumn("products", "published", "INTEGER NOT NULL DEFAULT 1");
await ensureColumn("products", "stock_threshold", "INTEGER NOT NULL DEFAULT 10");
await ensureColumn("products", "reserved_stock", "INTEGER NOT NULL DEFAULT 0");
await ensureColumn("orders", "discount_code", "TEXT NOT NULL DEFAULT ''");
await ensureColumn("orders", "discount_amount", "REAL NOT NULL DEFAULT 0");
await ensureColumn("orders", "tracking_number", "TEXT NOT NULL DEFAULT ''");
await ensureColumn("orders", "stock_deducted", "INTEGER NOT NULL DEFAULT 1");
await ensureColumn("orders", "delivery_staff_name", "TEXT NOT NULL DEFAULT ''");
await ensureColumn("orders", "delivery_staff_phone", "TEXT NOT NULL DEFAULT ''");
await ensureColumn("users", "account_status", "TEXT NOT NULL DEFAULT 'active'");

await db.prepare("INSERT OR IGNORE INTO product_categories (name) SELECT DISTINCT category FROM products").run();
const addOpeningBatch = db.prepare(`
  INSERT OR IGNORE INTO product_batches (product_id, batch_code, quantity, remaining_quantity)
  SELECT id, 'OPENING-' || id, stock, stock FROM products p
  WHERE stock > 0 AND NOT EXISTS (SELECT 1 FROM product_batches b WHERE b.product_id = p.id)
`);
await addOpeningBatch.run();
await db.prepare(`
  INSERT OR IGNORE INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes)
  SELECT b.product_id, b.id, 'opening', b.quantity, 'migration', 'Opening stock migrated from product inventory'
  FROM product_batches b WHERE b.batch_code = 'OPENING-' || b.product_id
    AND NOT EXISTS (SELECT 1 FROM inventory_movements m WHERE m.batch_id = b.id)
`).run();
await db.prepare(`
  INSERT OR IGNORE INTO order_status_history (order_id, status, note)
  SELECT id, status, 'Order status imported' FROM orders
`).run();
await db.prepare(`
  INSERT OR IGNORE INTO payments (order_id, method, amount, status)
  SELECT id, payment_method, total, CASE WHEN payment_method = 'Cash on delivery' THEN 'unpaid' ELSE 'pending' END
  FROM orders
`).run();
await db.prepare(`
  INSERT OR IGNORE INTO shipping_zones (name, country, active, manual_quote)
  VALUES ('Cambodia', 'Cambodia', 1, 0), ('International', 'International', 0, 1)
`).run();
const cambodiaZone = await db.prepare("SELECT id FROM shipping_zones WHERE name = 'Cambodia'").get();
if (!await db.prepare("SELECT id FROM shipping_methods WHERE zone_id = ? AND name = 'Cambodia Standard'").get(cambodiaZone.id)) {
  await db.prepare("INSERT INTO shipping_methods (zone_id, name, fee, free_threshold, active) VALUES (?, 'Cambodia Standard', 3.5, 50, 1)").run(cambodiaZone.id);
}

await db.prepare(`
  INSERT OR IGNORE INTO discount_codes (code, discount_type, amount, minimum_subtotal)
  VALUES ('WELCOME10', 'percent', 10, 0), ('PANTRY5', 'fixed', 5, 30)
`).run();

await db.prepare(`
  UPDATE products
  SET package_prices = CASE slug
    WHEN 'kampong-thom-raw-cashews' THEN '{"250g":12.5,"500g":22,"1kg":40}'
    WHEN 'honey-roasted-cashews' THEN '{"200g":14,"400g":26}'
    WHEN 'sea-salt-cashews' THEN '{"200g":11,"500g":25}'
    WHEN 'creamy-cashew-butter' THEN '{"250g":16,"500g":29}'
    WHEN 'crunchy-cashew-butter' THEN '{"250g":17,"500g":31}'
    WHEN 'cambodian-gift-box' THEN '{"3-piece":32,"5-piece":49}'
    WHEN 'chocolate-cashew-butter' THEN '{"250g":18}'
    WHEN 'family-snack-box' THEN '{"6-piece":39}'
    ELSE package_prices
  END
  WHERE package_prices = '{}' OR package_prices IS NULL
`).run();

await db.prepare(`
  UPDATE products
  SET image = CASE
    WHEN slug = 'kampong-thom-raw-cashews' THEN '/images/cashew-raw-closeup.jpg'
    WHEN slug = 'honey-roasted-cashews' THEN '/images/cashew-honey.jpg'
    WHEN slug = 'sea-salt-cashews' THEN '/images/cashew-salted.jpg'
    WHEN slug = 'creamy-cashew-butter' THEN '/images/cashew-butter.jpg'
    WHEN slug = 'crunchy-cashew-butter' THEN '/images/cashew-butter-creamy.jpg'
    WHEN slug = 'cambodian-gift-box' THEN '/images/cashew-box.jpg'
    WHEN slug = 'chocolate-cashew-butter' THEN '/images/cashew-cacao.jpg'
    WHEN slug = 'family-snack-box' THEN '/images/cashew-family.jpg'
    WHEN lower(category) = 'cashew butter' THEN '/images/cashew-butter.jpg'
    WHEN lower(category) = 'gift sets' THEN '/images/cashew-gift.jpg'
    ELSE '/images/cashew-raw-bowl.jpg'
  END
  WHERE image LIKE 'https://images.unsplash.com/%' OR image LIKE '/images/cashew-%.svg'
`).run();

export async function seedDatabase() {
  const add = db.prepare(`
      INSERT OR IGNORE INTO products (slug, name, category, description, price, image, stock, rating, package_sizes, package_prices, ingredients, nutrition, featured)
      VALUES (@slug, @name, @category, @description, @price, @image, @stock, @rating, @package_sizes, @package_prices, @ingredients, @nutrition, @featured)
    `);
  const products = [
      ["kampong-thom-raw-cashews", "Kampong Thom Raw Cashews", "Cashew Nuts", "Naturally sweet, hand-selected raw cashews from Cambodia's fertile central plains.", 12.5, "/images/cashew-raw-closeup.jpg", 68, 4.9, ["250g", "500g", "1kg"], { "250g": 12.5, "500g": 22, "1kg": 40 }, "100% Cambodian raw cashews", "Per 30g: 170 kcal · Protein 5g · Healthy fats 14g", 1],
      ["honey-roasted-cashews", "Honey Roasted Cashews", "Cashew Nuts", "Golden, gently roasted cashews finished with a delicate touch of local honey.", 14, "/images/cashew-honey.jpg", 42, 4.8, ["200g", "400g"], { "200g": 14, "400g": 26 }, "Cashews, Cambodian honey, sea salt", "Per 30g: 180 kcal · Protein 5g · Healthy fats 14g", 1],
      ["sea-salt-cashews", "Mondulkiri Sea Salt Cashews", "Cashew Nuts", "A simple, satisfying crunch with a whisper of mineral-rich Cambodian sea salt.", 11, "/images/cashew-salted.jpg", 54, 4.7, ["200g", "500g"], { "200g": 11, "500g": 25 }, "Cashews, sea salt", "Per 30g: 175 kcal · Protein 5g · Healthy fats 14g", 1],
      ["creamy-cashew-butter", "Creamy Cashew Butter", "Cashew Butter", "Slow-ground to silky perfection. Just cashews, with nothing else added.", 16, "/images/cashew-butter.jpg", 31, 5, ["250g", "500g"], { "250g": 16, "500g": 29 }, "100% roasted Cambodian cashews", "Per 30g: 190 kcal · Protein 6g · Healthy fats 16g", 1],
      ["crunchy-cashew-butter", "Crunchy Cashew Butter", "Cashew Butter", "Creamy, slow-ground cashew butter with toasted pieces in every spoonful.", 17, "/images/cashew-butter-creamy.jpg", 26, 4.8, ["250g", "500g"], { "250g": 17, "500g": 31 }, "Roasted Cambodian cashews", "Per 30g: 190 kcal · Protein 6g · Healthy fats 16g", 0],
      ["cambodian-gift-box", "Cambodian Harvest Gift Box", "Gift Sets", "A thoughtful collection of our favorite small-batch cashews, ready to share.", 32, "/images/cashew-box.jpg", 18, 4.9, ["3-piece", "5-piece"], { "3-piece": 32, "5-piece": 49 }, "Variety of Cambodian cashew products", "See individual product labels", 1],
      ["chocolate-cashew-butter", "Cacao Cashew Butter", "Cashew Butter", "Roasted cashews meet rich cacao for a naturally indulgent breakfast spread.", 18, "/images/cashew-cacao.jpg", 21, 4.8, ["250g"], { "250g": 18 }, "Cashews, cacao, coconut sugar", "Per 30g: 195 kcal · Protein 5g · Healthy fats 15g", 0],
      ["family-snack-box", "Family Snack Box", "Gift Sets", "A generous pantry-ready mix of roasted favorites for sharing at home.", 39, "/images/cashew-family.jpg", 12, 4.7, ["6-piece"], { "6-piece": 39 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["smoked-paprika-cashews", "Smoked Paprika Cashews", "Cashew Nuts", "Roasted cashews dusted with warm smoked paprika for a gentle, savory glow.", 13.5, "/images/cashew-roast-tray.jpg", 38, 4.6, ["200g", "400g"], { "200g": 13.5, "400g": 25 }, "Cashews, smoked paprika, sea salt", "Per 30g: 178 kcal · Protein 5g · Healthy fats 14g", 0],
      ["kampong-cham-pepper-cashews", "Kampong Cham Pepper Cashews", "Cashew Nuts", "Crunchy roasted cashews lifted with fragrant Kampong Cham pepper.", 15, "/images/cashew-stack.jpg", 24, 4.9, ["200g", "400g"], { "200g": 15, "400g": 28 }, "Cashews, Kampong Cham pepper, sea salt", "Per 30g: 176 kcal · Protein 5g · Healthy fats 14g", 0],
      ["roasted-cashew-trail-mix", "Roasted Cashew Trail Mix", "Cashew Nuts", "Roasted cashews with toasted seeds and dried fruit — a handful worth packing.", 17, "/images/cashew-burlap.jpg", 33, 4.5, ["300g"], { "300g": 17 }, "Cashews, pumpkin seeds, raisins, sunflower seeds", "Per 30g: 168 kcal · Protein 5g · Healthy fats 12g", 0],
      ["honey-cashew-butter", "Honey Cashew Butter", "Cashew Butter", "Silky cashew butter sweetened with a touch of Cambodian honey.", 19, "/images/cashew-butter.jpg", 20, 4.9, ["250g", "500g"], { "250g": 19, "500g": 35 }, "Roasted cashews, Cambodian honey", "Per 30g: 192 kcal · Protein 5g · Healthy fats 15g", 0],
      ["cinnamon-cashew-butter", "Cinnamon Cashew Butter", "Cashew Butter", "Slow-ground cashews warmed with cinnamon — lovely on warm toast.", 18.5, "/images/cashew-butter-creamy.jpg", 17, 4.6, ["250g"], { "250g": 18.5 }, "Roasted cashews, cinnamon, coconut sugar", "Per 30g: 190 kcal · Protein 5g · Healthy fats 15g", 0],
      ["pantry-starter-set", "Pantry Starter Set", "Gift Sets", "A first taste of the pantry: raw, roasted, and buttered cashews to begin with.", 45, "/images/cashew-gift.jpg", 15, 4.8, ["4-piece"], { "4-piece": 45 }, "Variety of Cambodian cashew products", "See individual product labels", 1],
      ["royal-harvest-hamper", "Royal Harvest Hamper", "Gift Sets", "Our finest small-batch cashews gathered into one generous hamper.", 65, "/images/cashew-box.jpg", 9, 4.9, ["6-piece"], { "6-piece": 65 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["cashew-lovers-bundle", "Cashew Lover's Bundle", "Gift Sets", "Butters and roasted favorites bundled for devoted cashew people.", 55, "/images/cashew-family.jpg", 11, 4.7, ["5-piece"], { "5-piece": 55 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["turmeric-roasted-cashews", "Turmeric Roasted Cashews", "Cashew Nuts", "Golden roasted cashews warmed with turmeric and a pinch of sea salt.", 13, "/images/cashew-hand.jpg", 29, 4.6, ["200g", "400g"], { "200g": 13, "400g": 24 }, "Cashews, turmeric, sea salt", "Per 30g: 176 kcal · Protein 5g · Healthy fats 14g", 0],
      ["black-pepper-cashews", "Black Pepper Cashews", "Cashew Nuts", "A gentle kick of cracked black pepper over slow-roasted cashews.", 14.5, "/images/cashew-market.jpg", 36, 4.7, ["200g", "400g"], { "200g": 14.5, "400g": 27 }, "Cashews, black pepper, sea salt", "Per 30g: 178 kcal · Protein 5g · Healthy fats 14g", 1],
      ["lemongrass-cashews", "Lemongrass Cashews", "Cashew Nuts", "Bright lemongrass tossed through crunchy roasted cashews.", 14, "/images/cashew-fruit.jpg", 22, 4.5, ["200g"], { "200g": 14 }, "Cashews, lemongrass, sea salt", "Per 30g: 174 kcal · Protein 5g · Healthy fats 13g", 0],
      ["sea-salt-cashew-butter", "Sea Salt Cashew Butter", "Cashew Butter", "Silky slow-ground cashews finished with a whisper of sea salt.", 17.5, "/images/cashew-unpeeled.jpg", 19, 4.7, ["250g", "500g"], { "250g": 17.5, "500g": 32 }, "Roasted cashews, sea salt", "Per 30g: 190 kcal · Protein 6g · Healthy fats 15g", 0],
      ["vanilla-cashew-butter", "Vanilla Cashew Butter", "Cashew Butter", "Creamy cashew butter kissed with real vanilla — dessert in a jar.", 19.5, "/images/cashew-butter.jpg", 14, 4.8, ["250g"], { "250g": 19.5 }, "Roasted cashews, vanilla, coconut sugar", "Per 30g: 193 kcal · Protein 5g · Healthy fats 15g", 1],
      ["celebration-cashew-box", "Celebration Cashew Box", "Gift Sets", "A festive box of roasted favorites and sweet butters, ready to give.", 49, "/images/cashew-gift.jpg", 13, 4.8, ["5-piece"], { "5-piece": 49 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["weekend-pantry-box", "Weekend Pantry Box", "Gift Sets", "Easy weekend snacking: roasted cashews and butters for slow mornings.", 42, "/images/cashew-box.jpg", 16, 4.6, ["4-piece"], { "4-piece": 42 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["thank-you-cashew-set", "Thank You Cashew Set", "Gift Sets", "A small, thoughtful set to say thank you — cashews, beautifully packed.", 28, "/images/cashew-family.jpg", 21, 4.7, ["3-piece"], { "3-piece": 28 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["garlic-roasted-cashews", "Garlic Roasted Cashews", "Cashew Nuts", "Slow-roasted cashews seasoned with toasted garlic and sea salt.", 13.5, "/images/cashew-roast-tray.jpg", 34, 4.7, ["200g", "400g"], { "200g": 13.5, "400g": 25 }, "Cashews, garlic, sea salt", "Per 30g: 177 kcal · Protein 5g · Healthy fats 14g", 0],
      ["chili-lime-cashews", "Chili Lime Cashews", "Cashew Nuts", "A bright chili heat with a squeeze of lime over crunchy roasted cashews.", 14, "/images/cashew-salted.jpg", 27, 4.6, ["200g"], { "200g": 14 }, "Cashews, chili, lime, sea salt", "Per 30g: 175 kcal · Protein 5g · Healthy fats 13g", 0],
      ["coconut-cashews", "Coconut Cashews", "Cashew Nuts", "Lightly sweet roasted cashews with toasted coconut flakes.", 14.5, "/images/cashew-raw-bowl.jpg", 23, 4.8, ["200g", "400g"], { "200g": 14.5, "400g": 27 }, "Cashews, coconut, coconut sugar, sea salt", "Per 30g: 182 kcal · Protein 5g · Healthy fats 14g", 1],
      ["dates-cashew-butter", "Dates Cashew Butter", "Cashew Butter", "Slow-ground cashews blended with naturally sweet dates.", 18, "/images/cashew-butter-creamy.jpg", 18, 4.7, ["250g", "500g"], { "250g": 18, "500g": 33 }, "Roasted cashews, dates", "Per 30g: 188 kcal · Protein 5g · Healthy fats 14g", 0],
      ["espresso-cashew-butter", "Espresso Cashew Butter", "Cashew Butter", "Cashew butter meets finely ground espresso for a gentle afternoon lift.", 19, "/images/cashew-cacao.jpg", 15, 4.8, ["250g"], { "250g": 19 }, "Roasted cashews, espresso, coconut sugar", "Per 30g: 191 kcal · Protein 5g · Healthy fats 15g", 0],
      ["maple-cashew-butter", "Maple Cashew Butter", "Cashew Butter", "Silky cashew butter sweetened with maple for slow weekend mornings.", 18.5, "/images/cashew-butter.jpg", 16, 4.6, ["250g", "500g"], { "250g": 18.5, "500g": 34 }, "Roasted cashews, maple syrup", "Per 30g: 192 kcal · Protein 5g · Healthy fats 15g", 0],
      ["harvest-celebration-hamper", "Harvest Celebration Hamper", "Gift Sets", "Our most generous hamper — roasted favorites and sweet butters for a tableful.", 72, "/images/cashew-gift.jpg", 8, 4.9, ["7-piece"], { "7-piece": 72 }, "Variety of Cambodian cashew products", "See individual product labels", 0],
      ["sweet-and-salty-gift-set", "Sweet & Salty Gift Set", "Gift Sets", "Honey-roasted crunch meets sea-salt calm in one ready-to-give box.", 36, "/images/cashew-family.jpg", 19, 4.7, ["4-piece"], { "4-piece": 36 }, "Variety of Cambodian cashew products", "See individual product labels", 0]
    ];
  const insertMany = db.transaction(async (rows) => {
    for (const row of rows) {
      await add.run({
        slug: row[0], name: row[1], category: row[2], description: row[3], price: row[4], image: row[5],
        stock: row[6], rating: row[7], package_sizes: JSON.stringify(row[8]), package_prices: JSON.stringify(row[9]),
        ingredients: row[10], nutrition: row[11], featured: row[12]
      });
    }
  });
  await insertMany(products);
  await db.prepare("UPDATE products SET discount_prices = '{\"200g\":11}' WHERE slug = 'smoked-paprika-cashews' AND discount_prices = '{}'").run();

  await db.prepare("INSERT OR IGNORE INTO product_categories (name) SELECT DISTINCT category FROM products").run();
  const seedOpeningBatches = db.transaction(async () => {
    const missingBatches = await db.prepare(`
      SELECT p.id, p.stock FROM products p
      WHERE p.stock > 0 AND NOT EXISTS (SELECT 1 FROM product_batches b WHERE b.product_id = p.id)
    `).all();
    for (const product of missingBatches) {
      const batchCode = `OPENING-${product.id}`;
      await db.prepare("INSERT OR IGNORE INTO product_batches (product_id, batch_code, quantity, remaining_quantity) VALUES (?, ?, ?, ?)")
        .run(product.id, batchCode, product.stock, product.stock);
      const batch = await db.prepare("SELECT id FROM product_batches WHERE product_id = ? AND batch_code = ?").get(product.id, batchCode);
      await db.prepare(`
        INSERT OR IGNORE INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, notes)
        SELECT ?, ?, 'opening', ?, 'seed', 'Initial catalog stock'
        WHERE NOT EXISTS (
          SELECT 1 FROM inventory_movements
          WHERE batch_id = ? AND movement_type = 'opening' AND reference_type = 'seed'
        )
      `).run(product.id, batch.id, product.stock, batch.id);
    }
  });
  await seedOpeningBatches();

  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@kroyacashew.com";
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminPassword) {
    const passwordHash = bcrypt.hashSync(adminPassword, 12);
    const provisionAdmin = db.transaction(async () => {
      await db.prepare(`
        INSERT OR IGNORE INTO users (name, email, password_hash, role, account_status)
        VALUES (?, ?, ?, 'admin', 'active')
      `).run("KROYA Admin", adminEmail, passwordHash);
      await db.prepare(`
        UPDATE users
        SET name = ?, password_hash = ?, role = 'admin', account_status = 'active'
        WHERE email = ?
      `).run("KROYA Admin", passwordHash, adminEmail);
    });
    await provisionAdmin();
  } else {
    const admin = await db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
    if (!admin) throw new Error("Set ADMIN_PASSWORD before initializing the admin account.");
  }
}
