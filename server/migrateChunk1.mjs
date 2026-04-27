import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

async function migrate() {
  const conn = await mysql.createConnection(DATABASE_URL);
  console.log("Connected to database");

  // vendor_contacts table
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS vendor_contacts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendorName VARCHAR(200) NOT NULL,
      repName VARCHAR(200),
      repPhone VARCHAR(50),
      repEmail VARCHAR(200),
      companyWebsite VARCHAR(500),
      accountNumber VARCHAR(100),
      deliveryDays JSON,
      notes TEXT,
      restaurantSlug VARCHAR(100),
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("Created vendor_contacts table");

  // delivery_receivings table
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS delivery_receivings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      vendorName VARCHAR(200) NOT NULL,
      deliveryDate TIMESTAMP NOT NULL,
      receivedByUserId INT,
      receivedByName VARCHAR(200),
      status VARCHAR(30) NOT NULL DEFAULT 'complete',
      notes TEXT,
      photoUrls JSON,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("Created delivery_receivings table");

  // delivery_receiving_items table
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS delivery_receiving_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      deliveryReceivingId INT NOT NULL,
      itemName VARCHAR(255) NOT NULL,
      orderedQuantity DECIMAL(10,2),
      receivedQuantity DECIMAL(10,2),
      isDamaged BOOLEAN NOT NULL DEFAULT FALSE,
      storageLocation VARCHAR(100),
      notes TEXT
    )
  `);
  console.log("Created delivery_receiving_items table");

  // Seed default vendor contacts
  const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM vendor_contacts");
  if (existing[0].cnt === 0) {
    const vendors = [
      { vendorName: "Sysco", notes: "Primary food distributor" },
      { vendorName: "PFG (Performance Food Service)", notes: "Food distributor" },
      { vendorName: "Greco & Sons", notes: "Specialty foods" },
      { vendorName: "Martin Brothers", notes: "Food distributor" },
      { vendorName: "Beer Distributor", notes: "Beer and cider distributor" },
      { vendorName: "Liquor Distributor", notes: "Spirits and liquor distributor" },
      { vendorName: "Amazon", notes: "Online supplies" },
      { vendorName: "WebstaurantStore", notes: "Restaurant supplies and equipment" },
    ];
    for (const v of vendors) {
      await conn.execute(
        "INSERT INTO vendor_contacts (vendorName, notes) VALUES (?, ?)",
        [v.vendorName, v.notes]
      );
    }
    console.log(`Seeded ${vendors.length} default vendor contacts`);
  } else {
    console.log("Vendor contacts already seeded, skipping");
  }

  await conn.end();
  console.log("Migration complete!");
}

migrate().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});
