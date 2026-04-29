/**
 * Apply the timecard tables migration.
 * Run: node scripts/migrate-timecard.mjs
 */
import { readFileSync } from "fs";
import { createConnection } from "mysql2/promise";

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error("DATABASE_URL not set");

// Parse database name from URL
const dbName = new URL(dbUrl).pathname.replace(/^\//, "");
console.log("Database:", dbName);

const conn = await createConnection(dbUrl);

const statements = [
  `CREATE TABLE IF NOT EXISTS \`employee_roles\` (
    \`id\` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
    \`employeeId\` int NOT NULL,
    \`restaurantSlug\` varchar(50) NOT NULL,
    \`roleName\` varchar(80) NOT NULL,
    \`payRate\` decimal(8,2) NOT NULL DEFAULT '0.00',
    \`isDefault\` boolean NOT NULL DEFAULT false,
    \`isActive\` boolean NOT NULL DEFAULT true,
    \`createdAt\` timestamp NOT NULL DEFAULT (now()),
    \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS \`timecard_entries\` (
    \`id\` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
    \`employeeId\` int NOT NULL,
    \`employeeRoleId\` int,
    \`restaurantSlug\` varchar(50) NOT NULL,
    \`shiftDate\` timestamp NOT NULL,
    \`startTime\` varchar(10) NOT NULL,
    \`endTime\` varchar(10) NOT NULL,
    \`hoursWorked\` decimal(6,2) NOT NULL,
    \`payRate\` decimal(8,2) NOT NULL DEFAULT '0.00',
    \`totalPay\` decimal(10,2) NOT NULL DEFAULT '0.00',
    \`clockInAt\` timestamp NULL,
    \`clockOutAt\` timestamp NULL,
    \`scanDeviceId\` varchar(100),
    \`entryMethod\` enum('manual','csv_import','nfc_scan','barcode_scan') NOT NULL DEFAULT 'manual',
    \`weekStartDate\` timestamp NOT NULL,
    \`notes\` text,
    \`importBatchId\` varchar(64),
    \`createdAt\` timestamp NOT NULL DEFAULT (now()),
    \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS \`timecard_imports\` (
    \`id\` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
    \`restaurantSlug\` varchar(50) NOT NULL,
    \`fileName\` varchar(500) NOT NULL,
    \`weekStartDate\` timestamp NOT NULL,
    \`weekEndDate\` timestamp NOT NULL,
    \`totalEmployees\` int NOT NULL DEFAULT 0,
    \`totalShifts\` int NOT NULL DEFAULT 0,
    \`totalHours\` decimal(8,2) NOT NULL DEFAULT '0.00',
    \`importedByName\` varchar(200),
    \`batchId\` varchar(64) NOT NULL,
    \`createdAt\` timestamp NOT NULL DEFAULT (now()),
    UNIQUE KEY \`timecard_imports_batchId_unique\` (\`batchId\`)
  )`,
];

for (const stmt of statements) {
  const label = stmt.match(/CREATE TABLE IF NOT EXISTS `(\w+)`/)?.[1] ?? "unknown";
  console.log(`Creating table: ${label} ...`);
  await conn.execute(stmt);
  console.log(`  ✓ OK`);
}

// Verify
const [rows] = await conn.execute("SHOW TABLES LIKE 'employee_roles'");
const [rows2] = await conn.execute("SHOW TABLES LIKE 'timecard_entries'");
const [rows3] = await conn.execute("SHOW TABLES LIKE 'timecard_imports'");
console.log("\nVerification:");
console.log("  employee_roles:", rows.length > 0 ? "✓ exists" : "✗ missing");
console.log("  timecard_entries:", rows2.length > 0 ? "✓ exists" : "✗ missing");
console.log("  timecard_imports:", rows3.length > 0 ? "✓ exists" : "✗ missing");

await conn.end();
console.log("\n✅ Timecard migration complete.");
