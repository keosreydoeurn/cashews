import { Router } from "express";
import { db } from "../db.js";

const router = Router();

router.get("/banners", (_req, res) => {
  const banners = db.prepare(`
    SELECT id, title, subtitle, image_path AS imagePath, link_url AS linkUrl
    FROM homepage_banners WHERE active = 1 ORDER BY sort_order, id
  `).all();
  res.json({ banners });
});

router.get("/shipping-methods", (_req, res) => {
  const methods = db.prepare(`
    SELECT sm.id, sm.name, sm.fee, sm.free_threshold AS freeThreshold, sz.country
    FROM shipping_methods sm JOIN shipping_zones sz ON sz.id = sm.zone_id
    WHERE sm.active = 1 AND sz.active = 1 AND sz.manual_quote = 0 AND sz.country = 'Cambodia'
    ORDER BY sm.id
  `).all();
  res.json({ methods });
});

router.get("/categories", (_req, res) => {
  const categories = db.prepare("SELECT name, description FROM product_categories WHERE active = 1 ORDER BY name").all();
  res.json({ categories });
});

export default router;
