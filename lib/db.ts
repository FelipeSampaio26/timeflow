// lib/db.ts
import { Pool } from "pg";

declare global {
    // eslint-disable-next-line no-var
    var __timeflowPool: Pool | undefined;
}

export const db =
    global.__timeflowPool ??
    new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
    });

if (process.env.NODE_ENV !== "production") global.__timeflowPool = db;