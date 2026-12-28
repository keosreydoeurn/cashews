import { Router } from "express";
import { asyncRouter } from "../async-router.js";
import { db } from "../db.js";
import { requireAdmin, requireAuth } from "../auth.js";

const router = asyncRouter(Router());
const userOrderNumber = `(SELECT COUNT(*) FROM orders earlier WHERE earlier.user_id = orders.user_id AND earlier.id <= orders.id)`;
const getOrder = db.prepare(`
  SELECT id, ${userOrderNumber} AS orderNumber, user_id AS userId, status, subtotal, shipping, total, currency,
         payment_method AS paymentMethod, shipping_address AS shippingAddress,
         discount_code AS discountCode, discount_amount AS discountAmount,
         tracking_number AS trackingNumber, delivery_staff_name AS deliveryStaffName,
         delivery_staff_phone AS deliveryStaffPhone, stock_deducted AS stockDeducted,
         created_at AS createdAt
  FROM orders WHERE id = ?
`);
const getItems = db.prepare("SELECT product_id AS productId, product_name AS name, quantity, unit_price AS price, package_size AS packageSize FROM order_items WHERE order_id = ?");
const getPayment = db.prepare("SELECT method, amount, status, reference, receipt_path AS receiptPath, notes, updated_at AS updatedAt FROM payments WHERE order_id = ?");
const getHistory = db.prepare("SELECT status, note, created_at AS createdAt FROM order_status_history WHERE order_id = ? ORDER BY id");
const getProduct = db.prepare("SELECT id, name, price, stock, reserved_stock AS reservedStock, published, package_sizes AS packageSizes, package_prices AS packagePrices, discount_prices AS discountPrices FROM products WHERE id = ?");
const getDiscountCode = db.prepare("SELECT * FROM discount_codes WHERE code = ? COLLATE NOCASE");
const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

async function calculateCart(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) throw new Error("Your cart is empty or contains too many items.");
  let subtotal = 0;
  const lines = [];
  for (const item of items) {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error("Each quantity must be between 1 and 99.");
    const product = await getProduct.get(Number(item.productId));
    if (!product || !product.published) throw new Error("One of the products in your cart is no longer available.");
    const availableStock = product.stock - product.reservedStock;
    if (quantity > availableStock) throw new Error(`${product.name} only has ${availableStock} available.`);
    const packageSizes = JSON.parse(product.packageSizes);
    const packageSize = String(item.packageSize ?? packageSizes[0] ?? "");
    if (!packageSizes.includes(packageSize)) throw new Error(`The selected size is not available for ${product.name}.`);
    const packagePrices = JSON.parse(product.packagePrices ?? "{}");
    const discountPrices = JSON.parse(product.discountPrices ?? "{}");
    const price = roundMoney(Number(discountPrices[packageSize] ?? packagePrices[packageSize] ?? product.price));
    subtotal += price * quantity;
    lines.push({ product, quantity, packageSize, price });
  }
  return { lines, subtotal: roundMoney(subtotal) };
}

async function getCambodiaShippingMethod(methodId) {
  const method = methodId
    ? await db.prepare(`
      SELECT sm.id, sm.name, sm.fee, sm.free_threshold
      FROM shipping_methods sm JOIN shipping_zones sz ON sz.id = sm.zone_id
      WHERE sm.id = ? AND sm.active = 1 AND sz.active = 1 AND sz.country = 'Cambodia'
    `).get(Number(methodId))
    : await db.prepare(`
      SELECT sm.id, sm.name, sm.fee, sm.free_threshold
      FROM shipping_methods sm JOIN shipping_zones sz ON sz.id = sm.zone_id
      WHERE sm.active = 1 AND sz.active = 1 AND sz.country = 'Cambodia'
      ORDER BY sm.id LIMIT 1
    `).get();
  if (!method) throw new Error("That delivery method is not available for Cambodia.");
  return method;
}

