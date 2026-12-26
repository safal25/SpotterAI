import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development.
const store = globalThis as unknown as { spotterPool?: Pool };
const pool = (store.spotterPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export * from "./schema";
