import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const SALT_ROUNDS = 10;

const accounts = [
  {
    username: "sarah",
    password: "sangrias2026",
    role: "owner",
    displayName: "Sarah (Owner)",
    restaurantSlug: null,
    employeeId: null,
  },
  {
    username: "manager",
    password: "manager2026",
    role: "manager",
    displayName: "Manager",
    restaurantSlug: "sangrias",
    employeeId: null,
  },
  {
    username: "employee",
    password: "employee2026",
    role: "employee",
    displayName: "Employee",
    restaurantSlug: "sangrias",
    employeeId: null,
  },
];

async function main() {
  const conn = await mysql.createConnection(DATABASE_URL);

  for (const acct of accounts) {
    const hash = await bcrypt.hash(acct.password, SALT_ROUNDS);

    // Check if exists
    const [rows] = await conn.execute(
      "SELECT id FROM user_accounts WHERE username = ?",
      [acct.username]
    );

    if (rows.length > 0) {
      // Update
      await conn.execute(
        `UPDATE user_accounts SET passwordHash = ?, role = ?, displayName = ?, restaurantSlug = ?, employeeId = ? WHERE username = ?`,
        [hash, acct.role, acct.displayName, acct.restaurantSlug, acct.employeeId, acct.username]
      );
      console.log(`Updated account: ${acct.username} (${acct.role})`);
    } else {
      // Insert
      await conn.execute(
        `INSERT INTO user_accounts (username, passwordHash, role, displayName, restaurantSlug, employeeId, isActive) VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [acct.username, hash, acct.role, acct.displayName, acct.restaurantSlug, acct.employeeId]
      );
      console.log(`Created account: ${acct.username} (${acct.role})`);
    }
  }

  await conn.end();
  console.log("Done seeding accounts.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
