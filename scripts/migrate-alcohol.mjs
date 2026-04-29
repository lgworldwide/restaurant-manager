import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function run() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set");
  
  const conn = await mysql.createConnection(url);
  
  // Select the correct database
  const dbMatch = url.match(/\/([^/?]+)(\?|$)/);
  if (dbMatch) await conn.query(`USE \`${dbMatch[1]}\``);
  
  const sql = fs.readFileSync(path.join(__dirname, "../drizzle/0008_alcohol_safety.sql"), "utf-8");
  const statements = sql.split(";").map(s => s.trim()).filter(Boolean);
  
  for (const stmt of statements) {
    console.log("Executing:", stmt.substring(0, 60) + "...");
    await conn.query(stmt);
  }
  
  console.log("Migration complete!");
  await conn.end();
}

run().catch(e => { console.error(e); process.exit(1); });
