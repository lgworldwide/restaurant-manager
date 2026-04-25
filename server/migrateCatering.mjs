import { createConnection } from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set"); process.exit(1); }

const conn = await createConnection(url);

const sql = `
CREATE TABLE IF NOT EXISTS \`catering_events\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`restaurantSlug\` varchar(50) NOT NULL DEFAULT 'sangrias',
  \`eventName\` varchar(200) NOT NULL,
  \`clientName\` varchar(200) NOT NULL,
  \`clientPhone\` varchar(30),
  \`clientEmail\` varchar(200),
  \`eventDate\` varchar(20) NOT NULL,
  \`eventTime\` varchar(20),
  \`guestCount\` int,
  \`deliveryType\` varchar(20) NOT NULL DEFAULT 'pickup',
  \`deliveryAddress\` text,
  \`deliveryNotes\` text,
  \`menuSummary\` text,
  \`packingStatus\` varchar(30) NOT NULL DEFAULT 'pending',
  \`kitchenConfirmedAt\` timestamp NULL,
  \`kitchenConfirmedBy\` varchar(100),
  \`driverConfirmedAt\` timestamp NULL,
  \`driverConfirmedBy\` varchar(100),
  \`deliveredAt\` timestamp NULL,
  \`driverNotes\` text,
  \`assignedDriverId\` int,
  \`assignedDriverName\` varchar(100),
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`catering_events_id\` PRIMARY KEY(\`id\`)
)`;

const sql2 = `
CREATE TABLE IF NOT EXISTS \`catering_inventory\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`restaurantSlug\` varchar(50) NOT NULL DEFAULT 'sangrias',
  \`category\` varchar(100) NOT NULL,
  \`name\` varchar(200) NOT NULL,
  \`unit\` varchar(50) NOT NULL DEFAULT 'each',
  \`currentQty\` decimal(8,2) NOT NULL DEFAULT '0',
  \`parLevel\` decimal(8,2) DEFAULT '0',
  \`reorderPoint\` decimal(8,2) DEFAULT '0',
  \`notes\` text,
  \`isActive\` boolean NOT NULL DEFAULT true,
  \`sortOrder\` int NOT NULL DEFAULT 0,
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`catering_inventory_id\` PRIMARY KEY(\`id\`)
)`;

const sql3 = `
CREATE TABLE IF NOT EXISTS \`catering_packing_items\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`eventId\` int NOT NULL,
  \`inventoryItemId\` int,
  \`itemName\` varchar(200) NOT NULL,
  \`quantity\` decimal(8,2) NOT NULL DEFAULT '1',
  \`unit\` varchar(50) NOT NULL DEFAULT 'each',
  \`notes\` text,
  \`kitchenChecked\` boolean NOT NULL DEFAULT false,
  \`driverChecked\` boolean NOT NULL DEFAULT false,
  \`sortOrder\` int NOT NULL DEFAULT 0,
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT \`catering_packing_items_id\` PRIMARY KEY(\`id\`)
)`;

try {
  await conn.execute(sql);
  console.log("✓ catering_events created");
  await conn.execute(sql2);
  console.log("✓ catering_inventory created");
  await conn.execute(sql3);
  console.log("✓ catering_packing_items created");
} catch (e) {
  console.error("Migration error:", e.message);
} finally {
  await conn.end();
}
