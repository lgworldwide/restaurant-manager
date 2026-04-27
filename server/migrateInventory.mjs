import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  ["inventory_items", `CREATE TABLE IF NOT EXISTS inventory_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    currentStock DECIMAL(10,2) NOT NULL DEFAULT 0,
    parLevel DECIMAL(10,2) NOT NULL DEFAULT 0,
    reorderPoint DECIMAL(10,2) NOT NULL DEFAULT 0,
    unitOfMeasure VARCHAR(50) NOT NULL DEFAULT 'each',
    preferredVendor VARCHAR(100),
    vendorItemCode VARCHAR(100),
    costPerUnit DECIMAL(10,2),
    lastCountDate TIMESTAMP NULL,
    isActive BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["inventory_counts", `CREATE TABLE IF NOT EXISTS inventory_counts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inventoryItemId INT NOT NULL,
    countedBy VARCHAR(128),
    countDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    countedQuantity DECIMAL(10,2) NOT NULL,
    previousQuantity DECIMAL(10,2),
    notes TEXT
  )`],
  ["vendor_rebate_programs", `CREATE TABLE IF NOT EXISTS vendor_rebate_programs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendorId INT,
    vendorName VARCHAR(128),
    rebatePercentage DECIMAL(5,2) NOT NULL,
    qualifyingMinimumSpend DECIMAL(12,2) NOT NULL DEFAULT 0,
    qualifyingCategories TEXT,
    trackingPeriod VARCHAR(20) NOT NULL DEFAULT 'month',
    startDate VARCHAR(10),
    endDate VARCHAR(10),
    isActive BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["vendor_volume_incentives", `CREATE TABLE IF NOT EXISTS vendor_volume_incentives (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendorId INT,
    vendorName VARCHAR(128),
    productName VARCHAR(255) NOT NULL,
    requiredQuantity DECIMAL(10,2) NOT NULL DEFAULT 0,
    requiredUnit VARCHAR(50) DEFAULT 'cases',
    freeProductReceived VARCHAR(255),
    dealExpirationDate VARCHAR(10),
    isActive BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["vendor_tiered_pricing", `CREATE TABLE IF NOT EXISTS vendor_tiered_pricing (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendorId INT,
    vendorName VARCHAR(128),
    productName VARCHAR(255) NOT NULL,
    tierThresholds TEXT NOT NULL,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["vendor_promotional_deals", `CREATE TABLE IF NOT EXISTS vendor_promotional_deals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendorId INT,
    vendorName VARCHAR(128),
    productNames TEXT,
    dealDescription VARCHAR(500) NOT NULL,
    discountAmount DECIMAL(10,2),
    discountPercentage DECIMAL(5,2),
    startDate VARCHAR(10) NOT NULL,
    endDate VARCHAR(10) NOT NULL,
    isActive BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["vendor_minimum_requirements", `CREATE TABLE IF NOT EXISTS vendor_minimum_requirements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendorId INT,
    vendorName VARCHAR(128),
    minimumType VARCHAR(50) NOT NULL DEFAULT 'dollar',
    minimumValue DECIMAL(12,2) NOT NULL DEFAULT 0,
    appliesToDeliveryDays TEXT,
    appliesToCategories TEXT,
    isActive BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["cogs_entries", `CREATE TABLE IF NOT EXISTS cogs_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(100) NOT NULL,
    weekStart VARCHAR(10) NOT NULL,
    totalCost DECIMAL(12,2) NOT NULL DEFAULT 0,
    totalRevenue DECIMAL(12,2) NOT NULL DEFAULT 0,
    theoreticalUsage TEXT,
    actualUsage TEXT,
    variancePercentage DECIMAL(5,2),
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`],
  ["sales_data_entries", `CREATE TABLE IF NOT EXISTS sales_data_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(100) NOT NULL,
    entryDate VARCHAR(10) NOT NULL,
    itemName VARCHAR(255) NOT NULL,
    quantitySold INT NOT NULL DEFAULT 0,
    revenue DECIMAL(10,2) NOT NULL DEFAULT 0,
    source VARCHAR(50) NOT NULL DEFAULT 'manual',
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`]
];

for (const [name, sql] of tables) {
  try {
    await conn.query(sql);
    console.log(`✓ ${name}`);
  } catch (e) {
    console.log(`✗ ${name}: ${e.message}`);
  }
}

console.log("\nAll inventory tables created!");
await conn.end();
