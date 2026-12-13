import { Pool, types } from "pg";
import dotenv from "dotenv";

dotenv.config();

// Return PostgreSQL DATE (OID 1082) as raw 'YYYY-MM-DD' strings to avoid UTC timezone shift
types.setTypeParser(1082, (val: string) => val);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Copy server/.env.example to server/.env and set your PostgreSQL connection string.");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