function calculateShipping(method, subtotal) {
  return method.free_threshold !== null && subtotal >= Number(method.free_threshold) ? 0 : Number(method.fee);
}

async function calculateDiscount(code, subtotal) {
  const normalizedCode = String(code ?? "").trim().toUpperCase();
  if (!normalizedCode) return { code: "", amount: 0, type: "", value: 0, minimumSubtotal: 0 };
  const discount = await getDiscountCode.get(normalizedCode);
  if (!discount || !discount.active) throw new Error("That discount code isn't valid.");
  if (discount.expires_at && new Date(discount.expires_at) < new Date()) throw new Error("That discount code has expired.");
  if (discount.max_redemptions !== null && discount.redemptions >= discount.max_redemptions) throw new Error("That discount code has reached its redemption limit.");
  if (subtotal < discount.minimum_subtotal) throw new Error(`Spend at least $${Number(discount.minimum_subtotal).toFixed(2)} to use ${normalizedCode}.`);
  const rawAmount = discount.discount_type === "percent"
    ? subtotal * Number(discount.amount) / 100
    : Number(discount.amount);
  return {
    code: discount.code,
    amount: roundMoney(Math.min(subtotal, rawAmount)),
    type: discount.discount_type,
    value: Number(discount.amount),
    minimumSubtotal: Number(discount.minimum_subtotal)
  };
}

async function shapeOrder(order) {
  return {
    ...order,
    subtotal: Number(order.subtotal),
    shipping: Number(order.shipping),
    total: Number(order.total),
    discountAmount: Number(order.discountAmount),
    shippingAddress: typeof order.shippingAddress === "string" ? JSON.parse(order.shippingAddress) : order.shippingAddress,
    items: await getItems.all(order.id),
    payment: await getPayment.get(order.id) ?? null,
    statusHistory: await getHistory.all(order.id)
  };
}

