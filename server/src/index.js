import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import "dotenv/config";
import { db, seedDatabase } from "./db.js";
import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import marketingRoutes from "./routes/marketing.routes.js";
import wholesaleRoutes from "./routes/wholesale.routes.js";
import miscRoutes from "./routes/misc.routes.js";

await seedDatabase();
const app = express();
app.set("trust proxy", 1);
const uploadsDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "uploads");
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? ["http://localhost:5173", "http://localhost:5174"] }));
app.use(express.json({ limit: "100kb" }));
app.use("/uploads", (_req, res, next) => {
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  next();
}, express.static(uploadsDirectory, { index: false, dotfiles: "deny", maxAge: "1h" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }), authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/marketing", marketingRoutes);
app.use("/api/wholesale", wholesaleRoutes);
app.use("/api/misc", rateLimit({ windowMs: 15 * 60 * 1000, limit: 40 }), miscRoutes);
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use((error, _req, res, _next) => {
  const status = Number(error.status ?? error.statusCode) || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status === 413 ? "Uploaded image must be smaller than 5 MB." : status < 500 ? error.message : "Something went wrong. Please try again." });
});

export { app };
export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  const server = app.listen(port, () => console.log(`KROYA API listening on http://localhost:${port}`));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.close(() => {
      void db.close();
      process.exit(0);
    }));
  }
}
