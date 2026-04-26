import mysql from "mysql2/promise";

async function migrate() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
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
  
  console.log("✅ user_accounts table created");
  await conn.end();
}

migrate().catch(e => { console.error("❌", e.message); process.exit(1); });