router.post("/discounts/validate", async (req, res) => {
  try {
    const { subtotal } = await calculateCart(req.body.items);
    const discount = await calculateDiscount(req.body.code, subtotal);
    const shippingMethod = await getCambodiaShippingMethod(req.body.shippingMethodId);
    const shipping = calculateShipping(shippingMethod, subtotal);
    res.json({
      discount,
      subtotal,
      shipping,
      shippingMethod: { id: shippingMethod.id, name: shippingMethod.name },
      total: roundMoney(subtotal - discount.amount + shipping)
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.post("/", requireAuth, async (req, res) => {
  const address = req.body.shippingAddress ?? {};
  const { name, email, address: streetAddress, city, country, postalCode = "", phone = "" } = address;
  const paymentMethod = String(req.body.paymentMethod ?? "");
  if (!name?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email)) ||
      !streetAddress?.trim() || !city?.trim() || !country?.trim()) {
    return res.status(400).json({ error: "Complete your name, email, address, city and country." });
  }
  if (String(country).trim().toLowerCase() !== "cambodia") {
    return res.status(400).json({ error: "Online international shipping is not configured yet. Contact us for an international delivery quote." });
  }
  if (paymentMethod !== "Cash on delivery") return res.status(400).json({ error: "This payment method is not configured yet. Choose cash on delivery." });

  const createOrder = db.transaction(async () => {
    const { lines, subtotal } = await calculateCart(req.body.items);
    const discount = await calculateDiscount(req.body.discountCode, subtotal);
    const shippingMethod = await getCambodiaShippingMethod(req.body.shippingMethodId);
    const shipping = calculateShipping(shippingMethod, subtotal);
    const total = roundMoney(subtotal - discount.amount + shipping);
    const orderResult = await db.prepare(`
      INSERT INTO orders (user_id, subtotal, shipping, total, payment_method, shipping_address, discount_code, discount_amount, stock_deducted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      req.user.id, subtotal, shipping, total, paymentMethod,
      JSON.stringify({ name, email, address: streetAddress, city, country, postalCode, phone, shippingMethod: shippingMethod.name }),
      discount.code, discount.amount
    );
    const addItem = db.prepare("INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, package_size) VALUES (?, ?, ?, ?, ?, ?)");
    const reserveProductStock = db.prepare("UPDATE products SET reserved_stock = reserved_stock + ? WHERE id = ? AND stock - reserved_stock >= ?");
    const batchesForProduct = db.prepare(`
      SELECT id, remaining_quantity, reserved_quantity FROM product_batches
      WHERE product_id = ? AND remaining_quantity > reserved_quantity
      ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END, expiry_date, id
    `);
    const reserveBatch = db.prepare("UPDATE product_batches SET reserved_quantity = reserved_quantity + ? WHERE id = ? AND remaining_quantity - reserved_quantity >= ?");
    const addReservation = db.prepare(`
      INSERT INTO order_inventory_reservations (order_id, product_id, batch_id, quantity)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(order_id, batch_id) DO UPDATE SET quantity = quantity + excluded.quantity
    `);
    const movement = db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, reference_id, notes) VALUES (?, ?, 'reserved', 0, 'order', ?, 'Stock reserved for pending order')");
    for (const { product, quantity, packageSize, price } of lines) {
      await addItem.run(orderResult.lastInsertRowid, product.id, product.name, quantity, price, packageSize);
      const changed = await reserveProductStock.run(quantity, product.id, quantity);
      if (!changed.changes) throw new Error(`${product.name} stock changed while placing your order. Please try again.`);
      let remaining = quantity;
      for (const batch of await batchesForProduct.all(product.id)) {
        if (!remaining) break;
        const take = Math.min(remaining, batch.remaining_quantity - batch.reserved_quantity);
        const reserved = await reserveBatch.run(take, batch.id, take);
        if (!reserved.changes) continue;
        await addReservation.run(orderResult.lastInsertRowid, product.id, batch.id, take);
        await movement.run(product.id, batch.id, orderResult.lastInsertRowid);
        remaining -= take;
      }
      if (remaining > 0) throw new Error(`${product.name} inventory batches are out of sync. Please contact the shop.`);
    }
    await db.prepare("INSERT INTO order_status_history (order_id, status, note) VALUES (?, 'pending', 'Customer placed order')").run(orderResult.lastInsertRowid);
    const payment = await db.prepare("INSERT INTO payments (order_id, method, amount, status) VALUES (?, ?, ?, 'unpaid')").run(orderResult.lastInsertRowid, paymentMethod, total);
    await db.prepare("INSERT INTO payment_events (payment_id, status, amount, notes) VALUES (?, 'unpaid', ?, 'Payment due on delivery')").run(payment.lastInsertRowid, total);
    if (discount.code) {
      const redeemed = await db.prepare(`
        UPDATE discount_codes SET redemptions = redemptions + 1
        WHERE code = ? COLLATE NOCASE AND active = 1
          AND (max_redemptions IS NULL OR redemptions < max_redemptions)
      `).run(discount.code);
      if (!redeemed.changes) throw new Error("That discount code has just reached its redemption limit. Please try another code.");
    }
    return Number(orderResult.lastInsertRowid);
  });

  try {
    const id = await createOrder();
    res.status(201).json({ order: await shapeOrder(await getOrder.get(id)) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.get("/mine", requireAuth, async (req, res) => {
  const orders = await db.prepare(`
    SELECT id, ${userOrderNumber} AS orderNumber, user_id AS userId, status, subtotal, shipping, total, currency,
           payment_method AS paymentMethod, shipping_address AS shippingAddress,
           discount_code AS discountCode, discount_amount AS discountAmount,
           tracking_number AS trackingNumber, delivery_staff_name AS deliveryStaffName,
           delivery_staff_phone AS deliveryStaffPhone, created_at AS createdAt
    FROM orders WHERE user_id = ? ORDER BY id DESC
  `).all(req.user.id);
  res.json({ orders: await Promise.all(orders.map(shapeOrder)) });
});

router.get("/mine/:id", requireAuth, async (req, res) => {
  const order = await db.prepare(`
    SELECT id, ${userOrderNumber} AS orderNumber, user_id AS userId, status, subtotal, shipping, total, currency,
           payment_method AS paymentMethod, shipping_address AS shippingAddress,
           discount_code AS discountCode, discount_amount AS discountAmount,
           tracking_number AS trackingNumber, delivery_staff_name AS deliveryStaffName,
           delivery_staff_phone AS deliveryStaffPhone, created_at AS createdAt
    FROM orders WHERE id = ? AND user_id = ?
  `).get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json({ order: await shapeOrder(order) });
});

router.get("/", requireAuth, requireAdmin, async (req, res) => {
  const orders = await db.prepare(`
    SELECT o.id, o.user_id AS userId, o.status, o.subtotal, o.shipping, o.total, o.currency,
           o.payment_method AS paymentMethod, o.shipping_address AS shippingAddress,
           o.discount_code AS discountCode, o.discount_amount AS discountAmount,
           o.tracking_number AS trackingNumber, o.delivery_staff_name AS deliveryStaffName,
           o.delivery_staff_phone AS deliveryStaffPhone, o.created_at AS createdAt,
           u.name AS customerName, u.email AS customerEmail,
           p.status AS paymentStatus
    FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN payments p ON p.order_id = o.id ORDER BY o.id DESC
  `).all();
  res.json({ orders: await Promise.all(orders.map(shapeOrder)) });
});

router.get("/:id", requireAuth, requireAdmin, async (req, res) => {
  const order = await db.prepare(`
    SELECT o.id, o.user_id AS userId, o.status, o.subtotal, o.shipping, o.total, o.currency,
           o.payment_method AS paymentMethod, o.shipping_address AS shippingAddress,
           o.discount_code AS discountCode, o.discount_amount AS discountAmount,
           o.tracking_number AS trackingNumber, o.delivery_staff_name AS deliveryStaffName,
           o.delivery_staff_phone AS deliveryStaffPhone, o.created_at AS createdAt,
           u.name AS customerName, u.email AS customerEmail, u.account_status AS customerStatus
    FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?
  `).get(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json({ order: await shapeOrder(order) });
});

router.patch("/:id/status", requireAuth, requireAdmin, async (req, res) => {
  const allowed = ["confirmed", "processing", "packed", "shipped", "delivered", "cancelled"];
  const order = await getOrder.get(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  const targetStatus = req.body.status === undefined ? order.status : String(req.body.status);
  if (targetStatus !== order.status && !allowed.includes(targetStatus)) return res.status(400).json({ error: `Status must be one of: ${allowed.join(", ")}.` });
  const trackingNumber = String(req.body.trackingNumber ?? order.trackingNumber ?? "").trim();
  const staffName = String(req.body.deliveryStaffName ?? order.deliveryStaffName ?? "").trim();
  const staffPhone = String(req.body.deliveryStaffPhone ?? order.deliveryStaffPhone ?? "").trim();
  if (trackingNumber.length > 100 || staffName.length > 120 || staffPhone.length > 40) return res.status(400).json({ error: "Tracking or delivery staff details exceed the allowed length." });
  const transitions = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["processing", "cancelled"],
    processing: ["packed", "cancelled"],
    packed: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: [],
    refunded: []
  };
  if (targetStatus !== order.status && !transitions[order.status]?.includes(targetStatus)) {
    return res.status(409).json({ error: `Cannot move an order from ${order.status} to ${targetStatus}.` });
  }
  const update = db.transaction(async () => {
    const reservations = await db.prepare("SELECT id, product_id AS productId, batch_id AS batchId, quantity FROM order_inventory_reservations WHERE order_id = ? AND status = 'reserved'").all(order.id);
    if (targetStatus === "confirmed" && order.status !== targetStatus && !order.stockDeducted) {
      if (!reservations.length) throw new Error("This order has no active stock reservation and cannot be confirmed.");
      for (const reservation of reservations) {
        const changedBatch = await db.prepare(`
          UPDATE product_batches SET remaining_quantity = remaining_quantity - ?, reserved_quantity = reserved_quantity - ?
          WHERE id = ? AND remaining_quantity >= ? AND reserved_quantity >= ?
        `).run(reservation.quantity, reservation.quantity, reservation.batchId, reservation.quantity, reservation.quantity);
        const changedProduct = await db.prepare(`
          UPDATE products SET stock = stock - ?, reserved_stock = reserved_stock - ?
          WHERE id = ? AND stock >= ? AND reserved_stock >= ?
        `).run(reservation.quantity, reservation.quantity, reservation.productId, reservation.quantity, reservation.quantity);
        if (!changedBatch.changes || !changedProduct.changes) throw new Error("Reserved inventory changed before confirmation. Review stock history.");
        await db.prepare("UPDATE order_inventory_reservations SET status = 'consumed' WHERE id = ?").run(reservation.id);
        await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, reference_id, notes, created_by) VALUES (?, ?, 'sale', ?, 'order', ?, 'Stock deducted when order was confirmed', ?)")
          .run(reservation.productId, reservation.batchId, -reservation.quantity, order.id, req.user.id);
      }
      await db.prepare("UPDATE orders SET stock_deducted = 1 WHERE id = ?").run(order.id);
    }
    if (targetStatus === "cancelled" && order.status !== targetStatus) {
      if (order.stockDeducted) {
        let returnIndex = 0;
        for (const item of await getItems.all(order.id)) {
          if (item.productId === null) continue;
          await db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?").run(item.quantity, item.productId);
          const batch = await db.prepare("INSERT INTO product_batches (product_id, batch_code, quantity, remaining_quantity) VALUES (?, ?, ?, ?)")
            .run(item.productId, `RETURN-${order.id}-${item.productId}-${Date.now()}-${returnIndex++}`, item.quantity, item.quantity);
          await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, reference_id, notes, created_by) VALUES (?, ?, 'return', ?, 'order', ?, 'Cancelled order stock returned to inventory', ?)")
            .run(item.productId, batch.lastInsertRowid, item.quantity, order.id, req.user.id);
        }
      } else {
        for (const reservation of reservations) {
          await db.prepare("UPDATE product_batches SET reserved_quantity = reserved_quantity - ? WHERE id = ? AND reserved_quantity >= ?").run(reservation.quantity, reservation.batchId, reservation.quantity);
          await db.prepare("UPDATE products SET reserved_stock = reserved_stock - ? WHERE id = ? AND reserved_stock >= ?").run(reservation.quantity, reservation.productId, reservation.quantity);
          await db.prepare("UPDATE order_inventory_reservations SET status = 'released' WHERE id = ?").run(reservation.id);
          await db.prepare("INSERT INTO inventory_movements (product_id, batch_id, movement_type, quantity_delta, reference_type, reference_id, notes, created_by) VALUES (?, ?, 'reservation-released', 0, 'order', ?, 'Pending order cancelled; reserved stock released', ?)")
            .run(reservation.productId, reservation.batchId, order.id, req.user.id);
        }
      }
    }
    await db.prepare("UPDATE orders SET status = ?, tracking_number = ?, delivery_staff_name = ?, delivery_staff_phone = ? WHERE id = ?")
      .run(targetStatus, trackingNumber, staffName, staffPhone, order.id);
    if (targetStatus !== order.status) {
      await db.prepare("INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)")
        .run(order.id, targetStatus, String(req.body.note ?? "").slice(0, 500), req.user.id);
    }
  });
  try {
    await update();
    res.json({ order: await shapeOrder(await getOrder.get(order.id)) });
  } catch (error) {
    res.status(409).json({ error: error.message });
  }
});

export default router;
