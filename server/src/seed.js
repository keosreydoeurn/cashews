import "dotenv/config";
import { db, seedDatabase } from "./db.js";

await seedDatabase();
await db.close();
console.log("Database seeded successfully.");
