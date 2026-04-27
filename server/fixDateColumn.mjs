import mysql from "mysql2/promise";
const c = await mysql.createConnection(process.env.DATABASE_URL);
const [cols] = await c.query("SHOW COLUMNS FROM sales_data_entries");
const hasDate = cols.some(col => col.Field === "date");
const hasEntryDate = cols.some(col => col.Field === "entryDate");
if (hasDate && !hasEntryDate) {
  await c.query("ALTER TABLE sales_data_entries CHANGE COLUMN `date` entryDate VARCHAR(10) NOT NULL");
  console.log("Renamed date -> entryDate");
} else if (hasEntryDate) {
  console.log("Column already named entryDate");
} else {
  console.log("Columns:", cols.map(col => col.Field));
}
await c.end();
