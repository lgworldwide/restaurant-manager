import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

console.log("Running Catering V2 migration...");

// 1. Add new columns to catering_events
const eventAlters = [
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS eventType VARCHAR(100) DEFAULT 'general' AFTER guestCount",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS orderTotal DECIMAL(10,2) DEFAULT NULL AFTER eventType",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,7) DEFAULT NULL AFTER deliveryAddress",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS longitude DECIMAL(10,7) DEFAULT NULL AFTER latitude",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS vehicleId INT DEFAULT NULL AFTER assignedDriverName",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS vehicleNote VARCHAR(255) DEFAULT NULL AFTER vehicleId",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS isPersonalCar TINYINT(1) DEFAULT 0 AFTER vehicleNote",
  "ALTER TABLE catering_events ADD COLUMN IF NOT EXISTS claimingOpen TINYINT(1) DEFAULT 1 AFTER isPersonalCar",
];

for (const sql of eventAlters) {
  try {
    await conn.execute(sql);
    console.log("OK:", sql.substring(0, 60));
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME" || e.message.includes("Duplicate column")) {
      console.log("SKIP (already exists):", sql.substring(0, 60));
    } else {
      console.error("ERROR:", e.message, "\nSQL:", sql);
    }
  }
}

// 2. Create catering_staff_claims table (multi-staff per event)
await conn.execute(`
  CREATE TABLE IF NOT EXISTS catering_staff_claims (
    id INT AUTO_INCREMENT PRIMARY KEY,
    eventId INT NOT NULL,
    userId VARCHAR(255) NOT NULL,
    userName VARCHAR(255) NOT NULL,
    role VARCHAR(100) DEFAULT 'driver',
    claimedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confirmedAt TIMESTAMP NULL,
    notes VARCHAR(500) DEFAULT NULL,
    INDEX idx_event (eventId),
    INDEX idx_user (userId)
  )
`);
console.log("OK: catering_staff_claims table");

// 3. Create catering_vehicles table
await conn.execute(`
  CREATE TABLE IF NOT EXISTS catering_vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) DEFAULT 'van',
    licensePlate VARCHAR(50) DEFAULT NULL,
    capacity VARCHAR(100) DEFAULT NULL,
    isActive TINYINT(1) DEFAULT 1,
    notes VARCHAR(500) DEFAULT NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_slug (restaurantSlug)
  )
`);
console.log("OK: catering_vehicles table");

// 4. Create catering_driver_locations table (for real-time tracking)
await conn.execute(`
  CREATE TABLE IF NOT EXISTS catering_driver_locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userId VARCHAR(255) NOT NULL,
    userName VARCHAR(255) NOT NULL,
    eventId INT DEFAULT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    heading DECIMAL(5,2) DEFAULT NULL,
    speed DECIMAL(5,2) DEFAULT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user (userId),
    INDEX idx_event (eventId)
  )
`);
console.log("OK: catering_driver_locations table");

// 5. Seed a couple of sample vehicles for Sangrias
const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM catering_vehicles WHERE restaurantSlug = 'sangrias'");
if (existing[0].cnt === 0) {
  await conn.execute(`INSERT INTO catering_vehicles (restaurantSlug, name, type, licensePlate, capacity, notes) VALUES
    ('sangrias', 'White Cargo Van', 'van', 'SNG-001', 'Full catering setup for 100+ guests', 'Primary catering vehicle'),
    ('sangrias', 'Black SUV', 'suv', 'SNG-002', 'Small orders up to 30 guests', 'Secondary vehicle for smaller events'),
    ('sangrias', 'Pickup Truck', 'truck', 'SNG-003', 'Equipment and supplies transport', 'Used for equipment-heavy events')
  `);
  console.log("OK: Seeded 3 sample vehicles");
}

console.log("\nMigration complete!");
await conn.end();
process.exit(0);
