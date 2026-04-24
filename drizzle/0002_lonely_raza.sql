CREATE TABLE `bar_inventory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`barItemId` int NOT NULL,
	`restaurantId` int NOT NULL,
	`bottleCount` decimal(6,1) NOT NULL DEFAULT '0',
	`parLevel` decimal(6,1) NOT NULL DEFAULT '2',
	`reorderPoint` decimal(6,1) NOT NULL DEFAULT '1',
	`lastCountedAt` timestamp,
	`notes` text,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bar_inventory_id` PRIMARY KEY(`id`),
	CONSTRAINT `bar_inventory_barItemId_unique` UNIQUE(`barItemId`)
);
--> statement-breakpoint
CREATE TABLE `bar_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`brand` varchar(128) NOT NULL,
	`name` varchar(256) NOT NULL,
	`spiritType` varchar(64) NOT NULL,
	`category` varchar(64),
	`salePrice` decimal(8,2),
	`notes` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bar_items_id` PRIMARY KEY(`id`)
);
