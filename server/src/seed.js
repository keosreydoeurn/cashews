import "dotenv/config";
import { db, seedDatabase } from "./db.js";

seedDatabase();
console.log("Database seeded successfully.");
process.exit(0);