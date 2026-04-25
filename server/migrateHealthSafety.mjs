import mysql from "mysql2/promise";
import { config } from "dotenv";
config();

const db = await mysql.createConnection(process.env.DATABASE_URL);

const sql = `
CREATE TABLE IF NOT EXISTS \`employee_health_safety\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`employeeId\` int NOT NULL,
  \`allergies\` json,
  \`healthConditions\` json,
  \`doctorName\` varchar(200),
  \`doctorPhone\` varchar(30),
  \`insuranceProvider\` varchar(200),
  \`policyNumber\` varchar(100),
  \`groupNumber\` varchar(100),
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`employee_health_safety_id\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`employee_health_safety_employeeId_unique\` UNIQUE(\`employeeId\`)
);
`;

try {
  await db.execute(sql);
  console.log("✅ employee_health_safety table created (or already exists)");
} catch (err) {
  console.error("❌ Migration failed:", err.message);
} finally {
  await db.end();
}
