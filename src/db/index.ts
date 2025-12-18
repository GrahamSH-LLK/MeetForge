import { drizzle } from "drizzle-orm/libsql/node";
import { pushSQLiteSchema } from "drizzle-kit/api";
import { app } from "electron";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

import type { LibSQLDatabase } from "drizzle-orm/libsql";

let drizzleDb: LibSQLDatabase<typeof schema> | null = null;

/**
 * Get the database file path
 */
export function getDbPath(): string {
  const userDataPath = app.getPath("userData");
  return path.join(userDataPath, "meetforge.db");
}

/**
 * Initialize the database connection
 */
export async function initDatabase(): Promise<LibSQLDatabase<typeof schema>> {
  if (drizzleDb) return drizzleDb;

  const dbPath = getDbPath();

  // Ensure the directory exists
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  drizzleDb = drizzle({ connection: { url: `file:${dbPath}` }, schema });

  // Push schema changes to the database
  await (await pushSQLiteSchema(schema, drizzleDb)).apply();

  return drizzleDb;
}

/**
 * Get the drizzle database instance
 * Note: initDatabase() must be called before using this function
 */
export function getDb(): LibSQLDatabase<typeof schema> {
  if (!drizzleDb) {
    throw new Error("Database not initialized. Call initDatabase() first.");
  }
  return drizzleDb;
}

/**
 * Close the database connection
 */
export function closeDatabase(): void {
  if (drizzleDb) {
    drizzleDb = null;
  }
}

export { schema };
