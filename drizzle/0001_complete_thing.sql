CREATE TABLE `item_vendor_preferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`itemId` int NOT NULL,
	`vendorId` int NOT NULL,
	`isPrimary` boolean NOT NULL DEFAULT false,
	CONSTRAINT `item_vendor_preferences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`name` varchar(256) NOT NULL,
	`category` varchar(64),
	`unit` varchar(32),
	`notes` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderSessionId` int NOT NULL,
	`itemId` int NOT NULL,
	`quantityNeeded` decimal(10,2) NOT NULL,
	`unit` varchar(32),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_line_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderSessionId` int NOT NULL,
	`orderItemId` int NOT NULL,
	`itemId` int NOT NULL,
	`assignedVendorId` int NOT NULL,
	`suggestedVendorId` int NOT NULL,
	`quantity` decimal(10,2) NOT NULL,
	`unitPrice` decimal(10,4),
	`lineTotal` decimal(10,2),
	`isOverridden` boolean NOT NULL DEFAULT false,
	`isApproved` boolean NOT NULL DEFAULT false,
	`deliveryWindow` varchar(32),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `order_line_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`weekOf` timestamp NOT NULL,
	`status` enum('draft','quantities_entered','optimized','approved','finalized') NOT NULL DEFAULT 'draft',
	`totalEstimatedCost` decimal(10,2),
	`totalSavings` decimal(10,2),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `order_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `price_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`itemId` int NOT NULL,
	`vendorId` int NOT NULL,
	`restaurantId` int NOT NULL,
	`price` decimal(10,4) NOT NULL,
	`unit` varchar(32),
	`weekOf` timestamp NOT NULL,
	`entryMethod` enum('manual','bulk_paste','image_upload') NOT NULL DEFAULT 'manual',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `price_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `restaurants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(32) NOT NULL,
	`name` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `restaurants_id` PRIMARY KEY(`id`),
	CONSTRAINT `restaurants_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `vendor_delivery_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`vendorId` int NOT NULL,
	`orderDay` enum('sunday','monday','tuesday','wednesday','thursday','friday','saturday') NOT NULL,
	`deliveryDay` enum('sunday','monday','tuesday','wednesday','thursday','friday','saturday') NOT NULL,
	`windowLabel` varchar(32) NOT NULL,
	CONSTRAINT `vendor_delivery_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vendors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(4) NOT NULL,
	`name` varchar(128) NOT NULL,
	`shortName` varchar(32) NOT NULL,
	`minOrderAmount` decimal(10,2) NOT NULL DEFAULT '0.00',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendors_id` PRIMARY KEY(`id`),
	CONSTRAINT `vendors_code_unique` UNIQUE(`code`)
);
