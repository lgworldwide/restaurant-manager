import mysql from "mysql2/promise";

async function migrate() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  // 1. Alter users.role enum to support owner/manager/employee
  // MySQL enum alter — add new values
  try {
    await conn.execute(`
      ALTER TABLE users MODIFY COLUMN role ENUM('user','admin','owner','manager','employee') NOT NULL DEFAULT 'user'
    `);
    console.log("✅ users.role enum extended with owner/manager/employee");
  } catch (e) {
    console.log("⚠️ users.role alter:", e.message);
  }

  // 2. Add restaurantSlug column to users table if not exists
  try {
    await conn.execute(`
      ALTER TABLE users ADD COLUMN restaurantSlug VARCHAR(100) NULL
    `);
    console.log("✅ users.restaurantSlug column added");
  } catch (e) {
    if (e.message.includes("Duplicate column")) {
      console.log("⚠️ users.restaurantSlug already exists");
    } else {
      console.log("⚠️ users.restaurantSlug:", e.message);
    }
  }

  // 3. Add employeeId column to users table if not exists
  try {
    await conn.execute(`
      ALTER TABLE users ADD COLUMN employeeId INT NULL
    `);
    console.log("✅ users.employeeId column added");
  } catch (e) {
    if (e.message.includes("Duplicate column")) {
      console.log("⚠️ users.employeeId already exists");
    } else {
      console.log("⚠️ users.employeeId:", e.message);
    }
  }

  // 4. Ensure user_accounts table exists (already created, but just in case)
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS user_accounts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(100) NOT NULL UNIQUE,
      passwordHash VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'employee',
      employeeId INT NULL,
      restaurantSlug VARCHAR(100) NULL,
      displayName VARCHAR(200) NOT NULL,
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ user_accounts table ensured");

  await conn.end();
  console.log("✅ RBAC migration complete");
}

migrate().catch(e => { console.error("❌", e.message); process.exit(1); });
